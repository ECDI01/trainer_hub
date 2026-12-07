<?php
/**
 * Trainer billing with Stripe Billing.
 * Trainers: first N clients free, then a per-active-client monthly price
 * (a Stripe recurring Price with per-unit pricing; quantity = billable clients).
 * With no Stripe keys saved, billing runs as a stub so the flow can be demoed.
 * Solo users pay through app-store in-app purchase (RevenueCat), not here.
 */

defined( 'ABSPATH' ) || exit;

function th_billing_settings() {
	$defaults = array(
		'currency'           => 'aud',
		'free_clients'       => 2,
		'price_per_client'   => 2.00,
		'solo_annual_price'  => 39.99,
		'stripe_secret'      => '',
		'stripe_publishable' => '',
		'stripe_price_id'    => '',
		'stripe_webhook'     => '',
	);
	return wp_parse_args( (array) get_option( 'th_billing', array() ), $defaults );
}

function th_stripe_mode() {
	$s = th_billing_settings();
	if ( empty( $s['stripe_secret'] ) || empty( $s['stripe_price_id'] ) ) {
		return 'stub';
	}
	return 0 === strpos( $s['stripe_secret'], 'sk_live_' ) ? 'live' : 'test';
}

function th_trainer_billing( $trainer_id ) {
	$s        = th_billing_settings();
	$active   = count( th_get_clients_of( $trainer_id ) );
	$billable = max( 0, $active - (int) $s['free_clients'] );
	return array(
		'mode'             => th_stripe_mode(),
		'currency'         => strtoupper( $s['currency'] ),
		'active_clients'   => $active,
		'free_clients'     => (int) $s['free_clients'],
		'billable_clients' => $billable,
		'price_per_client' => (float) $s['price_per_client'],
		'monthly_total'    => round( $billable * (float) $s['price_per_client'], 2 ),
		'status'           => get_user_meta( $trainer_id, 'th_sub_status', true ) ?: 'none',
		'subscription_id'  => get_user_meta( $trainer_id, 'th_stripe_sub', true ) ?: null,
	);
}

function th_stripe_request( $method, $path, $body = array() ) {
	$s    = th_billing_settings();
	$args = array(
		'method'  => $method,
		'timeout' => 20,
		'headers' => array( 'Authorization' => 'Bearer ' . $s['stripe_secret'] ),
	);
	if ( $body ) {
		$args['body'] = $body;
	}
	$res = wp_remote_request( 'https://api.stripe.com/v1/' . ltrim( $path, '/' ), $args );
	if ( is_wp_error( $res ) ) {
		return $res;
	}
	$data = json_decode( wp_remote_retrieve_body( $res ), true );
	if ( wp_remote_retrieve_response_code( $res ) >= 400 ) {
		$msg = isset( $data['error']['message'] ) ? $data['error']['message'] : 'Stripe request failed.';
		return new WP_Error( 'th_stripe', $msg, array( 'status' => 502 ) );
	}
	return $data;
}

function th_stripe_customer( $trainer_id ) {
	$cid = get_user_meta( $trainer_id, 'th_stripe_customer', true );
	if ( $cid ) {
		return $cid;
	}
	$u   = get_userdata( $trainer_id );
	$res = th_stripe_request(
		'POST',
		'customers',
		array(
			'email'    => $u->user_email,
			'name'     => $u->display_name,
			'metadata' => array( 'wp_user_id' => $trainer_id ),
		)
	);
	if ( is_wp_error( $res ) ) {
		return $res;
	}
	update_user_meta( $trainer_id, 'th_stripe_customer', $res['id'] );
	return $res['id'];
}

/** Start a subscription. Returns [ 'url' => ..., 'mode' => ... ] or WP_Error. */
function th_billing_checkout( $trainer_id, $success_url, $cancel_url ) {
	$b = th_trainer_billing( $trainer_id );
	if ( 'stub' === $b['mode'] ) {
		update_user_meta( $trainer_id, 'th_sub_status', 'active' );
		update_user_meta( $trainer_id, 'th_stripe_sub', 'sub_stub_' . $trainer_id );
		return array( 'url' => add_query_arg( 'th_billing', 'stub_success', $success_url ), 'mode' => 'stub' );
	}
	$cust = th_stripe_customer( $trainer_id );
	if ( is_wp_error( $cust ) ) {
		return $cust;
	}
	$s   = th_billing_settings();
	$res = th_stripe_request(
		'POST',
		'checkout/sessions',
		array(
			'mode'                => 'subscription',
			'customer'            => $cust,
			'client_reference_id' => $trainer_id,
			'success_url'         => add_query_arg( 'th_billing', 'success', $success_url ),
			'cancel_url'          => $cancel_url,
			'line_items'          => array(
				array(
					'price'    => $s['stripe_price_id'],
					// Stripe needs at least 1 at checkout; it drops to the real count when links change.
					'quantity' => max( 1, $b['billable_clients'] ),
				),
			),
			'subscription_data'   => array( 'metadata' => array( 'wp_user_id' => $trainer_id ) ),
		)
	);
	if ( is_wp_error( $res ) ) {
		return $res;
	}
	return array( 'url' => $res['url'], 'mode' => $b['mode'] );
}

/** Stripe customer portal for card changes and invoices. */
function th_billing_portal( $trainer_id, $return_url ) {
	if ( 'stub' === th_stripe_mode() ) {
		return array( 'url' => $return_url, 'mode' => 'stub' );
	}
	$cust = get_user_meta( $trainer_id, 'th_stripe_customer', true );
	if ( ! $cust ) {
		return new WP_Error( 'th_no_customer', 'No Stripe customer yet. Start a subscription first.', array( 'status' => 400 ) );
	}
	$res = th_stripe_request( 'POST', 'billing_portal/sessions', array( 'customer' => $cust, 'return_url' => $return_url ) );
	return is_wp_error( $res ) ? $res : array( 'url' => $res['url'], 'mode' => th_stripe_mode() );
}

/** Keep the Stripe quantity equal to billable clients whenever links change. */
add_action(
	'th_links_changed',
	function ( $trainer_id ) {
		$item = get_user_meta( $trainer_id, 'th_stripe_item', true );
		if ( ! $item || 'stub' === th_stripe_mode() ) {
			return;
		}
		$b = th_trainer_billing( $trainer_id );
		th_stripe_request( 'POST', 'subscription_items/' . $item, array( 'quantity' => $b['billable_clients'], 'proration_behavior' => 'create_prorations' ) );
	}
);

/** Verify a Stripe-Signature header (v1 scheme, 5 minute tolerance). */
function th_stripe_verify( $payload, $header, $secret ) {
	if ( ! $secret || ! $header ) {
		return false;
	}
	$t   = null;
	$sig = array();
	foreach ( explode( ',', $header ) as $part ) {
		$kv = explode( '=', trim( $part ), 2 );
		if ( 2 !== count( $kv ) ) {
			continue;
		}
		if ( 't' === $kv[0] ) {
			$t = (int) $kv[1];
		} elseif ( 'v1' === $kv[0] ) {
			$sig[] = $kv[1];
		}
	}
	if ( ! $t || abs( time() - $t ) > 300 ) {
		return false;
	}
	$expected = hash_hmac( 'sha256', $t . '.' . $payload, $secret );
	foreach ( $sig as $s ) {
		if ( hash_equals( $expected, $s ) ) {
			return true;
		}
	}
	return false;
}

function th_stripe_webhook( WP_REST_Request $req ) {
	$s       = th_billing_settings();
	$payload = $req->get_body();
	if ( ! th_stripe_verify( $payload, $req->get_header( 'stripe_signature' ), $s['stripe_webhook'] ) ) {
		return new WP_Error( 'th_bad_signature', 'Invalid signature.', array( 'status' => 400 ) );
	}
	$event = json_decode( $payload, true );
	$obj   = $event['data']['object'] ?? array();
	switch ( $event['type'] ?? '' ) {
		case 'checkout.session.completed':
			$tid = (int) ( $obj['client_reference_id'] ?? 0 );
			if ( $tid && ! empty( $obj['subscription'] ) ) {
				update_user_meta( $tid, 'th_stripe_sub', $obj['subscription'] );
				update_user_meta( $tid, 'th_sub_status', 'active' );
				$sub = th_stripe_request( 'GET', 'subscriptions/' . $obj['subscription'] );
				if ( ! is_wp_error( $sub ) && ! empty( $sub['items']['data'][0]['id'] ) ) {
					update_user_meta( $tid, 'th_stripe_item', $sub['items']['data'][0]['id'] );
				}
				do_action( 'th_links_changed', $tid ); // sync real quantity (may be 0)
			}
			break;
		case 'customer.subscription.updated':
		case 'customer.subscription.deleted':
			$tid = (int) ( $obj['metadata']['wp_user_id'] ?? 0 );
			if ( $tid ) {
				update_user_meta( $tid, 'th_sub_status', 'customer.subscription.deleted' === $event['type'] ? 'canceled' : sanitize_key( $obj['status'] ?? 'active' ) );
			}
			break;
	}
	do_action( 'th_stripe_event', $event );
	return array( 'received' => true );
}

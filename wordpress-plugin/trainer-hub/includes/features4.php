<?php
/**
 * Batch 4 modules: social feed, sell programs, trainer marketplace, wearable sync, offline support.
 * Logic mirrors assets/app/features4.js (the in-browser demo backend).
 */

defined( 'ABSPATH' ) || exit;

const TH_DEVICES     = array( 'apple_health' => 'Apple Health', 'health_connect' => 'Health Connect (Android)', 'garmin' => 'Garmin', 'fitbit' => 'Fitbit' );
const TH_SPECIALTIES = array( 'Strength', 'Fat loss', 'Hypertrophy', 'Running', 'Hybrid', 'Mobility', 'Pre and postnatal', 'Women 40+', 'Online coaching' );

/* ================= install ================= */

function th_install_batch4() {
	global $wpdb;
	require_once ABSPATH . 'wp-admin/includes/upgrade.php';
	$c = $wpdb->get_charset_collate();
	dbDelta( 'CREATE TABLE ' . th_table( 'feed_posts' ) . " (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		user_id bigint(20) unsigned NOT NULL,
		body text NOT NULL,
		audience varchar(12) NOT NULL DEFAULT 'everyone',
		session_id bigint(20) unsigned NULL,
		created_at datetime NOT NULL,
		deleted tinyint(1) NOT NULL DEFAULT 0,
		PRIMARY KEY  (id),
		KEY created_at (created_at),
		KEY user_id (user_id)
	) $c;" );
	dbDelta( 'CREATE TABLE ' . th_table( 'feed_likes' ) . " (
		post_id bigint(20) unsigned NOT NULL,
		user_id bigint(20) unsigned NOT NULL,
		PRIMARY KEY  (post_id,user_id)
	) $c;" );
	dbDelta( 'CREATE TABLE ' . th_table( 'feed_comments' ) . " (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		post_id bigint(20) unsigned NOT NULL,
		user_id bigint(20) unsigned NOT NULL,
		body text NOT NULL,
		created_at datetime NOT NULL,
		deleted tinyint(1) NOT NULL DEFAULT 0,
		PRIMARY KEY  (id),
		KEY post_id (post_id)
	) $c;" );
	dbDelta( 'CREATE TABLE ' . th_table( 'programs' ) . " (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		trainer_id bigint(20) unsigned NOT NULL,
		title varchar(80) NOT NULL,
		description text NOT NULL,
		price decimal(7,2) NOT NULL,
		weeks smallint(5) unsigned NOT NULL DEFAULT 4,
		workouts text NOT NULL,
		days text NULL,
		increment_kg decimal(4,1) NOT NULL DEFAULT 0,
		status varchar(12) NOT NULL DEFAULT 'draft',
		created_at datetime NOT NULL,
		PRIMARY KEY  (id),
		KEY trainer_id (trainer_id),
		KEY status (status)
	) $c;" );
	dbDelta( 'CREATE TABLE ' . th_table( 'purchases' ) . " (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		program_id bigint(20) unsigned NOT NULL,
		user_id bigint(20) unsigned NOT NULL,
		amount decimal(7,2) NOT NULL,
		ref varchar(191) NOT NULL,
		created_at datetime NOT NULL,
		PRIMARY KEY  (id),
		UNIQUE KEY ref (ref),
		KEY user_id (user_id),
		KEY program_id (program_id)
	) $c;" );
	dbDelta( 'CREATE TABLE ' . th_table( 'leads' ) . " (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		trainer_id bigint(20) unsigned NOT NULL,
		user_id bigint(20) unsigned NOT NULL,
		message text NOT NULL,
		status varchar(12) NOT NULL DEFAULT 'pending',
		created_at datetime NOT NULL,
		PRIMARY KEY  (id),
		KEY trainer_id (trainer_id)
	) $c;" );
	dbDelta( 'CREATE TABLE ' . th_table( 'wearable_days' ) . " (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		user_id bigint(20) unsigned NOT NULL,
		day date NOT NULL,
		source varchar(20) NOT NULL,
		steps int(10) unsigned NULL,
		active_kj int(10) unsigned NULL,
		resting_hr decimal(5,1) NULL,
		sleep_h decimal(4,1) NULL,
		PRIMARY KEY  (id),
		UNIQUE KEY user_day_src (user_id,day,source)
	) $c;" );
}
add_action( 'th_installed', 'th_install_batch4', 40 );

/* ================= helpers ================= */

function th_json_body( WP_REST_Request $q ) {
	$p = $q->get_json_params();
	return is_array( $p ) ? $p : $q->get_params();
}
function th_short( $s, $n = 40 ) {
	return '“' . mb_substr( $s, 0, $n ) . ( mb_strlen( $s ) > $n ? '…”' : '”' );
}

/* ---------- feed ---------- */

function th_can_see_post( $p, $me ) {
	$author = (int) $p->user_id;
	if ( (int) $p->deleted || th_blocked( $me, $author ) ) {
		return false;
	}
	return $author === $me || 'admin' === th_user_role( $me ) || 'everyone' === $p->audience || th_is_buddy( $me, $author ) || in_array( $me, array_map( 'intval', th_get_clients_of( $author ) ), true );
}
function th_post_out( $p, $me ) {
	global $wpdb;
	$workout = null;
	if ( $p->session_id ) {
		$s = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'sessions' ) . ' WHERE id = %d', $p->session_id ) );
		if ( $s ) {
			$agg     = $wpdb->get_row( $wpdb->prepare( 'SELECT COUNT(*) n, SUM(reps * weight_kg) v FROM ' . th_table( 'sets' ) . ' WHERE session_id = %d', $s->id ) );
			$workout = array( 'title' => $s->workout_id ? get_the_title( $s->workout_id ) : 'Workout', 'sets' => (int) $agg->n, 'volume' => (int) round( (float) $agg->v ), 'date' => substr( $s->started_at, 0, 10 ) );
		}
	}
	$likes    = $wpdb->get_col( $wpdb->prepare( 'SELECT user_id FROM ' . th_table( 'feed_likes' ) . ' WHERE post_id = %d', $p->id ) );
	$comments = array();
	foreach ( $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'feed_comments' ) . ' WHERE post_id = %d AND deleted = 0 ORDER BY created_at, id', $p->id ) ) as $c ) {
		if ( th_blocked( $me, (int) $c->user_id ) ) {
			continue;
		}
		$comments[] = array( 'id' => (int) $c->id, 'user' => (int) $c->user_id, 'name' => get_the_author_meta( 'display_name', $c->user_id ), 'body' => $c->body, 'created' => th_dt_out( $c->created_at ), 'mine' => (int) $c->user_id === $me );
	}
	return array(
		'id'       => (int) $p->id,
		'user'     => (int) $p->user_id,
		'name'     => get_the_author_meta( 'display_name', $p->user_id ),
		'role'     => th_user_role( $p->user_id ),
		'photo'    => th_photo_url( (int) $p->user_id ),
		'body'     => $p->body,
		'audience' => $p->audience,
		'created'  => th_dt_out( $p->created_at ),
		'likes'    => count( $likes ),
		'liked'    => in_array( (string) $me, $likes, true ),
		'mine'     => (int) $p->user_id === $me,
		'workout'  => $workout,
		'comments' => $comments,
	);
}
function th_visible_post( $id, $me ) {
	global $wpdb;
	$p = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'feed_posts' ) . ' WHERE id = %d', $id ) );
	return $p && th_can_see_post( $p, $me ) ? $p : null;
}
function th_slow_down( $table, $me, $max ) {
	global $wpdb;
	$n = (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM ' . th_table( $table ) . ' WHERE user_id = %d AND created_at >= %s', $me, gmdate( 'Y-m-d H:i:s', current_time( 'timestamp' ) - 10 * MINUTE_IN_SECONDS ) ) );
	return $n >= $max;
}

/* ---------- programs ---------- */

function th_program_out( $p, $me ) {
	global $wpdb;
	$ws    = array_map( 'intval', (array) json_decode( $p->workouts, true ) );
	$sales = $wpdb->get_results( $wpdb->prepare( 'SELECT user_id, amount FROM ' . th_table( 'purchases' ) . ' WHERE program_id = %d', $p->id ) );
	$mine  = (int) $p->trainer_id === $me;
	$out   = array(
		'id'             => (int) $p->id,
		'trainer'        => (int) $p->trainer_id,
		'trainer_name'   => get_the_author_meta( 'display_name', $p->trainer_id ),
		'title'          => $p->title,
		'description'    => $p->description,
		'price'          => (float) $p->price,
		'weeks'          => (int) $p->weeks,
		'workouts'       => $ws,
		'workout_titles' => array_values( array_filter( array_map( function ( $w ) { $post = get_post( $w ); return $post && 'th_workout' === $post->post_type && 'trash' !== $post->post_status ? $post->post_title : null; }, $ws ) ) ),
		'status'         => $p->status,
		'created'        => substr( $p->created_at, 0, 10 ),
		'owned'          => (bool) array_filter( $sales, function ( $s ) use ( $me ) { return (int) $s->user_id === $me; } ),
		'mine'           => $mine,
	);
	if ( $mine ) {
		$out['sales']   = count( $sales );
		$out['revenue'] = round( array_sum( array_map( function ( $s ) { return (float) $s->amount; }, $sales ) ), 2 );
	}
	return apply_filters( 'th_program_out', $out, $p );
}
function th_program( $id ) {
	global $wpdb;
	return $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'programs' ) . ' WHERE id = %d', $id ) );
}
/** Program sales only need a Stripe secret key (no subscription price). */
function th_program_pay_mode() {
	$s = th_billing_settings();
	return empty( $s['stripe_secret'] ) ? 'stub' : ( 0 === strpos( $s['stripe_secret'], 'sk_live_' ) ? 'live' : 'test' );
}
function th_record_purchase( $program_id, $user_id, $amount, $ref ) {
	global $wpdb;
	if ( $wpdb->get_var( $wpdb->prepare( 'SELECT id FROM ' . th_table( 'purchases' ) . ' WHERE ref = %s OR (program_id = %d AND user_id = %d)', $ref, $program_id, $user_id ) ) ) {
		return false;
	}
	$wpdb->insert( th_table( 'purchases' ), array( 'program_id' => $program_id, 'user_id' => $user_id, 'amount' => $amount, 'ref' => $ref, 'created_at' => current_time( 'mysql' ) ) );
	do_action( 'th_program_purchased', (int) $wpdb->insert_id, $program_id, $user_id );
	return true;
}
/** Buyers can open the workouts in programs they own. */
add_filter(
	'th_extra_workouts',
	function ( $ids, $uid ) {
		global $wpdb;
		$rows = $wpdb->get_col( $wpdb->prepare( 'SELECT p.workouts FROM ' . th_table( 'purchases' ) . ' b JOIN ' . th_table( 'programs' ) . ' p ON p.id = b.program_id WHERE b.user_id = %d', $uid ) );
		foreach ( $rows as $w ) {
			$ids = array_merge( $ids, array_map( 'intval', (array) json_decode( $w, true ) ) );
		}
		return array_values( array_unique( $ids ) );
	},
	10,
	2
);
/** Stripe Checkout finished: record the purchase. */
add_action(
	'th_stripe_event',
	function ( $event ) {
		if ( 'checkout.session.completed' !== ( $event['type'] ?? '' ) ) {
			return;
		}
		$s = $event['data']['object'] ?? array();
		$m = $s['metadata'] ?? array();
		if ( 'program' !== ( $m['th_kind'] ?? '' ) || 'paid' !== ( $s['payment_status'] ?? '' ) ) {
			return;
		}
		th_record_purchase( (int) $m['th_program'], (int) $m['th_user'], round( ( (int) $s['amount_total'] ) / 100, 2 ), (string) $s['id'] );
	}
);

/* ---------- marketplace ---------- */

function th_listing( $tid ) {
	$l = get_user_meta( $tid, 'th_market', true );
	return wp_parse_args( is_array( $l ) ? $l : array(), array( 'listed' => false, 'headline' => '', 'specialties' => array(), 'location' => '', 'online' => false, 'price_note' => '' ) );
}
function th_trainer_card( $tid, $me ) {
	global $wpdb;
	$progs = $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'programs' ) . " WHERE trainer_id = %d AND status = 'published' ORDER BY created_at DESC", $tid ) );
	return array_merge(
		array( 'id' => (int) $tid, 'name' => get_the_author_meta( 'display_name', $tid ), 'bio' => (string) get_user_meta( $tid, 'th_bio', true ) ),
		th_listing( $tid ),
		array(
			'clients'  => count( th_get_clients_of( $tid ) ),
			'programs' => array_map( function ( $p ) use ( $me ) { return th_program_out( $p, $me ); }, $progs ),
		)
	);
}

/* ---------- wearables ---------- */

function th_devices( $uid ) {
	$d = get_user_meta( $uid, 'th_devices', true );
	return is_array( $d ) ? $d : array();
}
function th_wearable_days( $uid, $n ) {
	global $wpdb;
	$rows = $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'wearable_days' ) . ' WHERE user_id = %d AND day >= %s ORDER BY day, steps DESC', $uid, th_add_days( th_today(), -$n + 1 ) ) );
	$out  = array();
	foreach ( $rows as $r ) { // one row per day: the source with the most steps wins
		if ( isset( $out[ $r->day ] ) ) {
			continue;
		}
		$out[ $r->day ] = array( 'date' => $r->day, 'source' => $r->source, 'steps' => null === $r->steps ? null : (int) $r->steps, 'active_kj' => null === $r->active_kj ? null : (int) $r->active_kj, 'resting_hr' => null === $r->resting_hr ? null : (float) $r->resting_hr, 'sleep_h' => null === $r->sleep_h ? null : (float) $r->sleep_h );
	}
	return array_values( $out );
}

/* ================= REST ================= */

add_action( 'rest_api_init', 'th_register_batch4_routes' );

function th_register_batch4_routes() {
	$feed = th_mod_perm( 'social_feed' );
	$prog = th_mod_perm( 'sell_programs' );
	$mkt  = th_mod_perm( 'marketplace' );
	$wear = th_mod_perm( 'wearables' );
	$r    = function ( $path, $method, $cb, $perm ) {
		register_rest_route( TH_NS, $path, array( 'methods' => $method, 'callback' => $cb, 'permission_callback' => $perm ) );
	};
	$r( '/feed', 'GET', 'th_rest_feed', $feed );
	$r( '/feed', 'POST', 'th_rest_create_post', $feed );
	$r( '/feed/(?P<id>\d+)', 'DELETE', 'th_rest_delete_post', $feed );
	$r( '/feed/(?P<id>\d+)/like', 'POST', 'th_rest_like_post', $feed );
	$r( '/feed/(?P<id>\d+)/comments', 'POST', 'th_rest_comment_post', $feed );
	$r( '/feed/comments/(?P<id>\d+)', 'DELETE', 'th_rest_delete_comment', $feed );
	$r( '/programs', 'GET', 'th_rest_programs', $prog );
	$r( '/programs', 'POST', 'th_rest_save_program', $prog );
	$r( '/programs/sales', 'GET', 'th_rest_program_sales', $prog );
	$r( '/programs/(?P<id>\d+)/status', 'POST', 'th_rest_program_status', $prog );
	$r( '/programs/(?P<id>\d+)/buy', 'POST', 'th_rest_buy_program', $prog );
	$r( '/marketplace', 'GET', 'th_rest_market', $mkt );
	$r( '/marketplace/listing', 'GET', 'th_rest_my_listing', $mkt );
	$r( '/marketplace/listing', 'PUT', 'th_rest_save_listing', $mkt );
	$r( '/marketplace/requests', 'GET', 'th_rest_leads', $mkt );
	$r( '/marketplace/requests/(?P<id>\d+)', 'POST', 'th_rest_answer_lead', $mkt );
	$r( '/marketplace/(?P<id>\d+)', 'GET', 'th_rest_market_trainer', $mkt );
	$r( '/marketplace/(?P<id>\d+)/request', 'POST', 'th_rest_request_coaching', $mkt );
	$r( '/wearables', 'GET', 'th_rest_activity', $wear );
	$r( '/wearables/sync', 'POST', 'th_rest_wearable_sync', $wear );
	$r( '/wearables/devices/(?P<src>[a-z_]+)', 'DELETE', 'th_rest_disconnect_device', $wear );
}

/* ---------- feed ---------- */

function th_rest_feed( WP_REST_Request $q ) {
	global $wpdb;
	$me      = get_current_user_id();
	$buddies = 'buddies' === $q['scope'];
	$out     = array();
	foreach ( $wpdb->get_results( 'SELECT * FROM ' . th_table( 'feed_posts' ) . ' WHERE deleted = 0 ORDER BY created_at DESC, id DESC LIMIT 300' ) as $p ) {
		if ( ! th_can_see_post( $p, $me ) || ( $buddies && (int) $p->user_id !== $me && ! th_is_buddy( $me, (int) $p->user_id ) ) ) {
			continue;
		}
		$out[] = th_post_out( $p, $me );
		if ( count( $out ) >= 50 ) {
			break;
		}
	}
	return $out;
}
function th_rest_create_post( WP_REST_Request $q ) {
	global $wpdb;
	$me   = get_current_user_id();
	$d    = th_json_body( $q );
	$body = trim( sanitize_textarea_field( (string) ( $d['body'] ?? '' ) ) );
	if ( ! $body ) {
		return th_err( 'th_post', 'Write something first.', 400 );
	}
	if ( mb_strlen( $body ) > 2000 ) {
		return th_err( 'th_post', 'Keep posts under 2,000 characters.', 400 );
	}
	if ( th_slow_down( 'feed_posts', $me, 10 ) ) {
		return th_err( 'th_slow_down', 'Slow down a little. Try again in a few minutes.', 429 );
	}
	$sid = null;
	if ( ! empty( $d['attach'] ) ) {
		$sid = $wpdb->get_var( $wpdb->prepare( 'SELECT id FROM ' . th_table( 'sessions' ) . ' WHERE user_id = %d ORDER BY started_at DESC, id DESC LIMIT 1', $me ) );
	}
	$wpdb->insert( th_table( 'feed_posts' ), array( 'user_id' => $me, 'body' => $body, 'audience' => 'buddies' === ( $d['audience'] ?? '' ) ? 'buddies' : 'everyone', 'session_id' => $sid ? (int) $sid : null, 'created_at' => current_time( 'mysql' ) ) );
	do_action( 'th_post_created', (int) $wpdb->insert_id, $me );
	return new WP_REST_Response( array( 'id' => (int) $wpdb->insert_id ), 201 );
}
function th_rest_like_post( WP_REST_Request $q ) {
	global $wpdb;
	$me = get_current_user_id();
	$p  = th_visible_post( (int) $q['id'], $me );
	if ( ! $p ) {
		return th_err( 'th_not_found', 'Post not found.', 404 );
	}
	$t = th_table( 'feed_likes' );
	if ( $wpdb->get_var( $wpdb->prepare( "SELECT 1 FROM $t WHERE post_id = %d AND user_id = %d", $p->id, $me ) ) ) {
		$wpdb->delete( $t, array( 'post_id' => $p->id, 'user_id' => $me ) );
		return array( 'liked' => false );
	}
	$wpdb->insert( $t, array( 'post_id' => $p->id, 'user_id' => $me ) );
	return array( 'liked' => true );
}
function th_rest_comment_post( WP_REST_Request $q ) {
	global $wpdb;
	$me = get_current_user_id();
	$p  = th_visible_post( (int) $q['id'], $me );
	if ( ! $p ) {
		return th_err( 'th_not_found', 'Post not found.', 404 );
	}
	$body = trim( sanitize_textarea_field( (string) $q['body'] ) );
	if ( ! $body ) {
		return th_err( 'th_comment', 'Write a comment.', 400 );
	}
	if ( th_slow_down( 'feed_comments', $me, 30 ) ) {
		return th_err( 'th_slow_down', 'Slow down a little. Try again in a few minutes.', 429 );
	}
	$wpdb->insert( th_table( 'feed_comments' ), array( 'post_id' => $p->id, 'user_id' => $me, 'body' => mb_substr( $body, 0, 1000 ), 'created_at' => current_time( 'mysql' ) ) );
	return new WP_REST_Response( array( 'id' => (int) $wpdb->insert_id ), 201 );
}
function th_rest_delete_post( WP_REST_Request $q ) {
	global $wpdb;
	$me = get_current_user_id();
	$p  = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'feed_posts' ) . ' WHERE id = %d AND deleted = 0', (int) $q['id'] ) );
	if ( ! $p || ( (int) $p->user_id !== $me && 'admin' !== th_user_role( $me ) ) ) {
		return th_err( 'th_forbidden', 'You cannot delete this post.', 403 );
	}
	$wpdb->update( th_table( 'feed_posts' ), array( 'deleted' => 1 ), array( 'id' => $p->id ) );
	return array( 'deleted' => true );
}
function th_rest_delete_comment( WP_REST_Request $q ) {
	global $wpdb;
	$me = get_current_user_id();
	$c  = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'feed_comments' ) . ' WHERE id = %d AND deleted = 0', (int) $q['id'] ) );
	if ( ! $c || ( (int) $c->user_id !== $me && 'admin' !== th_user_role( $me ) ) ) {
		return th_err( 'th_forbidden', 'You cannot delete this comment.', 403 );
	}
	$wpdb->update( th_table( 'feed_comments' ), array( 'deleted' => 1 ), array( 'id' => $c->id ) );
	return array( 'deleted' => true );
}

/* ---------- programs ---------- */

function th_rest_programs() {
	global $wpdb;
	$me   = get_current_user_id();
	$rows = 'trainer' === th_user_role( $me )
		? $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'programs' ) . ' WHERE trainer_id = %d ORDER BY created_at DESC, id DESC', $me ) )
		: $wpdb->get_results( 'SELECT * FROM ' . th_table( 'programs' ) . " WHERE status = 'published' ORDER BY created_at DESC, id DESC" );
	return array_map( function ( $p ) use ( $me ) { return th_program_out( $p, $me ); }, $rows );
}
function th_rest_save_program( WP_REST_Request $q ) {
	global $wpdb;
	$me = get_current_user_id();
	if ( 'trainer' !== th_user_role( $me ) ) {
		return th_err( 'th_forbidden', 'Only trainers can sell programs.', 403 );
	}
	$d     = th_json_body( $q );
	$title = sanitize_text_field( (string) ( $d['title'] ?? '' ) );
	if ( ! $title ) {
		return th_err( 'th_program', 'Name the program.', 400 );
	}
	$price = ! empty( $d['free'] ) ? 0.0 : round( (float) ( $d['price'] ?? 0 ), 2 );
	if ( 0.0 !== $price && ( $price < 5 || $price > 999 ) ) { // 0 = free program
		return th_err( 'th_program', 'Price it between A$5 and A$999, or make it free.', 400 );
	}
	$plan = null;
	if ( isset( $d['days'] ) && function_exists( 'th_program_days_validate' ) ) { // day-by-day builder (features6.php)
		$plan = th_program_days_validate( $me, $d['days'] );
		if ( is_wp_error( $plan ) ) {
			return $plan;
		}
		$d['weeks'] = max( (int) ceil( count( $plan ) / 7 ), max( 1, min( 12, (int) ( $d['weeks'] ?? 4 ) ) ) );
	}
	$ws = $plan ? array( 0 ) : array_values( array_filter( array_map( 'intval', (array) ( $d['workouts'] ?? array() ) ), function ( $w ) use ( $me ) { $p = get_post( $w ); return $p && 'th_workout' === $p->post_type && (int) $p->post_author === $me && 'trash' !== $p->post_status; } ) );
	if ( ! $ws ) {
		return th_err( 'th_program', 'Add at least one of your workouts.', 400 );
	}
	$row = array( 'title' => mb_substr( $title, 0, 80 ), 'description' => mb_substr( sanitize_textarea_field( (string) ( $d['description'] ?? '' ) ), 0, 2000 ), 'price' => $price, 'weeks' => max( 1, min( 52, (int) ( $d['weeks'] ?? 4 ) ) ), 'workouts' => wp_json_encode( $ws ) );
	if ( isset( $d['increment_kg'] ) ) { // automatic weekly weight increase: 0 (off), 5 or 10 kg
		$row['increment_kg'] = in_array( (float) $d['increment_kg'], array( 0.0, 5.0, 10.0 ), true ) ? (float) $d['increment_kg'] : 0;
	}
	$p   = ! empty( $d['id'] ) ? th_program( (int) $d['id'] ) : null;
	if ( $p && (int) $p->trainer_id === $me ) {
		if ( ! empty( $d['publish'] ) ) {
			$row['status'] = 'published';
		}
		$wpdb->update( th_table( 'programs' ), $row, array( 'id' => $p->id ) );
		$id = (int) $p->id;
	} else {
		$wpdb->insert( th_table( 'programs' ), array_merge( $row, array( 'trainer_id' => $me, 'status' => empty( $d['publish'] ) ? 'draft' : 'published', 'created_at' => current_time( 'mysql' ) ) ) );
		$id = (int) $wpdb->insert_id;
	}
	if ( $plan ) {
		th_program_days_apply( $id, $me, $plan );
	}
	return th_program_out( th_program( $id ), $me );
}
function th_rest_program_status( WP_REST_Request $q ) {
	global $wpdb;
	$me = get_current_user_id();
	$p  = th_program( (int) $q['id'] );
	if ( ! $p || (int) $p->trainer_id !== $me ) {
		return th_err( 'th_not_found', 'Program not found.', 404 );
	}
	$wpdb->update( th_table( 'programs' ), array( 'status' => 'published' === $q['status'] ? 'published' : 'draft' ), array( 'id' => $p->id ) );
	return array( 'saved' => true );
}
function th_rest_buy_program( WP_REST_Request $q ) {
	$me = get_current_user_id();
	if ( ! in_array( th_user_role( $me ), array( 'client', 'solo' ), true ) ) {
		return th_err( 'th_forbidden', 'Only members can buy programs.', 403 );
	}
	$p = th_program( (int) $q['id'] );
	if ( ! $p || 'published' !== $p->status ) {
		return th_err( 'th_not_found', 'Program not found.', 404 );
	}
	if ( th_program_out( $p, $me )['owned'] ) {
		return th_err( 'th_owned', 'You already own this program.', 409 );
	}
	$return = esc_url_raw( (string) $q['return_url'] );
	if ( ! $return || wp_parse_url( $return, PHP_URL_HOST ) !== wp_parse_url( home_url(), PHP_URL_HOST ) ) {
		$return = home_url( '/hub/' );
	}
	if ( (float) $p->price <= 0 ) { // free program: no checkout, just add it to the member's programs
		th_record_purchase( (int) $p->id, $me, 0.0, 'free-' . $p->id . '-' . $me );
		return array( 'mode' => 'free', 'url' => $return );
	}
	if ( 'stub' === th_program_pay_mode() ) { // no Stripe keys yet: record the sale so the flow can be tested end to end
		th_record_purchase( (int) $p->id, $me, (float) $p->price, 'stub-' . wp_generate_password( 12, false ) );
		return array( 'mode' => 'stub', 'url' => $return );
	}
	$s   = th_billing_settings();
	$res = th_stripe_request(
		'POST',
		'checkout/sessions',
		array(
			'mode'                                         => 'payment',
			'line_items[0][quantity]'                      => 1,
			'line_items[0][price_data][currency]'          => strtolower( $s['currency'] ),
			'line_items[0][price_data][unit_amount]'       => (int) round( $p->price * 100 ),
			'line_items[0][price_data][product_data][name]' => $p->title,
			'metadata[th_kind]'                            => 'program',
			'metadata[th_program]'                         => (int) $p->id,
			'metadata[th_user]'                            => $me,
			'client_reference_id'                          => (string) $me,
			'success_url'                                  => add_query_arg( 'th_bought', (int) $p->id, $return ),
			'cancel_url'                                   => $return,
		)
	);
	return is_wp_error( $res ) ? $res : array( 'mode' => th_program_pay_mode(), 'url' => $res['url'] );
}
function th_rest_program_sales() {
	global $wpdb;
	$me = get_current_user_id();
	if ( 'trainer' !== th_user_role( $me ) ) {
		return th_err( 'th_forbidden', 'Only trainers sell programs.', 403 );
	}
	$rows = $wpdb->get_results( $wpdb->prepare( 'SELECT b.*, p.title FROM ' . th_table( 'purchases' ) . ' b JOIN ' . th_table( 'programs' ) . ' p ON p.id = b.program_id WHERE p.trainer_id = %d ORDER BY b.created_at DESC LIMIT 500', $me ) );
	return array_map( function ( $b ) { return array( 'id' => (int) $b->id, 'program' => (int) $b->program_id, 'user' => (int) $b->user_id, 'buyer' => get_the_author_meta( 'display_name', $b->user_id ), 'title' => $b->title, 'amount' => (float) $b->amount, 'created' => substr( $b->created_at, 0, 10 ) ); }, $rows );
}

/* ---------- marketplace ---------- */

function th_rest_market( WP_REST_Request $q ) {
	$me  = get_current_user_id();
	$s   = mb_strtolower( trim( (string) $q['q'] ) );
	$out = array();
	foreach ( get_users( array( 'role' => 'th_trainer', 'fields' => 'ID', 'number' => 500 ) ) as $tid ) {
		if ( 'active' !== th_user_status( (int) $tid ) || ! th_listing( $tid )['listed'] ) {
			continue;
		}
		$t = th_trainer_card( (int) $tid, $me );
		if ( $s && false === mb_strpos( mb_strtolower( implode( ' ', array_merge( array( $t['name'], $t['headline'], $t['location'] ), $t['specialties'] ) ) ), $s ) ) {
			continue;
		}
		$out[] = $t;
	}
	return $out;
}
function th_rest_market_trainer( WP_REST_Request $q ) {
	global $wpdb;
	$me  = get_current_user_id();
	$tid = (int) $q['id'];
	if ( 'trainer' !== th_user_role( $tid ) || 'active' !== th_user_status( $tid ) || ! th_listing( $tid )['listed'] ) {
		return th_err( 'th_not_found', 'Trainer not found.', 404 );
	}
	$t              = th_trainer_card( $tid, $me );
	$t['requested'] = (bool) $wpdb->get_var( $wpdb->prepare( 'SELECT id FROM ' . th_table( 'leads' ) . " WHERE trainer_id = %d AND user_id = %d AND status = 'pending'", $tid, $me ) );
	$t['coached']   = in_array( $tid, array_map( 'intval', th_get_trainers_of( $me ) ), true );
	return $t;
}
function th_rest_request_coaching( WP_REST_Request $q ) {
	global $wpdb;
	$me  = get_current_user_id();
	$tid = (int) $q['id'];
	if ( ! in_array( th_user_role( $me ), array( 'client', 'solo' ), true ) ) {
		return th_err( 'th_forbidden', 'Only members can request coaching.', 403 );
	}
	if ( 'trainer' !== th_user_role( $tid ) || ! th_listing( $tid )['listed'] ) {
		return th_err( 'th_not_found', 'Trainer not found.', 404 );
	}
	if ( in_array( $tid, array_map( 'intval', th_get_trainers_of( $me ) ), true ) ) {
		return th_err( 'th_already', 'They already coach you.', 409 );
	}
	if ( $wpdb->get_var( $wpdb->prepare( 'SELECT id FROM ' . th_table( 'leads' ) . " WHERE trainer_id = %d AND user_id = %d AND status = 'pending'", $tid, $me ) ) ) {
		return th_err( 'th_already', 'You already asked. They will reply soon.', 409 );
	}
	$msg = trim( sanitize_textarea_field( (string) $q['message'] ) );
	if ( ! $msg ) {
		return th_err( 'th_lead', 'Tell them a little about your goals.', 400 );
	}
	$wpdb->insert( th_table( 'leads' ), array( 'trainer_id' => $tid, 'user_id' => $me, 'message' => mb_substr( $msg, 0, 1000 ), 'created_at' => current_time( 'mysql' ) ) );
	do_action( 'th_lead_created', (int) $wpdb->insert_id, $tid, $me );
	return new WP_REST_Response( array( 'sent' => true ), 201 );
}
function th_rest_my_listing() {
	$me = get_current_user_id();
	return 'trainer' === th_user_role( $me ) ? th_listing( $me ) : th_err( 'th_forbidden', 'Only trainers have a listing.', 403 );
}
function th_rest_save_listing( WP_REST_Request $q ) {
	$me = get_current_user_id();
	if ( 'trainer' !== th_user_role( $me ) ) {
		return th_err( 'th_forbidden', 'Only trainers have a listing.', 403 );
	}
	$d = th_json_body( $q );
	$l = array(
		'listed'      => ! empty( $d['listed'] ),
		'headline'    => mb_substr( sanitize_text_field( (string) ( $d['headline'] ?? '' ) ), 0, 80 ),
		'specialties' => array_values( array_intersect( (array) ( $d['specialties'] ?? array() ), TH_SPECIALTIES ) ),
		'location'    => mb_substr( sanitize_text_field( (string) ( $d['location'] ?? '' ) ), 0, 80 ),
		'online'      => ! empty( $d['online'] ),
		'price_note'  => mb_substr( sanitize_text_field( (string) ( $d['price_note'] ?? '' ) ), 0, 120 ),
	);
	update_user_meta( $me, 'th_market', $l );
	return $l;
}
function th_rest_leads() {
	global $wpdb;
	$me = get_current_user_id();
	if ( 'trainer' !== th_user_role( $me ) ) {
		return th_err( 'th_forbidden', 'Only trainers get coaching requests.', 403 );
	}
	$rows = $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'leads' ) . " WHERE trainer_id = %d ORDER BY status = 'pending' DESC, created_at DESC LIMIT 200", $me ) );
	return array_map( function ( $l ) { return array( 'id' => (int) $l->id, 'user' => (int) $l->user_id, 'name' => get_the_author_meta( 'display_name', $l->user_id ), 'role' => th_user_role( $l->user_id ), 'message' => $l->message, 'status' => $l->status, 'created' => substr( $l->created_at, 0, 10 ) ); }, $rows );
}
function th_rest_answer_lead( WP_REST_Request $q ) {
	global $wpdb;
	$me = get_current_user_id();
	$l  = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'leads' ) . " WHERE id = %d AND trainer_id = %d AND status = 'pending'", (int) $q['id'], $me ) );
	if ( ! $l ) {
		return th_err( 'th_not_found', 'Request not found.', 404 );
	}
	if ( $q['accept'] ) {
		$ok = th_link( $me, (int) $l->user_id );
		if ( is_wp_error( $ok ) ) {
			return $ok;
		}
	}
	$wpdb->update( th_table( 'leads' ), array( 'status' => $q['accept'] ? 'accepted' : 'declined' ), array( 'id' => $l->id ) );
	return array( 'saved' => true );
}

/* ---------- wearables ---------- */

function th_rest_activity( WP_REST_Request $q ) {
	$uid = th_target_user( $q );
	if ( is_wp_error( $uid ) ) {
		return $uid;
	}
	$n     = max( 1, min( 365, (int) ( $q['days'] ? $q['days'] : 30 ) ) );
	$d     = th_wearable_days( $uid, max( $n, 14 ) );
	$avg   = function ( $rows, $k ) {
		$v = array_filter( array_column( $rows, $k ), function ( $x ) { return null !== $x; } );
		return $v ? array_sum( $v ) / count( $v ) : null;
	};
	$last7 = array_slice( $d, -7 );
	$prev7 = array_slice( $d, -14, 7 );
	$today = null;
	foreach ( $d as $row ) {
		if ( th_today() === $row['date'] ) {
			$today = $row;
		}
	}
	$devices = array();
	foreach ( th_devices( $uid ) as $src => $x ) {
		$devices[] = array( 'source' => $src, 'name' => TH_DEVICES[ $src ] ?? $src, 'connected' => $x['connected'], 'last_sync' => $x['last_sync'] );
	}
	usort( $devices, function ( $a, $b ) { return strcmp( $b['last_sync'], $a['last_sync'] ); } );
	return array(
		'devices'         => $devices,
		'days'            => array_slice( $d, -$n ),
		'today'           => $today,
		'avg_steps_7'     => $avg( $last7, 'steps' ),
		'avg_sleep_7'     => $avg( $last7, 'sleep_h' ),
		'resting_hr'      => $avg( $last7, 'resting_hr' ),
		'resting_hr_prev' => $avg( $prev7, 'resting_hr' ),
	);
}
/**
 * Called by the phone app after reading Apple Health / Health Connect, or by a Garmin/Fitbit webhook bridge.
 * Body: { source, days: [ { date, steps, active_kj, resting_hr, sleep_h } ] }. Re-sending a day overwrites it.
 */
function th_rest_wearable_sync( WP_REST_Request $q ) {
	global $wpdb;
	$me  = get_current_user_id();
	$d   = th_json_body( $q );
	$src = (string) ( $d['source'] ?? '' );
	if ( ! isset( TH_DEVICES[ $src ] ) ) {
		return th_err( 'th_device', 'Unknown device.', 400 );
	}
	$num = function ( $v, $max ) {
		return is_numeric( $v ) && $v >= 0 && $v <= $max ? $v : null;
	};
	$n = 0;
	foreach ( array_slice( (array) ( $d['days'] ?? array() ), 0, 400 ) as $row ) {
		$day = (string) ( $row['date'] ?? '' );
		if ( ! preg_match( '/^\d{4}-\d{2}-\d{2}$/', $day ) || $day > th_today() ) {
			continue;
		}
		$vals = array( 'steps' => $num( $row['steps'] ?? null, 200000 ), 'active_kj' => $num( $row['active_kj'] ?? null, 100000 ), 'resting_hr' => $num( $row['resting_hr'] ?? null, 250 ), 'sleep_h' => $num( $row['sleep_h'] ?? null, 24 ) );
		$id   = $wpdb->get_var( $wpdb->prepare( 'SELECT id FROM ' . th_table( 'wearable_days' ) . ' WHERE user_id = %d AND day = %s AND source = %s', $me, $day, $src ) );
		if ( $id ) {
			$wpdb->update( th_table( 'wearable_days' ), $vals, array( 'id' => $id ) );
		} else {
			$wpdb->insert( th_table( 'wearable_days' ), array_merge( array( 'user_id' => $me, 'day' => $day, 'source' => $src ), $vals ) );
		}
		++$n;
	}
	$dev         = th_devices( $me );
	$dev[ $src ] = array( 'connected' => $dev[ $src ]['connected'] ?? th_today(), 'last_sync' => th_now() );
	update_user_meta( $me, 'th_devices', $dev );
	return array( 'synced' => $n );
}
function th_rest_disconnect_device( WP_REST_Request $q ) {
	$me  = get_current_user_id();
	$dev = th_devices( $me );
	unset( $dev[ (string) $q['src'] ] );
	update_user_meta( $me, 'th_devices', $dev );
	return array( 'disconnected' => true ); // synced history stays; the user can ask an admin to erase it
}

/* ---------- reports on posts ---------- */

add_filter( 'th_report_types', function ( $t ) { return array_merge( $t, array( 'post' ) ); } );
add_filter(
	'th_report_target_name',
	function ( $name, $type, $id ) {
		global $wpdb;
		if ( 'post' !== $type ) {
			return $name;
		}
		$b = $wpdb->get_var( $wpdb->prepare( 'SELECT body FROM ' . th_table( 'feed_posts' ) . ' WHERE id = %d AND deleted = 0', $id ) );
		return $b ? th_short( $b ) : 'Deleted post';
	},
	10,
	3
);
add_action(
	'th_report_actioned',
	function ( $rep, $action ) {
		global $wpdb;
		if ( 'remove' === $action && 'post' === $rep->type ) {
			$wpdb->update( th_table( 'feed_posts' ), array( 'deleted' => 1 ), array( 'id' => (int) $rep->target_id ) );
		}
	},
	10,
	2
);

/* ================= demo data ================= */

add_action( 'th_demo_seeded', 'th_demo_seed_batch4', 40 );

function th_demo_seed_batch4( $u ) {
	global $wpdb;
	th_install_batch4();
	// The demo shows everything; on a real site the feed and marketplace start switched off.
	$mods                = get_option( 'th_modules', array() );
	$mods['social_feed'] = true;
	$mods['marketplace'] = true;
	update_option( 'th_modules', $mods );

	$at   = function ( $d, $hm ) {
		return th_add_days( th_today(), $d ) . ' ' . $hm . ':00';
	};
	$last = function ( $uid ) use ( $wpdb ) {
		return $wpdb->get_var( $wpdb->prepare( 'SELECT id FROM ' . th_table( 'sessions' ) . ' WHERE user_id = %d ORDER BY started_at DESC, id DESC LIMIT 1', $uid ) );
	};
	$post = function ( $user, $d, $hm, $body, $likes = array(), $extra = array() ) use ( $wpdb, $at ) {
		$wpdb->insert( th_table( 'feed_posts' ), array_merge( array( 'user_id' => $user, 'body' => $body, 'audience' => 'everyone', 'created_at' => $at( $d, $hm ) ), $extra ) );
		$id = (int) $wpdb->insert_id;
		foreach ( $likes as $l ) {
			$wpdb->insert( th_table( 'feed_likes' ), array( 'post_id' => $id, 'user_id' => $l ) );
		}
		return $id;
	};
	$cm   = function ( $post, $user, $d, $hm, $body ) use ( $wpdb, $at ) {
		$wpdb->insert( th_table( 'feed_comments' ), array( 'post_id' => $post, 'user_id' => $user, 'body' => $body, 'created_at' => $at( $d, $hm ) ) );
	};
	$p1 = $post( $u['mia'], -1, '07:20', 'New squat PB this morning! 60 kg for 5 and it felt solid. Thanks @Sam for the knee cue 🙌', array( $u['sam'], $u['jack'], $u['alex'], $u['ella'] ), array( 'session_id' => $last( $u['mia'] ) ) );
	$cm( $p1, $u['sam'], -1, '08:01', 'Huge! Knees looked great on that last set.' );
	$cm( $p1, $u['alex'], -1, '09:15', 'Nice one Mia 💪' );
	$p2 = $post( $u['sam'], -2, '06:10', 'Coach tip: if your squat stalls, film one set from the side. Nine times out of ten it is depth or bracing, not strength.', array( $u['mia'], $u['jack'], $u['priya'] ) );
	$cm( $p2, $u['priya'], -2, '07:40', 'Filming mine tonight!' );
	$post( $u['alex'], -3, '17:30', 'Week 4 of the summer cut done. Down 2.1 kg and still lifting heavy. Burrito bowls are carrying me.', array( $u['mia'], $u['jack'] ), array( 'session_id' => $last( $u['alex'] ) ) );
	$post( $u['ella'], -4, '06:55', 'Beach run club sunrise was unreal today 🌅 8 km easy.', array( $u['kai'], $u['mia'] ) );
	$post( $u['jack'], -5, '19:05', 'Anyone at Newstead Strength want to train legs on Thursdays?', array( $u['mia'] ), array( 'audience' => 'buddies' ) );
	$spam = $post( $u['fitdeals'], -1, '11:11', 'BEST fat burner on the market, 70% off, DM me now!!!' );
	$wpdb->insert( th_table( 'reports' ), array( 'type' => 'post', 'target_id' => $spam, 'reporter_id' => $u['alex'], 'reason' => 'Spam advertising supplements.', 'status' => 'open', 'created_at' => current_time( 'mysql', true ) ) );

	$wk   = function ( $author ) {
		return get_posts( array( 'post_type' => 'th_workout', 'author' => $author, 'post_status' => 'any', 'fields' => 'ids', 'orderby' => 'ID', 'order' => 'ASC', 'numberposts' => 10 ) );
	};
	$sam  = $wk( $u['sam'] );
	$kai  = $wk( $u['kai'] );
	if ( ! $kai ) { // Kai's interval session, the same one the in-browser demo has
		$items = array();
		foreach ( array( array( 'Assault Bike', 5, '40 s' ), array( 'Kettlebell Swing', 4, '20' ), array( 'Burpee', 4, '10' ) ) as $r ) {
			$ex = th_ex_id( $r[0] );
			if ( $ex ) {
				$items[] = array( 'exercise_id' => $ex, 'sets' => $r[1], 'reps' => $r[2], 'weight_kg' => null, 'rest_sec' => 20, 'superset' => 'A', 'notes' => '' );
			}
		}
		$wid = wp_insert_post( array( 'post_type' => 'th_workout', 'post_status' => 'publish', 'post_title' => 'Hybrid engine', 'post_content' => 'Intervals: 40 s on / 20 s off.', 'post_author' => $u['kai'] ) );
		update_post_meta( $wid, 'th_items', $items );
		update_post_meta( $wid, 'th_is_template', 0 );
		update_post_meta( $wid, 'th_assigned', array( $u['ella'] ) );
		$kai = array( $wid );
	}
	$prog = function ( $trainer, $title, $desc, $price, $weeks, $ws, $status, $d ) use ( $wpdb, $at ) {
		$wpdb->insert( th_table( 'programs' ), array( 'trainer_id' => $trainer, 'title' => $title, 'description' => $desc, 'price' => $price, 'weeks' => $weeks, 'workouts' => wp_json_encode( array_map( 'intval', $ws ) ), 'status' => $status, 'created_at' => $at( $d, '09:00' ) ) );
		return (int) $wpdb->insert_id;
	};
	$a = $prog( $u['sam'], '6-week strength starter', 'Three full sessions a week built around the squat, bench and deadlift. Every set has a target so you always know what to lift. Best for people new to barbells.', 49, 6, array_slice( $sam, 0, 3 ), 'published', -40 );
	$b = $prog( $u['kai'], 'Hybrid engine: 8 weeks', 'Run faster and stay strong. Two interval sessions, one long run and two short lifting days each week.', 39, 8, array_slice( $kai, 0, 1 ), 'published', -20 );
	$prog( $u['sam'], 'Glute and core builder', 'Draft: four weeks of lower body accessories.', 29, 4, array_slice( $sam, 1, 1 ), 'draft', -2 );
	foreach ( array( array( $a, $u['alex'], 49, -12 ), array( $a, $u['noah'], 49, -5 ), array( $b, $u['ella'], 39, -9 ) ) as $i => $s ) {
		$wpdb->insert( th_table( 'purchases' ), array( 'program_id' => $s[0], 'user_id' => $s[1], 'amount' => $s[2], 'ref' => 'demo-' . $i, 'created_at' => $at( $s[3], '12:00' ) ) );
	}

	update_user_meta( $u['sam'], 'th_market', array( 'listed' => true, 'headline' => 'Strength coach for busy people', 'specialties' => array( 'Strength', 'Fat loss', 'Hypertrophy' ), 'location' => 'Brisbane CBD', 'online' => true, 'price_note' => 'From A$70 a session, online plans from A$45 a week' ) );
	update_user_meta( $u['kai'], 'th_market', array( 'listed' => true, 'headline' => 'Run faster, stay strong', 'specialties' => array( 'Running', 'Hybrid', 'Online coaching' ), 'location' => 'Gold Coast', 'online' => true, 'price_note' => 'Online coaching from A$40 a week' ) );
	$wpdb->insert( th_table( 'leads' ), array( 'trainer_id' => $u['sam'], 'user_id' => $u['noah'], 'message' => 'Hi Sam, I train at CBD Performance Gym and want to get stronger for footy pre-season. Do you have Tuesday evenings?', 'status' => 'pending', 'created_at' => $at( -1, '10:00' ) ) );

	update_user_meta( $u['mia'], 'th_devices', array( 'apple_health' => array( 'connected' => th_add_days( th_today(), -40 ), 'last_sync' => substr( $at( 0, '06:31' ), 0, 16 ) ) ) );
	update_user_meta( $u['alex'], 'th_devices', array( 'garmin' => array( 'connected' => th_add_days( th_today(), -90 ), 'last_sync' => substr( $at( 0, '05:58' ), 0, 16 ) ) ) );
	mt_srand( 7 );
	foreach ( array( array( $u['mia'], 8200, 'apple_health', 58 ), array( $u['alex'], 11500, 'garmin', 51 ) ) as $w ) {
		for ( $d = 30; $d >= 0; $d-- ) {
			$date  = th_add_days( th_today(), -$d );
			$steps = 0 === $d ? 3100 : (int) round( $w[1] * ( th_dow( $date ) >= 6 ? 1.2 : 1 ) * ( 0.7 + mt_rand( 0, 60 ) / 100 ) );
			$wpdb->insert( th_table( 'wearable_days' ), array( 'user_id' => $w[0], 'day' => $date, 'source' => $w[2], 'steps' => $steps, 'active_kj' => (int) round( $steps * 0.17 + mt_rand( 200, 900 ) ), 'resting_hr' => $w[3] + mt_rand( 0, 4 ) - ( 58 === $w[3] ? intdiv( 30 - $d, 12 ) : 0 ), 'sleep_h' => 0 === $d ? null : round( 6.2 + mt_rand( 0, 22 ) / 10, 1 ) ) );
		}
	}
	mt_srand();
}

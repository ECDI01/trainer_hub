<?php
/**
 * Front-end admin and moderation API: /wp-json/trainer-hub/v1/admin/...
 * Lets the admin run the platform from the front-end app instead of wp-admin.
 * Also: account status (active / pending / suspended), content reports,
 * and a few endpoints the front-end app needs.
 */

defined( 'ABSPATH' ) || exit;

/* ---------- account status ---------- */

function th_user_status( $user_id ) {
	$s = get_user_meta( $user_id, 'th_status', true );
	return in_array( $s, array( 'pending', 'suspended' ), true ) ? $s : 'active';
}

/** Suspended accounts cannot sign in (password or application password). */
add_filter(
	'authenticate',
	function ( $user ) {
		if ( $user instanceof WP_User && 'suspended' === th_user_status( $user->ID ) ) {
			return new WP_Error( 'th_suspended', 'This account has been suspended.' );
		}
		return $user;
	},
	99
);
add_filter(
	'wp_is_application_passwords_available_for_user',
	function ( $ok, $user ) {
		return $ok && 'suspended' !== th_user_status( $user->ID );
	},
	10,
	2
);

/* ---------- reports ---------- */

function th_create_reports_table() {
	global $wpdb;
	require_once ABSPATH . 'wp-admin/includes/upgrade.php';
	dbDelta( 'CREATE TABLE ' . th_table( 'reports' ) . " (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		type varchar(20) NOT NULL,
		target_id bigint(20) unsigned NOT NULL,
		reporter_id bigint(20) unsigned NOT NULL,
		reason text NOT NULL,
		status varchar(20) NOT NULL DEFAULT 'open',
		created_at datetime NOT NULL,
		resolved_at datetime NULL,
		resolved_by bigint(20) unsigned NULL,
		PRIMARY KEY  (id),
		KEY status (status)
	) {$wpdb->get_charset_collate()};" );
}

function th_report_target_name( $type, $id ) {
	if ( 'user' === $type ) {
		$u = get_userdata( $id );
		return $u ? $u->display_name : 'Deleted user';
	}
	return apply_filters( 'th_report_target_name', get_the_title( $id ) ?: 'Deleted item', $type, $id );
}

/* ---------- helpers ---------- */

function th_admin_user_row( $u ) {
	global $wpdb;
	$role = th_user_role( $u->ID );
	return array(
		'id'       => $u->ID,
		'name'     => $u->display_name,
		'email'    => $u->user_email,
		'role'     => $role,
		'status'   => th_user_status( $u->ID ),
		'created'  => substr( $u->user_registered, 0, 10 ),
		'bio'      => (string) get_user_meta( $u->ID, 'th_bio', true ),
		'trainers' => array_map( function ( $t ) { return get_userdata( $t )->display_name; }, th_get_trainers_of( $u->ID ) ),
		'clients'  => 'trainer' === $role ? count( th_get_clients_of( $u->ID ) ) : null,
		'last'     => $wpdb->get_var( $wpdb->prepare( 'SELECT MAX(started_at) FROM ' . th_table( 'sessions' ) . ' WHERE user_id = %d', $u->ID ) ),
	);
}

function th_exercise_out( $p ) {
	$d                = th_exercise_data( $p );
	$d['status']      = 'publish' === get_post_status( $p ) ? 'approved' : 'pending';
	$d['author_name'] = get_the_author_meta( 'display_name', $d['created_by'] );
	return $d;
}

function th_mask( $s ) {
	return $s ? '••••' . substr( $s, -4 ) : '';
}

/* ---------- routes ---------- */

add_action( 'rest_api_init', 'th_register_admin_routes' );

function th_register_admin_routes() {
	$admin = function () {
		return current_user_can( 'th_manage' ) ? true : th_err( 'th_forbidden', 'Admins only.', 403 );
	};
	$any = th_perm();

	register_rest_route( TH_NS, '/admin/overview', array( 'methods' => 'GET', 'callback' => 'th_rest_admin_overview', 'permission_callback' => $admin ) );
	register_rest_route(
		TH_NS,
		'/admin/modules',
		array(
			array( 'methods' => 'GET', 'callback' => function () { return array( 'switches' => th_module_switches() ); }, 'permission_callback' => $admin ),
			array(
				'methods'             => 'PUT',
				'permission_callback' => $admin,
				'callback'            => function ( WP_REST_Request $r ) {
					$in  = (array) $r['switches'];
					$out = array();
					foreach ( th_modules() as $k => $m ) {
						$out[ $k ] = $m['core'] ? true : ! empty( $in[ $k ] );
					}
					update_option( 'th_modules', $out );
					return array( 'switches' => th_module_switches() );
				},
			),
		)
	);
	register_rest_route(
		TH_NS,
		'/admin/users',
		array(
			array( 'methods' => 'GET', 'callback' => function () { return array_map( 'th_admin_user_row', get_users( array( 'orderby' => 'registered', 'order' => 'DESC' ) ) ); }, 'permission_callback' => $admin ),
			array( 'methods' => 'POST', 'callback' => 'th_rest_admin_create_user', 'permission_callback' => $admin ),
		)
	);
	register_rest_route( TH_NS, '/admin/users/(?P<id>\d+)', array( 'methods' => 'PATCH', 'callback' => 'th_rest_admin_update_user', 'permission_callback' => $admin ) );
	register_rest_route(
		TH_NS,
		'/admin/links',
		array(
			array(
				'methods'             => 'GET',
				'permission_callback' => $admin,
				'callback'            => function () {
					return array_values(
						array_filter(
							array_map(
								function ( $l ) {
									$t = get_userdata( $l->trainer_id );
									$c = get_userdata( $l->client_id );
									return $t && $c ? array( 'trainer' => (int) $l->trainer_id, 'client' => (int) $l->client_id, 'status' => $l->status, 'created' => substr( $l->created_at, 0, 10 ), 'trainer_name' => $t->display_name, 'client_name' => $c->display_name ) : null;
								},
								th_all_links()
							)
						)
					);
				},
			),
			array(
				'methods'             => 'POST',
				'permission_callback' => $admin,
				'callback'            => function ( WP_REST_Request $r ) {
					$ok = th_link( (int) $r['trainer'], (int) $r['client'] );
					return is_wp_error( $ok ) ? $ok : array( 'linked' => true );
				},
			),
		)
	);
	register_rest_route(
		TH_NS,
		'/admin/links/end',
		array(
			'methods'             => 'POST',
			'permission_callback' => $admin,
			'callback'            => function ( WP_REST_Request $r ) {
				th_unlink( (int) $r['trainer'], (int) $r['client'] );
				return array( 'ended' => true );
			},
		)
	);
	register_rest_route(
		TH_NS,
		'/admin/moderation',
		array(
			array( 'methods' => 'GET', 'callback' => 'th_rest_moderation', 'permission_callback' => $admin ),
			array( 'methods' => 'POST', 'callback' => 'th_rest_moderate', 'permission_callback' => $admin ),
		)
	);
	register_rest_route(
		TH_NS,
		'/admin/billing',
		array(
			array( 'methods' => 'GET', 'callback' => 'th_rest_admin_billing', 'permission_callback' => $admin ),
			array( 'methods' => 'PUT', 'callback' => 'th_rest_admin_save_billing', 'permission_callback' => $admin ),
		)
	);
	register_rest_route(
		TH_NS,
		'/exercises/(?P<id>\d+)',
		array(
			'methods'             => 'DELETE',
			'permission_callback' => $admin,
			'callback'            => function ( WP_REST_Request $r ) {
				if ( 'th_exercise' !== get_post_type( (int) $r['id'] ) ) {
					return th_err( 'th_not_found', 'Exercise not found.', 404 );
				}
				wp_trash_post( (int) $r['id'] );
				return array( 'deleted' => true );
			},
		)
	);

	/* Any signed-in member. */
	register_rest_route( TH_NS, '/reports', array( 'methods' => 'POST', 'callback' => 'th_rest_report', 'permission_callback' => $any ) );
	register_rest_route(
		TH_NS,
		'/people/(?P<id>\d+)',
		array(
			'methods'             => 'GET',
			'permission_callback' => $any,
			'callback'            => function ( WP_REST_Request $r ) {
				$id = (int) $r['id'];
				$u  = get_userdata( $id );
				if ( ! $u || ! th_can_view_user( get_current_user_id(), $id ) ) {
					return th_err( 'th_forbidden', 'You cannot see this person.', 403 );
				}
				$g = th_weight_goal( $id );
				return array( 'id' => $id, 'name' => $u->display_name, 'email' => $u->user_email, 'role' => th_user_role( $id ), 'status' => th_user_status( $id ), 'modules' => th_modules_for_user( $id ), 'goal' => array( 'kg' => $g['goal_weight_kg'], 'date' => $g['goal_date'] ) );
			},
		)
	);
	register_rest_route(
		TH_NS,
		'/progress/last-sets/(?P<id>\d+)',
		array(
			'methods'             => 'GET',
			'permission_callback' => $any,
			'callback'            => function ( WP_REST_Request $r ) {
				global $wpdb;
				$uid = get_current_user_id();
				$sid = $wpdb->get_var( $wpdb->prepare( 'SELECT session_id FROM ' . th_table( 'sets' ) . ' WHERE user_id = %d AND exercise_id = %d ORDER BY performed_at DESC, id DESC LIMIT 1', $uid, (int) $r['id'] ) );
				if ( ! $sid ) {
					return array();
				}
				return $wpdb->get_results( $wpdb->prepare( 'SELECT exercise_id, reps, weight_kg FROM ' . th_table( 'sets' ) . ' WHERE session_id = %d AND exercise_id = %d ORDER BY id', $sid, (int) $r['id'] ), ARRAY_A );
			},
		)
	);
}

/* ---------- callbacks ---------- */

function th_rest_admin_overview() {
	global $wpdb;
	$count = function ( $role ) {
		$n = 0;
		foreach ( get_users( array( 'role' => $role, 'fields' => 'ID' ) ) as $id ) {
			$n += 'active' === th_user_status( $id ) ? 1 : 0;
		}
		return $n;
	};
	$mrr = 0;
	foreach ( get_users( array( 'role' => 'th_trainer', 'fields' => 'ID' ) ) as $t ) {
		if ( 'active' === th_user_status( $t ) ) {
			$mrr += th_trainer_billing( $t )['monthly_total'];
		}
	}
	$solo_paying = count( get_users( array( 'role' => 'th_solo', 'meta_key' => 'th_solo_status', 'meta_value' => 'active', 'fields' => 'ID' ) ) );
	$b           = th_billing_settings();
	$recent      = get_users( array( 'orderby' => 'registered', 'order' => 'DESC', 'number' => 5 ) );
	return array(
		'trainers'     => $count( 'th_trainer' ),
		'clients'      => $count( 'th_client' ),
		'solo'         => $count( 'th_solo' ),
		'sessions_30d' => (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM ' . th_table( 'sessions' ) . ' WHERE started_at >= %s', gmdate( 'Y-m-d', strtotime( '-30 days' ) ) ) ),
		'trainer_mrr'  => round( $mrr, 2 ),
		'solo_arr'     => round( $solo_paying * (float) $b['solo_annual_price'], 2 ),
		'modules_on'   => count( array_filter( array_keys( th_modules() ), 'th_module_enabled' ) ),
		'pending'      => array(
			'trainers'  => count( get_users( array( 'meta_key' => 'th_status', 'meta_value' => 'pending', 'fields' => 'ID' ) ) ),
			'exercises' => count( get_posts( array( 'post_type' => 'th_exercise', 'post_status' => 'pending', 'numberposts' => -1, 'fields' => 'ids' ) ) ),
			'reports'   => (int) $wpdb->get_var( 'SELECT COUNT(*) FROM ' . th_table( 'reports' ) . " WHERE status = 'open'" ),
		),
		'recent'       => array_map( 'th_admin_user_row', $recent ),
	);
}

function th_rest_admin_create_user( WP_REST_Request $r ) {
	$email = sanitize_email( (string) $r['email'] );
	if ( ! is_email( $email ) ) {
		return th_err( 'th_email', 'Enter a valid email.', 400 );
	}
	if ( email_exists( $email ) ) {
		return th_err( 'th_exists', 'That email is already used.', 409 );
	}
	$role  = array( 'trainer' => 'th_trainer', 'solo' => 'th_solo' )[ $r['role'] ] ?? 'th_client';
	$login = sanitize_user( strstr( $email, '@', true ), true ) . wp_rand( 100, 999 );
	$uid   = wp_insert_user(
		array(
			'user_login'   => $login,
			'user_email'   => $email,
			'user_pass'    => wp_generate_password( 20 ),
			'display_name' => sanitize_text_field( (string) $r['name'] ) ?: strstr( $email, '@', true ),
			'role'         => $role,
		)
	);
	if ( is_wp_error( $uid ) ) {
		return th_err( 'th_create', $uid->get_error_message(), 400 );
	}
	wp_new_user_notification( $uid, null, 'user' );
	return th_admin_user_row( get_userdata( $uid ) );
}

function th_rest_admin_update_user( WP_REST_Request $r ) {
	$id = (int) $r['id'];
	$u  = get_userdata( $id );
	if ( ! $u ) {
		return th_err( 'th_no_user', 'User not found.', 404 );
	}
	if ( get_current_user_id() === $id || in_array( 'administrator', (array) $u->roles, true ) ) {
		return th_err( 'th_forbidden', 'Admin accounts cannot be changed here.', 403 );
	}
	$map = array( 'trainer' => 'th_trainer', 'client' => 'th_client', 'solo' => 'th_solo' );
	if ( $r['role'] && isset( $map[ $r['role'] ] ) ) {
		$old = th_user_role( $id );
		$u->set_role( $map[ $r['role'] ] );
		if ( 'trainer' === $old && 'trainer' !== $r['role'] ) {
			foreach ( th_get_clients_of( $id ) as $c ) {
				th_unlink( $id, $c );
			}
		}
		if ( 'trainer' === $r['role'] ) {
			foreach ( th_get_trainers_of( $id ) as $t ) {
				th_unlink( $t, $id );
			}
			th_invite_code( $id );
		}
	}
	if ( in_array( $r['status'], array( 'active', 'suspended' ), true ) ) {
		update_user_meta( $id, 'th_status', $r['status'] );
		if ( 'suspended' === $r['status'] ) {
			WP_Session_Tokens::get_instance( $id )->destroy_all();
		}
	}
	return th_admin_user_row( get_userdata( $id ) );
}

function th_rest_moderation() {
	global $wpdb;
	$trainers = array_map( 'th_admin_user_row', get_users( array( 'meta_key' => 'th_status', 'meta_value' => 'pending' ) ) );
	$ex       = array_map(
		function ( $p ) {
			$d = th_exercise_out( $p );
			return array_merge( $d, array( 'muscle' => $d['muscle_group'], 'video' => $d['video_url'] ) );
		},
		get_posts( array( 'post_type' => 'th_exercise', 'post_status' => 'pending', 'numberposts' => -1 ) )
	);
	$reports  = array_map(
		function ( $r ) {
			$reporter = get_userdata( $r->reporter_id );
			return array(
				'id'            => (int) $r->id,
				'type'          => $r->type,
				'target'        => (int) $r->target_id,
				'target_name'   => th_report_target_name( $r->type, $r->target_id ),
				'reporter'      => (int) $r->reporter_id,
				'reporter_name' => $reporter ? $reporter->display_name : 'Deleted user',
				'reason'        => $r->reason,
				'status'        => $r->status,
				'created'       => substr( $r->created_at, 0, 10 ),
			);
		},
		$wpdb->get_results( 'SELECT * FROM ' . th_table( 'reports' ) . " ORDER BY status = 'open' DESC, created_at DESC LIMIT 200" )
	);
	return array( 'trainers' => $trainers, 'exercises' => $ex, 'reports' => $reports );
}

function th_rest_moderate( WP_REST_Request $r ) {
	global $wpdb;
	$id     = (int) $r['id'];
	$action = (string) $r['action'];
	switch ( $r['type'] ) {
		case 'trainer':
			if ( 'pending' !== th_user_status( $id ) ) {
				return th_err( 'th_state', 'That application was already handled.', 409 );
			}
			if ( 'approve' === $action ) {
				update_user_meta( $id, 'th_status', 'active' );
				th_invite_code( $id );
			} else {
				// Declined: keep the account as a solo user rather than deleting it.
				( new WP_User( $id ) )->set_role( 'th_solo' );
				update_user_meta( $id, 'th_status', 'active' );
			}
			do_action( 'th_trainer_application_decided', $id, $action );
			break;
		case 'exercise':
			if ( 'th_exercise' !== get_post_type( $id ) ) {
				return th_err( 'th_not_found', 'Exercise not found.', 404 );
			}
			if ( 'approve' === $action ) {
				wp_update_post( array( 'ID' => $id, 'post_status' => 'publish' ) );
			} else {
				wp_trash_post( $id );
			}
			break;
		case 'report':
			$rep = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'reports' ) . ' WHERE id = %d', $id ) );
			if ( ! $rep ) {
				return th_err( 'th_not_found', 'Report not found.', 404 );
			}
			if ( 'remove' === $action && in_array( $rep->type, array( 'exercise', 'workout' ), true ) ) {
				wp_trash_post( (int) $rep->target_id );
			}
			if ( 'suspend' === $action && 'user' === $rep->type && ! user_can( (int) $rep->target_id, 'th_manage' ) ) {
				update_user_meta( (int) $rep->target_id, 'th_status', 'suspended' );
				WP_Session_Tokens::get_instance( (int) $rep->target_id )->destroy_all();
			}
			do_action( 'th_report_actioned', $rep, $action );
			$wpdb->update(
				th_table( 'reports' ),
				array( 'status' => 'dismiss' === $action ? 'dismissed' : 'actioned', 'resolved_at' => current_time( 'mysql', true ), 'resolved_by' => get_current_user_id() ),
				array( 'id' => $id )
			);
			break;
		default:
			return th_err( 'th_type', 'Unknown item type.', 400 );
	}
	return array( 'done' => true );
}

function th_rest_report( WP_REST_Request $r ) {
	global $wpdb;
	$type   = in_array( $r['type'], apply_filters( 'th_report_types', array( 'exercise', 'workout', 'user' ) ), true ) ? $r['type'] : '';
	$reason = sanitize_textarea_field( (string) $r['reason'] );
	if ( ! $type || ! $reason ) {
		return th_err( 'th_report', 'Tell us what is wrong.', 400 );
	}
	$recent = (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM ' . th_table( 'reports' ) . ' WHERE reporter_id = %d AND created_at >= %s', get_current_user_id(), gmdate( 'Y-m-d H:i:s', time() - HOUR_IN_SECONDS ) ) );
	if ( $recent >= 10 ) {
		return th_err( 'th_slow_down', 'Too many reports. Try again later.', 429 );
	}
	$wpdb->insert(
		th_table( 'reports' ),
		array( 'type' => $type, 'target_id' => (int) $r['target'], 'reporter_id' => get_current_user_id(), 'reason' => substr( $reason, 0, 2000 ), 'status' => 'open', 'created_at' => current_time( 'mysql', true ) )
	);
	return new WP_REST_Response( array( 'id' => (int) $wpdb->insert_id ), 201 );
}

function th_rest_admin_billing() {
	$b = th_billing_settings();
	$s = (array) get_option( 'th_settings', array() );
	$trainers = array();
	foreach ( get_users( array( 'role' => 'th_trainer' ) ) as $t ) {
		if ( 'active' === th_user_status( $t->ID ) ) {
			$trainers[] = array_merge( array( 'id' => $t->ID, 'name' => $t->display_name ), th_trainer_billing( $t->ID ) );
		}
	}
	return array(
		'free_clients'       => (int) $b['free_clients'],
		'price_per_client'   => (float) $b['price_per_client'],
		'solo_annual_price'  => (float) $b['solo_annual_price'],
		'stripe_publishable' => $b['stripe_publishable'],
		'stripe_secret'      => th_mask( $b['stripe_secret'] ),
		'stripe_price_id'    => $b['stripe_price_id'],
		'stripe_webhook'     => th_mask( $b['stripe_webhook'] ),
		'webhook_url'        => rest_url( TH_NS . '/billing/stripe-webhook' ),
		'settings'           => array( 'allow_registration' => ! empty( $s['allow_registration'] ), 'approve_trainers' => ! isset( $s['approve_trainers'] ) || ! empty( $s['approve_trainers'] ), 'energy_unit' => $s['energy_unit'] ?? 'kj' ),
		'trainers'           => $trainers,
		'premium'            => th_premium_modules(),
	);
}

function th_rest_admin_save_billing( WP_REST_Request $r ) {
	$b = th_billing_settings();
	foreach ( array( 'free_clients', 'price_per_client', 'solo_annual_price' ) as $k ) {
		if ( null !== $r[ $k ] ) {
			$b[ $k ] = max( 0, round( (float) $r[ $k ], 2 ) );
		}
	}
	$b['free_clients'] = (int) $b['free_clients'];
	if ( is_array( $r['premium'] ) ) { // which modules solo users pay for
		$mods = th_modules();
		update_option( 'th_premium_modules', array_values( array_filter( array_map( 'sanitize_key', $r['premium'] ), function ( $k ) use ( $mods ) { return isset( $mods[ $k ] ) && ! $mods[ $k ]['core']; } ) ) );
	}
	foreach ( array( 'stripe_publishable', 'stripe_price_id' ) as $k ) {
		if ( null !== $r[ $k ] ) {
			$b[ $k ] = sanitize_text_field( $r[ $k ] );
		}
	}
	foreach ( array( 'stripe_secret', 'stripe_webhook' ) as $k ) {
		// Masked values come back unchanged from the form; only save real new values.
		if ( null !== $r[ $k ] && 0 !== strpos( (string) $r[ $k ], '••••' ) ) {
			$b[ $k ] = sanitize_text_field( $r[ $k ] );
		}
	}
	update_option( 'th_billing', $b );
	if ( is_array( $r['settings'] ) ) {
		$s = (array) get_option( 'th_settings', array() );
		$s['allow_registration'] = empty( $r['settings']['allow_registration'] ) ? 0 : 1;
		$s['approve_trainers']   = empty( $r['settings']['approve_trainers'] ) ? 0 : 1;
		update_option( 'th_settings', $s );
	}
	return th_rest_admin_billing();
}

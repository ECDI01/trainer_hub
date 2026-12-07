<?php
/**
 * REST API for the mobile app: /wp-json/trainer-hub/v1/...
 * Auth: WordPress Application Passwords (Basic auth over HTTPS). The app gets one
 * from POST /auth/token with the user's login. Swap for JWT/OAuth before launch if preferred.
 */

defined( 'ABSPATH' ) || exit;

const TH_NS = 'trainer-hub/v1';

function th_err( $code, $msg, $status ) {
	return new WP_Error( $code, $msg, array( 'status' => $status ) );
}

/** Permission callback factory: logged in, optional role list, optional module. */
function th_perm( $roles = array(), $module = '', $allow_inactive = false ) {
	return function () use ( $roles, $module, $allow_inactive ) {
		$uid = get_current_user_id();
		if ( ! $uid ) {
			return th_err( 'th_auth', 'Sign in required.', 401 );
		}
		$status = th_user_status( $uid );
		if ( ! $allow_inactive && 'active' !== $status ) {
			return th_err( 'th_' . $status, 'suspended' === $status ? 'This account has been suspended.' : 'Your trainer account is waiting for approval.', 403 );
		}
		if ( $roles && ! in_array( th_user_role( $uid ), $roles, true ) ) {
			return th_err( 'th_forbidden', 'Your account type cannot do this.', 403 );
		}
		if ( $module ) {
			$mods = th_modules_for_user( $uid );
			if ( empty( $mods[ $module ] ) ) {
				return th_err( 'th_module_off', 'This feature is switched off.', 403 );
			}
		}
		return true;
	};
}

/** Resolve ?user_id= to a user the caller may see (defaults to self). */
function th_target_user( WP_REST_Request $r ) {
	$me     = get_current_user_id();
	$target = $r->get_param( 'user_id' ) ? (int) $r->get_param( 'user_id' ) : $me;
	if ( ! get_userdata( $target ) ) {
		return th_err( 'th_no_user', 'User not found.', 404 );
	}
	if ( ! th_can_view_user( $me, $target ) ) {
		return th_err( 'th_forbidden', 'You cannot see this user\'s data.', 403 );
	}
	return $target;
}

function th_user_payload( $uid ) {
	$u    = get_userdata( $uid );
	$role = th_user_role( $uid );
	$out  = array(
		'id'           => $uid,
		'name'         => $u->display_name,
		'email'        => $u->user_email,
		'role'         => $role,
		'status'       => th_user_status( $uid ),
		'avatar'       => get_avatar_url( $uid ),
		'photo'        => function_exists( 'th_photo_url' ) ? th_photo_url( $uid ) : null,
		'bio'          => (string) get_user_meta( $uid, 'th_bio', true ),
		'energy_unit'  => get_user_meta( $uid, 'th_energy_unit', true ) ?: 'kj',
		'trainers'     => array_map(
			function ( $t ) {
				return array( 'id' => $t, 'name' => get_userdata( $t )->display_name );
			},
			th_get_trainers_of( $uid )
		),
		'goal'         => th_weight_goal( $uid ),
		'modules'      => th_modules_for_user( $uid ),
		'locked'       => th_premium_locked( $uid ),
	);
	if ( 'trainer' === $role ) {
		$out['invite_code'] = th_invite_code( $uid );
		$out['billing']     = th_trainer_billing( $uid );
	}
	if ( 'solo' === $role ) {
		$out['subscription'] = array(
			'status'   => get_user_meta( $uid, 'th_solo_status', true ) ?: 'trial',
			'provider' => 'app_store_iap',
		);
	}
	return $out;
}

add_action( 'rest_api_init', 'th_register_routes' );

function th_register_routes() {
	$any    = th_perm();
	$self   = th_perm( array(), '', true );
	$staff  = th_perm( array( 'trainer', 'admin' ) );
	$owners = th_perm( array( 'trainer', 'admin', 'solo' ) );

	/* ---- Auth ---- */
	register_rest_route( TH_NS, '/auth/register', array( 'methods' => 'POST', 'callback' => 'th_rest_register', 'permission_callback' => '__return_true' ) );
	register_rest_route( TH_NS, '/auth/token', array( 'methods' => 'POST', 'callback' => 'th_rest_token', 'permission_callback' => '__return_true' ) );

	/* ---- Me / modules ---- */
	register_rest_route(
		TH_NS,
		'/me',
		array(
			array( 'methods' => 'GET', 'callback' => function () { return th_user_payload( get_current_user_id() ); }, 'permission_callback' => $self ),
			array( 'methods' => 'PATCH', 'callback' => 'th_rest_update_me', 'permission_callback' => $any ),
		)
	);
	register_rest_route(
		TH_NS,
		'/modules',
		array(
			'methods'             => 'GET',
			'permission_callback' => '__return_true',
			'callback'            => function () {
				$uid      = get_current_user_id();
				$effective = $uid ? th_modules_for_user( $uid ) : array();
				$out      = array();
				foreach ( th_modules() as $k => $m ) {
					$out[] = array(
						'key'         => $k,
						'name'        => $m['name'],
						'area'        => $m['area'],
						'core'        => $m['core'],
						'needs'       => $m['needs'],
						'enabled'     => $uid ? $effective[ $k ] : th_module_enabled( $k ),
					);
				}
				return $out;
			},
		)
	);

	/* ---- Exercise library ---- */
	register_rest_route(
		TH_NS,
		'/exercises',
		array(
			array( 'methods' => 'GET', 'callback' => 'th_rest_exercises', 'permission_callback' => $any ),
			array( 'methods' => 'POST', 'callback' => 'th_rest_create_exercise', 'permission_callback' => $staff ),
		)
	);
	register_rest_route( TH_NS, '/exercises/(?P<id>\d+)', array( 'methods' => 'GET', 'callback' => 'th_rest_exercise', 'permission_callback' => $any ) );

	/* ---- Workouts ---- */
	register_rest_route(
		TH_NS,
		'/workouts',
		array(
			array( 'methods' => 'GET', 'callback' => 'th_rest_workouts', 'permission_callback' => $any ),
			array( 'methods' => 'POST', 'callback' => 'th_rest_save_workout', 'permission_callback' => $owners ),
		)
	);
	register_rest_route(
		TH_NS,
		'/workouts/(?P<id>\d+)',
		array(
			array( 'methods' => 'GET', 'callback' => 'th_rest_workout', 'permission_callback' => $any ),
			array( 'methods' => 'PUT', 'callback' => 'th_rest_save_workout', 'permission_callback' => $owners ),
			array( 'methods' => 'DELETE', 'callback' => 'th_rest_delete_workout', 'permission_callback' => $owners ),
		)
	);
	register_rest_route( TH_NS, '/workouts/(?P<id>\d+)/assign', array( 'methods' => 'PUT', 'callback' => 'th_rest_assign', 'permission_callback' => $staff ) );

	/* ---- Trainer–client links ---- */
	register_rest_route(
		TH_NS,
		'/clients',
		array(
			array( 'methods' => 'GET', 'callback' => 'th_rest_clients', 'permission_callback' => th_perm( array( 'trainer' ) ) ),
			array( 'methods' => 'POST', 'callback' => 'th_rest_add_client', 'permission_callback' => th_perm( array( 'trainer' ) ) ),
		)
	);
	register_rest_route( TH_NS, '/clients/(?P<id>\d+)', array( 'methods' => 'DELETE', 'callback' => 'th_rest_remove_client', 'permission_callback' => th_perm( array( 'trainer' ) ) ) );
	register_rest_route( TH_NS, '/trainer/join', array( 'methods' => 'POST', 'callback' => 'th_rest_join', 'permission_callback' => th_perm( array( 'client', 'solo' ) ) ) );
	register_rest_route(
		TH_NS,
		'/trainer/hidden-modules',
		array(
			array( 'methods' => 'GET', 'callback' => function () { return th_trainer_hidden_modules( get_current_user_id() ); }, 'permission_callback' => th_perm( array( 'trainer' ) ) ),
			array( 'methods' => 'PUT', 'callback' => 'th_rest_hidden_modules', 'permission_callback' => th_perm( array( 'trainer' ) ) ),
		)
	);

	/* ---- Workout logging + progress (core) ---- */
	register_rest_route(
		TH_NS,
		'/sessions',
		array(
			array( 'methods' => 'GET', 'callback' => 'th_rest_sessions', 'permission_callback' => $any ),
			array( 'methods' => 'POST', 'callback' => 'th_rest_log_session', 'permission_callback' => $any ),
		)
	);
	register_rest_route( TH_NS, '/sessions/(?P<id>\d+)', array( 'methods' => 'GET', 'callback' => 'th_rest_session', 'permission_callback' => $any ) );
	register_rest_route( TH_NS, '/progress/exercises', array( 'methods' => 'GET', 'callback' => 'th_rest_progress_list', 'permission_callback' => $any ) );
	register_rest_route( TH_NS, '/progress/exercises/(?P<id>\d+)', array( 'methods' => 'GET', 'callback' => 'th_rest_progress_exercise', 'permission_callback' => $any ) );
	register_rest_route( TH_NS, '/progress/bests', array( 'methods' => 'GET', 'callback' => 'th_rest_bests', 'permission_callback' => $any ) );

	/* ---- Weigh-ins (Weight-loss tracking module) ---- */
	$wl = th_perm( array(), 'weight_loss' );
	register_rest_route(
		TH_NS,
		'/weighins',
		array(
			array( 'methods' => 'GET', 'callback' => 'th_rest_weighins', 'permission_callback' => $wl ),
			array( 'methods' => 'POST', 'callback' => 'th_rest_add_weighin', 'permission_callback' => $wl ),
		)
	);
	register_rest_route( TH_NS, '/weighins/(?P<id>\d+)', array( 'methods' => 'DELETE', 'callback' => 'th_rest_delete_weighin', 'permission_callback' => $wl ) );

	/* ---- Billing (Payments module) ---- */
	$pay = th_perm( array( 'trainer' ), 'payments' );
	register_rest_route( TH_NS, '/billing', array( 'methods' => 'GET', 'callback' => function () { return th_trainer_billing( get_current_user_id() ); }, 'permission_callback' => $pay ) );
	register_rest_route( TH_NS, '/billing/checkout', array( 'methods' => 'POST', 'callback' => 'th_rest_checkout', 'permission_callback' => $pay ) );
	register_rest_route( TH_NS, '/billing/portal', array( 'methods' => 'POST', 'callback' => 'th_rest_portal', 'permission_callback' => $pay ) );
	register_rest_route( TH_NS, '/billing/stripe-webhook', array( 'methods' => 'POST', 'callback' => 'th_stripe_webhook', 'permission_callback' => '__return_true' ) );
}

/* ================= Auth ================= */

function th_rest_register( WP_REST_Request $r ) {
	$settings = (array) get_option( 'th_settings', array() );
	if ( empty( $settings['allow_registration'] ) ) {
		return th_err( 'th_closed', 'Sign-ups are closed.', 403 );
	}
	$email = sanitize_email( $r['email'] );
	$pass  = (string) $r['password'];
	$name  = sanitize_text_field( $r['name'] );
	$type  = in_array( $r['account_type'], array( 'trainer', 'solo', 'client' ), true ) ? $r['account_type'] : 'solo';
	if ( ! is_email( $email ) ) {
		return th_err( 'th_email', 'Enter a valid email.', 400 );
	}
	if ( strlen( $pass ) < 8 ) {
		return th_err( 'th_password', 'Password must be at least 8 characters.', 400 );
	}
	if ( email_exists( $email ) ) {
		return th_err( 'th_exists', 'An account with that email already exists.', 409 );
	}
	$trainer = 0;
	if ( 'client' === $type ) {
		$trainer = th_trainer_by_code( $r['invite_code'] );
		if ( ! $trainer ) {
			return th_err( 'th_code', 'That trainer code was not found.', 400 );
		}
	}
	$login = sanitize_user( strstr( $email, '@', true ), true );
	$base  = $login ? $login : 'user';
	$i     = 1;
	while ( username_exists( $login ) || ! $login ) {
		$login = $base . ( ++$i );
	}
	$uid = wp_insert_user(
		array(
			'user_login'   => $login,
			'user_email'   => $email,
			'user_pass'    => $pass,
			'display_name' => $name ? $name : $login,
			'first_name'   => $name,
			'role'         => array( 'trainer' => 'th_trainer', 'solo' => 'th_solo', 'client' => 'th_client' )[ $type ],
		)
	);
	if ( is_wp_error( $uid ) ) {
		return th_err( 'th_register', $uid->get_error_message(), 400 );
	}
	if ( $trainer ) {
		th_link( $trainer, $uid );
	}
	if ( 'trainer' === $type && ( ! isset( $settings['approve_trainers'] ) || ! empty( $settings['approve_trainers'] ) ) ) {
		update_user_meta( $uid, 'th_status', 'pending' );
	}
	$token = th_issue_app_password( $uid, $r['device'] );
	return new WP_REST_Response( array( 'user' => th_user_payload( $uid ), 'auth' => $token ), 201 );
}

function th_issue_app_password( $uid, $device = '' ) {
	$name = 'Trainer Hub app' . ( $device ? ' (' . sanitize_text_field( $device ) . ')' : '' );
	foreach ( WP_Application_Passwords::get_user_application_passwords( $uid ) as $old ) {
		if ( $old['name'] === $name ) { // one token per device: signing in again replaces it
			WP_Application_Passwords::delete_application_password( $uid, $old['uuid'] );
		}
	}
	$res  = WP_Application_Passwords::create_new_application_password( $uid, array( 'name' => $name ) );
	if ( is_wp_error( $res ) ) {
		return null;
	}
	return array(
		'type'     => 'basic',
		'username' => get_userdata( $uid )->user_login,
		'password' => $res[0],
		'header'   => 'Basic ' . base64_encode( get_userdata( $uid )->user_login . ':' . $res[0] ),
	);
}

function th_rest_token( WP_REST_Request $r ) {
	$ip  = isset( $_SERVER['REMOTE_ADDR'] ) ? sanitize_text_field( wp_unslash( $_SERVER['REMOTE_ADDR'] ) ) : 'x';
	$key = 'th_login_' . md5( $ip );
	$n   = (int) get_transient( $key );
	if ( $n >= 10 ) {
		return th_err( 'th_slow_down', 'Too many attempts. Try again in a few minutes.', 429 );
	}
	$user = wp_authenticate( (string) $r['username'], (string) $r['password'] );
	if ( is_wp_error( $user ) ) {
		set_transient( $key, $n + 1, 10 * MINUTE_IN_SECONDS );
		return th_err( 'th_login', 'Wrong email/username or password.', 401 );
	}
	return array( 'user' => th_user_payload( $user->ID ), 'auth' => th_issue_app_password( $user->ID, $r['device'] ) );
}

function th_rest_update_me( WP_REST_Request $r ) {
	$uid = get_current_user_id();
	if ( null !== $r['name'] ) {
		wp_update_user( array( 'ID' => $uid, 'display_name' => sanitize_text_field( $r['name'] ) ) );
	}
	if ( in_array( $r['energy_unit'], array( 'kj', 'kcal' ), true ) ) {
		update_user_meta( $uid, 'th_energy_unit', $r['energy_unit'] );
	}
	if ( null !== $r['goal_weight_kg'] ) {
		update_user_meta( $uid, 'th_goal_weight', '' === $r['goal_weight_kg'] ? '' : (float) $r['goal_weight_kg'] );
	}
	if ( null !== $r['goal_date'] ) {
		update_user_meta( $uid, 'th_goal_date', $r['goal_date'] ? gmdate( 'Y-m-d', strtotime( $r['goal_date'] ) ) : '' );
	}
	return th_user_payload( $uid );
}

/* ================= Exercises ================= */

function th_rest_exercises( WP_REST_Request $r ) {
	$uid    = get_current_user_id();
	$status = array( 'publish' );
	if ( $r['include_pending'] && ( current_user_can( 'th_manage' ) || th_is_trainer( $uid ) ) ) {
		$status[] = 'pending';
	}
	$args = array(
		'post_type'      => 'th_exercise',
		'post_status'    => $status,
		'posts_per_page' => min( 200, max( 1, (int) ( $r['per_page'] ? $r['per_page'] : 100 ) ) ),
		'paged'          => max( 1, (int) $r['page'] ),
		'orderby'        => 'title',
		'order'          => 'ASC',
		's'              => sanitize_text_field( (string) $r['search'] ),
	);
	if ( $r['muscle_group'] ) {
		$args['meta_query'] = array( array( 'key' => 'th_muscle_group', 'value' => sanitize_text_field( $r['muscle_group'] ) ) );
	}
	$q     = new WP_Query( $args );
	$posts = array_filter(
		$q->posts,
		function ( $p ) use ( $uid ) {
			return 'publish' === $p->post_status || current_user_can( 'th_manage' ) || (int) $p->post_author === $uid;
		}
	);
	$res = new WP_REST_Response( array_values( array_map( 'th_exercise_out', $posts ) ) );
	$res->header( 'X-WP-Total', (int) $q->found_posts );
	return $res;
}

function th_rest_exercise( WP_REST_Request $r ) {
	$d = th_exercise_data( (int) $r['id'] );
	return $d ? $d : th_err( 'th_not_found', 'Exercise not found.', 404 );
}

function th_rest_create_exercise( WP_REST_Request $r ) {
	$name = sanitize_text_field( $r['name'] );
	if ( ! $name ) {
		return th_err( 'th_name', 'Name is required.', 400 );
	}
	$id = wp_insert_post(
		array(
			'post_type'    => 'th_exercise',
			// Trainer submissions wait for admin approval before others see them.
			'post_status'  => current_user_can( 'th_manage' ) && ! th_is_trainer() ? 'publish' : 'pending',
			'post_title'   => $name,
			'post_content' => sanitize_textarea_field( (string) $r['instructions'] ),
			'post_author'  => get_current_user_id(),
		)
	);
	foreach ( array( 'muscle_group', 'equipment', 'category' ) as $k ) {
		update_post_meta( $id, 'th_' . $k, sanitize_text_field( (string) $r[ $k ] ) );
	}
	update_post_meta( $id, 'th_video_url', esc_url_raw( (string) $r['video_url'] ) );
	return new WP_REST_Response( th_exercise_out( $id ), 201 );
}

/* ================= Workouts ================= */

function th_can_read_workout( $uid, $wid ) {
	$p = get_post( $wid );
	if ( ! $p || 'th_workout' !== $p->post_type ) {
		return false;
	}
	return (int) $p->post_author === $uid || user_can( $uid, 'th_manage' ) || in_array( $uid, th_workout_assigned( $wid ), true ) || in_array( (int) $wid, array_map( 'intval', apply_filters( 'th_extra_workouts', array(), $uid ) ), true );
}

function th_can_edit_workout( $uid, $wid ) {
	$p = get_post( $wid );
	return $p && 'th_workout' === $p->post_type && ( (int) $p->post_author === $uid || ( user_can( $uid, 'th_manage' ) && ! th_is_trainer( $uid ) ) );
}

function th_rest_workouts( WP_REST_Request $r ) {
	$uid  = get_current_user_id();
	$role = th_user_role( $uid );
	$args = array( 'post_type' => 'th_workout', 'post_status' => 'publish', 'numberposts' => 200, 'orderby' => 'modified' );
	if ( 'client' === $role || 'solo' === $role ) {
		// Assigned workouts, plus their own (solo users build their own).
		$assigned = get_posts( array_merge( $args, array( 'meta_query' => array( array( 'key' => 'th_assigned', 'value' => 'i:' . $uid . ';', 'compare' => 'LIKE' ) ) ) ) );
		// The LIKE above can also match array positions, so check the real list.
		$assigned = array_values( array_filter( $assigned, function ( $p ) use ( $uid ) { return in_array( $uid, array_map( 'intval', (array) get_post_meta( $p->ID, 'th_assigned', true ) ), true ); } ) );
		$own      = get_posts( array_merge( $args, array( 'author' => $uid ) ) );
		$extra    = apply_filters( 'th_extra_workouts', array(), $uid ); // e.g. workouts from programs they bought
		$bought   = $extra ? get_posts( array_merge( $args, array( 'post__in' => array_map( 'intval', $extra ) ) ) ) : array();
		$posts    = array_values( array_reduce( array_merge( $assigned, $own, $bought ), function ( $a, $p ) { $a[ $p->ID ] = $p; return $a; }, array() ) );
	} elseif ( 'trainer' === $role ) {
		// Workouts that belong to a program's day plan are edited in the program builder, not listed here.
		$posts = get_posts( array_merge( $args, array( 'author' => $uid, 'meta_query' => array( array( 'key' => 'th_program_id', 'compare' => 'NOT EXISTS' ) ) ) ) );
	} else {
		$posts = get_posts( $args );
	}
	$out = array();
	foreach ( $posts as $p ) {
		$out[ $p->ID ] = th_workout_data( $p );
	}
	return array_values( $out );
}

function th_rest_workout( WP_REST_Request $r ) {
	if ( ! th_can_read_workout( get_current_user_id(), (int) $r['id'] ) ) {
		return th_err( 'th_not_found', 'Workout not found.', 404 );
	}
	return th_workout_data( (int) $r['id'] );
}

function th_rest_save_workout( WP_REST_Request $r ) {
	$uid = get_current_user_id();
	$id  = (int) $r['id'];
	if ( $id && ! th_can_edit_workout( $uid, $id ) ) {
		return th_err( 'th_forbidden', 'You cannot edit this workout.', 403 );
	}
	$title = sanitize_text_field( (string) $r['title'] );
	if ( ! $id && ! $title ) {
		return th_err( 'th_title', 'Title is required.', 400 );
	}
	$post = array( 'post_type' => 'th_workout', 'post_status' => 'publish' );
	if ( $id ) {
		$post['ID'] = $id;
	} else {
		$post['post_author'] = $uid;
	}
	if ( $title ) {
		$post['post_title'] = $title;
	}
	if ( null !== $r['notes'] ) {
		$post['post_content'] = sanitize_textarea_field( $r['notes'] );
	}
	$id = $id ? wp_update_post( $post ) : wp_insert_post( $post );
	if ( null !== $r['items'] ) {
		update_post_meta( $id, 'th_items', th_sanitize_items( $r['items'] ) );
	}
	if ( null !== $r['is_template'] ) {
		update_post_meta( $id, 'th_is_template', $r['is_template'] ? 1 : 0 );
	}
	if ( null !== $r['assigned_to'] && 'solo' !== th_user_role( $uid ) ) {
		$allowed = th_is_trainer( $uid ) ? th_get_clients_of( $uid ) : th_all_clients();
		update_post_meta( $id, 'th_assigned', array_values( array_intersect( array_map( 'intval', (array) $r['assigned_to'] ), $allowed ) ) );
	}
	return new WP_REST_Response( th_workout_data( $id ), $r['id'] ? 200 : 201 );
}

function th_rest_delete_workout( WP_REST_Request $r ) {
	if ( ! th_can_edit_workout( get_current_user_id(), (int) $r['id'] ) ) {
		return th_err( 'th_forbidden', 'You cannot delete this workout.', 403 );
	}
	wp_trash_post( (int) $r['id'] );
	return array( 'deleted' => true );
}

function th_rest_assign( WP_REST_Request $r ) {
	$uid = get_current_user_id();
	$id  = (int) $r['id'];
	if ( ! th_can_edit_workout( $uid, $id ) ) {
		return th_err( 'th_forbidden', 'You cannot assign this workout.', 403 );
	}
	$owner   = (int) get_post_field( 'post_author', $id );
	$allowed = th_is_trainer( $uid ) ? th_get_clients_of( $uid ) : th_get_clients_of( $owner );
	if ( ! th_is_trainer( $uid ) && user_can( $uid, 'th_manage' ) ) {
		$allowed = th_all_clients();
	}
	$ids = array_values( array_intersect( array_map( 'intval', (array) $r['client_ids'] ), $allowed ) );
	update_post_meta( $id, 'th_assigned', $ids );
	return th_workout_data( $id );
}

/* ================= Clients ================= */

function th_client_summary( $cid ) {
	$u        = get_userdata( $cid );
	$sessions = th_sessions( $cid, 1 );
	$weights  = th_module_enabled( 'weight_loss' ) ? th_weight_summary( $cid, '1m' ) : null;
	global $wpdb;
	$recent   = (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM ' . th_table( 'sessions' ) . ' WHERE user_id = %d AND started_at >= %s', $cid, gmdate( 'Y-m-d', strtotime( '-28 days' ) ) ) );
	return array(
		'id'            => $cid,
		'name'          => $u->display_name,
		'email'         => $u->user_email,
		'avatar'        => get_avatar_url( $cid ),
		'last_workout'  => $sessions ? $sessions[0]['started_at'] : null,
		'current_kg'    => $weights ? $weights['current_kg'] : null,
		'weekly_rate_kg'=> $weights ? $weights['weekly_rate_kg'] : null,
		'trend'         => $weights ? $weights['trend_kg'] : null,
		'rate'          => $weights ? $weights['weekly_rate_kg'] : null,
		'sessions_4w'   => $recent,
	);
}

function th_rest_clients() {
	return array_map( 'th_client_summary', th_get_clients_of( get_current_user_id() ) );
}

function th_rest_add_client( WP_REST_Request $r ) {
	$tid   = get_current_user_id();
	$email = sanitize_email( (string) $r['email'] );
	if ( ! is_email( $email ) ) {
		return th_err( 'th_email', 'Enter a valid email.', 400 );
	}
	$uid = email_exists( $email );
	if ( ! $uid ) {
		$login = sanitize_user( strstr( $email, '@', true ), true ) . wp_rand( 100, 999 );
		$uid   = wp_insert_user(
			array(
				'user_login'   => $login,
				'user_email'   => $email,
				'user_pass'    => wp_generate_password( 20 ),
				'display_name' => sanitize_text_field( (string) $r['name'] ) ?: $login,
				'role'         => 'th_client',
			)
		);
		if ( is_wp_error( $uid ) ) {
			return th_err( 'th_create', $uid->get_error_message(), 400 );
		}
		wp_new_user_notification( $uid, null, 'user' );
	}
	$ok = th_link( $tid, $uid );
	return is_wp_error( $ok ) ? $ok : new WP_REST_Response( th_client_summary( $uid ), 201 );
}

function th_rest_remove_client( WP_REST_Request $r ) {
	th_unlink( get_current_user_id(), (int) $r['id'] );
	return array( 'removed' => true );
}

function th_rest_join( WP_REST_Request $r ) {
	$tid = th_trainer_by_code( $r['code'] );
	if ( ! $tid ) {
		return th_err( 'th_code', 'That trainer code was not found.', 404 );
	}
	$ok = th_link( $tid, get_current_user_id() );
	return is_wp_error( $ok ) ? $ok : th_user_payload( get_current_user_id() );
}

function th_rest_hidden_modules( WP_REST_Request $r ) {
	$valid = array_keys( array_filter( th_modules(), function ( $m ) { return ! $m['core']; } ) );
	$keys  = array_values( array_intersect( (array) $r['modules'], $valid ) );
	update_user_meta( get_current_user_id(), 'th_hidden_modules', $keys );
	return $keys;
}

/* ================= Sessions & progress ================= */

function th_rest_sessions( WP_REST_Request $r ) {
	$uid = th_target_user( $r );
	if ( is_wp_error( $uid ) ) {
		return $uid;
	}
	$per = min( 100, max( 1, (int) ( $r['per_page'] ? $r['per_page'] : 20 ) ) );
	return th_sessions( $uid, $per, ( max( 1, (int) $r['page'] ) - 1 ) * $per );
}

function th_rest_session( WP_REST_Request $r ) {
	global $wpdb;
	$row = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'sessions' ) . ' WHERE id = %d', (int) $r['id'] ) );
	if ( ! $row || ! th_can_view_user( get_current_user_id(), (int) $row->user_id ) ) {
		return th_err( 'th_not_found', 'Session not found.', 404 );
	}
	$sets = array_map(
		function ( $s ) {
			$s['exercise_name'] = get_the_title( $s['exercise_id'] );
			return $s;
		},
		th_session_sets( $row->id )
	);
	return array(
		'id'         => (int) $row->id,
		'user_id'    => (int) $row->user_id,
		'workout_id' => $row->workout_id ? (int) $row->workout_id : null,
		'started_at' => mysql_to_rfc3339( $row->started_at ),
		'notes'      => (string) $row->notes,
		'sets'       => $sets,
	);
}

function th_rest_log_session( WP_REST_Request $r ) {
	$params = $r->get_json_params() ? $r->get_json_params() : $r->get_params();
	// Offline mode can send a batch: { sessions: [ ... ] }
	if ( isset( $params['sessions'] ) && is_array( $params['sessions'] ) ) {
		$out = array();
		foreach ( array_slice( $params['sessions'], 0, 50 ) as $s ) {
			$out[] = th_log_session( get_current_user_id(), (array) $s );
		}
		return new WP_REST_Response( $out, 201 );
	}
	$uid    = get_current_user_id();
	$before = array();
	foreach ( (array) ( $params['sets'] ?? array() ) as $s ) {
		$ex = (int) ( $s['exercise_id'] ?? 0 );
		if ( $ex && ! isset( $before[ $ex ] ) ) {
			$before[ $ex ] = th_exercise_best( $uid, $ex )['e1rm'];
		}
	}
	$res = th_log_session( $uid, $params );
	if ( empty( $res['duplicate'] ) ) {
		global $wpdb;
		$res['volume'] = round( (float) $wpdb->get_var( $wpdb->prepare( 'SELECT SUM(reps * weight_kg) FROM ' . th_table( 'sets' ) . ' WHERE session_id = %d', $res['id'] ) ) );
		$res['pbs']    = array();
		foreach ( $before as $ex => $old ) {
			$now = th_exercise_best( $uid, $ex )['e1rm'];
			if ( $old > 0 && $now > $old ) {
				$res['pbs'][] = array( 'name' => get_the_title( $ex ), 'e1rm' => $now, 'was' => $old );
			}
		}
	}
	return new WP_REST_Response( $res, 201 );
}

function th_rest_progress_list( WP_REST_Request $r ) {
	$uid = th_target_user( $r );
	return is_wp_error( $uid ) ? $uid : th_logged_exercises( $uid );
}

function th_rest_progress_exercise( WP_REST_Request $r ) {
	$uid = th_target_user( $r );
	if ( is_wp_error( $uid ) ) {
		return $uid;
	}
	$range = in_array( $r['range'], array( '1m', '3m', '6m', '1y', 'all' ), true ) ? $r['range'] : '3m';
	return th_exercise_series( $uid, (int) $r['id'], $range );
}

function th_rest_bests( WP_REST_Request $r ) {
	$uid = th_target_user( $r );
	return is_wp_error( $uid ) ? $uid : th_personal_bests( $uid );
}

/* ================= Weigh-ins ================= */

function th_rest_weighins( WP_REST_Request $r ) {
	$uid = th_target_user( $r );
	if ( is_wp_error( $uid ) ) {
		return $uid;
	}
	$range = in_array( $r['range'], array( '1m', '3m', '6m', '1y', 'all' ), true ) ? $r['range'] : 'all';
	return th_weight_summary( $uid, $range );
}

function th_rest_add_weighin( WP_REST_Request $r ) {
	$id = th_add_weighin( get_current_user_id(), $r->get_params() );
	return is_wp_error( $id ) ? $id : new WP_REST_Response( array( 'id' => $id ), 201 );
}

function th_rest_delete_weighin( WP_REST_Request $r ) {
	return th_delete_weighin( get_current_user_id(), (int) $r['id'] ) ? array( 'deleted' => true ) : th_err( 'th_not_found', 'Weigh-in not found.', 404 );
}

/* ================= Billing ================= */

function th_rest_checkout( WP_REST_Request $r ) {
	$back = esc_url_raw( (string) $r['return_url'] ) ?: admin_url( 'admin.php?page=trainer-hub-billing' );
	return th_billing_checkout( get_current_user_id(), $back, $back );
}

function th_rest_portal( WP_REST_Request $r ) {
	$back = esc_url_raw( (string) $r['return_url'] ) ?: admin_url( 'admin.php?page=trainer-hub-billing' );
	return th_billing_portal( get_current_user_id(), $back );
}

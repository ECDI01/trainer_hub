<?php
/**
 * Demo data for previews, plus "view as" switching between demo accounts.
 * Only demo accounts (created here) can be switched into.
 */

defined( 'ABSPATH' ) || exit;

function th_demo_users() {
	return get_users( array( 'meta_key' => 'th_demo', 'meta_value' => 1, 'orderby' => 'ID' ) );
}

function th_demo_user( $login, $name, $role ) {
	$id = username_exists( $login );
	if ( ! $id ) {
		$id = wp_insert_user(
			array(
				'user_login'   => $login,
				'user_email'   => $login . '@example.com',
				'user_pass'    => 'demo-pass-123',
				'display_name' => $name,
				'first_name'   => strtok( $name, ' ' ),
				'role'         => $role,
			)
		);
	}
	update_user_meta( $id, 'th_demo', 1 );
	return (int) $id;
}

function th_ex_id( $name ) {
	static $cache = array();
	if ( ! isset( $cache[ $name ] ) ) {
		$p              = get_posts( array( 'post_type' => 'th_exercise', 'title' => $name, 'numberposts' => 1, 'fields' => 'ids' ) );
		$cache[ $name ] = $p ? (int) $p[0] : 0;
	}
	return $cache[ $name ];
}

function th_demo_seed() {
	if ( get_option( 'th_demo_loaded' ) ) {
		return;
	}
	mt_srand( 42 );
	th_seed_exercises();

	$sam   = th_demo_user( 'sam', 'Sam Taylor', 'th_trainer' );
	$mia   = th_demo_user( 'mia', 'Mia Nguyen', 'th_client' );
	$jack  = th_demo_user( 'jack', 'Jack Wilson', 'th_client' );
	$priya = th_demo_user( 'priya', 'Priya Sharma', 'th_client' );
	$tom   = th_demo_user( 'tom', 'Tom Brennan', 'th_client' );
	$alex  = th_demo_user( 'alex', 'Alex Morgan', 'th_solo' );
	update_user_meta( $sam, 'th_invite_code', 'SAM123' );

	foreach ( array( $mia, $jack, $priya, $tom ) as $c ) {
		th_link( $sam, $c );
	}

	$kai  = th_demo_user( 'kai', 'Kai Robinson', 'th_trainer' );
	$ella = th_demo_user( 'ella', 'Ella Park', 'th_client' );
	update_user_meta( $sam, 'th_bio', 'Strength coach, Brisbane CBD' );
	update_user_meta( $kai, 'th_bio', 'Hybrid and running coach, Gold Coast' );
	update_user_meta( $kai, 'th_invite_code', 'KAI777' );
	th_link( $kai, $ella );
	$jordan = th_demo_user( 'jordan', 'Jordan Lee', 'th_trainer' );
	$ruby   = th_demo_user( 'ruby', 'Ruby Chen', 'th_trainer' );
	update_user_meta( $jordan, 'th_status', 'pending' );
	update_user_meta( $jordan, 'th_bio', 'Cert IV in Fitness, 6 years PT at a Fortitude Valley gym. Wants to bring 12 clients.' );
	update_user_meta( $ruby, 'th_status', 'pending' );
	update_user_meta( $ruby, 'th_bio', 'Pilates and strength for women 40+. Northside, Brisbane.' );
	$spam = th_demo_user( 'fitdeals', 'FitDeals4U', 'th_solo' );
	$noah = th_demo_user( 'noah', 'Noah Harris', 'th_solo' );
	update_user_meta( $alex, 'th_solo_status', 'active' );

	$plans = array(
		'Upper body A' => array(
			array( 'Barbell Bench Press', 4, '6-8', 60 ),
			array( 'Barbell Row', 4, '8', 50 ),
			array( 'Overhead Press', 3, '8-10', 35 ),
			array( 'Lat Pulldown', 3, '10-12', 45 ),
			array( 'Dumbbell Lateral Raise', 3, '12-15', 8 ),
		),
		'Lower body A' => array(
			array( 'Barbell Back Squat', 4, '5', 80 ),
			array( 'Romanian Deadlift', 3, '8', 70 ),
			array( 'Bulgarian Split Squat', 3, '10', 16 ),
			array( 'Lying Leg Curl', 3, '12', 35 ),
			array( 'Standing Calf Raise', 3, '15', 60 ),
		),
		'Full body conditioning' => array(
			array( 'Kettlebell Swing', 4, '15', 20 ),
			array( 'Goblet Squat', 3, '12', 24 ),
			array( 'Push-up', 3, '12', 0 ),
			array( 'Rowing Machine', 1, '500 m', 0 ),
		),
	);
	$wids = array();
	foreach ( $plans as $title => $rows ) {
		$items = array();
		foreach ( $rows as $i => $r ) {
			$items[] = array(
				'exercise_id' => th_ex_id( $r[0] ),
				'sets'        => $r[1],
				'reps'        => $r[2],
				'weight_kg'   => $r[3] ? $r[3] : null,
				'rest_sec'    => 90,
				'superset'    => '',
				'notes'       => 0 === $i ? 'Warm up with 2 lighter sets first.' : '',
			);
		}
		$wid = wp_insert_post(
			array(
				'post_type'    => 'th_workout',
				'post_status'  => 'publish',
				'post_title'   => $title,
				'post_content' => 'Keep 1-2 reps in reserve on every working set.',
				'post_author'  => $sam,
			)
		);
		update_post_meta( $wid, 'th_items', $items );
		update_post_meta( $wid, 'th_is_template', 'Full body conditioning' === $title ? 1 : 0 );
		$wids[ $title ] = $wid;
	}
	update_post_meta( $wids['Upper body A'], 'th_assigned', array( $mia, $jack, $priya ) );
	update_post_meta( $wids['Lower body A'], 'th_assigned', array( $mia, $jack, $priya ) );
	update_post_meta( $wids['Full body conditioning'], 'th_assigned', array( $tom ) );

	// 12 weeks of training with progressive overload. strength = multiplier on plan weights.
	$people = array(
		$mia   => array( 0.55, 3, 'Upper body A', 'Lower body A' ),
		$jack  => array( 1.15, 3, 'Upper body A', 'Lower body A' ),
		$priya => array( 0.7, 2, 'Upper body A', 'Lower body A' ),
		$tom   => array( 0.9, 2, 'Full body conditioning', 'Full body conditioning' ),
		$alex  => array( 1.0, 3, 'Upper body A', 'Lower body A' ),
	);
	$start = strtotime( '-84 days 07:00' );
	foreach ( $people as $uid => $p ) {
		list( $strength, $per_week, $a, $b ) = $p;
		$n = 0;
		for ( $day = 0; $day < 84; $day++ ) {
			$dow = (int) gmdate( 'N', $start + $day * DAY_IN_SECONDS );
			$go  = 3 === $per_week ? in_array( $dow, array( 1, 3, 5 ), true ) : in_array( $dow, array( 2, 5 ), true );
			if ( ! $go || mt_rand( 1, 10 ) === 1 ) {
				continue; // skip the odd session
			}
			$title    = 0 === $n % 2 ? $a : $b;
			$progress = 1 + 0.12 * ( $day / 84 ); // ~12% stronger over 12 weeks
			$sets     = array();
			foreach ( $plans[ $title ] as $r ) {
				$base = $r[3] * $strength * $progress;
				for ( $s = 1; $s <= $r[1]; $s++ ) {
					$reps   = (int) preg_replace( '/\D.*/', '', $r[2] );
					$reps   = $reps ? $reps + mt_rand( 0, 2 ) - ( $s > 2 ? 1 : 0 ) : 1;
					$sets[] = array(
						'exercise_id' => th_ex_id( $r[0] ),
						'reps'        => max( 1, $reps ),
						'weight_kg'   => $base ? round( $base / 2.5 ) * 2.5 : 0,
						'rpe'         => 7 + mt_rand( 0, 2 ),
					);
				}
			}
			$when = gmdate( 'Y-m-d H:i:s', $start + $day * DAY_IN_SECONDS + mt_rand( 0, 3 ) * HOUR_IN_SECONDS );
			th_log_session(
				$uid,
				array(
					'workout_id' => $alex === $uid ? null : $wids[ $title ],
					'client_ref' => 'demo-' . $uid . '-' . $day,
					'started_at' => $when,
					'sets'       => $sets,
				)
			);
			$n++;
		}
	}

	// Weigh-ins: start, weekly trend, noise, goal.
	$weights = array(
		$mia   => array( 72.0, -0.45, 63 ),
		$jack  => array( 96.0, -0.6, 88 ),
		$priya => array( 68.0, -0.25, 64 ),
		$tom   => array( 84.0, -0.35, 78 ),
		$alex  => array( 79.0, 0.15, 82 ),
	);
	foreach ( $weights as $uid => $w ) {
		for ( $day = 0; $day <= 84; $day++ ) {
			if ( mt_rand( 1, 10 ) > 6 ) {
				continue; // weigh-ins on ~60% of days
			}
			th_add_weighin(
				$uid,
				array(
					'date'      => gmdate( 'Y-m-d', $start + $day * DAY_IN_SECONDS ),
					'weight_kg' => round( $w[0] + $w[1] * $day / 7 + ( mt_rand( -8, 8 ) / 10 ), 1 ),
				)
			);
		}
		update_user_meta( $uid, 'th_goal_weight', $w[2] );
		update_user_meta( $uid, 'th_goal_date', gmdate( 'Y-m-d', strtotime( '+16 weeks' ) ) );
	}

	// Moderation queue: trainer exercise submissions and member reports.
	foreach ( array( array( 'Landmine Press', 'Shoulders', 'Barbell', 'Half-kneeling, press the bar up and away, keep ribs down.', $sam ), array( 'Sled Push', 'Full body', 'Sled', 'Low hips, drive through the balls of the feet for 20 m.', $kai ) ) as $e ) {
		$id = wp_insert_post( array( 'post_type' => 'th_exercise', 'post_status' => 'pending', 'post_title' => $e[0], 'post_content' => $e[3], 'post_author' => $e[4] ) );
		update_post_meta( $id, 'th_muscle_group', $e[1] );
		update_post_meta( $id, 'th_equipment', $e[2] );
	}
	global $wpdb;
	foreach ( array( array( 'exercise', th_ex_id( 'Burpee' ), $mia, 'Demo video link is broken.' ), array( 'user', $spam, $alex, 'Sending spam buddy requests with supplement links.' ) ) as $r ) {
		$wpdb->insert( th_table( 'reports' ), array( 'type' => $r[0], 'target_id' => $r[1], 'reporter_id' => $r[2], 'reason' => $r[3], 'status' => 'open', 'created_at' => current_time( 'mysql', true ) ) );
	}

	do_action( 'th_demo_seeded', array( 'admin' => 1, 'sam' => $sam, 'mia' => $mia, 'jack' => $jack, 'priya' => $priya, 'tom' => $tom, 'alex' => $alex, 'kai' => $kai, 'ella' => $ella, 'jordan' => $jordan, 'ruby' => $ruby, 'fitdeals' => $spam, 'noah' => $noah ) );
	update_option( 'th_demo_loaded', 1 );
}

add_action(
	'admin_post_th_demo_seed',
	function () {
		if ( ! current_user_can( 'th_manage' ) ) {
			wp_die( 'Not allowed.' );
		}
		check_admin_referer( 'th_demo' );
		th_demo_seed();
		th_back( 'trainer-hub', 'Demo data loaded.' );
	}
);

/* ---------- View as a demo account ---------- */

function th_switch_cookie_value( $admin_id ) {
	return $admin_id . '|' . wp_hash( 'th_switch|' . $admin_id );
}

add_action(
	'admin_post_th_switch_user',
	function () {
		$target = (int) ( $_GET['user'] ?? 0 );
		check_admin_referer( 'th_switch_' . $target );
		if ( ! current_user_can( 'th_manage' ) || ! get_user_meta( $target, 'th_demo', true ) ) {
			wp_die( 'Only demo accounts can be viewed this way.' );
		}
		$admin = get_current_user_id();
		wp_clear_auth_cookie();
		wp_set_current_user( $target );
		wp_set_auth_cookie( $target );
		setcookie( 'th_switch_back', th_switch_cookie_value( $admin ), 0, COOKIEPATH, COOKIE_DOMAIN, is_ssl(), true );
		wp_safe_redirect( admin_url( 'admin.php?page=trainer-hub' ) );
		exit;
	}
);

function th_switch_back_admin() {
	if ( empty( $_COOKIE['th_switch_back'] ) ) {
		return 0;
	}
	$parts = explode( '|', sanitize_text_field( wp_unslash( $_COOKIE['th_switch_back'] ) ) );
	if ( 2 !== count( $parts ) || ! hash_equals( wp_hash( 'th_switch|' . (int) $parts[0] ), $parts[1] ) ) {
		return 0;
	}
	return user_can( (int) $parts[0], 'th_manage' ) ? (int) $parts[0] : 0;
}

add_action(
	'admin_post_th_switch_back',
	function () {
		check_admin_referer( 'th_switch_back' );
		$admin = th_switch_back_admin();
		if ( ! $admin || ! get_user_meta( get_current_user_id(), 'th_demo', true ) ) {
			wp_die( 'Nothing to switch back to.' );
		}
		wp_clear_auth_cookie();
		wp_set_current_user( $admin );
		wp_set_auth_cookie( $admin );
		setcookie( 'th_switch_back', '', time() - 3600, COOKIEPATH, COOKIE_DOMAIN, is_ssl(), true );
		wp_safe_redirect( admin_url( 'admin.php?page=trainer-hub' ) );
		exit;
	}
);

function th_switch_back_url() {
	return wp_nonce_url( admin_url( 'admin-post.php?action=th_switch_back' ), 'th_switch_back' );
}

/** Banner shown while viewing as a demo account. */
function th_demo_banner() {
	if ( ! th_switch_back_admin() || ! get_user_meta( get_current_user_id(), 'th_demo', true ) ) {
		return;
	}
	$u = wp_get_current_user();
	printf(
		'<div class="th-viewas">Viewing as <strong>%s</strong> (%s). <a class="button button-small" href="%s">Back to admin</a></div>',
		esc_html( $u->display_name ),
		esc_html( th_user_role( $u->ID ) ),
		esc_url( th_switch_back_url() )
	);
}

add_action(
	'admin_bar_menu',
	function ( $bar ) {
		if ( th_switch_back_admin() && get_user_meta( get_current_user_id(), 'th_demo', true ) ) {
			$bar->add_node(
				array(
					'id'    => 'th-switch-back',
					'title' => '↩ Back to admin (viewing as ' . esc_html( wp_get_current_user()->display_name ) . ')',
					'href'  => th_switch_back_url(),
				)
			);
		}
	},
	5
);

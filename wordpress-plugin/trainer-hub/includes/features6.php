<?php
/**
 * Batch 6: day-by-day program builder, program calendar (start on a chosen day, workout and rest days),
 * gym challenges with optional prizes. Logic mirrors assets/app/features6.js (the in-browser demo backend).
 * The grouped menu is front-end only (features6.js).
 */

defined( 'ABSPATH' ) || exit;

/* ================= install ================= */

function th_install_batch6() {
	global $wpdb;
	require_once ABSPATH . 'wp-admin/includes/upgrade.php';
	$c = $wpdb->get_charset_collate();
	dbDelta( 'CREATE TABLE ' . th_table( 'enrollments' ) . " (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		user_id bigint(20) unsigned NOT NULL,
		program_id bigint(20) unsigned NOT NULL,
		start_date date NOT NULL,
		scheduled_by bigint(20) unsigned NOT NULL,
		created_at datetime NOT NULL,
		PRIMARY KEY  (id),
		KEY user_id (user_id),
		KEY program_id (program_id)
	) $c;" );
	dbDelta( 'CREATE TABLE ' . th_table( 'challenge_extra' ) . " (
		challenge_id bigint(20) unsigned NOT NULL,
		gym_id bigint(20) unsigned NULL,
		prize varchar(200) NOT NULL DEFAULT '',
		PRIMARY KEY  (challenge_id),
		KEY gym_id (gym_id)
	) $c;" );
}
add_action( 'th_installed', 'th_install_batch6', 60 );

/* ================= program day plans ================= */

/** The plan: 1–84 day slots (repeats if shorter than the program), each { rest: true } or { workout: id }. Older programs without one get a plan from their workout list. */
function th_program_days( $p ) {
	$d = json_decode( (string) ( $p->days ?? '' ), true );
	if ( is_array( $d ) && $d && count( $d ) <= 84 ) {
		return $d;
	}
	$ws  = array_map( 'intval', (array) json_decode( (string) $p->workouts, true ) );
	$out = array_fill( 0, 7, array( 'rest' => true ) );
	foreach ( array_slice( $ws, 0, 4 ) as $i => $w ) {
		$out[ $i * 2 ] = array( 'workout' => $w );
	}
	return $out;
}
function th_program_plan( $p ) {
	$out = array();
	foreach ( th_program_days( $p ) as $i => $d ) {
		$w = ! empty( $d['workout'] ) ? get_post( (int) $d['workout'] ) : null;
		if ( ! $w || 'th_workout' !== $w->post_type ) {
			$out[] = array( 'day' => $i + 1, 'rest' => true );
			continue;
		}
		$items = array_map(
			function ( $it ) {
				return array( 'exercise_id' => (int) $it['exercise_id'], 'name' => get_the_title( (int) $it['exercise_id'] ), 'sets' => (int) $it['sets'], 'reps' => (string) $it['reps'], 'weight_kg' => isset( $it['weight_kg'] ) && '' !== $it['weight_kg'] && null !== $it['weight_kg'] ? (float) $it['weight_kg'] : null, 'rest_sec' => (int) ( $it['rest_sec'] ?? 0 ) );
			},
			th_workout_items( $w->ID )
		);
		$out[] = array( 'day' => $i + 1, 'rest' => false, 'workout_id' => $w->ID, 'title' => $w->post_title, 'items' => $items );
	}
	return $out;
}
add_filter(
	'th_program_out',
	function ( $out, $p ) {
		$out['plan'] = th_program_plan( $p );
		$out['increment_kg'] = (float) ( $p->increment_kg ?? 0 );
		return $out;
	},
	10,
	2
);

/** Check the 7 days sent by the builder. Returns a clean list or WP_Error. */
function th_program_days_validate( $me, $days ) {
	$days = array_values( (array) $days );
	if ( ! $days || count( $days ) > 84 ) {
		return th_err( 'th_program', 'A plan needs between 1 and 84 days.', 400 );
	}
	$clean = array();
	$any   = false;
	foreach ( $days as $i => $d ) {
		$d = (array) $d;
		if ( ! empty( $d['rest'] ) ) {
			$clean[] = array( 'rest' => true );
			continue;
		}
		$any   = true;
		$title = mb_substr( trim( sanitize_text_field( (string) ( $d['title'] ?? '' ) ) ), 0, 60 );
		if ( ! $title ) {
			return th_err( 'th_program', 'Name the workout on day ' . ( $i + 1 ) . '.', 400 );
		}
		$items = array();
		foreach ( (array) ( $d['items'] ?? array() ) as $it ) {
			$it = (array) $it;
			$ex = get_post( (int) ( $it['exercise_id'] ?? 0 ) );
			if ( ! $ex || 'th_exercise' !== $ex->post_type || ( 'publish' !== $ex->post_status && (int) $ex->post_author !== $me ) ) {
				continue;
			}
			$w       = $it['weight_kg'] ?? null;
			$items[] = array( 'exercise_id' => $ex->ID, 'sets' => max( 1, min( 20, (int) ( $it['sets'] ?? 3 ) ) ), 'reps' => mb_substr( sanitize_text_field( (string) ( $it['reps'] ?? '10' ) ), 0, 12 ) ?: '10', 'weight_kg' => null === $w || '' === $w ? null : max( 0, (float) $w ), 'rest_sec' => max( 0, min( 600, (int) ( $it['rest_sec'] ?? 0 ) ) ), 'superset' => '', 'notes' => mb_substr( sanitize_text_field( (string) ( $it['notes'] ?? '' ) ), 0, 120 ) );
		}
		if ( ! $items ) {
			return th_err( 'th_program', 'Add at least one exercise on day ' . ( $i + 1 ) . ', or make it a rest day.', 400 );
		}
		$clean[] = array( 'rest' => false, 'workout_id' => (int) ( $d['workout_id'] ?? 0 ), 'title' => $title, 'items' => $items );
	}
	return $any ? $clean : th_err( 'th_program', 'Add at least one training day.', 400 );
}
/** Save each training day as a workout that belongs to the program, then store the plan. */
function th_program_days_apply( $pid, $me, $clean ) {
	global $wpdb;
	$days = array();
	foreach ( $clean as $d ) {
		if ( $d['rest'] ) {
			$days[] = array( 'rest' => true );
			continue;
		}
		$wid = $d['workout_id'];
		$own = $wid && (int) get_post_meta( $wid, 'th_program_id', true ) === (int) $pid && (int) get_post_field( 'post_author', $wid ) === $me;
		if ( $own ) {
			wp_update_post( array( 'ID' => $wid, 'post_title' => $d['title'] ) );
		} else { // a day copied from a standalone workout gets its own copy, so editing it never changes the original
			$wid = wp_insert_post( array( 'post_type' => 'th_workout', 'post_status' => 'publish', 'post_title' => $d['title'], 'post_author' => $me ) );
			update_post_meta( $wid, 'th_program_id', (int) $pid );
			update_post_meta( $wid, 'th_is_template', 0 );
			update_post_meta( $wid, 'th_assigned', array() );
		}
		update_post_meta( $wid, 'th_items', $d['items'] );
		$days[] = array( 'workout' => (int) $wid );
	}
	$ws = array_values( array_unique( array_filter( array_map( function ( $d ) { return $d['workout'] ?? 0; }, $days ) ) ) );
	$wpdb->update( th_table( 'programs' ), array( 'days' => wp_json_encode( $days ), 'workouts' => wp_json_encode( $ws ) ), array( 'id' => $pid ) );
}

/* ================= calendar ================= */

/** Members can open and log the workouts of programs on their calendar. */
add_filter(
	'th_extra_workouts',
	function ( $ids, $uid ) {
		global $wpdb;
		foreach ( $wpdb->get_col( $wpdb->prepare( 'SELECT p.workouts FROM ' . th_table( 'enrollments' ) . ' e JOIN ' . th_table( 'programs' ) . ' p ON p.id = e.program_id WHERE e.user_id = %d', $uid ) ) as $w ) {
			$ids = array_merge( $ids, array_map( 'intval', (array) json_decode( $w, true ) ) );
		}
		return array_values( array_unique( $ids ) );
	},
	20,
	2
);
function th_enrollment_out( $e ) {
	global $wpdb;
	$p = th_program( (int) $e->program_id );
	if ( ! $p ) {
		return null;
	}
	$plan  = th_program_plan( $p );
	$weeks = max( 1, (int) $p->weeks );
	$n     = $weeks * 7;
	$inc   = (float) ( $p->increment_kg ?? 0 );
	$end   = th_add_days( $e->start_date, $n - 1 );
	$done  = array();
	foreach ( $wpdb->get_results( $wpdb->prepare( 'SELECT workout_id, DATE(started_at) d FROM ' . th_table( 'sessions' ) . ' WHERE user_id = %d AND started_at >= %s AND started_at < %s', $e->user_id, $e->start_date . ' 00:00:00', th_add_days( $end, 1 ) . ' 00:00:00' ) ) as $s ) {
		$done[ $s->d . ':' . $s->workout_id ] = true;
	}
	$days = array();
	for ( $i = 0; $i < $n; $i++ ) {
		$date   = th_add_days( $e->start_date, $i );
		$slot   = $plan[ $i % count( $plan ) ];
		$add    = $inc * intdiv( $i, 7 ); // weekly weight increase: week 1 is the starting weight
		$days[] = array(
			'date'    => $date,
			'day'     => $i + 1,
			'week'    => intdiv( $i, 7 ) + 1,
			'add_kg'  => $add,
			'rest'    => $slot['rest'],
			'workout' => $slot['rest'] ? null : array( 'id' => $slot['workout_id'], 'title' => $slot['title'], 'items' => array_map( function ( $it ) use ( $add ) { return array( 'name' => $it['name'], 'sets' => $it['sets'], 'reps' => $it['reps'], 'weight_kg' => $it['weight_kg'] ? $it['weight_kg'] + $add : $it['weight_kg'] ); }, $slot['items'] ) ),
			'done'    => ! $slot['rest'] && isset( $done[ $date . ':' . $slot['workout_id'] ] ),
		);
	}
	return array( 'id' => (int) $e->id, 'program_id' => (int) $p->id, 'title' => $p->title, 'trainer_name' => 'private' === $p->status ? 'AI planner' : get_the_author_meta( 'display_name', $p->trainer_id ), 'ai' => 'private' === $p->status, 'start' => $e->start_date, 'end' => $end, 'weeks' => $weeks, 'increment_kg' => $inc, 'scheduled_by' => (int) $e->scheduled_by !== (int) $e->user_id ? get_the_author_meta( 'display_name', $e->scheduled_by ) : null, 'days' => $days );
}

add_action( 'rest_api_init', 'th_register_batch6_routes' );

function th_register_batch6_routes() {
	$prog = th_mod_perm( 'sell_programs' );
	$r    = function ( $path, $method, $cb, $perm ) {
		register_rest_route( TH_NS, $path, array( 'methods' => $method, 'callback' => $cb, 'permission_callback' => $perm ) );
	};
	$r( '/calendar', 'GET', 'th_rest_calendar', $prog );
	$r( '/calendar', 'POST', 'th_rest_schedule', $prog );
	$r( '/calendar/(?P<id>\d+)', 'DELETE', 'th_rest_unschedule', $prog );
	$r( '/gyms/(?P<id>\d+)/challenges', 'POST', 'th_rest_gym_challenge', th_mod_perm( 'challenges' ) );
}

function th_rest_calendar( WP_REST_Request $q ) {
	global $wpdb;
	$uid = th_target_user( $q );
	if ( is_wp_error( $uid ) ) {
		return $uid;
	}
	$out = array_values( array_filter( array_map( 'th_enrollment_out', $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'enrollments' ) . ' WHERE user_id = %d ORDER BY start_date', $uid ) ) ) ) );
	usort( $out, function ( $a, $b ) { $t = th_today(); return ( $a['end'] < $t ) <=> ( $b['end'] < $t ) ?: strcmp( $a['start'], $b['start'] ); } );
	return $out;
}
function th_rest_schedule( WP_REST_Request $q ) {
	global $wpdb;
	$me    = get_current_user_id();
	$uid   = (int) $q['user_id'] ? (int) $q['user_id'] : $me;
	$p     = th_program( (int) $q['program_id'] );
	$start = (string) $q['start'];
	if ( ! $p ) {
		return th_err( 'th_not_found', 'Program not found.', 404 );
	}
	if ( ! preg_match( '/^\d{4}-\d{2}-\d{2}$/', $start ) ) {
		return th_err( 'th_date', 'Pick a start date.', 400 );
	}
	if ( $start < th_add_days( th_today(), -27 ) || $start > th_add_days( th_today(), 365 ) ) {
		return th_err( 'th_date', 'Pick a start date within the next year.', 400 );
	}
	if ( $uid !== $me ) {
		$ok = 'trainer' === th_user_role( $me ) && (int) $p->trainer_id === $me && in_array( $uid, array_map( 'intval', th_get_clients_of( $me ) ), true );
		if ( ! $ok ) {
			return th_err( 'th_forbidden', 'You can only schedule your own programs for your clients.', 403 );
		}
	} else {
		$owns = $wpdb->get_var( $wpdb->prepare( 'SELECT id FROM ' . th_table( 'purchases' ) . ' WHERE program_id = %d AND user_id = %d', $p->id, $me ) ) || $wpdb->get_var( $wpdb->prepare( 'SELECT id FROM ' . th_table( 'enrollments' ) . ' WHERE program_id = %d AND user_id = %d', $p->id, $me ) );
		if ( ! $owns ) {
			return th_err( 'th_forbidden', 'Buy the program first.', 403 );
		}
	}
	$wpdb->delete( th_table( 'enrollments' ), array( 'user_id' => $uid, 'program_id' => $p->id ) );
	$wpdb->insert( th_table( 'enrollments' ), array( 'user_id' => $uid, 'program_id' => $p->id, 'start_date' => $start, 'scheduled_by' => $me, 'created_at' => current_time( 'mysql' ) ) );
	do_action( 'th_program_scheduled', (int) $wpdb->insert_id, $uid, (int) $p->id, $start );
	return new WP_REST_Response( array( 'id' => (int) $wpdb->insert_id ), 201 );
}
function th_rest_unschedule( WP_REST_Request $q ) {
	global $wpdb;
	$me = get_current_user_id();
	$e  = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'enrollments' ) . ' WHERE id = %d', (int) $q['id'] ) );
	if ( ! $e || ( (int) $e->user_id !== $me && ! in_array( (int) $e->user_id, array_map( 'intval', th_get_clients_of( $me ) ), true ) ) ) {
		return th_err( 'th_not_found', 'Not found.', 404 );
	}
	$wpdb->delete( th_table( 'enrollments' ), array( 'id' => $e->id ) );
	return array( 'deleted' => true );
}

/* ================= gym challenges ================= */

function th_rest_gym_challenge( WP_REST_Request $q ) {
	global $wpdb;
	$me = get_current_user_id();
	$g  = th_gym_row( (int) $q['id'] );
	if ( ! $g || (int) $g->owner_id !== $me || ! th_gym_verified( $g ) ) {
		return th_err( 'th_forbidden', 'Only the verified owner of this gym can post challenges.', 403 );
	}
	$title  = mb_substr( trim( sanitize_text_field( (string) $q['title'] ) ), 0, 80 );
	$metric = (string) $q['metric'];
	if ( ! $title ) {
		return th_err( 'th_challenge', 'Give the challenge a name.', 400 );
	}
	if ( ! in_array( $metric, array( 'workouts', 'volume', 'weight_loss_pct' ), true ) ) {
		return th_err( 'th_challenge', 'Pick what to compete on.', 400 );
	}
	$period = in_array( $q['period'], array( 'week', 'month', 'custom' ), true ) ? $q['period'] : 'month';
	if ( 'custom' === $period ) {
		$s = (string) $q['start'];
		$e = (string) $q['end'];
		if ( ! preg_match( '/^\d{4}-\d{2}-\d{2}$/', $s ) || ! preg_match( '/^\d{4}-\d{2}-\d{2}$/', $e ) || $e < $s ) {
			return th_err( 'th_challenge', 'Pick a start and end date.', 400 );
		}
	} else {
		list( $s, $e ) = th_period_range( $period );
	}
	$wpdb->insert( th_table( 'challenges' ), array( 'kind' => 'gym', 'creator_id' => $me, 'title' => $title, 'metric' => $metric, 'period' => $period, 'start_date' => $s, 'end_date' => $e, 'audience' => 'everyone', 'members' => '[]', 'invited' => '[]', 'created_at' => current_time( 'mysql' ) ) );
	$cid = (int) $wpdb->insert_id;
	$wpdb->insert( th_table( 'challenge_extra' ), array( 'challenge_id' => $cid, 'gym_id' => (int) $g->id, 'prize' => mb_substr( trim( sanitize_text_field( (string) $q['prize'] ) ), 0, 200 ) ) );
	return new WP_REST_Response( array( 'id' => $cid ), 201 );
}
add_filter(
	'th_challenge_out',
	function ( $out ) {
		global $wpdb;
		$x = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'challenge_extra' ) . ' WHERE challenge_id = %d', $out['id'] ) );
		if ( $x ) {
			$g                = $x->gym_id ? th_gym_row( (int) $x->gym_id ) : null;
			$out['gym']       = $x->gym_id ? (int) $x->gym_id : null;
			$out['gym_name']  = $g ? $g->name : 'A gym';
			$out['prize']     = $x->prize;
		}
		return $out;
	}
);
/** A gym's page lists its running challenges. */
add_filter(
	'rest_post_dispatch',
	function ( $res, $server, $req ) {
		global $wpdb;
		if ( 'GET' !== $req->get_method() || $res->is_error() || ! preg_match( '#^/' . preg_quote( TH_NS, '#' ) . '/gyms/(\d+)$#', $req->get_route(), $m ) ) {
			return $res;
		}
		$d    = $res->get_data();
		$list = array();
		foreach ( $wpdb->get_col( $wpdb->prepare( 'SELECT challenge_id FROM ' . th_table( 'challenge_extra' ) . ' WHERE gym_id = %d', (int) $m[1] ) ) as $cid ) {
			$c = th_challenge_row( (int) $cid );
			if ( $c && $c['end'] >= th_today() ) {
				$list[] = th_challenge_out( $c );
			}
		}
		$d['challenges'] = $list;
		$res->set_data( $d );
		return $res;
	},
	10,
	3
);

/* ================= demo data ================= */

add_action( 'th_demo_seeded', 'th_demo_seed_batch6', 60 );

function th_demo_seed_batch6( $u ) {
	global $wpdb;
	th_install_batch6();
	$t    = th_table( 'programs' );
	$prog = function ( $trainer, $like ) use ( $wpdb, $t ) {
		return $wpdb->get_row( $wpdb->prepare( "SELECT * FROM $t WHERE trainer_id = %d AND title LIKE %s", $trainer, $like ) ); // phpcs:ignore
	};
	$set  = function ( $p, $title, $days ) use ( $wpdb, $t ) {
		$ws = array_values( array_unique( array_filter( array_map( function ( $d ) { return $d['workout'] ?? 0; }, $days ) ) ) );
		$wpdb->update( $t, array( 'title' => $title, 'weeks' => 4, 'days' => wp_json_encode( $days ), 'workouts' => wp_json_encode( $ws ) ), array( 'id' => $p->id ) );
	};
	$R    = array( 'rest' => true );
	$sam  = get_posts( array( 'post_type' => 'th_workout', 'author' => $u['sam'], 'fields' => 'ids', 'orderby' => 'ID', 'order' => 'ASC', 'numberposts' => 3 ) );
	$kai  = get_posts( array( 'post_type' => 'th_workout', 'author' => $u['kai'], 'fields' => 'ids', 'orderby' => 'ID', 'order' => 'ASC', 'numberposts' => 1 ) );
	$p1   = $prog( $u['sam'], '%strength starter%' );
	$p2   = $prog( $u['kai'], 'Hybrid engine%' );
	$p3   = $prog( $u['sam'], 'Glute%' );
	$W    = function ( $id ) {
		return array( 'workout' => (int) $id );
	};
	$set( $p1, '4-week strength starter', array( $W( $sam[0] ), $R, $W( $sam[1] ), $R, $W( $sam[2] ), $R, $R ) );
	$wpdb->update( $t, array( 'increment_kg' => 5 ), array( 'id' => $p1->id ) );
	$set( $p2, 'Hybrid engine: 4 weeks', array( $W( $kai[0] ), $R, $R, $W( $kai[0] ), $R, $W( $kai[0] ), $R ) );
	$set( $p3, $p3->title, array( $W( $sam[1] ), $R, $R, $R, $R, $R, $R ) );
	foreach ( array( array( $u['alex'], $p1->id, -9, $u['alex'] ), array( $u['ella'], $p2->id, -3, $u['ella'] ), array( $u['mia'], $p1->id, -2, $u['sam'] ) ) as $e ) {
		$wpdb->insert( th_table( 'enrollments' ), array( 'user_id' => $e[0], 'program_id' => $e[1], 'start_date' => th_add_days( th_today(), $e[2] ), 'scheduled_by' => $e[3], 'created_at' => current_time( 'mysql' ) ) );
	}
	$leah = (int) username_exists( 'leah' );
	$gym  = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'gyms' ) . ' WHERE owner_id = %d', $leah ) );
	if ( $gym ) {
		list( $s, $e ) = th_period_range( 'month' );
		$wpdb->insert( th_table( 'challenges' ), array( 'kind' => 'gym', 'creator_id' => $leah, 'title' => 'Newstead December lift-a-thon', 'metric' => 'volume', 'period' => 'month', 'start_date' => $s, 'end_date' => $e, 'audience' => 'everyone', 'members' => wp_json_encode( array( $u['mia'], $u['jack'], $u['alex'] ) ), 'invited' => '[]', 'created_at' => th_add_days( th_today(), -5 ) . ' 09:00:00' ) );
		$wpdb->insert( th_table( 'challenge_extra' ), array( 'challenge_id' => (int) $wpdb->insert_id, 'gym_id' => (int) $gym->id, 'prize' => 'Free month of membership and a Newstead Strength Co tee' ) );
	}
}

<?php
/**
 * Workout logging, per-exercise progress, personal bests and weigh-ins.
 */

defined( 'ABSPATH' ) || exit;

function th_range_start( $range ) {
	$map = array( '1m' => '-1 month', '3m' => '-3 months', '6m' => '-6 months', '1y' => '-1 year' );
	if ( isset( $map[ $range ] ) ) {
		return gmdate( 'Y-m-d H:i:s', strtotime( $map[ $range ] ) );
	}
	return '1970-01-01 00:00:00';
}

/** Epley estimated one-rep max. */
function th_e1rm( $weight, $reps ) {
	$reps = (int) $reps;
	if ( $reps <= 0 || $weight <= 0 ) {
		return 0.0;
	}
	return 1 === $reps ? (float) $weight : round( $weight * ( 1 + $reps / 30 ), 1 );
}

/**
 * Save a workout session with its sets.
 * $data = [ workout_id, client_ref, started_at, completed_at, notes, sets => [ [exercise_id, set_no, reps, weight_kg, rpe] ] ]
 * client_ref makes offline sync safe: re-sending the same session does not duplicate it.
 */
function th_log_session( $user_id, $data ) {
	global $wpdb;
	$st  = th_table( 'sessions' );
	$ref = isset( $data['client_ref'] ) ? substr( sanitize_text_field( $data['client_ref'] ), 0, 64 ) : null;
	if ( $ref ) {
		$existing = $wpdb->get_var( $wpdb->prepare( "SELECT id FROM $st WHERE user_id = %d AND client_ref = %s", $user_id, $ref ) );
		if ( $existing ) {
			return array( 'id' => (int) $existing, 'duplicate' => true );
		}
	}
	$started = ! empty( $data['started_at'] ) ? gmdate( 'Y-m-d H:i:s', strtotime( $data['started_at'] ) ) : current_time( 'mysql', true );
	$done    = ! empty( $data['completed_at'] ) ? gmdate( 'Y-m-d H:i:s', strtotime( $data['completed_at'] ) ) : $started;
	$wid     = ! empty( $data['workout_id'] ) && 'th_workout' === get_post_type( (int) $data['workout_id'] ) ? (int) $data['workout_id'] : null;

	$wpdb->insert(
		$st,
		array(
			'user_id'      => $user_id,
			'workout_id'   => $wid,
			'client_ref'   => $ref ? $ref : null,
			'started_at'   => $started,
			'completed_at' => $done,
			'notes'        => isset( $data['notes'] ) ? sanitize_textarea_field( $data['notes'] ) : null,
		)
	);
	$sid   = (int) $wpdb->insert_id;
	$count = 0;
	$no    = array();
	foreach ( (array) ( $data['sets'] ?? array() ) as $s ) {
		$ex = (int) ( $s['exercise_id'] ?? 0 );
		if ( ! $ex || 'th_exercise' !== get_post_type( $ex ) ) {
			continue;
		}
		$no[ $ex ] = isset( $no[ $ex ] ) ? $no[ $ex ] + 1 : 1;
		$wpdb->insert(
			th_table( 'sets' ),
			array(
				'session_id'   => $sid,
				'user_id'      => $user_id,
				'exercise_id'  => $ex,
				'set_no'       => isset( $s['set_no'] ) ? (int) $s['set_no'] : $no[ $ex ],
				'reps'         => max( 0, (int) ( $s['reps'] ?? 0 ) ),
				'weight_kg'    => max( 0, round( (float) ( $s['weight_kg'] ?? 0 ), 2 ) ),
				'rpe'          => isset( $s['rpe'] ) && '' !== $s['rpe'] ? min( 10, max( 0, (float) $s['rpe'] ) ) : null,
				'performed_at' => $started,
			)
		);
		$count++;
	}
	do_action( 'th_session_logged', $user_id, $sid );
	return array( 'id' => $sid, 'sets' => $count, 'duplicate' => false );
}

function th_sessions( $user_id, $limit = 20, $offset = 0 ) {
	global $wpdb;
	$st   = th_table( 'sessions' );
	$sets = th_table( 'sets' );
	$rows = $wpdb->get_results(
		$wpdb->prepare(
			"SELECT s.*, COUNT(x.id) AS set_count, COALESCE(SUM(x.reps * x.weight_kg),0) AS volume
			FROM $st s LEFT JOIN $sets x ON x.session_id = s.id
			WHERE s.user_id = %d GROUP BY s.id ORDER BY s.started_at DESC LIMIT %d OFFSET %d",
			$user_id,
			$limit,
			$offset
		)
	);
	return array_map(
		function ( $r ) {
			return array(
				'id'           => (int) $r->id,
				'workout_id'   => $r->workout_id ? (int) $r->workout_id : null,
				'workout'      => $r->workout_id ? get_the_title( $r->workout_id ) : 'Freestyle workout',
				'started_at'   => mysql_to_rfc3339( $r->started_at ),
				'completed_at' => $r->completed_at ? mysql_to_rfc3339( $r->completed_at ) : null,
				'set_count'    => (int) $r->set_count,
				'volume_kg'    => round( (float) $r->volume, 1 ),
				'notes'        => (string) $r->notes,
			);
		},
		$rows
	);
}

function th_session_sets( $session_id ) {
	global $wpdb;
	return $wpdb->get_results( $wpdb->prepare( 'SELECT exercise_id, set_no, reps, weight_kg, rpe FROM ' . th_table( 'sets' ) . ' WHERE session_id = %d ORDER BY id', $session_id ), ARRAY_A );
}

/** Exercises this user has logged, most-logged first. */
function th_logged_exercises( $user_id ) {
	global $wpdb;
	$rows = $wpdb->get_results(
		$wpdb->prepare(
			'SELECT exercise_id, COUNT(*) AS sets, MAX(performed_at) AS last FROM ' . th_table( 'sets' ) . ' WHERE user_id = %d GROUP BY exercise_id ORDER BY sets DESC',
			$user_id
		)
	);
	$out = array();
	foreach ( $rows as $r ) {
		$out[] = array(
			'exercise_id' => (int) $r->exercise_id,
			'name'        => get_the_title( $r->exercise_id ),
			'sets'        => (int) $r->sets,
			'last_logged' => mysql_to_rfc3339( $r->last ),
		);
	}
	return $out;
}

/**
 * Per-exercise chart data: one point per workout day.
 * Metrics: top_weight, e1rm, volume, reps.
 */
function th_exercise_series( $user_id, $exercise_id, $range = '3m' ) {
	global $wpdb;
	$rows = $wpdb->get_results(
		$wpdb->prepare(
			'SELECT DATE(performed_at) AS d, reps, weight_kg FROM ' . th_table( 'sets' ) . ' WHERE user_id = %d AND exercise_id = %d AND performed_at >= %s ORDER BY performed_at',
			$user_id,
			$exercise_id,
			th_range_start( $range )
		)
	);
	$days = array();
	foreach ( $rows as $r ) {
		$w = (float) $r->weight_kg;
		$n = (int) $r->reps;
		if ( ! isset( $days[ $r->d ] ) ) {
			$days[ $r->d ] = array( 'date' => $r->d, 'top_weight' => 0, 'e1rm' => 0, 'volume' => 0, 'reps' => 0, 'sets' => 0 );
		}
		$p                = &$days[ $r->d ];
		$p['top_weight']  = max( $p['top_weight'], $w );
		$p['e1rm']        = max( $p['e1rm'], th_e1rm( $w, $n ) );
		$p['volume']     += $w * $n;
		$p['reps']       += $n;
		$p['sets']++;
		unset( $p );
	}
	$points = array_values( $days );
	foreach ( $points as &$p ) {
		$p['volume'] = round( $p['volume'], 1 );
	}
	unset( $p );
	return array(
		'exercise_id' => (int) $exercise_id,
		'name'        => get_the_title( $exercise_id ),
		'range'       => $range,
		'points'      => $points,
		'best'        => th_exercise_best( $user_id, $exercise_id ),
	);
}

function th_exercise_best( $user_id, $exercise_id ) {
	global $wpdb;
	$rows = $wpdb->get_results(
		$wpdb->prepare( 'SELECT reps, weight_kg, performed_at FROM ' . th_table( 'sets' ) . ' WHERE user_id = %d AND exercise_id = %d', $user_id, $exercise_id )
	);
	$best = array( 'top_weight' => 0, 'top_weight_date' => null, 'e1rm' => 0, 'e1rm_date' => null, 'most_reps' => 0 );
	foreach ( $rows as $r ) {
		$w = (float) $r->weight_kg;
		$e = th_e1rm( $w, $r->reps );
		if ( $w > $best['top_weight'] ) {
			$best['top_weight']      = $w;
			$best['top_weight_date'] = substr( $r->performed_at, 0, 10 );
		}
		if ( $e > $best['e1rm'] ) {
			$best['e1rm']      = $e;
			$best['e1rm_date'] = substr( $r->performed_at, 0, 10 );
		}
		$best['most_reps'] = max( $best['most_reps'], (int) $r->reps );
	}
	return $best;
}

function th_personal_bests( $user_id ) {
	$out = array();
	foreach ( th_logged_exercises( $user_id ) as $ex ) {
		$out[] = array_merge( array( 'exercise_id' => $ex['exercise_id'], 'name' => $ex['name'] ), th_exercise_best( $user_id, $ex['exercise_id'] ) );
	}
	return $out;
}

/* ---------- Weigh-ins (Weight-loss tracking module) ---------- */

function th_weighins( $user_id, $range = 'all' ) {
	global $wpdb;
	$rows = $wpdb->get_results(
		$wpdb->prepare(
			'SELECT id, measured_on, weight_kg, body_fat, waist_cm, note FROM ' . th_table( 'weighins' ) . ' WHERE user_id = %d AND measured_on >= %s ORDER BY measured_on, id',
			$user_id,
			substr( th_range_start( $range ), 0, 10 )
		)
	);
	return array_map(
		function ( $r ) {
			return array(
				'id'          => (int) $r->id,
				'date'        => $r->measured_on,
				'weight_kg'   => (float) $r->weight_kg,
				'body_fat'    => null === $r->body_fat ? null : (float) $r->body_fat,
				'waist_cm'    => null === $r->waist_cm ? null : (float) $r->waist_cm,
				'note'        => (string) $r->note,
			);
		},
		$rows
	);
}

function th_add_weighin( $user_id, $data ) {
	global $wpdb;
	$w = (float) ( $data['weight_kg'] ?? 0 );
	if ( $w < 20 || $w > 400 ) {
		return new WP_Error( 'th_bad_weight', 'Weight must be between 20 and 400 kg.', array( 'status' => 400 ) );
	}
	$date = ! empty( $data['date'] ) ? gmdate( 'Y-m-d', strtotime( $data['date'] ) ) : current_time( 'Y-m-d' );
	// Same weight on the same day twice is a replay from offline mode, not a new weigh-in.
	$dup = $wpdb->get_var( $wpdb->prepare( 'SELECT id FROM ' . th_table( 'weighins' ) . ' WHERE user_id = %d AND measured_on = %s AND weight_kg = %f', $user_id, $date, round( $w, 2 ) ) );
	if ( $dup ) {
		return (int) $dup;
	}
	$wpdb->insert(
		th_table( 'weighins' ),
		array(
			'user_id'     => $user_id,
			'measured_on' => $date,
			'weight_kg'   => round( $w, 2 ),
			'body_fat'    => isset( $data['body_fat'] ) && '' !== $data['body_fat'] ? (float) $data['body_fat'] : null,
			'waist_cm'    => isset( $data['waist_cm'] ) && '' !== $data['waist_cm'] ? (float) $data['waist_cm'] : null,
			'note'        => isset( $data['note'] ) ? substr( sanitize_text_field( $data['note'] ), 0, 255 ) : null,
		)
	);
	return (int) $wpdb->insert_id;
}

function th_delete_weighin( $user_id, $id ) {
	global $wpdb;
	return (bool) $wpdb->delete( th_table( 'weighins' ), array( 'id' => (int) $id, 'user_id' => (int) $user_id ) );
}

function th_weight_goal( $user_id ) {
	$g = get_user_meta( $user_id, 'th_goal_weight', true );
	return array(
		'goal_weight_kg' => '' === $g ? null : (float) $g,
		'goal_date'      => get_user_meta( $user_id, 'th_goal_date', true ) ?: null,
	);
}

/**
 * Smoothed trend (exponential moving average, like a "trend weight") plus
 * weekly rate of change over the last 4 weeks.
 */
function th_weight_summary( $user_id, $range = 'all' ) {
	$all   = th_weighins( $user_id, 'all' );
	$trend = null;
	foreach ( $all as &$w ) {
		$trend          = null === $trend ? $w['weight_kg'] : $trend + 0.25 * ( $w['weight_kg'] - $trend );
		$w['trend_kg']  = round( $trend, 2 );
	}
	unset( $w );
	$start   = substr( th_range_start( $range ), 0, 10 );
	$visible = array_values( array_filter( $all, function ( $w ) use ( $start ) { return $w['date'] >= $start; } ) );

	$rate = null;
	if ( count( $all ) >= 2 ) {
		$last   = end( $all );
		$cut    = gmdate( 'Y-m-d', strtotime( $last['date'] . ' -28 days' ) );
		$window = array_values( array_filter( $all, function ( $w ) use ( $cut ) { return $w['date'] >= $cut; } ) );
		if ( count( $window ) >= 2 ) {
			$days = ( strtotime( $last['date'] ) - strtotime( $window[0]['date'] ) ) / DAY_IN_SECONDS;
			if ( $days > 0 ) {
				$rate = round( ( $last['trend_kg'] - $window[0]['trend_kg'] ) / $days * 7, 2 );
			}
		}
	}
	$goal = th_weight_goal( $user_id );
	$cur  = $all ? end( $all ) : null;
	$eta  = null;
	if ( $cur && null !== $goal['goal_weight_kg'] && $rate && ( $goal['goal_weight_kg'] - $cur['trend_kg'] ) / $rate > 0 ) {
		$weeks = ( $goal['goal_weight_kg'] - $cur['trend_kg'] ) / $rate;
		$eta   = gmdate( 'Y-m-d', strtotime( $cur['date'] ) + (int) round( $weeks * WEEK_IN_SECONDS ) );
	}
	return array(
		'entries'          => $visible,
		'current_kg'       => $cur ? $cur['weight_kg'] : null,
		'trend_kg'         => $cur ? $cur['trend_kg'] : null,
		'start_kg'         => $all ? $all[0]['weight_kg'] : null,
		'change_kg'        => $all ? round( $cur['trend_kg'] - $all[0]['weight_kg'], 2 ) : null,
		'weekly_rate_kg'   => $rate,
		'goal_weight_kg'   => $goal['goal_weight_kg'],
		'goal_date'        => $goal['goal_date'],
		'projected_goal_date' => $eta,
	);
}

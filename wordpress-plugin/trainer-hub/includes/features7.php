<?php
/**
 * Batch 7: the routine planner. The app builds the plan from the member's goal, equipment and
 * injuries (TH.PLANNER in assets/app/features7.js, shared with the mobile app); this file checks
 * and saves it as the member's private program and puts it on their calendar.
 * Premium for solo users unless the admin marks it Free (Admin > Billing, option th_premium_modules).
 */

defined( 'ABSPATH' ) || exit;

const TH_PLANNER_GOALS  = array( 'strength' => 'Get stronger', 'muscle' => 'Build muscle', 'fat_loss' => 'Lose fat', 'fitness' => 'General fitness', 'endurance' => 'Endurance' );
const TH_PLANNER_LIMITS = array( 'lower_back', 'knee', 'shoulder', 'wrist', 'hip', 'ankle', 'pregnant', 'blood_pressure', 'heart' );
const TH_PLANNER_CLEAR  = array( 'pregnant', 'blood_pressure', 'heart' );

add_action( 'rest_api_init', 'th_register_batch7_routes' );

function th_register_batch7_routes() {
	$members = th_perm( array( 'client', 'solo' ) );
	register_rest_route( TH_NS, '/planner', array(
		array( 'methods' => 'GET', 'callback' => 'th_rest_planner', 'permission_callback' => $members ),
		array( 'methods' => 'POST', 'callback' => 'th_rest_save_planner', 'permission_callback' => $members ),
	) );
	register_rest_route( TH_NS, '/planner/history', array( 'methods' => 'GET', 'callback' => 'th_rest_planner_history', 'permission_callback' => $members ) );
	register_rest_route( TH_NS, '/planner/settings', array( 'methods' => 'POST', 'callback' => 'th_rest_planner_settings', 'permission_callback' => $members ) );
	register_rest_route( TH_NS, '/planner/workout', array( 'methods' => 'POST', 'callback' => 'th_rest_planner_workout', 'permission_callback' => $members ) );
}

/** The member's saved answers and their current planner program. */
function th_rest_planner() {
	global $wpdb;
	$me  = get_current_user_id();
	$pid = (int) get_user_meta( $me, 'th_planner_program', true );
	$p   = $pid ? th_program( $pid ) : null;
	$e   = $p ? $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'enrollments' ) . ' WHERE user_id = %d AND program_id = %d', $me, $pid ) ) : null;
	$in  = get_user_meta( $me, 'th_planner', true );
	$pp  = get_user_meta( $me, 'th_planner_prefs', true );
	return array( 'inputs' => is_array( $in ) ? $in : null, 'prefs' => (object) ( $pp['prefs'] ?? array() ), 'fresh' => (object) ( $pp['fresh'] ?? array() ), 'program_id' => $p ? (int) $p->id : null, 'start' => $e ? $e->start_date : null );
}

/** Clean the answers the member gave (stored so the form opens filled in next time). */
function th_planner_inputs( $in ) {
	$in = (array) $in;
	$pick = function ( $list, $allowed ) {
		return array_values( array_intersect( array_map( 'sanitize_key', (array) $list ), $allowed ) );
	};
	return array(
		'goal'      => isset( TH_PLANNER_GOALS[ $in['goal'] ?? '' ] ) ? $in['goal'] : 'fitness',
		'level'     => in_array( $in['level'] ?? '', array( 'beginner', 'intermediate', 'advanced' ), true ) ? $in['level'] : 'beginner',
		'split'     => in_array( $in['split'] ?? '', array( 'auto', 'full', 'upper_lower', 'ppl' ), true ) ? $in['split'] : 'auto',
		'variety'   => in_array( $in['variety'] ?? '', array( 'low', 'med', 'high' ), true ) ? $in['variety'] : 'med',
		'warmup'    => ! empty( $in['warmup'] ),
		'cardio'    => ! empty( $in['cardio'] ),
		'profiles'  => array_values( array_map( function ( $p ) { $p = (array) $p; return array( 'name' => mb_substr( sanitize_text_field( (string) ( $p['name'] ?? 'Gym' ) ), 0, 30 ), 'equipment' => array_values( array_intersect( (array) ( $p['equipment'] ?? array() ), array( 'Dumbbell', 'Barbell', 'Machine', 'Cable', 'Kettlebell', 'Sled', 'Bodyweight' ) ) ), 'brands' => array_values( array_intersect( (array) ( $p['brands'] ?? array() ), array_keys( th_planner_brands() ) ) ) ); }, array_slice( (array) ( $in['profiles'] ?? array() ), 0, 4 ) ) ),
		'profile'   => max( 0, min( 3, (int) ( $in['profile'] ?? 0 ) ) ),
		'v'         => (int) ( $in['v'] ?? 0 ),
		'roster'    => array_values( array_unique( array_filter( array_map( 'intval', (array) ( $in['roster'] ?? array() ) ), function ( $d ) { return $d >= 0 && $d <= 13; } ) ) ),
		'rosterStart' => preg_match( '/^\d{4}-\d{2}-\d{2}$/', (string) ( $in['rosterStart'] ?? '' ) ) ? (string) $in['rosterStart'] : gmdate( 'Y-m-d' ),
		'weekdays'  => array_values( array_unique( array_filter( array_map( 'intval', (array) ( $in['weekdays'] ?? array() ) ), function ( $d ) { return $d >= 1 && $d <= 7; } ) ) ),
		'minutes'   => in_array( (int) ( $in['minutes'] ?? 45 ), array( 30, 45, 60, 75 ), true ) ? (int) $in['minutes'] : 45,
		'equipment' => array_values( array_intersect( (array) ( $in['equipment'] ?? array() ), array( 'Dumbbell', 'Barbell', 'Machine', 'Cable', 'Kettlebell', 'Sled', 'Bodyweight' ) ) ),
		'brands'    => array_values( array_intersect( (array) ( $in['brands'] ?? array() ), array_keys( th_planner_brands() ) ) ),
		'bodyweight' => ( $bw = (float) ( $in['bodyweight'] ?? 0 ) ) >= 30 && $bw <= 250 ? round( $bw, 1 ) : '',
		'sex'       => in_array( $in['sex'] ?? '', array( 'female', 'male' ), true ) ? $in['sex'] : '',
		'limits'    => $pick( $in['limits'] ?? array(), TH_PLANNER_LIMITS ),
		'other'     => mb_substr( sanitize_text_field( (string) ( $in['other'] ?? '' ) ), 0, 300 ),
		'cleared'   => ! empty( $in['cleared'] ),
	);
}

function th_rest_save_planner( WP_REST_Request $q ) {
	global $wpdb;
	$me   = get_current_user_id();
	$mods = th_modules_for_user( $me );
	if ( empty( $mods['planner'] ) ) {
		return in_array( 'planner', th_premium_locked( $me ), true ) ? th_err( 'th_premium', 'The AI planner is a Premium feature.', 402 ) : th_err( 'th_module_off', 'This feature is switched off.', 403 );
	}
	$d   = $q->get_json_params();
	$in  = th_planner_inputs( $d['inputs'] ?? array() );
	$raw = (array) ( $d['inputs'] ?? array() );
	if ( ! isset( TH_PLANNER_GOALS[ $raw['goal'] ?? '' ] ) ) {
		return th_err( 'th_planner', 'Pick a goal.', 400 );
	}
	if ( array_intersect( TH_PLANNER_CLEAR, $in['limits'] ) && ! $in['cleared'] ) {
		return th_err( 'th_planner', 'Tick the box to confirm a doctor has cleared you to exercise.', 400 );
	}
	$start = (string) ( $d['start'] ?? '' );
	if ( ! preg_match( '/^\d{4}-\d{2}-\d{2}$/', $start ) || $start < th_add_days( th_today(), -27 ) || $start > th_add_days( th_today(), 365 ) ) {
		return th_err( 'th_planner', 'Pick a start date within the next year.', 400 );
	}
	// Only library exercises that are live; empty training days become rest days.
	$days = array();
	foreach ( array_slice( (array) ( $d['days'] ?? array() ), 0, 14 ) as $x ) {
		$x     = (array) $x;
		$items = array_values( array_filter( (array) ( $x['items'] ?? array() ), function ( $it ) { $p = get_post( (int) ( ( (array) $it )['exercise_id'] ?? 0 ) ); return $p && 'th_exercise' === $p->post_type && 'publish' === $p->post_status; } ) );
		$days[] = ! empty( $x['rest'] ) || ! $items ? array( 'rest' => true ) : array( 'rest' => false, 'title' => mb_substr( (string) ( $x['title'] ?? 'Workout' ), 0, 60 ), 'items' => $items );
	}
	$clean = th_program_days_validate( $me, $days );
	if ( is_wp_error( $clean ) ) {
		return $clean;
	}
	// One planner plan at a time: replace the last one.
	$old = (int) get_user_meta( $me, 'th_planner_program', true );
	if ( $old && ( $op = th_program( $old ) ) && (int) $op->trainer_id === $me && 'private' === $op->status ) {
		$wpdb->delete( th_table( 'enrollments' ), array( 'program_id' => $old, 'user_id' => $me ) );
		foreach ( get_posts( array( 'post_type' => 'th_workout', 'author' => $me, 'numberposts' => -1, 'fields' => 'ids', 'meta_key' => 'th_program_id', 'meta_value' => $old ) ) as $wid ) { // phpcs:ignore
			wp_trash_post( $wid );
		}
		$wpdb->delete( th_table( 'programs' ), array( 'id' => $old ) );
	}
	$wpdb->insert( th_table( 'programs' ), array( 'trainer_id' => $me, 'title' => 'My plan: ' . TH_PLANNER_GOALS[ $raw['goal'] ], 'description' => 'Built by the AI planner.', 'price' => 0, 'weeks' => max( 1, min( 12, (int) ( $d['weeks'] ?? 1 ) ) ), 'workouts' => '[]', 'status' => 'private', 'created_at' => current_time( 'mysql' ) ) );
	$pid = (int) $wpdb->insert_id;
	th_program_days_apply( $pid, $me, $clean );
	$wpdb->insert( th_table( 'enrollments' ), array( 'user_id' => $me, 'program_id' => $pid, 'start_date' => $start, 'scheduled_by' => $me, 'created_at' => current_time( 'mysql' ) ) );
	update_user_meta( $me, 'th_planner', $in );
	update_user_meta( $me, 'th_planner_program', $pid );
	return array( 'program_id' => $pid );
}

/** Home-friendly and joint-friendly exercises the planner needs. Added once on install or upgrade; existing titles are left alone. */
function th_planner_exercises() {
	return array(
		array( 'Glute Bridge', 'Glutes', 'Bodyweight', 'Strength' ),
		array( 'Dumbbell Romanian Deadlift', 'Hamstrings', 'Dumbbell', 'Strength' ),
		array( 'Step-up', 'Quads', 'Dumbbell', 'Strength' ),
		array( 'Dead Bug', 'Core', 'Bodyweight', 'Core' ),
		array( 'Side Plank', 'Core', 'Bodyweight', 'Core' ),
		array( 'Bird Dog', 'Core', 'Bodyweight', 'Core' ),
		array( 'Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 'Strength' ),
		array( 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 'Strength' ),
	);
}
add_action( 'th_installed', 'th_planner_seed_exercises', 70 );
function th_planner_seed_exercises() {
	$admins = get_users( array( 'role' => 'administrator', 'number' => 1, 'fields' => 'ID' ) );
	$list = th_planner_exercises();
	foreach ( th_planner_catalog() as $line => $machines ) { // branded gym machines, e.g. "Hammer Strength Iso-Lateral Row"
		foreach ( $machines as $m ) {
			$list[] = array( $line . ' ' . $m[0], $m[1], 'Machine', 'Strength' );
		}
	}
	foreach ( $list as $e ) {
		if ( get_posts( array( 'post_type' => 'th_exercise', 'title' => $e[0], 'post_status' => 'any', 'numberposts' => 1, 'fields' => 'ids' ) ) ) {
			continue;
		}
		$id = wp_insert_post( array( 'post_type' => 'th_exercise', 'post_status' => 'publish', 'post_title' => $e[0], 'post_author' => $admins ? (int) $admins[0] : 1 ) );
		update_post_meta( $id, 'th_muscle_group', $e[1] );
		update_post_meta( $id, 'th_equipment', $e[2] );
		update_post_meta( $id, 'th_category', $e[3] );
	}
}

/** Brand => product line prefix used in exercise names (matches TH.PLANNER.brands in features7.js). */
function th_planner_brands() {
	return array( 'Hammer Strength' => 'Hammer Strength', 'Life Fitness' => 'Life Fitness Insignia', 'Technogym' => 'Technogym Selection 900', 'Matrix' => 'Matrix Ultra', 'Cybex' => 'Cybex Eagle NX', 'Precor' => 'Precor Resolute' );
}
/** Machines added to the exercise library for each product line (matches TH.PLANNER.catalog). Admins can add more in the library: name them "<line> <machine>". */
function th_planner_catalog() {
	return array(
		'Hammer Strength'         => array( array( 'Iso-Lateral Bench Press', 'Chest' ), array( 'Iso-Lateral Incline Press', 'Chest' ), array( 'Iso-Lateral Shoulder Press', 'Shoulders' ), array( 'Iso-Lateral Front Lat Pulldown', 'Back' ), array( 'Iso-Lateral Row', 'Back' ), array( 'Iso-Lateral Leg Press', 'Quads' ), array( 'Iso-Lateral Leg Extension', 'Quads' ), array( 'Iso-Lateral Kneeling Leg Curl', 'Hamstrings' ) ),
		'Life Fitness Insignia'   => array( array( 'Chest Press', 'Chest' ), array( 'Shoulder Press', 'Shoulders' ), array( 'Lat Pulldown', 'Back' ), array( 'Row', 'Back' ), array( 'Leg Press', 'Quads' ), array( 'Leg Extension', 'Quads' ), array( 'Seated Leg Curl', 'Hamstrings' ), array( 'Biceps Curl', 'Biceps' ), array( 'Triceps Extension', 'Triceps' ) ),
		'Technogym Selection 900' => array( array( 'Chest Press', 'Chest' ), array( 'Shoulder Press', 'Shoulders' ), array( 'Lat Machine', 'Back' ), array( 'Low Row', 'Back' ), array( 'Leg Press', 'Quads' ), array( 'Leg Extension', 'Quads' ), array( 'Leg Curl', 'Hamstrings' ), array( 'Pectoral', 'Chest' ) ),
		'Matrix Ultra'            => array( array( 'Chest Press', 'Chest' ), array( 'Shoulder Press', 'Shoulders' ), array( 'Lat Pulldown', 'Back' ), array( 'Seated Row', 'Back' ), array( 'Leg Press', 'Quads' ), array( 'Leg Extension', 'Quads' ), array( 'Seated Leg Curl', 'Hamstrings' ) ),
		'Cybex Eagle NX'          => array( array( 'Chest Press', 'Chest' ), array( 'Overhead Press', 'Shoulders' ), array( 'Pulldown', 'Back' ), array( 'Row', 'Back' ), array( 'Leg Press', 'Quads' ), array( 'Leg Extension', 'Quads' ), array( 'Seated Leg Curl', 'Hamstrings' ) ),
		'Precor Resolute'         => array( array( 'Chest Press', 'Chest' ), array( 'Shoulder Press', 'Shoulders' ), array( 'Pulldown', 'Back' ), array( 'Seated Row', 'Back' ), array( 'Leg Extension', 'Quads' ), array( 'Seated Leg Curl', 'Hamstrings' ) ),
	);
}

/** Premium/module check shared by the planner write routes. */
function th_planner_allowed( $me ) {
	$mods = th_modules_for_user( $me );
	if ( ! empty( $mods['planner'] ) ) {
		return true;
	}
	return in_array( 'planner', th_premium_locked( $me ), true ) ? th_err( 'th_premium', 'The AI planner is a Premium feature.', 402 ) : th_err( 'th_module_off', 'This feature is switched off.', 403 );
}

/** The member's logged sets for the last 180 days: the planner works out muscle recovery and strength from these. */
function th_rest_planner_history() {
	global $wpdb;
	$me   = get_current_user_id();
	$rows = $wpdb->get_results( $wpdb->prepare( 'SELECT s.started_at, x.exercise_id, x.weight_kg, x.reps FROM ' . th_table( 'sessions' ) . ' s JOIN ' . th_table( 'sets' ) . ' x ON x.session_id = s.id WHERE s.user_id = %d AND s.started_at >= %s ORDER BY s.started_at', $me, th_add_days( th_today(), -180 ) . ' 00:00:00' ) );
	return array( 'sets' => array_map( function ( $r ) { return array( 'date' => $r->started_at, 'exercise_id' => (int) $r->exercise_id, 'kg' => (float) $r->weight_kg, 'reps' => (int) $r->reps ); }, $rows ) );
}

/** Save answers, exercise feedback (more / less / exclude) and muscles marked as recovered. */
function th_rest_planner_settings( WP_REST_Request $q ) {
	$me = get_current_user_id();
	$ok = th_planner_allowed( $me );
	if ( true !== $ok ) {
		return $ok;
	}
	$d = $q->get_json_params();
	if ( isset( $d['inputs'] ) ) {
		update_user_meta( $me, 'th_planner', th_planner_inputs( $d['inputs'] ) );
	}
	$pp = get_user_meta( $me, 'th_planner_prefs', true );
	$pp = is_array( $pp ) ? $pp : array();
	if ( isset( $d['prefs'] ) ) {
		$pp['prefs'] = array();
		foreach ( array_slice( (array) $d['prefs'], 0, 300, true ) as $id => $v ) {
			if ( in_array( $v, array( 'more', 'less', 'exclude' ), true ) && (int) $id > 0 ) {
				$pp['prefs'][ (int) $id ] = $v;
			}
		}
	}
	if ( isset( $d['fresh'] ) ) {
		$pp['fresh'] = array();
		foreach ( (array) $d['fresh'] as $m => $t ) {
			if ( in_array( $m, array( 'Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Core', 'Quads', 'Hamstrings', 'Glutes', 'Calves' ), true ) && preg_match( '/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/', (string) $t ) ) {
				$pp['fresh'][ $m ] = $t;
			}
		}
	}
	update_user_meta( $me, 'th_planner_prefs', $pp );
	return true;
}

/** Save today's generated workout as the member's "today" workout so it can be started and logged like any other. */
function th_rest_planner_workout( WP_REST_Request $q ) {
	$me = get_current_user_id();
	$ok = th_planner_allowed( $me );
	if ( true !== $ok ) {
		return $ok;
	}
	$d     = $q->get_json_params();
	$items = array();
	foreach ( array_slice( (array) ( $d['items'] ?? array() ), 0, 12 ) as $it ) {
		$it = (array) $it;
		$ex = get_post( (int) ( $it['exercise_id'] ?? 0 ) );
		if ( ! $ex || 'th_exercise' !== $ex->post_type || 'publish' !== $ex->post_status ) {
			continue;
		}
		$w       = $it['weight_kg'] ?? null;
		$items[] = array( 'exercise_id' => $ex->ID, 'sets' => max( 1, min( 20, (int) ( $it['sets'] ?? 3 ) ) ), 'reps' => mb_substr( sanitize_text_field( (string) ( $it['reps'] ?? '10' ) ), 0, 12 ) ?: '10', 'weight_kg' => null === $w || '' === $w ? null : max( 0, (float) $w ), 'rest_sec' => max( 0, min( 600, (int) ( $it['rest_sec'] ?? 0 ) ) ), 'superset' => '', 'notes' => mb_substr( sanitize_text_field( (string) ( $it['notes'] ?? '' ) ), 0, 200 ) );
	}
	if ( ! $items ) {
		return th_err( 'th_planner', 'The workout has no exercises.', 400 );
	}
	$title = mb_substr( sanitize_text_field( (string) ( $d['title'] ?? "Today's workout" ) ), 0, 60 );
	$wid   = (int) get_user_meta( $me, 'th_planner_today', true );
	if ( $wid && get_post( $wid ) && (int) get_post_field( 'post_author', $wid ) === $me ) {
		wp_update_post( array( 'ID' => $wid, 'post_title' => $title, 'post_status' => 'publish' ) );
	} else {
		$wid = wp_insert_post( array( 'post_type' => 'th_workout', 'post_status' => 'publish', 'post_title' => $title, 'post_author' => $me ) );
		update_post_meta( $wid, 'th_is_template', 0 );
		update_post_meta( $wid, 'th_assigned', array() );
		update_user_meta( $me, 'th_planner_today', $wid );
	}
	update_post_meta( $wid, 'th_items', $items );
	return array( 'workout_id' => (int) $wid );
}

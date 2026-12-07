<?php
/**
 * Activation: database tables, roles, starter exercise library.
 */

defined( 'ABSPATH' ) || exit;

function th_table( $name ) {
	global $wpdb;
	return $wpdb->prefix . 'th_' . $name;
}

function th_cpt_caps( $singular, $plural ) {
	return array(
		"edit_{$plural}", "edit_published_{$plural}", "publish_{$plural}", "delete_{$plural}",
		"delete_published_{$plural}", "read_private_{$plural}", "edit_others_{$plural}",
		"delete_others_{$plural}", "edit_private_{$plural}", "delete_private_{$plural}",
	);
}

function th_activate() {
	global $wpdb;
	require_once ABSPATH . 'wp-admin/includes/upgrade.php';
	$c = $wpdb->get_charset_collate();

	dbDelta( 'CREATE TABLE ' . th_table( 'links' ) . " (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		trainer_id bigint(20) unsigned NOT NULL,
		client_id bigint(20) unsigned NOT NULL,
		status varchar(20) NOT NULL DEFAULT 'active',
		created_at datetime NOT NULL,
		ended_at datetime NULL,
		PRIMARY KEY  (id),
		UNIQUE KEY trainer_client (trainer_id,client_id),
		KEY client_id (client_id)
	) $c;" );

	dbDelta( 'CREATE TABLE ' . th_table( 'sessions' ) . " (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		user_id bigint(20) unsigned NOT NULL,
		workout_id bigint(20) unsigned NULL,
		client_ref varchar(64) NULL,
		started_at datetime NOT NULL,
		completed_at datetime NULL,
		notes text NULL,
		PRIMARY KEY  (id),
		UNIQUE KEY user_ref (user_id,client_ref),
		KEY user_started (user_id,started_at)
	) $c;" );

	dbDelta( 'CREATE TABLE ' . th_table( 'sets' ) . " (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		session_id bigint(20) unsigned NOT NULL,
		user_id bigint(20) unsigned NOT NULL,
		exercise_id bigint(20) unsigned NOT NULL,
		set_no smallint(5) unsigned NOT NULL DEFAULT 1,
		reps smallint(5) unsigned NOT NULL DEFAULT 0,
		weight_kg decimal(7,2) NOT NULL DEFAULT 0,
		rpe decimal(3,1) NULL,
		performed_at datetime NOT NULL,
		PRIMARY KEY  (id),
		KEY user_exercise (user_id,exercise_id,performed_at),
		KEY session_id (session_id)
	) $c;" );

	dbDelta( 'CREATE TABLE ' . th_table( 'weighins' ) . " (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		user_id bigint(20) unsigned NOT NULL,
		measured_on date NOT NULL,
		weight_kg decimal(6,2) NOT NULL,
		body_fat decimal(4,1) NULL,
		waist_cm decimal(5,1) NULL,
		note varchar(255) NULL,
		PRIMARY KEY  (id),
		KEY user_date (user_id,measured_on)
	) $c;" );

	th_create_reports_table();
	th_register_roles();
	th_register_post_types();
	th_seed_exercises();

	if ( false === get_option( 'th_billing' ) ) {
		add_option(
			'th_billing',
			array(
				'currency'          => 'aud',
				'free_clients'      => 2,
				'price_per_client'  => 2.00,
				'solo_annual_price' => 39.99,
				'stripe_secret'     => '',
				'stripe_publishable'=> '',
				'stripe_price_id'   => '',
				'stripe_webhook'    => '',
			)
		);
	}
	if ( false === get_option( 'th_settings' ) ) {
		add_option( 'th_settings', array( 'allow_registration' => 1, 'approve_trainers' => 1, 'energy_unit' => 'kj' ) );
	}

	do_action( 'th_installed' );
	update_option( 'th_db_version', TH_VERSION );
	if ( function_exists( 'th_app_rewrite' ) ) {
		th_app_rewrite(); // init has already run during activation
	}
	flush_rewrite_rules();
}

function th_register_roles() {
	$workout_caps  = th_cpt_caps( 'th_workout', 'th_workouts' );
	$exercise_caps = th_cpt_caps( 'th_exercise', 'th_exercises' );

	$trainer = array(
		'read'                   => true,
		'upload_files'           => true,
		'th_trainer'             => true,
		'edit_th_workouts'       => true,
		'edit_published_th_workouts' => true,
		'publish_th_workouts'    => true,
		'delete_th_workouts'     => true,
		'delete_published_th_workouts' => true,
		'edit_th_exercises'      => true,
		'edit_published_th_exercises' => true,
		'delete_th_exercises'    => true,
	);

	remove_role( 'th_trainer' );
	remove_role( 'th_client' );
	remove_role( 'th_solo' );
	add_role( 'th_trainer', 'Trainer', $trainer );
	add_role( 'th_client', 'Client', array( 'read' => true, 'th_client' => true ) );
	add_role( 'th_solo', 'Solo user', array( 'read' => true, 'th_solo' => true ) );

	$admin = get_role( 'administrator' );
	if ( $admin ) {
		foreach ( array_merge( $workout_caps, $exercise_caps, array( 'th_manage' ) ) as $cap ) {
			$admin->add_cap( $cap );
		}
	}
}

/** Role helpers. */
function th_user_role( $user_id ) {
	$u = get_userdata( $user_id );
	if ( ! $u ) {
		return '';
	}
	foreach ( array( 'administrator' => 'admin', 'th_trainer' => 'trainer', 'th_client' => 'client', 'th_solo' => 'solo' ) as $r => $label ) {
		if ( in_array( $r, (array) $u->roles, true ) ) {
			return $label;
		}
	}
	return 'other';
}

function th_is_trainer( $user_id = 0 ) {
	return 'trainer' === th_user_role( $user_id ? $user_id : get_current_user_id() );
}

function th_starter_exercises() {
	// name, muscle group, equipment, category
	return array(
		array( 'Barbell Back Squat', 'Quads', 'Barbell', 'Strength' ),
		array( 'Front Squat', 'Quads', 'Barbell', 'Strength' ),
		array( 'Goblet Squat', 'Quads', 'Dumbbell', 'Strength' ),
		array( 'Leg Press', 'Quads', 'Machine', 'Strength' ),
		array( 'Bulgarian Split Squat', 'Quads', 'Dumbbell', 'Strength' ),
		array( 'Walking Lunge', 'Quads', 'Dumbbell', 'Strength' ),
		array( 'Conventional Deadlift', 'Hamstrings', 'Barbell', 'Strength' ),
		array( 'Romanian Deadlift', 'Hamstrings', 'Barbell', 'Strength' ),
		array( 'Lying Leg Curl', 'Hamstrings', 'Machine', 'Strength' ),
		array( 'Hip Thrust', 'Glutes', 'Barbell', 'Strength' ),
		array( 'Standing Calf Raise', 'Calves', 'Machine', 'Strength' ),
		array( 'Barbell Bench Press', 'Chest', 'Barbell', 'Strength' ),
		array( 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 'Strength' ),
		array( 'Push-up', 'Chest', 'Bodyweight', 'Strength' ),
		array( 'Cable Fly', 'Chest', 'Cable', 'Strength' ),
		array( 'Overhead Press', 'Shoulders', 'Barbell', 'Strength' ),
		array( 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 'Strength' ),
		array( 'Face Pull', 'Shoulders', 'Cable', 'Strength' ),
		array( 'Pull-up', 'Back', 'Bodyweight', 'Strength' ),
		array( 'Lat Pulldown', 'Back', 'Cable', 'Strength' ),
		array( 'Barbell Row', 'Back', 'Barbell', 'Strength' ),
		array( 'Seated Cable Row', 'Back', 'Cable', 'Strength' ),
		array( 'Single-arm Dumbbell Row', 'Back', 'Dumbbell', 'Strength' ),
		array( 'Barbell Curl', 'Biceps', 'Barbell', 'Strength' ),
		array( 'Hammer Curl', 'Biceps', 'Dumbbell', 'Strength' ),
		array( 'Triceps Pushdown', 'Triceps', 'Cable', 'Strength' ),
		array( 'Dips', 'Triceps', 'Bodyweight', 'Strength' ),
		array( 'Plank', 'Core', 'Bodyweight', 'Core' ),
		array( 'Hanging Leg Raise', 'Core', 'Bodyweight', 'Core' ),
		array( 'Cable Woodchop', 'Core', 'Cable', 'Core' ),
		array( 'Kettlebell Swing', 'Full body', 'Kettlebell', 'Conditioning' ),
		array( 'Rowing Machine', 'Full body', 'Machine', 'Cardio' ),
		array( 'Assault Bike', 'Full body', 'Machine', 'Cardio' ),
		array( 'Burpee', 'Full body', 'Bodyweight', 'Conditioning' ),
	);
}

function th_seed_exercises() {
	if ( get_option( 'th_seeded_exercises' ) ) {
		return;
	}
	$admins = get_users( array( 'role' => 'administrator', 'number' => 1, 'fields' => 'ID' ) );
	$author = $admins ? (int) $admins[0] : 1;
	foreach ( th_starter_exercises() as $e ) {
		$id = wp_insert_post(
			array(
				'post_type'   => 'th_exercise',
				'post_status' => 'publish',
				'post_title'  => $e[0],
				'post_author' => $author,
			)
		);
		if ( $id && ! is_wp_error( $id ) ) {
			update_post_meta( $id, 'th_muscle_group', $e[1] );
			update_post_meta( $id, 'th_equipment', $e[2] );
			update_post_meta( $id, 'th_category', $e[3] );
		}
	}
	update_option( 'th_seeded_exercises', 1 );
}

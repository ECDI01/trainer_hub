<?php
/**
 * Trainer–client links and access rules.
 */

defined( 'ABSPATH' ) || exit;

function th_get_clients_of( $trainer_id ) {
	global $wpdb;
	return array_map(
		'intval',
		$wpdb->get_col( $wpdb->prepare( 'SELECT client_id FROM ' . th_table( 'links' ) . " WHERE trainer_id = %d AND status = 'active' ORDER BY created_at", $trainer_id ) )
	);
}

function th_get_trainers_of( $client_id ) {
	global $wpdb;
	return array_map(
		'intval',
		$wpdb->get_col( $wpdb->prepare( 'SELECT trainer_id FROM ' . th_table( 'links' ) . " WHERE client_id = %d AND status = 'active'", $client_id ) )
	);
}

function th_all_clients() {
	return array_map( 'intval', get_users( array( 'role__in' => array( 'th_client', 'th_solo' ), 'fields' => 'ID' ) ) );
}

function th_all_links() {
	global $wpdb;
	return $wpdb->get_results( 'SELECT * FROM ' . th_table( 'links' ) . ' ORDER BY status, created_at DESC' );
}

/**
 * Link a client to a trainer. A solo user who joins a trainer becomes a client
 * (their trainer pays from then on).
 */
function th_link( $trainer_id, $client_id ) {
	global $wpdb;
	if ( 'trainer' !== th_user_role( $trainer_id ) ) {
		return new WP_Error( 'th_not_trainer', 'That user is not a trainer.', array( 'status' => 400 ) );
	}
	$role = th_user_role( $client_id );
	if ( ! in_array( $role, array( 'client', 'solo' ), true ) ) {
		return new WP_Error( 'th_not_client', 'Only client or solo accounts can be linked to a trainer.', array( 'status' => 400 ) );
	}
	if ( 'solo' === $role ) {
		$u = new WP_User( $client_id );
		$u->set_role( 'th_client' );
	}
	$t   = th_table( 'links' );
	$now = current_time( 'mysql', true );
	$row = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM $t WHERE trainer_id = %d AND client_id = %d", $trainer_id, $client_id ) );
	if ( $row ) {
		$wpdb->update( $t, array( 'status' => 'active', 'ended_at' => null ), array( 'id' => $row->id ) );
	} else {
		$wpdb->insert( $t, array( 'trainer_id' => $trainer_id, 'client_id' => $client_id, 'status' => 'active', 'created_at' => $now ) );
	}
	do_action( 'th_links_changed', $trainer_id );
	return true;
}

function th_unlink( $trainer_id, $client_id ) {
	global $wpdb;
	$wpdb->update(
		th_table( 'links' ),
		array( 'status' => 'ended', 'ended_at' => current_time( 'mysql', true ) ),
		array( 'trainer_id' => $trainer_id, 'client_id' => $client_id )
	);
	// Remove the client from that trainer's workout assignments.
	foreach ( get_posts( array( 'post_type' => 'th_workout', 'author' => $trainer_id, 'numberposts' => -1, 'fields' => 'ids' ) ) as $wid ) {
		$a = th_workout_assigned( $wid );
		if ( in_array( (int) $client_id, $a, true ) ) {
			update_post_meta( $wid, 'th_assigned', array_values( array_diff( $a, array( (int) $client_id ) ) ) );
		}
	}
	do_action( 'th_links_changed', $trainer_id );
}

/** Can $viewer see $target's training data? Self, admin, or the target's trainer. */
function th_can_view_user( $viewer_id, $target_id ) {
	if ( ! $viewer_id ) {
		return false;
	}
	if ( (int) $viewer_id === (int) $target_id ) {
		return true;
	}
	if ( user_can( $viewer_id, 'th_manage' ) ) {
		return true;
	}
	return in_array( (int) $target_id, th_get_clients_of( $viewer_id ), true );
}

/** Users the viewer may pick in the admin progress screens. */
function th_viewable_users( $viewer_id ) {
	if ( user_can( $viewer_id, 'th_manage' ) && ! th_is_trainer( $viewer_id ) ) {
		return array_merge( array( (int) $viewer_id ), th_all_clients() );
	}
	if ( th_is_trainer( $viewer_id ) ) {
		return array_merge( array( (int) $viewer_id ), th_get_clients_of( $viewer_id ) );
	}
	return array( (int) $viewer_id );
}

/** Each trainer has a short invite code clients enter in the app. */
function th_invite_code( $trainer_id ) {
	$code = get_user_meta( $trainer_id, 'th_invite_code', true );
	if ( ! $code ) {
		$code = strtoupper( wp_generate_password( 6, false, false ) );
		update_user_meta( $trainer_id, 'th_invite_code', $code );
	}
	return $code;
}

function th_trainer_by_code( $code ) {
	$code = strtoupper( trim( (string) $code ) );
	if ( '' === $code ) {
		return 0;
	}
	$users = get_users(
		array(
			'meta_key'   => 'th_invite_code',
			'meta_value' => $code,
			'role'       => 'th_trainer',
			'number'     => 1,
			'fields'     => 'ID',
		)
	);
	return $users ? (int) $users[0] : 0;
}

<?php
/**
 * Batch 3 modules: chat, form-check videos, group classes and bookings.
 * Logic mirrors assets/app/features3.js (the in-browser demo backend).
 */

defined( 'ABSPATH' ) || exit;

/* ================= install ================= */

function th_install_batch3() {
	global $wpdb;
	require_once ABSPATH . 'wp-admin/includes/upgrade.php';
	$c = $wpdb->get_charset_collate();
	dbDelta( 'CREATE TABLE ' . th_table( 'messages' ) . " (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		from_id bigint(20) unsigned NOT NULL,
		to_id bigint(20) unsigned NOT NULL,
		body text NOT NULL,
		created_at datetime NOT NULL,
		read_at datetime NULL,
		PRIMARY KEY  (id),
		KEY pair (from_id,to_id),
		KEY to_read (to_id,read_at)
	) $c;" );
	dbDelta( 'CREATE TABLE ' . th_table( 'form_checks' ) . " (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		client_id bigint(20) unsigned NOT NULL,
		trainer_id bigint(20) unsigned NOT NULL,
		exercise_id bigint(20) unsigned NOT NULL,
		note varchar(500) NOT NULL DEFAULT '',
		attachment_id bigint(20) unsigned NULL,
		status varchar(12) NOT NULL DEFAULT 'waiting',
		verdict varchar(12) NULL,
		feedback text NULL,
		notes longtext NULL,
		created_at datetime NOT NULL,
		reviewed_at datetime NULL,
		PRIMARY KEY  (id),
		KEY client_id (client_id),
		KEY trainer_id (trainer_id)
	) $c;" );
	dbDelta( 'CREATE TABLE ' . th_table( 'classes' ) . " (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		trainer_id bigint(20) unsigned NOT NULL,
		title varchar(80) NOT NULL,
		starts_at datetime NOT NULL,
		duration_min smallint(5) unsigned NOT NULL DEFAULT 60,
		capacity smallint(5) unsigned NOT NULL DEFAULT 10,
		location varchar(120) NOT NULL DEFAULT '',
		notes varchar(500) NOT NULL DEFAULT '',
		cancelled tinyint(1) NOT NULL DEFAULT 0,
		open_all tinyint(1) NOT NULL DEFAULT 0,
		PRIMARY KEY  (id),
		KEY trainer_start (trainer_id,starts_at)
	) $c;" );
	dbDelta( 'CREATE TABLE ' . th_table( 'bookings' ) . " (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		class_id bigint(20) unsigned NOT NULL,
		user_id bigint(20) unsigned NOT NULL,
		status varchar(12) NOT NULL DEFAULT 'booked',
		attended tinyint(1) NULL,
		created_at datetime NOT NULL,
		PRIMARY KEY  (id),
		KEY class_id (class_id),
		KEY user_id (user_id)
	) $c;" );
}
add_action( 'th_installed', 'th_install_batch3', 30 );

/* ================= helpers ================= */

const TH_VERDICTS = array( 'good', 'tweak', 'redo' );

function th_now() {
	return current_time( 'Y-m-d H:i' );
}
function th_dt_out( $s ) {
	return $s ? substr( $s, 0, 16 ) : null;
}
/** Who can message whom: a trainer and their clients. */
function th_chat_partners( $uid ) {
	$role = th_user_role( $uid );
	if ( 'trainer' === $role ) {
		return array_map( 'intval', th_get_clients_of( $uid ) );
	}
	if ( 'client' === $role ) {
		return array_map( 'intval', th_get_trainers_of( $uid ) );
	}
	return array();
}
function th_can_chat( $a, $b ) {
	return in_array( (int) $b, th_chat_partners( $a ), true );
}
function th_form_check_out( $r ) {
	$url = $r->attachment_id ? wp_get_attachment_url( $r->attachment_id ) : null;
	return array( 'id' => (int) $r->id, 'client' => (int) $r->client_id, 'trainer' => (int) $r->trainer_id, 'exercise_id' => (int) $r->exercise_id, 'exercise' => get_the_title( $r->exercise_id ), 'note' => $r->note, 'video_url' => $url ? $url : null, 'created' => th_dt_out( $r->created_at ), 'status' => $r->status, 'verdict' => $r->verdict, 'feedback' => (string) $r->feedback, 'notes' => json_decode( (string) $r->notes, true ) ?: array(), 'reviewed' => th_dt_out( $r->reviewed_at ), 'client_name' => get_the_author_meta( 'display_name', $r->client_id ), 'trainer_name' => get_the_author_meta( 'display_name', $r->trainer_id ) );
}
function th_class_visible( $c, $uid ) {
	return ! $c->cancelled && ( ! empty( $c->open_all ) || (int) $c->trainer_id === (int) $uid || user_can( $uid, 'th_manage' ) || in_array( (int) $c->trainer_id, array_map( 'intval', th_get_trainers_of( $uid ) ), true ) );
}
function th_class_out( $c, $uid ) {
	global $wpdb;
	$bk     = $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'bookings' ) . " WHERE class_id = %d AND status <> 'cancelled' ORDER BY id", $c->id ) );
	$booked = array_values( array_filter( $bk, function ( $b ) { return 'booked' === $b->status; } ) );
	$wait   = array_values( array_filter( $bk, function ( $b ) { return 'waitlist' === $b->status; } ) );
	$mine   = null;
	$place  = null;
	foreach ( $bk as $b ) {
		if ( (int) $b->user_id === (int) $uid ) {
			$mine = $b->status;
		}
	}
	foreach ( $wait as $i => $b ) {
		if ( (int) $b->user_id === (int) $uid ) {
			$place = $i + 1;
		}
	}
	$owner = (int) $c->trainer_id === (int) $uid || user_can( $uid, 'th_manage' );
	return array(
		'id'          => (int) $c->id,
		'trainer'     => (int) $c->trainer_id,
		'trainer_name' => get_the_author_meta( 'display_name', $c->trainer_id ),
		'open'        => ! empty( $c->open_all ),
		'title'       => $c->title,
		'starts'      => th_dt_out( $c->starts_at ),
		'duration'    => (int) $c->duration_min,
		'capacity'    => (int) $c->capacity,
		'location'    => $c->location,
		'notes'       => $c->notes,
		'cancelled'   => (bool) $c->cancelled,
		'booked'      => count( $booked ),
		'spots_left'  => max( 0, (int) $c->capacity - count( $booked ) ),
		'waitlist'    => count( $wait ),
		'my_status'   => $mine,
		'my_place'    => $place,
		'past'        => th_dt_out( $c->starts_at ) < th_now(),
		'roster'      => $owner ? array_map( function ( $b ) { return array( 'booking_id' => (int) $b->id, 'id' => (int) $b->user_id, 'name' => get_the_author_meta( 'display_name', $b->user_id ), 'status' => $b->status, 'attended' => null === $b->attended ? null : (bool) $b->attended ); }, $bk ) : null,
	);
}
/** When a booked spot frees up, the first person on the waitlist gets it. */
function th_promote_waitlist( $class_id ) {
	global $wpdb;
	$c      = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'classes' ) . ' WHERE id = %d', $class_id ) );
	$booked = (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM ' . th_table( 'bookings' ) . " WHERE class_id = %d AND status = 'booked'", $class_id ) );
	if ( ! $c || $booked >= (int) $c->capacity ) {
		return;
	}
	$w = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'bookings' ) . " WHERE class_id = %d AND status = 'waitlist' ORDER BY id LIMIT 1", $class_id ) );
	if ( $w ) {
		$wpdb->update( th_table( 'bookings' ), array( 'status' => 'booked' ), array( 'id' => $w->id ) );
		do_action( 'th_waitlist_promoted', (int) $w->user_id, $c );
	}
}

/* ================= REST ================= */

add_action( 'rest_api_init', 'th_register_batch3_routes' );

function th_register_batch3_routes() {
	$chat = th_mod_perm( 'chat' );
	$fc   = th_mod_perm( 'form_checks' );
	$cls  = th_mod_perm( 'classes' );
	$r    = function ( $path, $method, $cb, $perm ) {
		register_rest_route( TH_NS, $path, array( 'methods' => $method, 'callback' => $cb, 'permission_callback' => $perm ) );
	};
	$r( '/messages', 'GET', 'th_rest_conversations', $chat );
	$r( '/messages/unread', 'GET', 'th_rest_unread', $chat );
	$r( '/messages/(?P<id>\d+)', 'GET', 'th_rest_messages', $chat );
	$r( '/messages/(?P<id>\d+)', 'POST', 'th_rest_send_message', $chat );
	$r( '/form-checks', 'GET', 'th_rest_form_checks', $fc );
	$r( '/form-checks', 'POST', 'th_rest_submit_form_check', $fc );
	$r( '/form-checks/(?P<id>\d+)/review', 'POST', 'th_rest_review_form_check', $fc );
	$r( '/classes', 'GET', 'th_rest_classes', $cls );
	$r( '/classes', 'POST', 'th_rest_save_class', $cls );
	$r( '/classes/(?P<id>\d+)', 'DELETE', 'th_rest_cancel_class', $cls );
	$r( '/classes/(?P<id>\d+)/book', 'POST', 'th_rest_book', $cls );
	$r( '/classes/(?P<id>\d+)/book', 'DELETE', 'th_rest_unbook', $cls );
	$r( '/bookings/(?P<id>\d+)/attendance', 'POST', 'th_rest_attendance', $cls );
}

/* ---------- chat ---------- */

function th_rest_conversations() {
	global $wpdb;
	$me  = get_current_user_id();
	$out = array();
	foreach ( th_chat_partners( $me ) as $p ) {
		$last  = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'messages' ) . ' WHERE (from_id = %d AND to_id = %d) OR (from_id = %d AND to_id = %d) ORDER BY created_at DESC, id DESC LIMIT 1', $me, $p, $p, $me ) );
		$out[] = array(
			'id'     => $p,
			'name'   => get_the_author_meta( 'display_name', $p ),
			'role'   => th_user_role( $p ),
			'last'   => $last ? array( 'body' => $last->body, 'created' => th_dt_out( $last->created_at ), 'mine' => (int) $last->from_id === $me ) : null,
			'unread' => (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM ' . th_table( 'messages' ) . ' WHERE from_id = %d AND to_id = %d AND read_at IS NULL', $p, $me ) ),
		);
	}
	usort( $out, function ( $a, $b ) { return strcmp( $b['last']['created'] ?? '', $a['last']['created'] ?? '' ); } );
	return $out;
}
function th_rest_unread() {
	global $wpdb;
	$me = get_current_user_id();
	$ps = th_chat_partners( $me );
	if ( ! $ps ) {
		return array( 'unread' => 0 );
	}
	return array( 'unread' => (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM ' . th_table( 'messages' ) . ' WHERE to_id = %d AND read_at IS NULL AND from_id IN (' . implode( ',', $ps ) . ')', $me ) ) );
}
function th_rest_messages( WP_REST_Request $q ) {
	global $wpdb;
	$me  = get_current_user_id();
	$uid = (int) $q['id'];
	if ( ! th_can_chat( $me, $uid ) ) {
		return th_err( 'th_forbidden', 'You can message your trainer or your clients.', 403 );
	}
	$wpdb->query( $wpdb->prepare( 'UPDATE ' . th_table( 'messages' ) . ' SET read_at = %s WHERE from_id = %d AND to_id = %d AND read_at IS NULL', current_time( 'mysql' ), $uid, $me ) );
	$rows = $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ( SELECT * FROM ' . th_table( 'messages' ) . ' WHERE (from_id = %d AND to_id = %d) OR (from_id = %d AND to_id = %d) ORDER BY created_at DESC, id DESC LIMIT 200 ) t ORDER BY created_at, id', $me, $uid, $uid, $me ) );
	return array(
		'with'     => array( 'id' => $uid, 'name' => get_the_author_meta( 'display_name', $uid ), 'role' => th_user_role( $uid ) ),
		'messages' => array_map( function ( $m ) use ( $me ) { return array( 'id' => (int) $m->id, 'mine' => (int) $m->from_id === $me, 'body' => $m->body, 'created' => th_dt_out( $m->created_at ), 'read' => null !== $m->read_at ); }, $rows ),
	);
}
function th_rest_send_message( WP_REST_Request $q ) {
	global $wpdb;
	$me   = get_current_user_id();
	$uid  = (int) $q['id'];
	$body = trim( sanitize_textarea_field( (string) $q['body'] ) );
	if ( ! $body ) {
		return th_err( 'th_message', 'Type a message.', 400 );
	}
	if ( strlen( $body ) > 4000 ) {
		return th_err( 'th_message', 'Keep it under 4,000 characters.', 400 );
	}
	if ( ! th_can_chat( $me, $uid ) ) {
		return th_err( 'th_forbidden', 'You can message your trainer or your clients.', 403 );
	}
	$recent = (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM ' . th_table( 'messages' ) . ' WHERE from_id = %d AND created_at >= %s', $me, gmdate( 'Y-m-d H:i:s', current_time( 'timestamp' ) - MINUTE_IN_SECONDS ) ) );
	if ( $recent >= 20 ) {
		return th_err( 'th_slow_down', 'Slow down a little. Try again in a minute.', 429 );
	}
	$wpdb->insert( th_table( 'messages' ), array( 'from_id' => $me, 'to_id' => $uid, 'body' => $body, 'created_at' => current_time( 'mysql' ) ) );
	do_action( 'th_message_sent', $wpdb->insert_id, $me, $uid ); // hook for push notifications from the mobile app backend
	return array( 'sent' => true );
}

/* ---------- form checks ---------- */

function th_rest_form_checks() {
	global $wpdb;
	$me = get_current_user_id();
	if ( 'trainer' === th_user_role( $me ) ) {
		$cl = array_map( 'intval', th_get_clients_of( $me ) );
		if ( ! $cl ) {
			return array();
		}
		$rows = $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'form_checks' ) . ' WHERE trainer_id = %d AND client_id IN (' . implode( ',', $cl ) . ') ORDER BY created_at DESC LIMIT 100', $me ) );
	} else {
		$rows = $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'form_checks' ) . ' WHERE client_id = %d ORDER BY created_at DESC LIMIT 100', $me ) );
	}
	return array_map( 'th_form_check_out', $rows );
}
function th_rest_submit_form_check( WP_REST_Request $q ) {
	global $wpdb;
	$me = get_current_user_id();
	$tr = th_get_trainers_of( $me );
	if ( ! $tr ) {
		return th_err( 'th_form_check', 'Join a trainer to send form checks.', 400 );
	}
	$ex = get_post( (int) $q['exercise_id'] );
	if ( ! $ex || 'th_exercise' !== $ex->post_type ) {
		return th_err( 'th_form_check', 'Pick the exercise.', 400 );
	}
	$files = $q->get_file_params();
	if ( empty( $files['video'] ) || UPLOAD_ERR_OK !== (int) $files['video']['error'] ) {
		return th_err( 'th_form_check', 'Choose a video.', 400 );
	}
	$max = (int) apply_filters( 'th_form_check_max_bytes', 100 * MB_IN_BYTES );
	if ( (int) $files['video']['size'] > $max ) {
		return th_err( 'th_form_check', 'Videos can be up to 100 MB. Trim it to the set you want checked.', 400 );
	}
	$type = wp_check_filetype_and_ext( $files['video']['tmp_name'], $files['video']['name'] );
	if ( ! $type['type'] || 0 !== strpos( $type['type'], 'video/' ) ) {
		return th_err( 'th_form_check', 'That file is not a video.', 400 );
	}
	require_once ABSPATH . 'wp-admin/includes/file.php';
	require_once ABSPATH . 'wp-admin/includes/media.php';
	require_once ABSPATH . 'wp-admin/includes/image.php';
	$att = media_handle_sideload( $files['video'], 0, 'Form check ' . get_the_author_meta( 'display_name', $me ), array( 'post_author' => $me ) );
	if ( is_wp_error( $att ) ) {
		return th_err( 'th_form_check', $att->get_error_message(), 400 );
	}
	update_post_meta( $att, 'th_form_check', 1 );
	$wpdb->insert( th_table( 'form_checks' ), array( 'client_id' => $me, 'trainer_id' => (int) $tr[0], 'exercise_id' => $ex->ID, 'note' => substr( sanitize_text_field( (string) $q['note'] ), 0, 500 ), 'attachment_id' => $att, 'status' => 'waiting', 'created_at' => current_time( 'mysql' ) ) );
	return th_form_check_out( $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'form_checks' ) . ' WHERE id = %d', $wpdb->insert_id ) ) );
}
function th_rest_review_form_check( WP_REST_Request $q ) {
	global $wpdb;
	$f = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'form_checks' ) . ' WHERE id = %d AND trainer_id = %d', (int) $q['id'], get_current_user_id() ) );
	if ( ! $f ) {
		return th_err( 'th_not_found', 'Form check not found.', 404 );
	}
	if ( ! in_array( $q['verdict'], TH_VERDICTS, true ) ) {
		return th_err( 'th_form_check', 'Pick a verdict.', 400 );
	}
	$notes = array();
	foreach ( (array) $q['notes'] as $n ) {
		$t = trim( sanitize_text_field( (string) ( $n['text'] ?? '' ) ) );
		if ( $t ) {
			$notes[] = array( 't' => max( 0, (int) round( (float) ( $n['t'] ?? 0 ) ) ), 'text' => substr( $t, 0, 300 ) );
		}
	}
	usort( $notes, function ( $a, $b ) { return $a['t'] <=> $b['t']; } );
	$wpdb->update( th_table( 'form_checks' ), array( 'verdict' => $q['verdict'], 'feedback' => substr( sanitize_textarea_field( (string) $q['feedback'] ), 0, 4000 ), 'notes' => wp_json_encode( $notes ), 'status' => 'reviewed', 'reviewed_at' => current_time( 'mysql' ) ), array( 'id' => $f->id ) );
	return th_form_check_out( $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'form_checks' ) . ' WHERE id = %d', $f->id ) ) );
}

/* ---------- classes ---------- */

function th_rest_classes() {
	global $wpdb;
	$me   = get_current_user_id();
	$from = gmdate( 'Y-m-d', strtotime( th_today() . ' -60 days' ) );
	$rows = $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'classes' ) . ' WHERE cancelled = 0 AND starts_at >= %s ORDER BY starts_at LIMIT 300', $from ) );
	$out  = array();
	foreach ( $rows as $c ) {
		if ( th_class_visible( $c, $me ) ) {
			$out[] = th_class_out( $c, $me );
		}
	}
	return $out;
}
function th_rest_save_class( WP_REST_Request $q ) {
	global $wpdb;
	$me = get_current_user_id();
	if ( 'trainer' !== th_user_role( $me ) ) {
		return th_err( 'th_forbidden', 'Your account type cannot do this.', 403 );
	}
	$title = substr( sanitize_text_field( (string) $q['title'] ), 0, 80 );
	if ( ! $title ) {
		return th_err( 'th_class', 'Name the class.', 400 );
	}
	if ( ! preg_match( '/^\d{4}-\d{2}-\d{2}$/', (string) $q['date'] ) || ! preg_match( '/^\d{2}:\d{2}$/', (string) $q['time'] ) ) {
		return th_err( 'th_class', 'Pick a date and start time.', 400 );
	}
	$cap = (int) round( (float) $q['capacity'] );
	if ( $cap < 1 || $cap > 200 ) {
		return th_err( 'th_class', 'Capacity is 1 to 200 people.', 400 );
	}
	if ( $q['date'] . ' ' . $q['time'] < th_now() ) {
		return th_err( 'th_class', 'Pick a time in the future.', 400 );
	}
	$weeks = min( 12, max( 1, (int) $q['repeat'] ) );
	for ( $w = 0; $w < $weeks; $w++ ) {
		$wpdb->insert( th_table( 'classes' ), array( 'trainer_id' => $me, 'title' => $title, 'starts_at' => th_add_days( $q['date'], 7 * $w ) . ' ' . $q['time'] . ':00', 'duration_min' => max( 10, min( 240, (int) $q['duration'] ?: 60 ) ), 'capacity' => $cap, 'location' => substr( sanitize_text_field( (string) $q['location'] ), 0, 120 ), 'notes' => substr( sanitize_textarea_field( (string) $q['notes'] ), 0, 500 ), 'open_all' => empty( $q['open'] ) ? 0 : 1 ) );
	}
	return array( 'created' => $weeks );
}
function th_rest_cancel_class( WP_REST_Request $q ) {
	global $wpdb;
	$n = $wpdb->update( th_table( 'classes' ), array( 'cancelled' => 1 ), array( 'id' => (int) $q['id'], 'trainer_id' => get_current_user_id() ) );
	if ( $n ) {
		do_action( 'th_class_cancelled', (int) $q['id'] );
	}
	return $n ? array( 'cancelled' => true ) : th_err( 'th_not_found', 'Class not found.', 404 );
}
function th_rest_book( WP_REST_Request $q ) {
	global $wpdb;
	$me = get_current_user_id();
	$c  = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'classes' ) . ' WHERE id = %d', (int) $q['id'] ) );
	if ( ! $c || ! th_class_visible( $c, $me ) ) {
		return th_err( 'th_not_found', 'Class not found.', 404 );
	}
	if ( th_dt_out( $c->starts_at ) < th_now() ) {
		return th_err( 'th_class', 'This class has started.', 400 );
	}
	$ex = $wpdb->get_var( $wpdb->prepare( 'SELECT status FROM ' . th_table( 'bookings' ) . " WHERE class_id = %d AND user_id = %d AND status <> 'cancelled'", $c->id, $me ) );
	if ( $ex ) {
		return th_err( 'th_class', 'booked' === $ex ? "You're already booked." : "You're already on the waitlist.", 400 );
	}
	$booked = (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM ' . th_table( 'bookings' ) . " WHERE class_id = %d AND status = 'booked'", $c->id ) );
	$status = $booked >= (int) $c->capacity ? 'waitlist' : 'booked';
	$wpdb->insert( th_table( 'bookings' ), array( 'class_id' => $c->id, 'user_id' => $me, 'status' => $status, 'created_at' => current_time( 'mysql' ) ) );
	return array( 'status' => $status );
}
function th_rest_unbook( WP_REST_Request $q ) {
	global $wpdb;
	$me = get_current_user_id();
	$c  = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'classes' ) . ' WHERE id = %d', (int) $q['id'] ) );
	$b  = $c ? $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'bookings' ) . " WHERE class_id = %d AND user_id = %d AND status <> 'cancelled'", $c->id, $me ) ) : null;
	if ( ! $b ) {
		return th_err( 'th_not_found', 'Booking not found.', 404 );
	}
	if ( th_dt_out( $c->starts_at ) < th_now() ) {
		return th_err( 'th_class', 'This class has started.', 400 );
	}
	$wpdb->update( th_table( 'bookings' ), array( 'status' => 'cancelled' ), array( 'id' => $b->id ) );
	if ( 'booked' === $b->status ) {
		th_promote_waitlist( $c->id );
	}
	return array( 'cancelled' => true );
}
function th_rest_attendance( WP_REST_Request $q ) {
	global $wpdb;
	$b = $wpdb->get_row( $wpdb->prepare( 'SELECT b.* FROM ' . th_table( 'bookings' ) . ' b JOIN ' . th_table( 'classes' ) . ' c ON c.id = b.class_id WHERE b.id = %d AND c.trainer_id = %d', (int) $q['id'], get_current_user_id() ) );
	if ( ! $b ) {
		return th_err( 'th_not_found', 'Booking not found.', 404 );
	}
	$wpdb->update( th_table( 'bookings' ), array( 'attended' => $q['attended'] ? 1 : 0 ), array( 'id' => $b->id ) );
	return array( 'saved' => true );
}

/* ---------- reports on messages ---------- */

add_filter( 'th_report_types', function ( $t ) { return array_merge( $t, array( 'message' ) ); } );
add_filter(
	'th_report_target_name',
	function ( $name, $type, $id ) {
		global $wpdb;
		if ( 'message' !== $type ) {
			return $name;
		}
		$b = $wpdb->get_var( $wpdb->prepare( 'SELECT body FROM ' . th_table( 'messages' ) . ' WHERE id = %d', $id ) );
		return $b ? '“' . mb_substr( $b, 0, 40 ) . ( mb_strlen( $b ) > 40 ? '…”' : '”' ) : 'Deleted message';
	},
	10,
	3
);
add_action(
	'th_report_actioned',
	function ( $rep, $action ) {
		global $wpdb;
		if ( 'remove' === $action && 'message' === $rep->type ) {
			$wpdb->delete( th_table( 'messages' ), array( 'id' => (int) $rep->target_id ) );
		}
	},
	10,
	2
);

/* ================= demo data ================= */

add_action( 'th_demo_seeded', 'th_demo_seed_batch3', 30 );

function th_demo_seed_batch3( $u ) {
	global $wpdb;
	th_install_batch3();
	$at = function ( $d, $hm ) {
		return th_add_days( th_today(), $d ) . ' ' . $hm . ':00';
	};
	$msg = function ( $from, $to, $d, $hm, $body, $read = true ) use ( $wpdb, $at ) {
		$wpdb->insert( th_table( 'messages' ), array( 'from_id' => $from, 'to_id' => $to, 'body' => $body, 'created_at' => $at( $d, $hm ), 'read_at' => $read ? $at( $d, $hm ) : null ) );
	};
	$sam = $u['sam'];
	$mia = $u['mia'];
	$msg( $sam, $mia, -6, '07:40', 'Morning Mia! New program is in your app. Upper and lower split, 2 days each week to start.' );
	$msg( $mia, $sam, -6, '08:12', 'Thanks Sam. Should I still do the Saturday bootcamp on top?' );
	$msg( $sam, $mia, -6, '08:20', 'Yes, treat it as your cardio day. Keep it easy if your legs are sore from Friday.' );
	$msg( $mia, $sam, -2, '18:05', 'Squats felt heavy today. I sent a form check from my last set.' );
	$msg( $sam, $mia, -2, '19:30', 'Saw it. Depth is great, small tweak on your knees. Notes are on the video.' );
	$msg( $mia, $sam, -1, '07:02', 'Got it, will try that next session 💪' );
	$msg( $sam, $mia, 0, '06:45', "Check-in is due today. Also you're 2 kg off your goal trend, great work!", false );
	$msg( $sam, $u['jack'], -3, '12:10', 'Jack, can you log your food for a few days this week? Want to check protein.' );
	$msg( $u['jack'], $sam, -3, '12:31', 'Will do.' );
	$msg( $u['jack'], $sam, -1, '20:14', 'Can I swap Tuesday class for Thursday this week?', false );
	$msg( $u['kai'], $u['ella'], -4, '05:30', 'Beach run club is on Sunday. Bring water!' );
	$msg( $u['ella'], $u['kai'], -4, '06:02', 'See you there' );

	$ex = function ( $name ) use ( $wpdb ) {
		return (int) $wpdb->get_var( $wpdb->prepare( "SELECT ID FROM {$wpdb->posts} WHERE post_type = 'th_exercise' AND post_title = %s", $name ) );
	};
	$fc = function ( $client, $trainer, $exn, $note, $created, $verdict = null, $feedback = '', $notes = array(), $reviewed = null ) use ( $wpdb, $ex ) {
		$wpdb->insert( th_table( 'form_checks' ), array( 'client_id' => $client, 'trainer_id' => $trainer, 'exercise_id' => $ex( $exn ), 'note' => $note, 'status' => $verdict ? 'reviewed' : 'waiting', 'verdict' => $verdict, 'feedback' => $feedback, 'notes' => wp_json_encode( $notes ), 'created_at' => $created, 'reviewed_at' => $reviewed ) );
	};
	$fc( $mia, $sam, 'Barbell Back Squat', 'Last set at 60 kg. Felt my knees cave a bit?', $at( -2, '18:03' ), 'tweak', 'Depth is great and your back stays neutral. Your knees drift in as you stand up, mostly on the last two reps.', array( array( 't' => 4, 'text' => 'Knees cave here. Push them out over your little toes.' ), array( 't' => 9, 'text' => 'Good bracing on this rep.' ) ), $at( -2, '19:28' ) );
	$fc( $u['jack'], $sam, 'Romanian Deadlift', 'First time with 80 kg', $at( -1, '17:45' ) );
	$fc( $u['ella'], $u['kai'], 'Barbell Back Squat', 'Is this deep enough?', $at( -8, '09:10' ), 'good', 'Yes, nice and deep. Keep it up.', array(), $at( -7, '08:00' ) );

	$now      = th_now();
	$next_dow = function ( $dow, $w ) {
		$t = th_today();
		return th_add_days( $t, ( ( $dow - th_dow( $t ) ) + 7 ) % 7 + 7 * $w );
	};
	$class = function ( $trainer, $title, $date, $hm, $mins, $cap, $loc, $notes ) use ( $wpdb ) {
		$wpdb->insert( th_table( 'classes' ), array( 'trainer_id' => $trainer, 'title' => $title, 'starts_at' => "$date $hm:00", 'duration_min' => $mins, 'capacity' => $cap, 'location' => $loc, 'notes' => $notes ) );
		return array( $wpdb->insert_id, "$date $hm" );
	};
	$book = function ( $c, $user, $attended = null ) use ( $wpdb, $now ) {
		$wpdb->insert( th_table( 'bookings' ), array( 'class_id' => $c[0], 'user_id' => $user, 'status' => 'booked', 'attended' => $c[1] < $now ? $attended : null, 'created_at' => current_time( 'mysql' ) ) );
	};
	for ( $w = -2; $w <= 3; $w++ ) {
		$sat = $class( $sam, 'Saturday bootcamp', $next_dow( 6, $w ), '07:00', 45, 12, 'New Farm Park, by the playground', 'Bring a towel and water. Runs rain or shine.' );
		$tue = $class( $sam, 'Small-group strength', $next_dow( 2, $w ), '18:00', 60, 3, "Sam's studio, Newstead", 'Barbell work in a group of 3. Book early.' );
		$run = $class( $u['kai'], 'Beach run club', $next_dow( 7, $w ), '06:00', 50, 20, 'Burleigh Heads, surf club', 'All paces welcome.' );
		if ( $w <= 1 ) {
			$book( $sat, $mia, 1 );
			$book( $sat, $u['priya'], 0 === $w % 2 ? 1 : 0 );
		}
		$book( $tue, $u['jack'], 1 );
		$book( $tue, $u['priya'], 1 );
		$book( $tue, $u['tom'], 0 );
		$book( $run, $u['ella'], 1 );
	}
	// More classes so every member has something to join. Open classes show to everyone, solo members included.
	$open = function ( $c ) use ( $wpdb ) {
		$wpdb->update( th_table( 'classes' ), array( 'open_all' => 1 ), array( 'id' => $c[0] ) );
		return $c;
	};
	for ( $w = 0; $w <= 3; $w++ ) {
		$open( $class( $sam, 'HIIT express', $next_dow( 1, $w ), '06:00', 30, 16, "Sam's studio, Newstead", 'Fast 30-minute interval session before work.' ) );
		$class( $sam, 'Lunchtime core', $next_dow( 3, $w ), '12:15', 30, 8, "Sam's studio, Newstead", "Core and posture. For Sam's clients." );
		$open( $class( $sam, 'Mobility and stretch', $next_dow( 4, $w ), '17:30', 45, 14, 'New Farm Park, by the river', 'Bring a mat. Gentle and good for sore legs.' ) );
		$box = $open( $class( $sam, 'Boxing fitness', $next_dow( 5, $w ), '06:00', 45, 5, "Sam's studio, Newstead", 'Gloves provided. Small group, books out fast.' ) );
		foreach ( array( $u['jack'], $u['priya'], $u['tom'], $u['ella'] ) as $who ) {
			$book( $box, $who );
		}
		$bh = $open( $class( $u['kai'], 'Beach HIIT', $next_dow( 6, $w ), '08:00', 45, 20, 'Burleigh Heads, surf club', 'Sand sprints and bodyweight circuits.' ) );
		$book( $bh, $u['ella'] );
	}
}

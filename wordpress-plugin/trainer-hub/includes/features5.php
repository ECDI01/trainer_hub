<?php
/**
 * Batch 5: a public profile for every user, and the paid gym directory
 * (admin uploads listings, gyms claim them, pay yearly through Stripe and manage their page).
 * Logic mirrors assets/app/features5.js (the in-browser demo backend).
 */

defined( 'ABSPATH' ) || exit;

const TH_AMENITIES = array( 'Open 24/7', 'Free weights', 'Squat racks', 'Cardio', 'Group classes', 'Pool', 'Sauna', 'Boxing', 'Pilates', 'Parking', 'Showers', 'Childcare', 'Personal training' );

/* ================= install ================= */

function th_install_batch5() {
	global $wpdb;
	require_once ABSPATH . 'wp-admin/includes/upgrade.php';
	$c = $wpdb->get_charset_collate();
	dbDelta( 'CREATE TABLE ' . th_table( 'gyms' ) . " (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		name varchar(80) NOT NULL,
		address varchar(120) NOT NULL DEFAULT '',
		suburb varchar(60) NOT NULL DEFAULT '',
		state varchar(3) NOT NULL DEFAULT '',
		postcode varchar(4) NOT NULL DEFAULT '',
		phone varchar(20) NOT NULL DEFAULT '',
		website varchar(200) NOT NULL DEFAULT '',
		description text NULL,
		hours varchar(300) NOT NULL DEFAULT '',
		offer varchar(200) NOT NULL DEFAULT '',
		amenities text NULL,
		photo_id bigint(20) unsigned NULL,
		owner_id bigint(20) unsigned NULL,
		plan_status varchar(12) NULL,
		plan_renews date NULL,
		stripe_sub varchar(64) NULL,
		featured tinyint(1) NOT NULL DEFAULT 0,
		created_at datetime NOT NULL,
		PRIMARY KEY  (id),
		KEY name (name),
		KEY postcode (postcode),
		KEY owner_id (owner_id)
	) $c;" );
	dbDelta( 'CREATE TABLE ' . th_table( 'gym_claims' ) . " (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		gym_id bigint(20) unsigned NOT NULL,
		user_id bigint(20) unsigned NOT NULL,
		name varchar(80) NOT NULL,
		role varchar(60) NOT NULL,
		phone varchar(20) NOT NULL,
		message text NULL,
		status varchar(12) NOT NULL DEFAULT 'pending',
		created_at datetime NOT NULL,
		PRIMARY KEY  (id),
		KEY gym_id (gym_id),
		KEY status (status)
	) $c;" );
	if ( false === get_option( 'th_gym_price', false ) ) {
		add_option( 'th_gym_price', 99 );
	}
}
add_action( 'th_installed', 'th_install_batch5', 50 );

/* ================= helpers ================= */

function th_photo_url( $uid ) {
	$id = (int) get_user_meta( $uid, 'th_photo', true );
	return $id ? wp_get_attachment_image_url( $id, 'thumbnail' ) : null;
}
function th_gym_price() {
	return (float) get_option( 'th_gym_price', 99 );
}
function th_gym_row( $id ) {
	global $wpdb;
	return $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'gyms' ) . ' WHERE id = %d', $id ) );
}
function th_gym_by_name( $name ) {
	global $wpdb;
	$name = trim( (string) $name );
	return '' === $name ? null : $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'gyms' ) . ' WHERE LOWER(name) = LOWER(%s) ORDER BY id LIMIT 1', $name ) );
}
function th_gym_verified( $g ) {
	return $g && $g->owner_id && 'active' === $g->plan_status;
}
/** Keep th_gym_id in step with the gym name typed on the profile, so member counts are one query. */
function th_link_profile_gym( $uid ) {
	$p = th_profile( $uid );
	$g = th_gym_by_name( $p['gym'] );
	if ( $g ) {
		update_user_meta( $uid, 'th_gym_id', (int) $g->id );
	} else {
		delete_user_meta( $uid, 'th_gym_id' );
	}
}
add_action( 'added_user_meta', 'th_profile_meta_changed', 10, 3 );
add_action( 'updated_user_meta', 'th_profile_meta_changed', 10, 3 );
function th_profile_meta_changed( $meta_id, $uid, $key ) {
	if ( 'th_profile' === $key ) {
		th_link_profile_gym( $uid );
	}
}
function th_relink_all_gyms() {
	foreach ( get_users( array( 'meta_key' => 'th_profile', 'fields' => 'ID', 'number' => 20000 ) ) as $uid ) {
		th_link_profile_gym( (int) $uid );
	}
}
function th_gym_people( $gid, $roles ) {
	$ids = get_users( array( 'meta_key' => 'th_gym_id', 'meta_value' => (int) $gid, 'role__in' => $roles, 'fields' => 'ID', 'number' => 5000 ) );
	return array_values( array_filter( array_map( 'intval', $ids ), function ( $u ) { return 'active' === th_user_status( $u ); } ) );
}
function th_gym_out( $g, $me ) {
	global $wpdb;
	$admin = 'admin' === th_user_role( $me );
	$claim = $wpdb->get_row( $wpdb->prepare( 'SELECT id, status FROM ' . th_table( 'gym_claims' ) . ' WHERE gym_id = %d AND user_id = %d ORDER BY id DESC LIMIT 1', $g->id, $me ) );
	$other = (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM ' . th_table( 'gym_claims' ) . " WHERE gym_id = %d AND status = 'pending' AND user_id <> %d", $g->id, $me ) );
	$mine  = (int) $g->owner_id === $me && $me;
	return array(
		'id'          => (int) $g->id,
		'name'        => $g->name,
		'address'     => $g->address,
		'suburb'      => $g->suburb,
		'state'       => $g->state,
		'postcode'    => $g->postcode,
		'phone'       => $g->phone,
		'website'     => $g->website,
		'description' => (string) $g->description,
		'hours'       => $g->hours,
		'offer'       => $g->offer,
		'amenities'   => array_values( (array) json_decode( (string) $g->amenities, true ) ),
		'photo'       => $g->photo_id ? wp_get_attachment_image_url( (int) $g->photo_id, 'large' ) : null,
		'owner'       => $g->owner_id ? (int) $g->owner_id : null,
		'verified'    => th_gym_verified( $g ),
		'featured'    => (bool) $g->featured,
		'members'     => count( th_gym_people( $g->id, array( 'th_client', 'th_solo' ) ) ),
		'trainers'    => count( th_gym_people( $g->id, array( 'th_trainer' ) ) ),
		'mine'        => (bool) $mine,
		'my_claim'    => $claim ? array( 'id' => (int) $claim->id, 'status' => $claim->status ) : null,
		'claimable'   => ! $g->owner_id && 0 === $other,
		'plan'        => $mine || $admin ? ( $g->plan_status ? array( 'status' => $g->plan_status, 'renews' => $g->plan_renews ) : null ) : null,
		'created'     => substr( $g->created_at, 0, 10 ),
	);
}
/** Clean listing fields; only keys present in $d change. */
function th_gym_clean( $d ) {
	$out = array();
	$len = array( 'name' => 80, 'address' => 120, 'suburb' => 60, 'state' => 3, 'postcode' => 4, 'phone' => 20, 'hours' => 300, 'offer' => 200 );
	foreach ( $len as $k => $n ) {
		if ( array_key_exists( $k, $d ) ) {
			$out[ $k ] = mb_substr( trim( sanitize_text_field( (string) $d[ $k ] ) ), 0, $n );
		}
	}
	if ( isset( $out['state'] ) ) {
		$out['state'] = strtoupper( $out['state'] );
	}
	if ( array_key_exists( 'description', $d ) ) {
		$out['description'] = mb_substr( sanitize_textarea_field( (string) $d['description'] ), 0, 2000 );
	}
	if ( array_key_exists( 'website', $d ) ) {
		$w = trim( (string) $d['website'] );
		if ( $w && ! preg_match( '#^https?://#i', $w ) ) {
			$w = 'https://' . $w;
		}
		$out['website'] = $w ? mb_substr( esc_url_raw( $w ), 0, 200 ) : '';
	}
	if ( array_key_exists( 'amenities', $d ) ) {
		$a                = is_array( $d['amenities'] ) ? $d['amenities'] : preg_split( '/[;|]/', (string) $d['amenities'] );
		$out['amenities'] = wp_json_encode( array_values( array_intersect( array_map( 'trim', $a ), TH_AMENITIES ) ) );
	}
	return $out;
}
function th_gym_exists( $name, $postcode ) {
	global $wpdb;
	return (bool) $wpdb->get_var( $wpdb->prepare( 'SELECT id FROM ' . th_table( 'gyms' ) . ' WHERE LOWER(name) = LOWER(%s) AND postcode = %s', $name, $postcode ) );
}
function th_insert_gym( $row ) {
	global $wpdb;
	$wpdb->insert( th_table( 'gyms' ), array_merge( array( 'amenities' => '[]', 'description' => '', 'created_at' => current_time( 'mysql' ) ), $row ) );
	return (int) $wpdb->insert_id;
}
function th_upload_image( $field = 'file' ) {
	if ( empty( $_FILES[ $field ] ) ) { // phpcs:ignore WordPress.Security.NonceVerification -- REST cookie nonce checked by WP
		return th_err( 'th_photo', 'Pick a photo.', 400 );
	}
	$f = $_FILES[ $field ]; // phpcs:ignore
	if ( $f['size'] > 8 * MB_IN_BYTES ) {
		return th_err( 'th_photo', 'That photo is too big. Keep it under 8 MB.', 400 );
	}
	$type = wp_check_filetype_and_ext( $f['tmp_name'], $f['name'] );
	if ( ! in_array( $type['type'], array( 'image/jpeg', 'image/png', 'image/webp' ), true ) ) {
		return th_err( 'th_photo', 'Use a JPG, PNG or WebP photo.', 400 );
	}
	require_once ABSPATH . 'wp-admin/includes/file.php';
	require_once ABSPATH . 'wp-admin/includes/media.php';
	require_once ABSPATH . 'wp-admin/includes/image.php';
	$id = media_handle_sideload( $f, 0 );
	return is_wp_error( $id ) ? th_err( 'th_photo', $id->get_error_message(), 400 ) : (int) $id;
}

/* ---------- profiles ---------- */

function th_buddy_relation( $a, $b ) {
	global $wpdb;
	$r = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'buddies' ) . ' WHERE (from_id = %d AND to_id = %d) OR (from_id = %d AND to_id = %d) ORDER BY id DESC LIMIT 1', $a, $b, $b, $a ) );
	if ( ! $r ) {
		return null;
	}
	if ( 'accepted' === $r->status || 'blocked' === $r->status ) {
		return 'accepted' === $r->status ? 'buddy' : 'blocked';
	}
	return (int) $r->from_id === $a ? 'sent' : 'incoming';
}
function th_profile_out( $uid, $me ) {
	global $wpdb;
	$u = get_userdata( $uid );
	if ( ! $u || 'active' !== th_user_status( $uid ) || ( 'admin' === th_user_role( $uid ) && $uid !== $me ) ) {
		return th_err( 'th_not_found', 'Profile not found.', 404 );
	}
	$admin    = 'admin' === th_user_role( $me );
	$relation = $uid === $me ? null : th_buddy_relation( $me, $uid );
	if ( 'blocked' === $relation && ! $admin ) {
		return th_err( 'th_not_found', 'Profile not found.', 404 );
	}
	$p     = th_profile( $uid );
	$close = $uid === $me || $admin || 'buddy' === $relation || in_array( $uid, array_map( 'intval', th_get_clients_of( $me ) ), true ) || in_array( $uid, array_map( 'intval', th_get_trainers_of( $me ) ), true );
	$base  = array( 'id' => $uid, 'name' => $u->display_name, 'role' => th_user_role( $uid ), 'photo' => th_photo_url( $uid ), 'mine' => $uid === $me, 'relation' => $relation );
	if ( ! $p['public'] && ! $close ) {
		return array_merge( $base, array( 'limited' => true ) );
	}
	$m   = th_modules_for_user( $uid );
	$gid = (int) get_user_meta( $uid, 'th_gym_id', true );
	$g   = $gid ? th_gym_row( $gid ) : null;
	$out = array_merge(
		$base,
		array(
			'limited'  => false,
			'bio'      => (string) get_user_meta( $uid, 'th_bio', true ),
			'joined'   => substr( $u->user_registered, 0, 10 ),
			'gym'      => $p['gym'] ? array( 'name' => $g ? $g->name : $p['gym'], 'id' => $g ? (int) $g->id : null, 'verified' => th_gym_verified( $g ) ) : null,
			'trainers' => array_map( function ( $t ) { return array( 'id' => (int) $t, 'name' => get_the_author_meta( 'display_name', $t ), 'photo' => th_photo_url( (int) $t ) ); }, th_get_trainers_of( $uid ) ),
		)
	);
	if ( ! empty( $m['points'] ) || ! empty( $m['streaks'] ) ) {
		$r              = th_reward_summary( th_reward_data( $uid ) );
		$out['streaks'] = array( 'level' => $r['level'], 'level_name' => $r['name'], 'points' => $r['points'], 'week_streak' => $r['week_streak'], 'day_streak' => $r['day_streak'], 'best_week_streak' => $r['stats']['best_week_streak'], 'badges' => count( array_filter( $r['badges'], function ( $b ) { return $b['earned']; } ) ) );
	}
	if ( ! empty( $m['challenges'] ) || ! empty( $m['buddy_challenges'] ) ) {
		$list = array();
		foreach ( $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'challenges' ) . ' WHERE deleted = 0 AND members LIKE %s ORDER BY end_date DESC LIMIT 100', '%' . $wpdb->esc_like( (string) $uid ) . '%' ) ) as $row ) {
			$c = th_challenge_norm( $row );
			if ( ! in_array( $uid, $c['members'], true ) ) {
				continue;
			}
			$b    = th_board( $c );
			$rank = null;
			foreach ( $b as $r ) {
				if ( $r['id'] === $uid ) {
					$rank = $r['rank'];
				}
			}
			$list[] = array( 'id' => $c['id'], 'title' => $c['title'], 'kind' => $c['kind'], 'status' => $c['end'] < th_today() ? 'finished' : ( $c['start'] > th_today() ? 'upcoming' : 'live' ), 'rank' => $rank, 'of' => count( $b ), 'end' => $c['end'] );
		}
		usort( $list, function ( $a, $b ) { return ( 'finished' === $a['status'] ) <=> ( 'finished' === $b['status'] ) ?: strcmp( $b['end'], $a['end'] ); } );
		$out['challenges'] = array_slice( $list, 0, 8 );
	}
	if ( ! empty( $m['recipes'] ) ) {
		$saved = array();
		foreach ( get_posts( array( 'post_type' => 'th_recipe', 'post_status' => 'publish', 'numberposts' => 200, 'meta_key' => 'th_saves' ) ) as $r ) {
			if ( in_array( $uid, array_map( 'intval', (array) get_post_meta( $r->ID, 'th_saves', true ) ), true ) ) {
				$saved[] = array( 'id' => $r->ID, 'title' => $r->post_title, 'kj' => (int) round( th_recipe_out( $r )['per']['kj'] ) );
			}
		}
		$out['saved_recipes'] = array_slice( $saved, 0, 12 );
	}
	if ( $p['show_pbs'] || $close ) {
		$out['pbs'] = array_map( function ( $b ) { return array( 'exercise_id' => (int) $b['exercise_id'], 'name' => $b['name'], 'e1rm' => $b['e1rm'], 'top_weight' => $b['top_weight'] ); }, array_slice( th_sort_bests( th_personal_bests( $uid ) ), 0, 6 ) );
	}
	if ( 'trainer' === th_user_role( $uid ) ) {
		$l            = function_exists( 'th_listing' ) ? th_listing( $uid ) : array( 'listed' => false );
		$out['coach'] = array(
			'clients'     => count( th_get_clients_of( $uid ) ),
			'headline'    => $l['listed'] ? $l['headline'] : '',
			'specialties' => $l['listed'] ? $l['specialties'] : array(),
			'listed'      => (bool) $l['listed'],
			'programs'    => (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM ' . th_table( 'programs' ) . " WHERE trainer_id = %d AND status = 'published'", $uid ) ),
		);
	}
	$out['gyms_owned'] = array_map( function ( $g ) { return array( 'id' => (int) $g->id, 'name' => $g->name ); }, $wpdb->get_results( $wpdb->prepare( 'SELECT id, name FROM ' . th_table( 'gyms' ) . " WHERE owner_id = %d AND plan_status = 'active'", $uid ) ) );
	return $out;
}

/* ================= REST ================= */

add_action( 'rest_api_init', 'th_register_batch5_routes' );

function th_register_batch5_routes() {
	$any   = th_perm();
	$dir   = th_mod_perm( 'gym_directory' );
	$admin = th_perm( array( 'admin' ), 'gym_directory' );
	$r     = function ( $path, $method, $cb, $perm ) {
		register_rest_route( TH_NS, $path, array( 'methods' => $method, 'callback' => $cb, 'permission_callback' => $perm ) );
	};
	$r( '/profiles/(?P<id>\d+)', 'GET', 'th_rest_profile', $any );
	$r( '/profile', 'PUT', 'th_rest_save_my_profile', $any );
	$r( '/profile/photo', 'POST', 'th_rest_profile_photo', $any );
	$r( '/profile/photo', 'DELETE', 'th_rest_profile_photo_delete', $any );
	$r( '/gyms', 'GET', 'th_rest_gyms', $dir );
	$r( '/gyms/(?P<id>\d+)', 'GET', 'th_rest_gym', $dir );
	$r( '/gyms/(?P<id>\d+)', 'PUT', 'th_rest_save_gym', $dir );
	$r( '/gyms/(?P<id>\d+)/claim', 'POST', 'th_rest_claim_gym', $dir );
	$r( '/gyms/(?P<id>\d+)/pay', 'POST', 'th_rest_pay_gym', $dir );
	$r( '/gyms/(?P<id>\d+)/photo', 'POST', 'th_rest_gym_photo', $dir );
	$r( '/admin/gyms', 'GET', 'th_rest_admin_gyms', $admin );
	$r( '/admin/gyms', 'POST', 'th_rest_add_gym', $admin );
	$r( '/admin/gyms/import', 'POST', 'th_rest_import_gyms', $admin );
	$r( '/admin/gyms/settings', 'PUT', 'th_rest_gym_settings', $admin );
	$r( '/admin/gyms/claims/(?P<id>\d+)', 'POST', 'th_rest_answer_claim', $admin );
	$r( '/admin/gyms/(?P<id>\d+)', 'DELETE', 'th_rest_delete_gym', $admin );
	$r( '/admin/gyms/(?P<id>\d+)/feature', 'POST', 'th_rest_feature_gym', $admin );
	$r( '/admin/gyms/(?P<id>\d+)/unclaim', 'POST', 'th_rest_unclaim_gym', $admin );
}

/* ---------- profiles ---------- */

function th_rest_profile( WP_REST_Request $q ) {
	$me = get_current_user_id();
	return th_profile_out( (int) $q['id'] ? (int) $q['id'] : $me, $me );
}
function th_rest_save_my_profile( WP_REST_Request $q ) {
	$me = get_current_user_id();
	update_user_meta( $me, 'th_bio', mb_substr( sanitize_textarea_field( (string) $q['bio'] ), 0, 300 ) );
	$p        = th_profile( $me );
	$p['gym'] = mb_substr( trim( sanitize_text_field( (string) $q['gym'] ) ), 0, 80 );
	update_user_meta( $me, 'th_profile', $p );
	th_link_profile_gym( $me );
	return array( 'saved' => true );
}
function th_rest_profile_photo() {
	$me = get_current_user_id();
	$id = th_upload_image();
	if ( is_wp_error( $id ) ) {
		return $id;
	}
	$old = (int) get_user_meta( $me, 'th_photo', true );
	if ( $old ) {
		wp_delete_attachment( $old, true );
	}
	update_user_meta( $me, 'th_photo', $id );
	return array( 'photo' => th_photo_url( $me ) );
}
function th_rest_profile_photo_delete() {
	$me  = get_current_user_id();
	$old = (int) get_user_meta( $me, 'th_photo', true );
	if ( $old ) {
		wp_delete_attachment( $old, true );
	}
	delete_user_meta( $me, 'th_photo' );
	return array( 'photo' => null );
}

/* ---------- directory ---------- */

function th_rest_gyms( WP_REST_Request $q ) {
	global $wpdb;
	$me = get_current_user_id();
	$s  = trim( (string) $q['q'] );
	$t  = th_table( 'gyms' );
	$order = "ORDER BY (featured = 1 AND owner_id IS NOT NULL AND plan_status = 'active') DESC, (owner_id IS NOT NULL AND plan_status = 'active') DESC, name LIMIT 100";
	if ( '' === $s ) {
		$rows = $wpdb->get_results( "SELECT * FROM $t $order" ); // phpcs:ignore
	} else {
		$like = '%' . $wpdb->esc_like( $s ) . '%';
		$rows = $wpdb->get_results( $wpdb->prepare( "SELECT * FROM $t WHERE name LIKE %s OR suburb LIKE %s OR postcode LIKE %s OR state LIKE %s $order", $like, $like, $like, $like ) ); // phpcs:ignore
	}
	return array( 'price' => th_gym_price(), 'gyms' => array_map( function ( $g ) use ( $me ) { return th_gym_out( $g, $me ); }, $rows ) );
}
function th_rest_gym( WP_REST_Request $q ) {
	$me = get_current_user_id();
	$g  = th_gym_row( (int) $q['id'] );
	if ( ! $g ) {
		return th_err( 'th_not_found', 'Gym not found.', 404 );
	}
	$members = array();
	foreach ( th_gym_people( $g->id, array( 'th_client', 'th_solo' ) ) as $u ) {
		if ( th_profile( $u )['public'] && ! th_blocked( $me, $u ) ) {
			$members[] = array( 'id' => $u, 'name' => get_the_author_meta( 'display_name', $u ), 'photo' => th_photo_url( $u ) );
		}
		if ( count( $members ) >= 24 ) {
			break;
		}
	}
	$trainers = array_map( function ( $u ) { $l = function_exists( 'th_listing' ) ? th_listing( $u ) : array( 'listed' => false ); return array( 'id' => $u, 'name' => get_the_author_meta( 'display_name', $u ), 'photo' => th_photo_url( $u ), 'listed' => (bool) $l['listed'] ); }, th_gym_people( $g->id, array( 'th_trainer' ) ) );
	return array_merge( th_gym_out( $g, $me ), array( 'price' => th_gym_price(), 'member_list' => $members, 'trainer_list' => $trainers ) );
}
function th_rest_claim_gym( WP_REST_Request $q ) {
	global $wpdb;
	$me = get_current_user_id();
	$g  = th_gym_row( (int) $q['id'] );
	if ( ! $g ) {
		return th_err( 'th_not_found', 'Gym not found.', 404 );
	}
	if ( 'admin' === th_user_role( $me ) ) {
		return th_err( 'th_forbidden', 'Admins manage listings from the directory page.', 403 );
	}
	if ( $g->owner_id ) {
		return th_err( 'th_claimed', 'This gym has already been claimed.', 409 );
	}
	if ( $wpdb->get_var( $wpdb->prepare( 'SELECT id FROM ' . th_table( 'gym_claims' ) . " WHERE gym_id = %d AND status = 'pending'", $g->id ) ) ) {
		return th_err( 'th_claimed', 'Someone has already asked to claim this gym. An admin is checking it.', 409 );
	}
	$name  = mb_substr( trim( sanitize_text_field( (string) $q['name'] ) ), 0, 80 );
	$role  = mb_substr( trim( sanitize_text_field( (string) $q['role'] ) ), 0, 60 );
	$phone = mb_substr( trim( sanitize_text_field( (string) $q['phone'] ) ), 0, 20 );
	if ( ! $name || ! $role || ! $phone ) {
		return th_err( 'th_claim', 'Fill in your name, your role at the gym and a phone number.', 400 );
	}
	$wpdb->insert( th_table( 'gym_claims' ), array( 'gym_id' => $g->id, 'user_id' => $me, 'name' => $name, 'role' => $role, 'phone' => $phone, 'message' => mb_substr( sanitize_textarea_field( (string) $q['message'] ), 0, 1000 ), 'created_at' => current_time( 'mysql' ) ) );
	do_action( 'th_gym_claimed', (int) $wpdb->insert_id, (int) $g->id, $me );
	return new WP_REST_Response( array( 'sent' => true ), 201 );
}
function th_rest_pay_gym( WP_REST_Request $q ) {
	global $wpdb;
	$me = get_current_user_id();
	$g  = th_gym_row( (int) $q['id'] );
	if ( ! $g || (int) $g->owner_id !== $me ) {
		return th_err( 'th_forbidden', 'Your claim has not been approved yet.', 403 );
	}
	if ( th_gym_verified( $g ) ) {
		return th_err( 'th_paid', 'This listing is already active.', 409 );
	}
	$return = esc_url_raw( (string) $q['return_url'] );
	if ( ! $return || wp_parse_url( $return, PHP_URL_HOST ) !== wp_parse_url( home_url(), PHP_URL_HOST ) ) {
		$return = home_url( '/hub/' );
	}
	$price = th_gym_price();
	if ( 'stub' === th_program_pay_mode() || $price <= 0 ) { // no Stripe keys yet (or free listings): activate straight away
		$wpdb->update( th_table( 'gyms' ), array( 'plan_status' => 'active', 'plan_renews' => th_add_days( th_today(), 365 ) ), array( 'id' => $g->id ) );
		return array( 'mode' => 'stub', 'url' => $return );
	}
	$s   = th_billing_settings();
	$res = th_stripe_request(
		'POST',
		'checkout/sessions',
		array(
			'mode'                                             => 'subscription',
			'line_items[0][quantity]'                          => 1,
			'line_items[0][price_data][currency]'              => strtolower( $s['currency'] ),
			'line_items[0][price_data][unit_amount]'           => (int) round( $price * 100 ),
			'line_items[0][price_data][recurring][interval]'   => 'year',
			'line_items[0][price_data][product_data][name]'    => 'Verified gym listing: ' . $g->name,
			'metadata[th_kind]'                                => 'gym',
			'metadata[th_gym]'                                 => (int) $g->id,
			'subscription_data[metadata][th_kind]'             => 'gym',
			'subscription_data[metadata][th_gym]'              => (int) $g->id,
			'client_reference_id'                              => (string) $me,
			'success_url'                                      => add_query_arg( 'th_gym_paid', (int) $g->id, $return ),
			'cancel_url'                                       => $return,
		)
	);
	return is_wp_error( $res ) ? $res : array( 'mode' => th_program_pay_mode(), 'url' => $res['url'] );
}
/** Stripe keeps the yearly listing in step: paid, renewed, cancelled. */
add_action(
	'th_stripe_event',
	function ( $event ) {
		global $wpdb;
		$o    = $event['data']['object'] ?? array();
		$type = $event['type'] ?? '';
		if ( 'checkout.session.completed' === $type && 'gym' === ( $o['metadata']['th_kind'] ?? '' ) ) {
			$wpdb->update( th_table( 'gyms' ), array( 'plan_status' => 'active', 'plan_renews' => th_add_days( th_today(), 365 ), 'stripe_sub' => (string) ( $o['subscription'] ?? '' ) ), array( 'id' => (int) $o['metadata']['th_gym'] ) );
		}
		if ( in_array( $type, array( 'customer.subscription.updated', 'customer.subscription.deleted' ), true ) && 'gym' === ( $o['metadata']['th_kind'] ?? '' ) ) {
			$active = 'customer.subscription.updated' === $type && in_array( $o['status'] ?? '', array( 'active', 'trialing' ), true );
			$row    = array( 'plan_status' => $active ? 'active' : 'lapsed' );
			if ( $active && ! empty( $o['current_period_end'] ) ) {
				$row['plan_renews'] = gmdate( 'Y-m-d', (int) $o['current_period_end'] );
			}
			$wpdb->update( th_table( 'gyms' ), $row, array( 'id' => (int) $o['metadata']['th_gym'] ) );
		}
	}
);
function th_rest_save_gym( WP_REST_Request $q ) {
	global $wpdb;
	$me    = get_current_user_id();
	$g     = th_gym_row( (int) $q['id'] );
	$admin = 'admin' === th_user_role( $me );
	if ( ! $g || ( ! $admin && (int) $g->owner_id !== $me ) ) {
		return th_err( 'th_forbidden', 'Only the gym owner can do this.', 403 );
	}
	if ( ! $admin && ! th_gym_verified( $g ) ) {
		return th_err( 'th_unpaid', 'Activate your listing first.', 403 );
	}
	$d = th_gym_clean( (array) $q->get_json_params() );
	if ( isset( $d['name'] ) && ! $d['name'] ) {
		return th_err( 'th_gym', 'The gym needs a name.', 400 );
	}
	$wpdb->update( th_table( 'gyms' ), $d, array( 'id' => $g->id ) );
	if ( isset( $d['name'] ) && $d['name'] !== $g->name ) { // renamed: keep members' profiles pointing at it
		foreach ( th_gym_people( $g->id, array( 'th_client', 'th_solo', 'th_trainer' ) ) as $u ) {
			$p        = th_profile( $u );
			$p['gym'] = $d['name'];
			update_user_meta( $u, 'th_profile', $p );
		}
	}
	return th_gym_out( th_gym_row( $g->id ), $me );
}
function th_rest_gym_photo( WP_REST_Request $q ) {
	global $wpdb;
	$me = get_current_user_id();
	$g  = th_gym_row( (int) $q['id'] );
	if ( ! $g || ( 'admin' !== th_user_role( $me ) && ( (int) $g->owner_id !== $me || ! th_gym_verified( $g ) ) ) ) {
		return th_err( 'th_forbidden', 'Only the gym owner can do this.', 403 );
	}
	$id = th_upload_image();
	if ( is_wp_error( $id ) ) {
		return $id;
	}
	if ( $g->photo_id ) {
		wp_delete_attachment( (int) $g->photo_id, true );
	}
	$wpdb->update( th_table( 'gyms' ), array( 'photo_id' => $id ), array( 'id' => $g->id ) );
	return array( 'photo' => wp_get_attachment_image_url( $id, 'large' ) );
}

/* ---------- admin ---------- */

function th_rest_admin_gyms() {
	global $wpdb;
	$me   = get_current_user_id();
	$gyms = array_map(
		function ( $g ) use ( $me ) {
			return array_merge( th_gym_out( $g, $me ), array( 'owner_name' => $g->owner_id ? get_the_author_meta( 'display_name', $g->owner_id ) : null ) );
		},
		$wpdb->get_results( 'SELECT * FROM ' . th_table( 'gyms' ) . ' ORDER BY name LIMIT 2000' )
	);
	$claims = array_map(
		function ( $c ) {
			$u = get_userdata( $c->user_id );
			return array( 'id' => (int) $c->id, 'gym' => (int) $c->gym_id, 'gym_name' => $c->gym_name, 'user' => (int) $c->user_id, 'name' => $c->name, 'role' => $c->role, 'phone' => $c->phone, 'message' => (string) $c->message, 'created' => substr( $c->created_at, 0, 10 ), 'account' => $u ? $u->display_name : '', 'email' => $u ? $u->user_email : '' );
		},
		$wpdb->get_results( 'SELECT c.*, g.name gym_name FROM ' . th_table( 'gym_claims' ) . ' c JOIN ' . th_table( 'gyms' ) . " g ON g.id = c.gym_id WHERE c.status = 'pending' ORDER BY c.created_at" )
	);
	$paying = count( array_filter( $gyms, function ( $g ) { return $g['verified']; } ) );
	return array(
		'price'  => th_gym_price(),
		'gyms'   => $gyms,
		'claims' => $claims,
		'stats'  => array( 'listings' => count( $gyms ), 'claimed' => count( array_filter( $gyms, function ( $g ) { return $g['owner']; } ) ), 'paying' => $paying, 'arr' => $paying * th_gym_price() ),
	);
}
function th_rest_add_gym( WP_REST_Request $q ) {
	$d = th_gym_clean( (array) $q->get_json_params() );
	if ( empty( $d['name'] ) || empty( $d['suburb'] ) ) {
		return th_err( 'th_gym', 'A gym needs at least a name and a suburb.', 400 );
	}
	if ( th_gym_exists( $d['name'], $d['postcode'] ?? '' ) ) {
		return th_err( 'th_gym', 'That gym is already listed.', 409 );
	}
	$id = th_insert_gym( $d );
	th_relink_all_gyms();
	return new WP_REST_Response( array( 'id' => $id ), 201 );
}
function th_rest_import_gyms( WP_REST_Request $q ) {
	$added   = 0;
	$skipped = 0;
	foreach ( array_slice( (array) $q['rows'], 0, 5000 ) as $r ) {
		$d = th_gym_clean( array_merge( array( 'amenities' => '' ), (array) $r ) );
		if ( empty( $d['name'] ) || empty( $d['suburb'] ) || th_gym_exists( $d['name'], $d['postcode'] ?? '' ) ) {
			++$skipped;
			continue;
		}
		th_insert_gym( $d );
		++$added;
	}
	if ( $added ) {
		th_relink_all_gyms();
	}
	return array( 'added' => $added, 'skipped' => $skipped );
}
function th_rest_gym_settings( WP_REST_Request $q ) {
	$p = round( (float) $q['price'], 2 );
	if ( $p < 0 || $p > 10000 ) {
		return th_err( 'th_price', 'Enter a yearly price in A$.', 400 );
	}
	update_option( 'th_gym_price', $p );
	return array( 'price' => $p );
}
function th_rest_answer_claim( WP_REST_Request $q ) {
	global $wpdb;
	$c = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'gym_claims' ) . " WHERE id = %d AND status = 'pending'", (int) $q['id'] ) );
	if ( ! $c ) {
		return th_err( 'th_not_found', 'Claim not found.', 404 );
	}
	$wpdb->update( th_table( 'gym_claims' ), array( 'status' => $q['approve'] ? 'approved' : 'rejected' ), array( 'id' => $c->id ) );
	if ( $q['approve'] ) {
		$wpdb->update( th_table( 'gyms' ), array( 'owner_id' => $c->user_id, 'plan_status' => 'unpaid', 'plan_renews' => null ), array( 'id' => $c->gym_id ) );
		$wpdb->query( $wpdb->prepare( 'UPDATE ' . th_table( 'gym_claims' ) . " SET status = 'rejected' WHERE gym_id = %d AND id <> %d AND status = 'pending'", $c->gym_id, $c->id ) );
	}
	do_action( 'th_gym_claim_answered', (int) $c->id, (bool) $q['approve'] );
	return array( 'saved' => true );
}
function th_rest_delete_gym( WP_REST_Request $q ) {
	global $wpdb;
	$id = (int) $q['id'];
	$wpdb->delete( th_table( 'gyms' ), array( 'id' => $id ) );
	$wpdb->delete( th_table( 'gym_claims' ), array( 'gym_id' => $id ) );
	delete_metadata( 'user', 0, 'th_gym_id', $id, true );
	return array( 'deleted' => true );
}
function th_rest_feature_gym( WP_REST_Request $q ) {
	global $wpdb;
	$wpdb->update( th_table( 'gyms' ), array( 'featured' => $q['on'] ? 1 : 0 ), array( 'id' => (int) $q['id'] ) );
	return array( 'saved' => true );
}
function th_rest_unclaim_gym( WP_REST_Request $q ) {
	global $wpdb;
	$wpdb->query( $wpdb->prepare( 'UPDATE ' . th_table( 'gyms' ) . ' SET owner_id = NULL, plan_status = NULL, plan_renews = NULL, featured = 0 WHERE id = %d', (int) $q['id'] ) );
	return array( 'saved' => true ); // cancel any Stripe subscription in the Stripe dashboard
}

/* ================= demo data ================= */

add_action( 'th_demo_seeded', 'th_demo_seed_batch5', 50 );

function th_demo_seed_batch5( $u ) {
	global $wpdb;
	th_install_batch5();
	update_option( 'th_gym_price', 99 );
	$leah = th_demo_user( 'leah', 'Leah Grant', 'th_solo' );
	$ben  = th_demo_user( 'ben', 'Ben Carter', 'th_solo' );
	update_user_meta( $leah, 'th_bio', 'Owner, Newstead Strength Co.' );
	update_user_meta( $ben, 'th_bio', 'Manager at Albion Iron Works.' );
	foreach ( array( 'mia' => 'Getting strong for my first powerlifting meet. Saturday bootcamp regular.', 'alex' => 'Summer cut in progress. Will trade burrito bowl recipes for spotters.', 'jack' => 'Leg day enjoyer.', 'ella' => 'Runner learning to lift.' ) as $k => $bio ) {
		update_user_meta( $u[ $k ], 'th_bio', $bio );
	}
	$T   = function ( $d ) {
		return th_add_days( th_today(), $d );
	};
	$gym = function ( $name, $address, $suburb, $postcode, $phone, $website, $amen, $extra = array() ) {
		return th_insert_gym( array_merge( array( 'name' => $name, 'address' => $address, 'suburb' => $suburb, 'state' => 'QLD', 'postcode' => $postcode, 'phone' => $phone, 'website' => $website, 'amenities' => wp_json_encode( $amen ) ), $extra ) );
	};
	$gym( 'Newstead Strength Co', '12 Ross St', 'Newstead', '4006', '07 3000 1001', 'https://example.com/newstead-strength', array( 'Open 24/7', 'Free weights', 'Squat racks', 'Cardio', 'Showers', 'Personal training' ), array( 'owner_id' => $leah, 'plan_status' => 'active', 'plan_renews' => $T( 310 ), 'featured' => 1, 'description' => 'A no-nonsense strength gym with 10 power racks, calibrated plates and deadlift platforms. Staffed 6am to 8pm, member access 24/7.', 'hours' => 'Members 24/7. Staffed Mon–Fri 6am–8pm, Sat–Sun 7am–12pm.', 'offer' => 'Trainer Hub members: first week free and no joining fee.' ) );
	$gym( 'Chermside Fitness Hub', '400 Gympie Rd', 'Chermside', '4032', '07 3000 1002', '', array( 'Cardio', 'Group classes', 'Pool', 'Sauna', 'Childcare' ) );
	$albion = $gym( 'Albion Iron Works', '8 Hudson Rd', 'Albion', '4010', '07 3000 1003', '', array( 'Free weights', 'Squat racks', 'Boxing' ) );
	$gym( 'CBD Performance Gym', '100 Eagle St', 'Brisbane City', '4000', '07 3000 1004', '', array( 'Open 24/7', 'Cardio', 'Free weights', 'Showers' ) );
	$burleigh = $gym( 'Burleigh Beach Training', '3 The Esplanade', 'Burleigh Heads', '4220', '07 5500 1005', '', array( 'Group classes', 'Cardio', 'Parking' ) );
	$wpdb->update( th_table( 'gyms' ), array( 'state' => 'QLD' ), array( 'id' => $burleigh ) );
	$gym( 'Valley 24/7 Fitness', '220 Brunswick St', 'Fortitude Valley', '4006', '', '', array( 'Open 24/7', 'Cardio' ) );
	$gym( 'West End Barbell Club', '45 Boundary St', 'West End', '4101', '', '', array( 'Free weights', 'Squat racks' ) );
	$gym( 'Southport Boxing and Fitness', '9 Nerang St', 'Southport', '4215', '', '', array( 'Boxing', 'Group classes' ) );
	$wpdb->insert( th_table( 'gym_claims' ), array( 'gym_id' => $albion, 'user_id' => $ben, 'name' => 'Ben Carter', 'role' => 'Manager', 'phone' => '07 3000 1003', 'message' => 'I run the front desk and the socials. Happy to verify from the gym email.', 'created_at' => $T( -1 ) . ' 10:00:00' ) );
	$prof = function ( $uid, $gym, $pbs, $boards ) {
		update_user_meta( $uid, 'th_profile', array( 'gym' => $gym, 'public' => true, 'show_pbs' => $pbs, 'leaderboards' => $boards ) );
	};
	$prof( $u['sam'], 'Newstead Strength Co', true, false );
	$prof( $u['kai'], 'Burleigh Beach Training', true, false );
	$prof( $leah, 'Newstead Strength Co', false, false );
	$prof( $ben, 'Albion Iron Works', false, false );
	th_relink_all_gyms();
}

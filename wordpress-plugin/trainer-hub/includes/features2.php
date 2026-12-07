<?php
/**
 * Batch 2 modules: meal planner, shopping list, barcode scanning, check-ins, habits.
 * Logic mirrors assets/app/features2.js (the in-browser demo backend).
 */

defined( 'ABSPATH' ) || exit;

/* ================= install ================= */

function th_install_batch2() {
	global $wpdb;
	require_once ABSPATH . 'wp-admin/includes/upgrade.php';
	$c = $wpdb->get_charset_collate();
	dbDelta( 'CREATE TABLE ' . th_table( 'meal_plan' ) . " (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		user_id bigint(20) unsigned NOT NULL,
		plan_date date NOT NULL,
		meal varchar(12) NOT NULL DEFAULT 'dinner',
		recipe_id bigint(20) unsigned NULL,
		food_id bigint(20) unsigned NULL,
		servings decimal(5,2) NULL,
		grams decimal(7,1) NULL,
		created_by bigint(20) unsigned NOT NULL,
		logged tinyint(1) NOT NULL DEFAULT 0,
		PRIMARY KEY  (id),
		KEY user_date (user_id,plan_date)
	) $c;" );
	dbDelta( 'CREATE TABLE ' . th_table( 'habits' ) . " (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		user_id bigint(20) unsigned NOT NULL,
		title varchar(80) NOT NULL,
		created_by bigint(20) unsigned NOT NULL,
		created_on date NOT NULL,
		active tinyint(1) NOT NULL DEFAULT 1,
		PRIMARY KEY  (id),
		KEY user_id (user_id)
	) $c;" );
	dbDelta( 'CREATE TABLE ' . th_table( 'habit_log' ) . " (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		habit_id bigint(20) unsigned NOT NULL,
		user_id bigint(20) unsigned NOT NULL,
		log_date date NOT NULL,
		PRIMARY KEY  (id),
		UNIQUE KEY habit_date (habit_id,log_date),
		KEY user_date (user_id,log_date)
	) $c;" );
	dbDelta( 'CREATE TABLE ' . th_table( 'checkin_forms' ) . " (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		trainer_id bigint(20) unsigned NOT NULL,
		title varchar(80) NOT NULL,
		questions longtext NOT NULL,
		clients longtext NOT NULL,
		dow tinyint(1) unsigned NOT NULL DEFAULT 7,
		created_on date NOT NULL,
		deleted tinyint(1) NOT NULL DEFAULT 0,
		PRIMARY KEY  (id),
		KEY trainer_id (trainer_id)
	) $c;" );
	dbDelta( 'CREATE TABLE ' . th_table( 'checkins' ) . " (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		form_id bigint(20) unsigned NOT NULL,
		client_id bigint(20) unsigned NOT NULL,
		due_date date NOT NULL,
		submitted_on date NOT NULL,
		answers longtext NOT NULL,
		reply text NULL,
		reviewed_on date NULL,
		PRIMARY KEY  (id),
		UNIQUE KEY form_client_due (form_id,client_id,due_date),
		KEY client_id (client_id)
	) $c;" );
	if ( ! (int) $wpdb->get_var( 'SELECT COUNT(*) FROM ' . th_table( 'foods' ) . " WHERE category = 'Packaged'" ) ) {
		foreach ( th_sample_packaged() as $f ) {
			$wpdb->insert( th_table( 'foods' ), $f );
		}
	}
}
add_action( 'th_installed', 'th_install_batch2', 20 );

/** Sample packaged products with made-up barcodes, so scanning can be tried without a live lookup. */
function th_sample_packaged() {
	$rows = array(
		array( '9300000000011', 'Protein bar, chocolate (sample)', 1600, 30, 15, 35, 60, '1 bar' ), array( '9300000000028', 'Wholegrain wheat biscuits (sample)', 1500, 12, 1.4, 67, 33, '2 biscuits' ),
		array( '9300000000035', 'Greek-style yoghurt pouch (sample)', 380, 8, 2.5, 6, 150, '1 pouch' ), array( '9300000000042', 'Rice crackers, original (sample)', 1700, 7.5, 2.5, 82, 25, '10 crackers' ),
		array( '9300000000059', 'Protein milk, chocolate (sample)', 300, 6.5, 1, 7, 500, '1 bottle' ), array( '9300000000066', 'Muesli, toasted (sample)', 1800, 10, 15, 58, 45, '½ cup' ),
	);
	return array_map(
		function ( $r ) {
			return array( 'barcode' => $r[0], 'name' => $r[1], 'category' => 'Packaged', 'kj' => $r[2], 'protein' => $r[3], 'fat' => $r[4], 'carbs' => $r[5], 'serving_g' => $r[6], 'serving_label' => $r[7], 'source' => 'sample' );
		},
		$rows
	);
}

/* ================= helpers ================= */

const TH_AISLES      = array( 'Fruit' => 'Fruit and veg', 'Vegetables' => 'Fruit and veg', 'Protein' => 'Meat, fish and eggs', 'Dairy' => 'Dairy', 'Grains' => 'Bread, rice and pasta', 'Legumes' => 'Tins and pantry', 'Pantry' => 'Tins and pantry', 'Packaged' => 'Packaged foods' );
const TH_AISLE_ORDER = array( 'Fruit and veg', 'Meat, fish and eggs', 'Dairy', 'Bread, rice and pasta', 'Tins and pantry', 'Packaged foods', 'Other' );
const TH_QTYPES      = array( 'scale', 'yesno', 'number', 'text' );
const TH_MEALS       = array( 'breakfast', 'lunch', 'dinner', 'snacks' );

function th_dow( $d ) {
	return (int) gmdate( 'N', strtotime( $d . ' 00:00:00 UTC' ) );
}
/** The check-in date currently open: the latest `dow` on or before today, never before the form existed. */
function th_due_date( $dow, $created, $from = null ) {
	$from = $from ? $from : th_today();
	$d    = th_add_days( $from, -( ( th_dow( $from ) - $dow + 7 ) % 7 ) );
	return $d < $created ? null : $d;
}
function th_day_streak( $days, $from = null ) {
	$from = $from ? $from : th_today();
	$set  = array_flip( $days );
	$k    = isset( $set[ $from ] ) ? $from : th_add_days( $from, -1 );
	$n    = 0;
	while ( isset( $set[ $k ] ) ) {
		$n++;
		$k = th_add_days( $k, -1 );
	}
	return $n;
}
function th_best_streak( $days ) {
	$set  = array_flip( $days );
	$best = 0;
	foreach ( array_keys( $set ) as $k ) {
		if ( isset( $set[ th_add_days( $k, -1 ) ] ) ) {
			continue;
		}
		$n = 0;
		$x = $k;
		while ( isset( $set[ $x ] ) ) {
			$n++;
			$x = th_add_days( $x, 1 );
		}
		$best = max( $best, $n );
	}
	return $best;
}
function th_shop_amount( $grams, $f ) {
	$g = (int) ( ceil( $grams / 10 ) * 10 );
	if ( ! $f['serving_g'] || preg_match( '/^\d/', (string) $f['serving_label'] ) ) {
		return number_format( $g ) . ' g';
	}
	$n = ceil( $grams / $f['serving_g'] * 2 ) / 2;
	return number_format( $g ) . ' g (about ' . ( floor( $n ) == $n ? (int) $n : $n ) . ' × ' . $f['serving_label'] . ')';
}
/** Plan for yourself, or for a client you coach. */
function th_can_plan( $uid ) {
	$me = get_current_user_id();
	return (int) $uid === $me || current_user_can( 'th_manage' ) || ( 'trainer' === th_user_role( $me ) && in_array( (int) $uid, array_map( 'intval', th_get_clients_of( $me ) ), true ) );
}
function th_coaches( $trainer, $client ) {
	return in_array( (int) $client, array_map( 'intval', th_get_clients_of( $trainer ) ), true );
}
function th_food_visible( $f, $uid ) {
	return 'user' !== $f['source'] || (int) ( $f['created_by'] ?? 0 ) === (int) $uid;
}

/* ---------- meal plan ---------- */

function th_plan_item_out( $r ) {
	$it = array( 'id' => (int) $r['id'], 'user' => (int) $r['user_id'], 'date' => $r['plan_date'], 'meal' => $r['meal'], 'recipe_id' => $r['recipe_id'] ? (int) $r['recipe_id'] : null, 'food_id' => $r['food_id'] ? (int) $r['food_id'] : null, 'servings' => null === $r['servings'] ? null : (float) $r['servings'], 'grams' => null === $r['grams'] ? null : (float) $r['grams'], 'by' => (int) $r['created_by'], 'logged' => (bool) $r['logged'] );
	if ( $it['recipe_id'] ) {
		$p    = get_post( $it['recipe_id'] );
		$n    = $p ? th_recipe_nutrition( (array) get_post_meta( $p->ID, 'th_ingredients', true ), (int) get_post_meta( $p->ID, 'th_servings', true ) ) : array( 'per' => array( 'kj' => 0, 'protein' => 0, 'fat' => 0, 'carbs' => 0 ) );
		$s    = $it['servings'] ? $it['servings'] : 1;
		$name = $p ? $p->post_title : 'Deleted recipe';
		$amt  = $s . ' serving' . ( 1 == $s ? '' : 's' );
		$per  = $n['per'];
	} else {
		$f    = th_food( $it['food_id'] );
		$s    = $it['grams'] / 100;
		$name = $f ? $f['name'] : 'Deleted food';
		$amt  = ( floor( $it['grams'] ) == $it['grams'] ? (int) $it['grams'] : $it['grams'] ) . ' g';
		$per  = $f ? $f : array( 'kj' => 0, 'protein' => 0, 'fat' => 0, 'carbs' => 0 );
	}
	return $it + array( 'name' => $name, 'amount' => $amt, 'kj' => round( $per['kj'] * $s ), 'protein' => round( $per['protein'] * $s, 1 ), 'fat' => round( $per['fat'] * $s, 1 ), 'carbs' => round( $per['carbs'] * $s, 1 ) );
}

/* ---------- habits ---------- */

function th_habit_out( $h, $uid ) {
	global $wpdb;
	$days  = $wpdb->get_col( $wpdb->prepare( 'SELECT log_date FROM ' . th_table( 'habit_log' ) . ' WHERE habit_id = %d', $h->id ) );
	$set   = array_flip( $days );
	$today = th_today();
	$n30   = 0;
	$hit   = 0;
	for ( $i = 0; $i < 30; $i++ ) {
		$d = th_add_days( $today, -$i );
		if ( $d < $h->created_on ) {
			break;
		}
		$n30++;
		$hit += isset( $set[ $d ] ) ? 1 : 0;
	}
	$week = array();
	for ( $i = 6; $i >= 0; $i-- ) {
		$week[] = isset( $set[ th_add_days( $today, -$i ) ] );
	}
	$by = (int) $h->created_by;
	return array( 'id' => (int) $h->id, 'title' => $h->title, 'by' => $by, 'by_name' => $by === (int) $uid ? 'You' : get_the_author_meta( 'display_name', $by ), 'created' => $h->created_on, 'streak' => th_day_streak( $days ), 'best' => th_best_streak( $days ), 'done_today' => isset( $set[ $today ] ), 'week' => $week, 'rate_30' => $n30 ? (int) round( $hit / $n30 * 100 ) : 0 );
}

/* Habit points + the "Habit formed" badge, through the batch 1 reward hooks. */
add_filter(
	'th_reward_data',
	function ( $d, $uid ) {
		global $wpdb;
		$rows = $wpdb->get_results( $wpdb->prepare( 'SELECT habit_id, log_date FROM ' . th_table( 'habit_log' ) . ' WHERE user_id = %d', $uid ) );
		$per  = array();
		foreach ( $rows as $r ) {
			$per[ $r->habit_id ][] = $r->log_date;
		}
		$d['habit_days']  = wp_list_pluck( $rows, 'log_date' );
		$d['extra_stats'] = array( 'best_habit_streak' => $per ? max( array_map( 'th_best_streak', $per ) ) : 0 ) + ( $d['extra_stats'] ?? array() );
		return $d;
	},
	10,
	2
);
add_filter(
	'th_point_events',
	function ( $ev, $d ) {
		foreach ( $d['habit_days'] ?? array() as $x ) {
			$ev[] = array( 'date' => $x, 'pts' => 5, 'why' => 'Habit done' );
		}
		return $ev;
	},
	10,
	2
);
add_filter(
	'th_badge_defs',
	function ( $defs ) {
		$defs[] = array( 'habit21', 'Habit formed', 'Keep a habit going 21 days in a row', 'best_habit_streak', 21 );
		return $defs;
	}
);

/* ---------- check-ins ---------- */

function th_form_norm( $f ) {
	return array( 'id' => (int) $f->id, 'trainer' => (int) $f->trainer_id, 'title' => $f->title, 'questions' => json_decode( $f->questions, true ) ?: array(), 'clients' => array_map( 'intval', json_decode( $f->clients, true ) ?: array() ), 'dow' => (int) $f->dow, 'created' => $f->created_on );
}
function th_forms_for_client( $cid ) {
	global $wpdb;
	return array_values( array_filter( array_map( 'th_form_norm', $wpdb->get_results( 'SELECT * FROM ' . th_table( 'checkin_forms' ) . ' WHERE deleted = 0' ) ), function ( $f ) use ( $cid ) { return in_array( (int) $cid, $f['clients'], true ) && th_coaches( $f['trainer'], $cid ); } ) );
}
function th_checkin_exists( $form, $client, $due ) {
	global $wpdb;
	return (bool) $wpdb->get_var( $wpdb->prepare( 'SELECT id FROM ' . th_table( 'checkins' ) . ' WHERE form_id = %d AND client_id = %d AND due_date = %s', $form, $client, $due ) );
}
/** What the coach sees beside the answers: the client's week in numbers. */
function th_checkin_context( $c, $due ) {
	global $wpdb;
	$from  = th_add_days( $due, -6 );
	$ws    = $wpdb->get_col( $wpdb->prepare( 'SELECT weight_kg FROM ' . th_table( 'weighins' ) . ' WHERE user_id = %d AND measured_on BETWEEN %s AND %s ORDER BY measured_on', $c, $from, $due ) );
	$food  = $wpdb->get_row( $wpdb->prepare( 'SELECT SUM(kj) AS kj, COUNT(DISTINCT log_date) AS days FROM ' . th_table( 'food_log' ) . ' WHERE user_id = %d AND log_date BETWEEN %s AND %s', $c, $from, $due ) );
	$hab   = (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM ' . th_table( 'habit_log' ) . ' WHERE user_id = %d AND log_date BETWEEN %s AND %s', $c, $from, $due ) );
	$habs  = (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM ' . th_table( 'habits' ) . ' WHERE user_id = %d AND active = 1', $c ) );
	$works = (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM ' . th_table( 'sessions' ) . ' WHERE user_id = %d AND started_at BETWEEN %s AND %s', $c, $from . ' 00:00:00', $due . ' 23:59:59' ) );
	return array( 'workouts' => $works, 'weight_change' => count( $ws ) > 1 ? round( end( $ws ) - $ws[0], 1 ) : null, 'avg_kj' => (int) $food->days ? (int) round( $food->kj / $food->days ) : null, 'habits_pct' => $habs ? (int) round( $hab / ( $habs * 7 ) * 100 ) : null );
}
function th_checkin_out( $r ) {
	global $wpdb;
	$f = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'checkin_forms' ) . ' WHERE id = %d', $r->form_id ) );
	$f = $f ? th_form_norm( $f ) : array( 'title' => 'Check-in', 'questions' => array(), 'trainer' => 0 );
	return array( 'id' => (int) $r->id, 'form' => (int) $r->form_id, 'client' => (int) $r->client_id, 'due' => $r->due_date, 'submitted' => $r->submitted_on, 'answers' => json_decode( $r->answers, true ) ?: array(), 'reply' => (string) $r->reply, 'reviewed' => $r->reviewed_on, 'title' => $f['title'], 'client_name' => get_the_author_meta( 'display_name', $r->client_id ), 'trainer' => $f['trainer'], 'questions' => $f['questions'], 'context' => th_checkin_context( (int) $r->client_id, $r->due_date ) );
}

/* ================= REST ================= */

add_action( 'rest_api_init', 'th_register_batch2_routes' );

function th_register_batch2_routes() {
	$plan = th_mod_perm( 'meal_planner' );
	$shop = th_mod_perm( 'shopping_list' );
	$bar  = th_mod_perm( 'barcode' );
	$hab  = th_mod_perm( 'habits' );
	$ci   = th_mod_perm( 'checkins' );
	$r    = function ( $path, $method, $cb, $perm ) {
		register_rest_route( TH_NS, $path, array( 'methods' => $method, 'callback' => $cb, 'permission_callback' => $perm ) );
	};
	$r( '/foods/barcode/(?P<code>\d+)', 'GET', 'th_rest_barcode', $bar );
	$r( '/foods', 'POST', 'th_rest_add_food', $bar );
	$r( '/meal-plan', 'GET', 'th_rest_meal_plan', $plan );
	$r( '/meal-plan', 'POST', 'th_rest_add_plan_item', $plan );
	$r( '/meal-plan/(?P<id>\d+)', 'DELETE', 'th_rest_delete_plan_item', $plan );
	$r( '/meal-plan/copy', 'POST', 'th_rest_copy_plan', $plan );
	$r( '/meal-plan/(?P<id>\d+)/log', 'POST', 'th_rest_log_plan_item', $plan );
	$r( '/shopping', 'GET', 'th_rest_shopping', $shop );
	$r( '/shopping/toggle', 'POST', 'th_rest_shop_toggle', $shop );
	$r( '/shopping/items', 'POST', 'th_rest_shop_add', $shop );
	$r( '/shopping/clear', 'POST', 'th_rest_shop_clear', $shop );
	$r( '/habits', 'GET', 'th_rest_habits', $hab );
	$r( '/habits', 'POST', 'th_rest_add_habit', $hab );
	$r( '/habits/(?P<id>\d+)/toggle', 'POST', 'th_rest_toggle_habit', $hab );
	$r( '/habits/(?P<id>\d+)', 'DELETE', 'th_rest_archive_habit', $hab );
	$r( '/checkins', 'GET', 'th_rest_checkins', $ci );
	$r( '/checkins', 'POST', 'th_rest_submit_checkin', $ci );
	$r( '/checkins/inbox', 'GET', 'th_rest_checkin_inbox', $ci );
	$r( '/checkins/client/(?P<id>\d+)', 'GET', 'th_rest_client_checkins', $ci );
	$r( '/checkins/(?P<id>\d+)/reply', 'POST', 'th_rest_reply_checkin', $ci );
	$r( '/checkin-forms', 'GET', 'th_rest_checkin_forms', $ci );
	$r( '/checkin-forms', 'POST', 'th_rest_save_checkin_form', $ci );
	$r( '/checkin-forms/(?P<id>\d+)', 'DELETE', 'th_rest_delete_checkin_form', $ci );
}

/* ---------- barcode + community foods ---------- */

function th_rest_barcode( WP_REST_Request $q ) {
	global $wpdb;
	$code = preg_replace( '/\D/', '', (string) $q['code'] );
	if ( strlen( $code ) < 8 || strlen( $code ) > 14 ) {
		return th_err( 'th_barcode', 'Enter the 8 to 14 digit number under the barcode.', 400 );
	}
	$uid = get_current_user_id();
	foreach ( $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'foods' ) . ' WHERE barcode = %s', $code ), ARRAY_A ) as $row ) {
		if ( th_food_visible( $row, $uid ) ) {
			return array( 'found' => true, 'food' => th_food_out( $row ) );
		}
	}
	$f = th_open_food_facts( $code );
	return $f ? array( 'found' => true, 'food' => $f ) : array( 'found' => false, 'code' => $code );
}

/**
 * Look a product up in Open Food Facts (open database, ODbL) and keep a copy so the next scan is instant.
 * Switch off with the th_open_food_facts filter.
 */
function th_open_food_facts( $code ) {
	global $wpdb;
	if ( ! apply_filters( 'th_open_food_facts', true ) ) {
		return null;
	}
	$res = wp_remote_get( 'https://world.openfoodfacts.org/api/v2/product/' . rawurlencode( $code ) . '.json?fields=product_name,brands,nutriments,serving_quantity,serving_size', array( 'timeout' => 6, 'user-agent' => 'TrainerHub/' . TH_VERSION . ' (WordPress plugin)' ) );
	if ( is_wp_error( $res ) || 200 !== wp_remote_retrieve_response_code( $res ) ) {
		return null;
	}
	$d = json_decode( wp_remote_retrieve_body( $res ), true );
	$p = $d['product'] ?? null;
	$n = $p['nutriments'] ?? array();
	$kj = $n['energy-kj_100g'] ?? ( isset( $n['energy-kcal_100g'] ) ? $n['energy-kcal_100g'] * 4.184 : null );
	if ( empty( $d['status'] ) || ! $p || empty( $p['product_name'] ) || null === $kj ) {
		return null;
	}
	$sv  = (float) ( $p['serving_quantity'] ?? 0 );
	$row = array(
		'name'          => substr( trim( $p['product_name'] . ( ! empty( $p['brands'] ) ? ', ' . strtok( $p['brands'], ',' ) : '' ) ), 0, 190 ),
		'category'      => 'Packaged',
		'source'        => 'openfoodfacts',
		'barcode'       => $code,
		'kj'            => round( (float) $kj ),
		'protein'       => round( (float) ( $n['proteins_100g'] ?? 0 ), 1 ),
		'fat'           => round( (float) ( $n['fat_100g'] ?? 0 ), 1 ),
		'carbs'         => round( (float) ( $n['carbohydrates_100g'] ?? 0 ), 1 ),
		'serving_g'     => $sv > 0 ? $sv : 100,
		'serving_label' => $sv > 0 && ! empty( $p['serving_size'] ) ? substr( $p['serving_size'], 0, 60 ) : '100 g',
	);
	$wpdb->insert( th_table( 'foods' ), $row );
	return th_food( $wpdb->insert_id );
}

function th_rest_add_food( WP_REST_Request $q ) {
	global $wpdb;
	$name = sanitize_text_field( (string) $q['name'] );
	$kj   = (float) $q['kj'];
	if ( ! $name ) {
		return th_err( 'th_food', 'Enter the product name.', 400 );
	}
	if ( $kj < 0 || $kj > 4000 || '' === (string) $q['kj'] ) {
		return th_err( 'th_food', 'Enter kJ per 100 g from the label.', 400 );
	}
	$code = preg_replace( '/\D/', '', (string) $q['barcode'] );
	if ( $code && $wpdb->get_var( $wpdb->prepare( 'SELECT id FROM ' . th_table( 'foods' ) . " WHERE barcode = %s AND source <> 'user'", $code ) ) ) {
		return th_err( 'th_food', 'That barcode is already in the database.', 400 );
	}
	$sg = (float) $q['serving_g'] > 0 ? (float) $q['serving_g'] : 100;
	$wpdb->insert(
		th_table( 'foods' ),
		array( 'name' => substr( $name, 0, 120 ), 'category' => 'Packaged', 'source' => 'user', 'barcode' => $code ? $code : null, 'kj' => $kj, 'protein' => (float) $q['protein'], 'fat' => (float) $q['fat'], 'carbs' => (float) $q['carbs'], 'serving_g' => $sg, 'serving_label' => sanitize_text_field( (string) $q['serving_label'] ) ?: $sg . ' g', 'created_by' => get_current_user_id() )
	);
	return th_food( $wpdb->insert_id );
}

/* ---------- meal plan ---------- */

function th_rest_meal_plan( WP_REST_Request $q ) {
	global $wpdb;
	$me  = get_current_user_id();
	$uid = (int) $q['user_id'] ? (int) $q['user_id'] : $me;
	if ( ! th_can_plan( $uid ) ) {
		return th_err( 'th_forbidden', 'You cannot see this plan.', 403 );
	}
	$wk   = th_week_key( preg_match( '/^\d{4}-\d{2}-\d{2}$/', (string) $q['week'] ) ? $q['week'] : th_today() );
	$rows = $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'meal_plan' ) . ' WHERE user_id = %d AND plan_date BETWEEN %s AND %s ORDER BY id', $uid, $wk, th_add_days( $wk, 6 ) ), ARRAY_A );
	$items = array_map( 'th_plan_item_out', $rows );
	$days  = array();
	for ( $i = 0; $i < 7; $i++ ) {
		$date   = th_add_days( $wk, $i );
		$its    = array_values( array_filter( $items, function ( $x ) use ( $date ) { return $x['date'] === $date; } ) );
		$days[] = array( 'date' => $date, 'items' => $its, 'totals' => th_totals( $its ) );
	}
	return array( 'user_id' => $uid, 'name' => get_the_author_meta( 'display_name', $uid ), 'week_start' => $wk, 'days' => $days, 'target_kj' => th_kj_target( $uid ), 'mine' => $uid === $me );
}
function th_rest_add_plan_item( WP_REST_Request $q ) {
	global $wpdb;
	$me  = get_current_user_id();
	$uid = (int) $q['user_id'] ? (int) $q['user_id'] : $me;
	if ( ! th_can_plan( $uid ) ) {
		return th_err( 'th_forbidden', 'You cannot change this plan.', 403 );
	}
	if ( ! preg_match( '/^\d{4}-\d{2}-\d{2}$/', (string) $q['date'] ) ) {
		return th_err( 'th_plan', 'Pick a day.', 400 );
	}
	$row = array( 'user_id' => $uid, 'plan_date' => $q['date'], 'meal' => in_array( $q['meal'], TH_MEALS, true ) ? $q['meal'] : 'dinner', 'created_by' => $me, 'logged' => 0 );
	if ( (int) $q['recipe_id'] ) {
		$p = get_post( (int) $q['recipe_id'] );
		if ( ! $p || 'th_recipe' !== $p->post_type || ( 'publish' !== $p->post_status && (int) $p->post_author !== $me && (int) $p->post_author !== $uid ) ) {
			return th_err( 'th_plan', 'Recipe not found.', 404 );
		}
		$row += array( 'recipe_id' => $p->ID, 'servings' => max( 0.25, (float) $q['servings'] ?: 1 ) );
	} elseif ( (int) $q['food_id'] ) {
		$f = th_food( (int) $q['food_id'] );
		$g = (float) $q['grams'];
		if ( ! $f ) {
			return th_err( 'th_plan', 'Food not found.', 404 );
		}
		if ( $g <= 0 || $g >= 5000 ) {
			return th_err( 'th_plan', 'Enter grams.', 400 );
		}
		$row += array( 'food_id' => $f['id'], 'grams' => $g );
	} else {
		return th_err( 'th_plan', 'Pick a recipe or a food.', 400 );
	}
	$wpdb->insert( th_table( 'meal_plan' ), $row );
	return th_plan_item_out( $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'meal_plan' ) . ' WHERE id = %d', $wpdb->insert_id ), ARRAY_A ) );
}
function th_plan_row( $id ) {
	global $wpdb;
	return $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'meal_plan' ) . ' WHERE id = %d', $id ), ARRAY_A );
}
function th_rest_delete_plan_item( WP_REST_Request $q ) {
	global $wpdb;
	$it = th_plan_row( (int) $q['id'] );
	if ( ! $it || ! th_can_plan( $it['user_id'] ) ) {
		return th_err( 'th_not_found', 'Not found.', 404 );
	}
	$wpdb->delete( th_table( 'meal_plan' ), array( 'id' => $it['id'] ) );
	return array( 'deleted' => true );
}
function th_rest_copy_plan( WP_REST_Request $q ) {
	global $wpdb;
	$me  = get_current_user_id();
	$uid = (int) $q['user_id'] ? (int) $q['user_id'] : $me;
	if ( ! th_can_plan( $uid ) ) {
		return th_err( 'th_forbidden', 'You cannot change this plan.', 403 );
	}
	$wk   = th_week_key( preg_match( '/^\d{4}-\d{2}-\d{2}$/', (string) $q['week'] ) ? $q['week'] : th_today() );
	$rows = $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'meal_plan' ) . ' WHERE user_id = %d AND plan_date BETWEEN %s AND %s', $uid, th_add_days( $wk, -7 ), th_add_days( $wk, -1 ) ), ARRAY_A );
	if ( ! $rows ) {
		return th_err( 'th_plan', 'Last week has nothing planned.', 400 );
	}
	foreach ( $rows as $r ) {
		unset( $r['id'] );
		$wpdb->insert( th_table( 'meal_plan' ), array_merge( $r, array( 'plan_date' => th_add_days( $r['plan_date'], 7 ), 'created_by' => $me, 'logged' => 0 ) ) );
	}
	return array( 'copied' => count( $rows ) );
}
function th_rest_log_plan_item( WP_REST_Request $q ) {
	global $wpdb;
	$me = get_current_user_id();
	$it = th_plan_row( (int) $q['id'] );
	if ( ! $it || (int) $it['user_id'] !== $me ) {
		return th_err( 'th_not_found', 'Not found.', 404 );
	}
	if ( $it['plan_date'] > th_today() ) {
		return th_err( 'th_plan', 'You can log this on the day.', 400 );
	}
	if ( $it['logged'] ) {
		return th_err( 'th_plan', 'Already logged.', 400 );
	}
	$o = th_plan_item_out( $it );
	$wpdb->insert( th_table( 'food_log' ), array( 'user_id' => $me, 'log_date' => $it['plan_date'], 'meal' => $it['meal'], 'food_id' => $o['food_id'], 'recipe_id' => $o['recipe_id'], 'name' => $o['name'], 'grams' => $o['grams'], 'servings' => $o['servings'], 'kj' => $o['kj'], 'protein' => $o['protein'], 'fat' => $o['fat'], 'carbs' => $o['carbs'] ) );
	$wpdb->update( th_table( 'meal_plan' ), array( 'logged' => 1 ), array( 'id' => $it['id'] ) );
	return array( 'logged' => true );
}

/* ---------- shopping list ---------- */

function th_shop_week( $q ) {
	return th_week_key( preg_match( '/^\d{4}-\d{2}-\d{2}$/', (string) $q['week'] ) ? $q['week'] : th_today() );
}
function th_shop_get( $uid, $wk ) {
	$all = get_user_meta( $uid, 'th_shopping', true );
	$all = is_array( $all ) ? $all : array();
	return $all[ $wk ] ?? array( 'checked' => array(), 'extra' => array() );
}
function th_shop_put( $uid, $wk, $s ) {
	$all        = get_user_meta( $uid, 'th_shopping', true );
	$all        = is_array( $all ) ? $all : array();
	$all[ $wk ] = $s;
	krsort( $all );
	update_user_meta( $uid, 'th_shopping', array_slice( $all, 0, 6, true ) ); // keep the last few weeks only
}
function th_rest_shopping( WP_REST_Request $q ) {
	global $wpdb;
	$me   = get_current_user_id();
	$wk   = th_shop_week( $q );
	$s    = th_shop_get( $me, $wk );
	$need = array();
	foreach ( $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'meal_plan' ) . ' WHERE user_id = %d AND plan_date BETWEEN %s AND %s', $me, $wk, th_add_days( $wk, 6 ) ) ) as $m ) {
		if ( $m->food_id ) {
			$need[ $m->food_id ] = ( $need[ $m->food_id ] ?? 0 ) + (float) $m->grams;
		} elseif ( $m->recipe_id ) {
			$serv = max( 1, (int) get_post_meta( $m->recipe_id, 'th_servings', true ) );
			foreach ( (array) get_post_meta( $m->recipe_id, 'th_ingredients', true ) as $i ) {
				if ( ! empty( $i['food_id'] ) ) {
					$need[ $i['food_id'] ] = ( $need[ $i['food_id'] ] ?? 0 ) + $i['grams'] * ( (float) $m->servings ?: 1 ) / $serv;
				}
			}
		}
	}
	$aisles = array();
	foreach ( $need as $fid => $g ) {
		$f = th_food( $fid );
		if ( ! $f ) {
			continue;
		}
		$a              = TH_AISLES[ $f['category'] ] ?? 'Other';
		$aisles[ $a ][] = array( 'key' => 'f' . $fid, 'name' => $f['name'], 'amount' => th_shop_amount( $g, $f ), 'checked' => in_array( 'f' . $fid, $s['checked'], true ) );
	}
	$out = array();
	foreach ( TH_AISLE_ORDER as $a ) {
		if ( ! empty( $aisles[ $a ] ) ) {
			usort( $aisles[ $a ], function ( $x, $y ) { return strcmp( $x['name'], $y['name'] ); } );
			$out[] = array( 'name' => $a, 'items' => $aisles[ $a ] );
		}
	}
	$extra = array_map( function ( $e ) use ( $s ) { return $e + array( 'checked' => in_array( $e['key'], $s['checked'], true ) ); }, $s['extra'] );
	return array( 'week_start' => $wk, 'aisles' => $out, 'extra' => $extra );
}
function th_rest_shop_toggle( WP_REST_Request $q ) {
	$me           = get_current_user_id();
	$wk           = th_shop_week( $q );
	$s            = th_shop_get( $me, $wk );
	$key          = substr( sanitize_key( (string) $q['key'] ), 0, 40 );
	$s['checked'] = in_array( $key, $s['checked'], true ) ? array_values( array_diff( $s['checked'], array( $key ) ) ) : array_merge( $s['checked'], array( $key ) );
	th_shop_put( $me, $wk, $s );
	return array( 'checked' => in_array( $key, $s['checked'], true ) );
}
function th_rest_shop_add( WP_REST_Request $q ) {
	$name = trim( sanitize_text_field( (string) $q['name'] ) );
	if ( ! $name ) {
		return th_err( 'th_shop', 'Type an item.', 400 );
	}
	$me         = get_current_user_id();
	$wk         = th_shop_week( $q );
	$s          = th_shop_get( $me, $wk );
	$s['extra'][] = array( 'key' => 'x' . wp_rand( 100000, 999999 ), 'name' => substr( $name, 0, 80 ) );
	th_shop_put( $me, $wk, $s );
	return array( 'added' => true );
}
function th_rest_shop_clear( WP_REST_Request $q ) {
	$me           = get_current_user_id();
	$wk           = th_shop_week( $q );
	$s            = th_shop_get( $me, $wk );
	$s['extra']   = array_values( array_filter( $s['extra'], function ( $e ) use ( $s ) { return ! in_array( $e['key'], $s['checked'], true ); } ) );
	$s['checked'] = array();
	th_shop_put( $me, $wk, $s );
	return array( 'cleared' => true );
}

/* ---------- habits ---------- */

function th_rest_habits( WP_REST_Request $q ) {
	global $wpdb;
	$me  = get_current_user_id();
	$uid = (int) $q['user_id'] ? (int) $q['user_id'] : $me;
	if ( ! th_can_view_user( $me, $uid ) ) {
		return th_err( 'th_forbidden', 'You cannot see this person.', 403 );
	}
	$days = array();
	for ( $i = 6; $i >= 0; $i-- ) {
		$days[] = th_add_days( th_today(), -$i );
	}
	$hs = $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'habits' ) . ' WHERE user_id = %d AND active = 1 ORDER BY id', $uid ) );
	return array( 'user_id' => $uid, 'name' => get_the_author_meta( 'display_name', $uid ), 'days' => $days, 'habits' => array_map( function ( $h ) use ( $uid ) { return th_habit_out( $h, $uid ); }, $hs ) );
}
function th_rest_add_habit( WP_REST_Request $q ) {
	global $wpdb;
	$me  = get_current_user_id();
	$uid = (int) $q['user_id'] ? (int) $q['user_id'] : $me;
	if ( $uid !== $me && ! th_coaches( $me, $uid ) && ! current_user_can( 'th_manage' ) ) {
		return th_err( 'th_forbidden', 'You cannot add habits for this person.', 403 );
	}
	$title = substr( trim( sanitize_text_field( (string) $q['title'] ) ), 0, 80 );
	if ( ! $title ) {
		return th_err( 'th_habit', 'Name the habit.', 400 );
	}
	if ( (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM ' . th_table( 'habits' ) . ' WHERE user_id = %d AND active = 1', $uid ) ) >= 12 ) {
		return th_err( 'th_habit', 'Twelve habits is the limit. Archive one first.', 400 );
	}
	$wpdb->insert( th_table( 'habits' ), array( 'user_id' => $uid, 'title' => $title, 'created_by' => $me, 'created_on' => th_today(), 'active' => 1 ) );
	return th_habit_out( $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'habits' ) . ' WHERE id = %d', $wpdb->insert_id ) ), $uid );
}
function th_rest_toggle_habit( WP_REST_Request $q ) {
	global $wpdb;
	$me = get_current_user_id();
	$h  = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'habits' ) . ' WHERE id = %d AND user_id = %d AND active = 1', (int) $q['id'], $me ) );
	if ( ! $h ) {
		return th_err( 'th_not_found', 'Habit not found.', 404 );
	}
	$date = preg_match( '/^\d{4}-\d{2}-\d{2}$/', (string) $q['date'] ) ? $q['date'] : th_today();
	if ( $date > th_today() || th_days_between( $date, th_today() ) > 6 ) {
		return th_err( 'th_habit', 'You can tick off the last 7 days only.', 400 );
	}
	$id = $wpdb->get_var( $wpdb->prepare( 'SELECT id FROM ' . th_table( 'habit_log' ) . ' WHERE habit_id = %d AND log_date = %s', $h->id, $date ) );
	if ( $id ) {
		$wpdb->delete( th_table( 'habit_log' ), array( 'id' => $id ) );
		return array( 'done' => false );
	}
	$wpdb->insert( th_table( 'habit_log' ), array( 'habit_id' => $h->id, 'user_id' => $me, 'log_date' => $date ) );
	return array( 'done' => true );
}
function th_rest_archive_habit( WP_REST_Request $q ) {
	global $wpdb;
	$me = get_current_user_id();
	$h  = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'habits' ) . ' WHERE id = %d', (int) $q['id'] ) );
	if ( ! $h || ! ( (int) $h->user_id === $me || th_coaches( $me, $h->user_id ) ) ) {
		return th_err( 'th_forbidden', 'You cannot change this habit.', 403 );
	}
	$wpdb->update( th_table( 'habits' ), array( 'active' => 0 ), array( 'id' => $h->id ) );
	return array( 'archived' => true );
}

/* ---------- check-ins ---------- */

function th_rest_checkins() {
	global $wpdb;
	$me  = get_current_user_id();
	$due = array();
	foreach ( th_forms_for_client( $me ) as $f ) {
		$d = th_due_date( $f['dow'], $f['created'] );
		if ( $d && ! th_checkin_exists( $f['id'], $me, $d ) ) {
			$due[] = array( 'form_id' => $f['id'], 'title' => $f['title'], 'due' => $d, 'questions' => $f['questions'] );
		}
	}
	$hist = $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'checkins' ) . ' WHERE client_id = %d ORDER BY due_date DESC LIMIT 20', $me ) );
	return array( 'due' => $due, 'history' => array_map( 'th_checkin_out', $hist ) );
}
function th_rest_submit_checkin( WP_REST_Request $q ) {
	global $wpdb;
	$me = get_current_user_id();
	$f  = null;
	foreach ( th_forms_for_client( $me ) as $x ) {
		if ( $x['id'] === (int) $q['form_id'] ) {
			$f = $x;
		}
	}
	if ( ! $f ) {
		return th_err( 'th_not_found', 'Check-in not found.', 404 );
	}
	$d = th_due_date( $f['dow'], $f['created'] );
	if ( ! $d || th_checkin_exists( $f['id'], $me, $d ) ) {
		return th_err( 'th_checkin', 'Already sent for this week.', 400 );
	}
	$in = (array) $q['answers'];
	$a  = array();
	foreach ( $f['questions'] as $i => $qq ) {
		$a[ $i ] = substr( sanitize_textarea_field( (string) ( $in[ $i ] ?? '' ) ), 0, 2000 );
		if ( 'text' !== $qq['type'] && '' === $a[ $i ] ) {
			return th_err( 'th_checkin', 'Answer every question.', 400 );
		}
	}
	$wpdb->insert( th_table( 'checkins' ), array( 'form_id' => $f['id'], 'client_id' => $me, 'due_date' => $d, 'submitted_on' => th_today(), 'answers' => wp_json_encode( array_values( $a ) ), 'reply' => '' ) );
	do_action( 'th_checkin_submitted', $wpdb->insert_id, $f, $me );
	return array( 'sent' => true );
}
function th_rest_checkin_inbox() {
	global $wpdb;
	$me = get_current_user_id();
	if ( 'trainer' !== th_user_role( $me ) ) {
		return th_err( 'th_forbidden', 'Your account type cannot do this.', 403 );
	}
	$forms   = array_map( 'th_form_norm', $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'checkin_forms' ) . ' WHERE trainer_id = %d', $me ) ) );
	$clients = array_map( 'intval', th_get_clients_of( $me ) );
	$ids     = wp_list_pluck( $forms, 'id' );
	$all     = array();
	if ( $ids && $clients ) {
		$rows = $wpdb->get_results( 'SELECT * FROM ' . th_table( 'checkins' ) . ' WHERE form_id IN (' . implode( ',', array_map( 'intval', $ids ) ) . ') AND client_id IN (' . implode( ',', $clients ) . ') ORDER BY submitted_on DESC, id DESC LIMIT 200' );
		$all  = array_map( 'th_checkin_out', $rows );
	}
	$missing = array();
	foreach ( $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'checkin_forms' ) . ' WHERE trainer_id = %d AND deleted = 0', $me ) ) as $raw ) {
		$f = th_form_norm( $raw );
		$d = th_due_date( $f['dow'], $f['created'] );
		if ( ! $d ) {
			continue;
		}
		foreach ( array_intersect( $f['clients'], $clients ) as $c ) {
			if ( ! th_checkin_exists( $f['id'], $c, $d ) ) {
				$missing[] = array( 'client' => $c, 'client_name' => get_the_author_meta( 'display_name', $c ), 'title' => $f['title'], 'due' => $d );
			}
		}
	}
	$waiting  = array_values( array_filter( $all, function ( $c ) { return ! $c['reviewed']; } ) );
	$reviewed = array_slice( array_values( array_filter( $all, function ( $c ) { return (bool) $c['reviewed']; } ) ), 0, 30 );
	return array( 'waiting' => $waiting, 'reviewed' => $reviewed, 'missing' => $missing );
}
function th_rest_client_checkins( WP_REST_Request $q ) {
	global $wpdb;
	$uid = (int) $q['id'];
	if ( ! th_can_view_user( get_current_user_id(), $uid ) ) {
		return th_err( 'th_forbidden', 'You cannot see this person.', 403 );
	}
	return array_map( 'th_checkin_out', $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'checkins' ) . ' WHERE client_id = %d ORDER BY due_date DESC LIMIT 6', $uid ) ) );
}
function th_rest_reply_checkin( WP_REST_Request $q ) {
	global $wpdb;
	$c = $wpdb->get_row( $wpdb->prepare( 'SELECT k.*, f.trainer_id FROM ' . th_table( 'checkins' ) . ' k JOIN ' . th_table( 'checkin_forms' ) . ' f ON f.id = k.form_id WHERE k.id = %d', (int) $q['id'] ) );
	if ( ! $c || (int) $c->trainer_id !== get_current_user_id() ) {
		return th_err( 'th_not_found', 'Check-in not found.', 404 );
	}
	$wpdb->update( th_table( 'checkins' ), array( 'reply' => substr( sanitize_textarea_field( (string) $q['reply'] ), 0, 4000 ), 'reviewed_on' => th_today() ), array( 'id' => $c->id ) );
	return array( 'replied' => true );
}
function th_rest_checkin_forms() {
	global $wpdb;
	$me = get_current_user_id();
	if ( 'trainer' !== th_user_role( $me ) ) {
		return th_err( 'th_forbidden', 'Your account type cannot do this.', 403 );
	}
	return array_map(
		function ( $raw ) {
			$f                 = th_form_norm( $raw );
			$f['client_names'] = array_map( function ( $c ) { return get_the_author_meta( 'display_name', $c ); }, $f['clients'] );
			return $f;
		},
		$wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'checkin_forms' ) . ' WHERE trainer_id = %d AND deleted = 0 ORDER BY id', $me ) )
	);
}
function th_rest_save_checkin_form( WP_REST_Request $q ) {
	global $wpdb;
	$me = get_current_user_id();
	if ( 'trainer' !== th_user_role( $me ) ) {
		return th_err( 'th_forbidden', 'Your account type cannot do this.', 403 );
	}
	$title = substr( sanitize_text_field( (string) $q['title'] ), 0, 80 );
	if ( ! $title ) {
		return th_err( 'th_form', 'Name the check-in.', 400 );
	}
	$qs = array();
	foreach ( (array) $q['questions'] as $x ) {
		$t = trim( sanitize_text_field( (string) ( $x['q'] ?? '' ) ) );
		if ( $t ) {
			$qs[] = array( 'q' => substr( $t, 0, 200 ), 'type' => in_array( $x['type'] ?? '', TH_QTYPES, true ) ? $x['type'] : 'text' );
		}
	}
	if ( ! $qs ) {
		return th_err( 'th_form', 'Add at least one question.', 400 );
	}
	$mine    = array_map( 'intval', th_get_clients_of( $me ) );
	$clients = array_values( array_intersect( array_map( 'intval', (array) $q['clients'] ), $mine ) );
	$row     = array( 'title' => $title, 'questions' => wp_json_encode( $qs ), 'clients' => wp_json_encode( $clients ), 'dow' => min( 7, max( 1, (int) $q['dow'] ?: 7 ) ) );
	$id      = (int) $q['id'];
	if ( $id && $wpdb->get_var( $wpdb->prepare( 'SELECT id FROM ' . th_table( 'checkin_forms' ) . ' WHERE id = %d AND trainer_id = %d', $id, $me ) ) ) {
		$wpdb->update( th_table( 'checkin_forms' ), $row, array( 'id' => $id ) );
	} else {
		$wpdb->insert( th_table( 'checkin_forms' ), $row + array( 'trainer_id' => $me, 'created_on' => th_today() ) );
		$id = $wpdb->insert_id;
	}
	return th_form_norm( $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'checkin_forms' ) . ' WHERE id = %d', $id ) ) );
}
function th_rest_delete_checkin_form( WP_REST_Request $q ) {
	global $wpdb;
	$n = $wpdb->update( th_table( 'checkin_forms' ), array( 'deleted' => 1 ), array( 'id' => (int) $q['id'], 'trainer_id' => get_current_user_id() ) );
	return $n ? array( 'deleted' => true ) : th_err( 'th_not_found', 'Not found.', 404 );
}

/* ---------- moderation: community foods ---------- */

add_filter(
	'rest_post_dispatch',
	function ( $res, $server, $req ) {
		global $wpdb;
		$route = $req->get_route();
		if ( '/' . TH_NS . '/admin/moderation' === $route && 'GET' === $req->get_method() && ! $res->is_error() ) {
			$d          = $res->get_data();
			$d['foods'] = array_map(
				function ( $r ) {
					return th_food_out( $r ) + array( 'author_name' => get_the_author_meta( 'display_name', $r['created_by'] ) );
				},
				$wpdb->get_results( 'SELECT * FROM ' . th_table( 'foods' ) . " WHERE source = 'user' ORDER BY id", ARRAY_A )
			);
			$res->set_data( $d );
		}
		if ( '/' . TH_NS . '/admin/overview' === $route && ! $res->is_error() ) {
			$d                     = $res->get_data();
			$d['pending']['foods'] = (int) $wpdb->get_var( 'SELECT COUNT(*) FROM ' . th_table( 'foods' ) . " WHERE source = 'user'" );
			$res->set_data( $d );
		}
		return $res;
	},
	11,
	3
);
add_filter(
	'rest_pre_dispatch',
	function ( $result, $server, $req ) {
		global $wpdb;
		if ( '/' . TH_NS . '/admin/moderation' === $req->get_route() && 'POST' === $req->get_method() && 'food' === $req['type'] && current_user_can( 'th_manage' ) ) {
			$id = (int) $req['id'];
			if ( 'approve' === $req['action'] ) {
				$wpdb->update( th_table( 'foods' ), array( 'source' => 'community' ), array( 'id' => $id, 'source' => 'user' ) );
			} else {
				$wpdb->delete( th_table( 'foods' ), array( 'id' => $id, 'source' => 'user' ) );
			}
			return array( 'done' => true );
		}
		return $result;
	},
	11,
	3
);

/* ================= demo data ================= */

add_action( 'th_demo_seeded', 'th_demo_seed_batch2', 20 );

function th_demo_seed_batch2( $u ) {
	global $wpdb;
	th_install_batch2();
	mt_srand( 11 );
	$food   = function ( $name ) use ( $wpdb ) {
		return (int) $wpdb->get_var( $wpdb->prepare( 'SELECT id FROM ' . th_table( 'foods' ) . ' WHERE name = %s', $name ) );
	};
	$recipe = function ( $title ) use ( $wpdb ) {
		return (int) $wpdb->get_var( $wpdb->prepare( "SELECT ID FROM {$wpdb->posts} WHERE post_type = 'th_recipe' AND post_title = %s", $title ) );
	};
	$today = th_today();
	$wpdb->insert( th_table( 'foods' ), array( 'name' => 'Protein bar, cookie dough', 'category' => 'Packaged', 'kj' => 1550, 'protein' => 21, 'fat' => 14, 'carbs' => 38, 'serving_g' => 60, 'serving_label' => '1 bar', 'source' => 'user', 'barcode' => '9300000000097', 'created_by' => $u['alex'] ) );

	// Meal plans for this week
	$wk   = th_week_key( $today );
	$plan = function ( $user, $date, $meal, $x, $by = null ) use ( $wpdb, $food, $recipe ) {
		$row = array( 'user_id' => $user, 'plan_date' => $date, 'meal' => $meal, 'created_by' => $by ? $by : $user, 'logged' => 0 );
		$row += isset( $x['r'] ) ? array( 'recipe_id' => $recipe( $x['r'] ), 'servings' => $x['s'] ?? 1 ) : array( 'food_id' => $food( $x['f'] ), 'grams' => $x['g'] );
		$wpdb->insert( th_table( 'meal_plan' ), $row );
	};
	for ( $d = 0; $d < 7; $d++ ) {
		$date = th_add_days( $wk, $d );
		$plan( $u['mia'], $date, 'breakfast', $d % 2 ? array( 'r' => 'Protein overnight oats' ) : array( 'f' => 'Rolled oats', 'g' => 50 ) );
		if ( 0 === $d % 2 ) {
			$plan( $u['mia'], $date, 'breakfast', array( 'f' => 'Milk, skim', 'g' => 200 ) );
		}
		$plan( $u['mia'], $date, 'lunch', $d < 3 ? array( 'r' => 'Chicken burrito bowl' ) : array( 'r' => 'Red lentil dahl' ), $u['sam'] );
		$dinners = array( array( 'f' => 'Salmon, cooked', 'g' => 120 ), array( 'r' => 'Beef and veg stir-fry' ), array( 'f' => 'Chicken breast, cooked', 'g' => 150 ) );
		$plan( $u['mia'], $date, 'dinner', $dinners[ $d % 3 ], $u['sam'] );
		if ( 2 === $d % 3 ) {
			$plan( $u['mia'], $date, 'dinner', array( 'f' => 'Sweet potato, cooked', 'g' => 150 ), $u['sam'] );
		}
		$plan( $u['mia'], $date, 'snacks', $d % 2 ? array( 'f' => 'Greek yoghurt, low fat', 'g' => 170 ) : array( 'f' => 'Apple', 'g' => 150 ) );
		$plan( $u['alex'], $date, 'breakfast', array( 'r' => 'Post-training banana smoothie' ) );
		$plan( $u['alex'], $date, 'lunch', array( 'r' => 'Chicken burrito bowl' ) );
		if ( $d < 5 ) {
			$plan( $u['alex'], $date, 'dinner', array( 'f' => 'Lamb leg, roasted', 'g' => 180 ) );
		}
	}

	// Habits
	$habit = function ( $user, $title, $by, $days, $rate ) use ( $wpdb, $today ) {
		$wpdb->insert( th_table( 'habits' ), array( 'user_id' => $user, 'title' => $title, 'created_by' => $by, 'created_on' => th_add_days( $today, -$days ), 'active' => 1 ) );
		$id = $wpdb->insert_id;
		for ( $d = $days; $d >= 1; $d-- ) {
			if ( mt_rand( 1, 100 ) <= $rate ) {
				$wpdb->insert( th_table( 'habit_log' ), array( 'habit_id' => $id, 'user_id' => $user, 'log_date' => th_add_days( $today, -$d ) ) );
			}
		}
		return $id;
	};
	$water = $habit( $u['mia'], 'Drink 2 L of water', $u['sam'], 30, 85 );
	$habit( $u['mia'], 'Protein at every meal', $u['sam'], 30, 75 );
	$habit( $u['mia'], '8,000 steps', $u['mia'], 24, 92 );
	$habit( $u['jack'], 'In bed by 10:30 pm', $u['sam'], 21, 60 );
	$habit( $u['priya'], '10 minutes of mobility', $u['sam'], 14, 70 );
	$habit( $u['alex'], 'Creatine every morning', $u['alex'], 40, 90 );
	$habit( $u['ella'], 'Walk after dinner', $u['kai'], 10, 80 );
	$wpdb->insert( th_table( 'habit_log' ), array( 'habit_id' => $water, 'user_id' => $u['mia'], 'log_date' => $today ) );

	// Check-ins: Sam's weekly form, due Sundays
	$qs = array();
	foreach ( array( array( 'How was your energy this week?', 'scale' ), array( 'How well did you sleep?', 'scale' ), array( 'How hungry were you between meals?', 'scale' ), array( 'Did you stick to your training plan?', 'yesno' ), array( 'Biggest win this week', 'text' ), array( 'Anything sore or worrying you?', 'text' ) ) as $x ) {
		$qs[] = array( 'q' => $x[0], 'type' => $x[1] );
	}
	$wpdb->insert( th_table( 'checkin_forms' ), array( 'trainer_id' => $u['sam'], 'title' => 'Weekly check-in', 'questions' => wp_json_encode( $qs ), 'clients' => wp_json_encode( array( $u['mia'], $u['jack'], $u['priya'] ) ), 'dow' => 7, 'created_on' => th_add_days( $today, -60 ) ) );
	$form1 = $wpdb->insert_id;
	$wpdb->insert( th_table( 'checkin_forms' ), array( 'trainer_id' => $u['kai'], 'title' => 'Sunday wrap-up', 'questions' => wp_json_encode( array( array( 'q' => 'Rate your week', 'type' => 'scale' ), array( 'q' => 'Kilometres run', 'type' => 'number' ), array( 'q' => 'Notes for Kai', 'type' => 'text' ) ) ), 'clients' => wp_json_encode( array( $u['ella'] ) ), 'dow' => 7, 'created_on' => th_add_days( $today, -30 ) ) );
	$form2   = $wpdb->insert_id;
	$due0    = th_due_date( 7, '2000-01-01' );
	$wins    = array( 'Hit every session', 'Squat felt smooth at 80 kg', 'Meal prepped on Sunday and it paid off', 'First unassisted chin-up', 'Kept protein up all week' );
	$sore    = array( '', 'Left knee a bit tight after lunges', '', 'Lower back after deadlifts, eased by Tuesday', '' );
	$replies = array( 'Great week. Keep the same plan and we will add a set on squats.', 'Nice work. Swap lunges for split squats this week and tell me how the knee feels.', 'Love the meal prep. Same again.', 'Huge! We will add weighted chin-ups next block.' );
	foreach ( array( 'mia' => 3, 'jack' => 4, 'priya' => 5 ) as $login => $c ) {
		for ( $w = 4; $w >= 0; $w-- ) {
			if ( 0 === $w && 'jack' !== $login ) {
				continue; // Mia and Priya haven't sent this week's yet
			}
			$due = th_add_days( $due0, -7 * $w );
			$i   = ( $c + $w ) % 5;
			$wpdb->insert( th_table( 'checkins' ), array( 'form_id' => $form1, 'client_id' => $u[ $login ], 'due_date' => $due, 'submitted_on' => $due, 'answers' => wp_json_encode( array( (string) ( 5 + ( $c + $w ) % 4 ), (string) ( 6 + ( $c * $w ) % 4 ), (string) ( 3 + $w % 4 ), $w % 3 ? 'Yes' : 'No', $wins[ $i ], $sore[ $i ] ) ), 'reply' => $w ? $replies[ ( $c + $w ) % 4 ] : '', 'reviewed_on' => $w ? th_add_days( $due, 1 ) : null ) );
		}
	}
	$wpdb->insert( th_table( 'checkins' ), array( 'form_id' => $form2, 'client_id' => $u['ella'], 'due_date' => th_add_days( $due0, -7 ), 'submitted_on' => th_add_days( $due0, -7 ), 'answers' => wp_json_encode( array( '8', '24', 'Long run felt easy' ) ), 'reply' => 'Good pacing. Add 2 km next Sunday.', 'reviewed_on' => th_add_days( $due0, -6 ) ) );
}

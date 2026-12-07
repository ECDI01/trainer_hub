<?php
/**
 * Batch 1 modules: food logging (kJ/kcal), recipes + shared recipe library,
 * points/levels/streaks/badges, gym buddies, challenges, buddy challenges, leaderboards.
 * Logic mirrors assets/app/features1.js (the in-browser demo backend).
 */

defined( 'ABSPATH' ) || exit;

/* ================= install ================= */

function th_install_batch1() {
	global $wpdb;
	require_once ABSPATH . 'wp-admin/includes/upgrade.php';
	$c = $wpdb->get_charset_collate();
	dbDelta( 'CREATE TABLE ' . th_table( 'foods' ) . " (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		name varchar(191) NOT NULL,
		category varchar(60) NOT NULL DEFAULT '',
		source varchar(20) NOT NULL DEFAULT 'sample',
		barcode varchar(32) NULL,
		kj decimal(8,1) NOT NULL DEFAULT 0,
		protein decimal(6,2) NOT NULL DEFAULT 0,
		fat decimal(6,2) NOT NULL DEFAULT 0,
		carbs decimal(6,2) NOT NULL DEFAULT 0,
		serving_g decimal(7,1) NOT NULL DEFAULT 100,
		serving_label varchar(60) NOT NULL DEFAULT '100 g',
		created_by bigint(20) unsigned NULL,
		PRIMARY KEY  (id),
		KEY name (name),
		KEY barcode (barcode)
	) $c;" );
	dbDelta( 'CREATE TABLE ' . th_table( 'food_log' ) . " (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		user_id bigint(20) unsigned NOT NULL,
		log_date date NOT NULL,
		meal varchar(12) NOT NULL DEFAULT 'snacks',
		food_id bigint(20) unsigned NULL,
		recipe_id bigint(20) unsigned NULL,
		name varchar(191) NOT NULL,
		grams decimal(7,1) NULL,
		servings decimal(5,2) NULL,
		kj decimal(8,1) NOT NULL DEFAULT 0,
		protein decimal(6,1) NOT NULL DEFAULT 0,
		fat decimal(6,1) NOT NULL DEFAULT 0,
		carbs decimal(6,1) NOT NULL DEFAULT 0,
		client_ref varchar(64) NULL,
		PRIMARY KEY  (id),
		UNIQUE KEY user_ref (user_id,client_ref),
		KEY user_date (user_id,log_date)
	) $c;" );
	dbDelta( 'CREATE TABLE ' . th_table( 'buddies' ) . " (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		from_id bigint(20) unsigned NOT NULL,
		to_id bigint(20) unsigned NOT NULL,
		status varchar(12) NOT NULL DEFAULT 'pending',
		created_at date NOT NULL,
		PRIMARY KEY  (id),
		KEY from_id (from_id),
		KEY to_id (to_id)
	) $c;" );
	dbDelta( 'CREATE TABLE ' . th_table( 'challenges' ) . " (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		kind varchar(12) NOT NULL,
		creator_id bigint(20) unsigned NOT NULL,
		title varchar(191) NOT NULL,
		metric varchar(20) NOT NULL,
		period varchar(12) NOT NULL,
		start_date date NOT NULL,
		end_date date NOT NULL,
		audience varchar(12) NOT NULL DEFAULT 'buddies',
		members longtext NULL,
		invited longtext NULL,
		deleted tinyint(1) NOT NULL DEFAULT 0,
		created_at date NOT NULL,
		PRIMARY KEY  (id),
		KEY end_date (end_date)
	) $c;" );
	if ( ! (int) $wpdb->get_var( 'SELECT COUNT(*) FROM ' . th_table( 'foods' ) ) ) {
		foreach ( th_sample_foods() as $f ) {
			$wpdb->insert( th_table( 'foods' ), $f );
		}
	}
}
add_action( 'th_installed', 'th_install_batch1' );

/** Sample foods (approximate values per 100 g). The production build imports the Australian Food Composition Database. */
function th_sample_foods() {
	$rows = array(
		array( 'Rolled oats', 'Grains', 1600, 12.5, 8.5, 59, 40, '½ cup' ), array( 'Wholemeal bread', 'Grains', 1000, 10, 3, 40, 35, '1 slice' ), array( 'White rice, cooked', 'Grains', 560, 2.7, 0.3, 30, 180, '1 cup' ),
		array( 'Brown rice, cooked', 'Grains', 520, 2.6, 0.9, 26, 180, '1 cup' ), array( 'Pasta, cooked', 'Grains', 600, 5, 0.9, 28, 180, '1 cup' ), array( 'Wholemeal tortilla wrap', 'Grains', 1260, 9, 6, 48, 60, '1 wrap' ),
		array( 'Milk, full cream', 'Dairy', 270, 3.4, 3.6, 4.8, 250, '1 cup' ), array( 'Milk, skim', 'Dairy', 150, 3.6, 0.1, 5, 250, '1 cup' ), array( 'Greek yoghurt, low fat', 'Dairy', 410, 9, 3.5, 4.5, 170, '1 tub' ),
		array( 'Cheddar cheese', 'Dairy', 1700, 25, 33, 0.2, 21, '1 slice' ), array( 'Egg', 'Protein', 560, 12.7, 9.5, 0.3, 50, '1 egg' ), array( 'Chicken breast, cooked', 'Protein', 690, 31, 3.6, 0, 150, '1 breast' ),
		array( 'Beef mince, lean, cooked', 'Protein', 900, 26, 13, 0, 100, '100 g' ), array( 'Salmon, cooked', 'Protein', 850, 23, 12, 0, 120, '1 fillet' ), array( 'Tuna in springwater', 'Protein', 450, 25, 1, 0, 95, '1 small tin' ),
		array( 'Lamb leg, roasted', 'Protein', 830, 28, 10, 0, 100, '100 g' ), array( 'Tofu, firm', 'Protein', 500, 13, 7, 1.5, 100, '100 g' ), array( 'Whey protein powder', 'Protein', 1600, 75, 6, 8, 30, '1 scoop' ),
		array( 'Lentils, cooked', 'Legumes', 470, 9, 0.4, 16, 150, '¾ cup' ), array( 'Chickpeas, canned, drained', 'Legumes', 520, 7, 2.6, 15, 120, '½ can' ), array( 'Black beans, canned', 'Legumes', 460, 7, 0.5, 14, 120, '½ can' ),
		array( 'Banana', 'Fruit', 380, 1.2, 0.3, 20, 120, '1 medium' ), array( 'Apple', 'Fruit', 220, 0.3, 0.2, 12, 150, '1 medium' ), array( 'Blueberries', 'Fruit', 240, 0.7, 0.3, 12, 75, '½ cup' ),
		array( 'Avocado', 'Fruit', 870, 2, 21, 0.5, 50, '¼ avocado' ), array( 'Broccoli, cooked', 'Vegetables', 140, 3, 0.4, 2.5, 90, '1 cup' ), array( 'Baby spinach', 'Vegetables', 100, 2.9, 0.4, 1, 30, '1 cup' ),
		array( 'Carrot', 'Vegetables', 140, 0.8, 0.2, 6, 80, '1 medium' ), array( 'Red capsicum', 'Vegetables', 120, 1, 0.3, 5, 120, '1 medium' ), array( 'Tomato', 'Vegetables', 80, 0.9, 0.2, 3, 120, '1 medium' ),
		array( 'Sweet potato, cooked', 'Vegetables', 330, 1.6, 0.1, 17, 150, '1 cup' ), array( 'Potato, boiled', 'Vegetables', 290, 2, 0.1, 15, 150, '1 medium' ), array( 'Onion', 'Vegetables', 150, 1.2, 0.1, 7, 80, '½ onion' ),
		array( 'Mixed frozen vegetables', 'Vegetables', 250, 3, 0.5, 9, 150, '1 cup' ), array( 'Peanut butter', 'Pantry', 2600, 25, 50, 12, 20, '1 tbsp' ), array( 'Almonds', 'Pantry', 2500, 20, 54, 5, 30, 'small handful' ),
		array( 'Olive oil', 'Pantry', 3700, 0, 100, 0, 10, '2 tsp' ), array( 'Honey', 'Pantry', 1350, 0.4, 0, 82, 20, '1 tbsp' ), array( 'Soy sauce', 'Pantry', 200, 7, 0, 5, 15, '1 tbsp' ),
		array( 'Coconut milk, light', 'Pantry', 420, 1.2, 9, 3, 100, '100 ml' ), array( 'Curry paste', 'Pantry', 700, 2, 12, 12, 30, '2 tbsp' ),
	);
	return array_map(
		function ( $r ) {
			return array( 'name' => $r[0], 'category' => $r[1], 'kj' => $r[2], 'protein' => $r[3], 'fat' => $r[4], 'carbs' => $r[5], 'serving_g' => $r[6], 'serving_label' => $r[7], 'source' => 'sample' );
		},
		$rows
	);
}

add_action(
	'init',
	function () {
		register_post_type( 'th_recipe', array( 'label' => 'Recipes', 'public' => false, 'show_ui' => false, 'supports' => array( 'title', 'editor', 'author' ) ) );
	}
);

/* ================= helpers ================= */

function th_today() {
	return current_time( 'Y-m-d' );
}
function th_add_days( $d, $n ) {
	return gmdate( 'Y-m-d', strtotime( $d . ' 00:00:00 UTC' ) + $n * DAY_IN_SECONDS );
}
function th_days_between( $a, $b ) {
	return (int) round( ( strtotime( $b . ' 00:00:00 UTC' ) - strtotime( $a . ' 00:00:00 UTC' ) ) / DAY_IN_SECONDS );
}
function th_week_key( $d ) {
	$ts = strtotime( $d . ' 00:00:00 UTC' );
	return gmdate( 'Y-m-d', $ts - ( (int) gmdate( 'N', $ts ) - 1 ) * DAY_IN_SECONDS );
}
function th_period_range( $period, $from = null ) {
	$from = $from ? $from : th_today();
	if ( 'week' === $period ) {
		$s = th_week_key( $from );
		return array( $s, th_add_days( $s, 6 ) );
	}
	if ( 'month' === $period ) {
		return array( substr( $from, 0, 8 ) . '01', gmdate( 'Y-m-t', strtotime( $from . ' 00:00:00 UTC' ) ) );
	}
	return array( substr( $from, 0, 4 ) . '-01-01', substr( $from, 0, 4 ) . '-12-31' );
}
function th_food( $id ) {
	global $wpdb;
	$r = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'foods' ) . ' WHERE id = %d', $id ), ARRAY_A );
	return $r ? th_food_out( $r ) : null;
}
function th_food_out( $r ) {
	return array( 'id' => (int) $r['id'], 'name' => $r['name'], 'category' => $r['category'], 'kj' => (float) $r['kj'], 'protein' => (float) $r['protein'], 'fat' => (float) $r['fat'], 'carbs' => (float) $r['carbs'], 'serving_g' => (float) $r['serving_g'], 'serving_label' => $r['serving_label'], 'source' => $r['source'], 'barcode' => $r['barcode'] ?? null );
}
function th_totals( $rows ) {
	$t = array( 'kj' => 0, 'protein' => 0, 'fat' => 0, 'carbs' => 0 );
	foreach ( $rows as $r ) {
		foreach ( $t as $k => $v ) {
			$t[ $k ] += (float) $r[ $k ];
		}
	}
	return $t;
}
function th_kj_target( $uid ) {
	$t = (int) get_user_meta( $uid, 'th_kj_target', true );
	return $t ? $t : 8700;
}
function th_mod_perm( $mods ) {
	return function () use ( $mods ) {
		$base = th_perm();
		$ok   = $base();
		if ( true !== $ok ) {
			return $ok;
		}
		$on = th_modules_for_user( get_current_user_id() );
		foreach ( (array) $mods as $m ) {
			if ( ! empty( $on[ $m ] ) ) {
				return true;
			}
		}
		return th_err( 'th_module_off', 'This feature is switched off.', 403 );
	};
}

/* ---------- recipes ---------- */

function th_recipe_nutrition( $ingredients, $servings ) {
	$t = array( 'kj' => 0, 'protein' => 0, 'fat' => 0, 'carbs' => 0 );
	foreach ( $ingredients as $i ) {
		$f = th_food( $i['food_id'] );
		if ( ! $f ) {
			continue;
		}
		foreach ( $t as $k => $v ) {
			$t[ $k ] += $f[ $k ] * $i['grams'] / 100;
		}
	}
	$n = max( 1, (int) $servings );
	return array(
		'total' => $t,
		'per'   => array( 'kj' => round( $t['kj'] / $n ), 'protein' => round( $t['protein'] / $n, 1 ), 'fat' => round( $t['fat'] / $n, 1 ), 'carbs' => round( $t['carbs'] / $n, 1 ) ),
	);
}
function th_recipe_status( $p ) {
	return array( 'publish' => 'published', 'pending' => 'pending', 'trash' => 'deleted' )[ $p->post_status ] ?? 'private';
}
function th_recipe_out( $p ) {
	$p       = get_post( $p );
	$me      = get_current_user_id();
	$ings    = (array) get_post_meta( $p->ID, 'th_ingredients', true );
	$serv    = (int) get_post_meta( $p->ID, 'th_servings', true );
	$n       = th_recipe_nutrition( $ings, $serv );
	$saves   = array_values( array_filter( array_map( 'intval', (array) get_post_meta( $p->ID, 'th_saves', true ) ) ) );
	$ratings = array_filter( (array) get_post_meta( $p->ID, 'th_ratings', true ), 'is_numeric' );
	return array(
		'id'            => $p->ID,
		'title'         => $p->post_title,
		'method'        => $p->post_content,
		'servings'      => max( 1, $serv ),
		'author'        => (int) $p->post_author,
		'author_name'   => get_the_author_meta( 'display_name', $p->post_author ),
		'status'        => th_recipe_status( $p ),
		'rejected'      => (bool) get_post_meta( $p->ID, 'th_rejected', true ),
		'created'       => substr( $p->post_date, 0, 10 ),
		'per'           => $n['per'],
		'total'         => $n['total'],
		'rating'        => $ratings ? round( array_sum( array_map( 'floatval', $ratings ) ) / count( $ratings ), 1 ) : null,
		'ratings_count' => count( $ratings ),
		'my_rating'     => isset( $ratings[ $me ] ) ? (int) $ratings[ $me ] : null,
		'saved'         => in_array( $me, $saves, true ),
		'save_count'    => count( $saves ),
		'mine'          => (int) $p->post_author === $me,
		'ingredients'   => array_map(
			function ( $i ) {
				$f = th_food( $i['food_id'] );
				return array( 'food_id' => (int) $i['food_id'], 'grams' => (float) $i['grams'], 'name' => $f ? $f['name'] : 'Removed food', 'kj' => $f ? round( $f['kj'] * $i['grams'] / 100 ) : 0 );
			},
			$ings
		),
	);
}

/* ---------- gamification ---------- */

function th_buddy_rows( $uid, $status = 'accepted' ) {
	global $wpdb;
	return $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'buddies' ) . ' WHERE status = %s AND (from_id = %d OR to_id = %d)', $status, $uid, $uid ) );
}
function th_buddies_of( $uid ) {
	return array_map(
		function ( $r ) use ( $uid ) {
			return array( 'id' => (int) ( (int) $r->from_id === (int) $uid ? $r->to_id : $r->from_id ), 'since' => $r->created_at );
		},
		th_buddy_rows( $uid )
	);
}
function th_is_buddy( $a, $b ) {
	foreach ( th_buddies_of( $a ) as $x ) {
		if ( $x['id'] === (int) $b ) {
			return true;
		}
	}
	return false;
}
function th_blocked( $a, $b ) {
	global $wpdb;
	return (bool) $wpdb->get_var( $wpdb->prepare( 'SELECT id FROM ' . th_table( 'buddies' ) . " WHERE status = 'blocked' AND ((from_id = %d AND to_id = %d) OR (from_id = %d AND to_id = %d))", $a, $b, $b, $a ) );
}
function th_profile( $uid ) {
	$p = get_user_meta( $uid, 'th_profile', true );
	return wp_parse_args( is_array( $p ) ? $p : array(), array( 'gym' => '', 'public' => true, 'show_pbs' => true, 'leaderboards' => true ) );
}

/** Sessions with their sets, oldest first. */
function th_user_sessions_full( $uid, $upto = null ) {
	global $wpdb;
	$rows = $wpdb->get_results( $wpdb->prepare( 'SELECT s.id, s.started_at, x.exercise_id, x.reps, x.weight_kg FROM ' . th_table( 'sessions' ) . ' s LEFT JOIN ' . th_table( 'sets' ) . ' x ON x.session_id = s.id WHERE s.user_id = %d ORDER BY s.started_at, s.id', $uid ) );
	$out  = array();
	foreach ( $rows as $r ) {
		$d = substr( $r->started_at, 0, 10 );
		if ( $upto && $d > $upto ) {
			continue;
		}
		if ( ! isset( $out[ $r->id ] ) ) {
			$out[ $r->id ] = array( 'date' => $d, 'sets' => array() );
		}
		if ( $r->exercise_id ) {
			$out[ $r->id ]['sets'][] = array( 'exercise_id' => (int) $r->exercise_id, 'reps' => (int) $r->reps, 'kg' => (float) $r->weight_kg );
		}
	}
	return array_values( $out );
}

function th_reward_data( $uid, $with_wins = true ) {
	global $wpdb;
	$ws = th_weight_summary( $uid );
	return apply_filters( 'th_reward_data', array(
		'sessions' => th_user_sessions_full( $uid ),
		'weighins' => $wpdb->get_col( $wpdb->prepare( 'SELECT DISTINCT measured_on FROM ' . th_table( 'weighins' ) . ' WHERE user_id = %d', $uid ) ),
		'foodDays' => $wpdb->get_col( $wpdb->prepare( 'SELECT DISTINCT log_date FROM ' . th_table( 'food_log' ) . ' WHERE user_id = %d', $uid ) ),
		'recipes'  => array_map( function ( $p ) { return substr( $p->post_date, 0, 10 ); }, get_posts( array( 'post_type' => 'th_recipe', 'post_status' => 'publish', 'author' => $uid, 'numberposts' => -1 ) ) ),
		'buddies'  => array_map( function ( $b ) { return $b['since']; }, th_buddies_of( $uid ) ),
		'wins'     => $with_wins ? th_wins_of( $uid ) : array(),
		'kg_lost'  => null !== $ws['start_kg'] ? $ws['start_kg'] - $ws['trend_kg'] : 0,
	), $uid );
}

const TH_POINTS = array( 'workout' => 50, 'pb' => 25, 'weighin' => 10, 'food_day' => 10, 'recipe' => 30, 'buddy' => 20, 'win' => 100 );

function th_point_events( $d ) {
	$ev   = array();
	$best = array();
	foreach ( $d['sessions'] as $s ) {
		$ev[] = array( 'date' => $s['date'], 'pts' => TH_POINTS['workout'], 'why' => 'Workout logged' );
		$top  = array();
		foreach ( $s['sets'] as $x ) {
			$top[ $x['exercise_id'] ] = max( $top[ $x['exercise_id'] ] ?? 0, th_e1rm( $x['kg'], $x['reps'] ) );
		}
		foreach ( $top as $k => $v ) {
			if ( ! empty( $best[ $k ] ) && $v > $best[ $k ] ) {
				$ev[] = array( 'date' => $s['date'], 'pts' => TH_POINTS['pb'], 'why' => 'Personal best' );
			}
			$best[ $k ] = max( $best[ $k ] ?? 0, $v );
		}
	}
	foreach ( $d['weighins'] as $x ) {
		$ev[] = array( 'date' => $x, 'pts' => TH_POINTS['weighin'], 'why' => 'Weigh-in' );
	}
	foreach ( $d['foodDays'] as $x ) {
		$ev[] = array( 'date' => $x, 'pts' => TH_POINTS['food_day'], 'why' => 'Food logged' );
	}
	foreach ( $d['recipes'] as $x ) {
		$ev[] = array( 'date' => $x, 'pts' => TH_POINTS['recipe'], 'why' => 'Recipe shared' );
	}
	foreach ( $d['buddies'] as $x ) {
		$ev[] = array( 'date' => $x, 'pts' => TH_POINTS['buddy'], 'why' => 'New gym buddy' );
	}
	foreach ( $d['wins'] as $x ) {
		$ev[] = array( 'date' => $x, 'pts' => TH_POINTS['win'], 'why' => 'Challenge won' );
	}
	$ev = apply_filters( 'th_point_events', $ev, $d );
	usort( $ev, function ( $a, $b ) { return strcmp( $b['date'], $a['date'] ); } );
	return $ev;
}

function th_level_for( $pts ) {
	$names = array( 'Rookie', 'Regular', 'Grinder', 'Athlete', 'Beast', 'Elite', 'Legend', 'Icon' );
	$n     = 1;
	while ( 100 * $n * ( $n + 1 ) <= $pts ) {
		$n++;
	}
	return array( 'level' => $n, 'name' => $names[ min( $n - 1, count( $names ) - 1 ) ], 'floor' => 100 * ( $n - 1 ) * $n, 'next' => 100 * $n * ( $n + 1 ) );
}

function th_reward_summary( $d ) {
	$ev     = th_point_events( $d );
	$points = array_sum( array_column( $ev, 'pts' ) );
	$weeks  = array();
	foreach ( $d['sessions'] as $s ) {
		$k           = th_week_key( $s['date'] );
		$weeks[ $k ] = ( $weeks[ $k ] ?? 0 ) + 1;
	}
	$wk_streak = function ( $from ) use ( $weeks ) {
		$n = 0;
		while ( ( $weeks[ $from ] ?? 0 ) >= 2 ) {
			$n++;
			$from = th_add_days( $from, -7 );
		}
		return $n;
	};
	$this_wk     = th_week_key( th_today() );
	$week_streak = ( $weeks[ $this_wk ] ?? 0 ) >= 2 ? $wk_streak( $this_wk ) : $wk_streak( th_add_days( $this_wk, -7 ) );
	$best_week   = 0;
	foreach ( array_keys( $weeks ) as $k ) {
		$best_week = max( $best_week, $wk_streak( $k ) );
	}
	$active     = array_flip( $d['foodDays'] );
	$day_streak = function ( $from ) use ( $active ) {
		$n = 0;
		while ( isset( $active[ $from ] ) ) {
			$n++;
			$from = th_add_days( $from, -1 );
		}
		return $n;
	};
	$today    = th_today();
	$day_now  = isset( $active[ $today ] ) ? $day_streak( $today ) : $day_streak( th_add_days( $today, -1 ) );
	$best_day = 0;
	foreach ( array_keys( $active ) as $k ) {
		if ( ! isset( $active[ th_add_days( $k, -1 ) ] ) ) {
			$n = 0;
			$x = $k;
			while ( isset( $active[ $x ] ) ) {
				$n++;
				$x = th_add_days( $x, 1 );
			}
			$best_day = max( $best_day, $n );
		}
	}
	$stats  = array(
		'workouts'         => count( $d['sessions'] ),
		'pbs'              => count( array_filter( $ev, function ( $e ) { return 'Personal best' === $e['why']; } ) ),
		'best_week_streak' => $best_week,
		'best_day_streak'  => $best_day,
		'kg_lost'          => max( 0, (float) $d['kg_lost'] ),
		'recipes'          => count( $d['recipes'] ),
		'buddies'          => count( $d['buddies'] ),
		'wins'             => count( $d['wins'] ),
	) + ( $d['extra_stats'] ?? array() );
	$defs   = array(
		array( 'first_workout', 'First workout', 'Log your first workout', 'workouts', 1 ), array( 'ten', '10 workouts', 'Log 10 workouts', 'workouts', 10 ),
		array( 'fifty', '50 workouts', 'Log 50 workouts', 'workouts', 50 ), array( 'hundred', '100 workouts', 'Log 100 workouts', 'workouts', 100 ),
		array( 'pb', 'Personal best', 'Beat a personal best', 'pbs', 1 ), array( 'pb10', 'PB machine', 'Beat 10 personal bests', 'pbs', 10 ),
		array( 'streak4', '4-week streak', 'Train 2+ times a week for 4 weeks', 'best_week_streak', 4 ), array( 'streak12', '12-week streak', 'Train 2+ times a week for 12 weeks', 'best_week_streak', 12 ),
		array( 'log7', 'Logged a week', 'Log food 7 days in a row', 'best_day_streak', 7 ), array( 'down5', '5 kg down', 'Lose 5 kg on your trend weight', 'kg_lost', 5 ),
		array( 'chef', 'Chef', 'Share a recipe that gets approved', 'recipes', 1 ), array( 'buddy', 'Buddy up', 'Add your first gym buddy', 'buddies', 1 ),
		array( 'winner', 'Champion', 'Win a challenge', 'wins', 1 ),
	);
	$defs   = apply_filters( 'th_badge_defs', $defs );
	$badges = array_map(
		function ( $b ) use ( $stats ) {
			$have = $stats[ $b[3] ] ?? 0;
			return array( 'key' => $b[0], 'name' => $b[1], 'desc' => $b[2], 'earned' => $have >= $b[4], 'progress' => min( 1, $have / $b[4] ), 'have' => round( $have, 1 ), 'need' => $b[4] );
		},
		$defs
	);
	return array_merge( array( 'points' => $points ), th_level_for( $points ), array( 'week_streak' => $week_streak, 'day_streak' => $day_now, 'stats' => $stats, 'badges' => $badges, 'recent' => array_slice( $ev, 0, 12 ) ) );
}

/* ---------- challenges ---------- */

function th_challenge_row( $id ) {
	global $wpdb;
	$c = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'challenges' ) . ' WHERE id = %d AND deleted = 0', $id ) );
	return $c ? th_challenge_norm( $c ) : null;
}
function th_challenge_norm( $c ) {
	return array(
		'id'       => (int) $c->id,
		'kind'     => $c->kind,
		'creator'  => (int) $c->creator_id,
		'title'    => $c->title,
		'metric'   => $c->metric,
		'period'   => $c->period,
		'start'    => $c->start_date,
		'end'      => $c->end_date,
		'audience' => $c->audience,
		'members'  => array_map( 'intval', (array) json_decode( (string) $c->members, true ) ),
		'invited'  => array_map( 'intval', (array) json_decode( (string) $c->invited, true ) ),
		'created'  => $c->created_at,
	);
}
function th_challenge_save( $c ) {
	global $wpdb;
	$wpdb->update( th_table( 'challenges' ), array( 'members' => wp_json_encode( array_values( array_unique( $c['members'] ) ) ), 'invited' => wp_json_encode( array_values( array_unique( $c['invited'] ) ) ) ), array( 'id' => $c['id'] ) );
}
function th_metric_for( $uid, $metric, $start, $end ) {
	global $wpdb;
	$st = th_table( 'sessions' );
	if ( 'workouts' === $metric ) {
		return (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM $st WHERE user_id = %d AND DATE(started_at) BETWEEN %s AND %s", $uid, $start, $end ) );
	}
	if ( 'volume' === $metric ) {
		return (int) round( (float) $wpdb->get_var( $wpdb->prepare( 'SELECT SUM(x.reps * x.weight_kg) FROM ' . th_table( 'sets' ) . " x JOIN $st s ON s.id = x.session_id WHERE s.user_id = %d AND DATE(s.started_at) BETWEEN %s AND %s", $uid, $start, $end ) ) );
	}
	if ( 'weight_loss_pct' === $metric ) {
		$w      = th_table( 'weighins' );
		$before = $wpdb->get_var( $wpdb->prepare( "SELECT weight_kg FROM $w WHERE user_id = %d AND measured_on <= %s ORDER BY measured_on DESC, id DESC LIMIT 1", $uid, $start ) );
		if ( null === $before ) {
			$before = $wpdb->get_var( $wpdb->prepare( "SELECT weight_kg FROM $w WHERE user_id = %d AND measured_on >= %s ORDER BY measured_on, id LIMIT 1", $uid, $start ) );
		}
		$last = $wpdb->get_var( $wpdb->prepare( "SELECT weight_kg FROM $w WHERE user_id = %d AND measured_on <= %s ORDER BY measured_on DESC, id DESC LIMIT 1", $uid, $end ) );
		return $before && $last ? round( ( $before - $last ) / $before * 100, 1 ) : 0;
	}
	if ( 'points' === $metric ) {
		$sum = 0;
		foreach ( th_point_events( th_reward_data( $uid, false ) ) as $e ) {
			if ( $e['date'] >= $start && $e['date'] <= $end ) {
				$sum += $e['pts'];
			}
		}
		return $sum;
	}
	return 0;
}
function th_board( $c ) {
	$end  = $c['end'] > th_today() ? th_today() : $c['end'];
	$rows = array();
	foreach ( $c['members'] as $u ) {
		$ud = get_userdata( $u );
		if ( $ud ) {
			$rows[] = array( 'id' => $u, 'name' => $ud->display_name, 'gym' => th_profile( $u )['gym'], 'value' => th_metric_for( $u, $c['metric'], $c['start'], $end ) );
		}
	}
	usort( $rows, function ( $a, $b ) { return $b['value'] <=> $a['value']; } );
	foreach ( $rows as $i => &$r ) {
		$r['rank'] = $i + 1;
	}
	return $rows;
}
function th_wins_of( $uid ) {
	global $wpdb;
	$out = array();
	foreach ( $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'challenges' ) . ' WHERE deleted = 0 AND end_date < %s', th_today() ) ) as $row ) {
		$c = th_challenge_norm( $row );
		if ( count( $c['members'] ) > 1 && in_array( (int) $uid, $c['members'], true ) ) {
			$b = th_board( $c );
			if ( $b && $b[0]['id'] === (int) $uid ) {
				$out[] = $c['end'];
			}
		}
	}
	return $out;
}
function th_can_see_challenge( $c, $uid ) {
	return user_can( $uid, 'th_manage' ) || $c['creator'] === $uid || in_array( $uid, $c['members'], true ) || in_array( $uid, $c['invited'], true ) || 'admin' === $c['kind'] || 'gym' === $c['kind'] || ( 'trainer' === $c['kind'] && in_array( $c['creator'], th_get_trainers_of( $uid ), true ) );
}
function th_challenge_out( $c ) {
	$me = get_current_user_id();
	$b  = th_board( $c );
	$my = null;
	foreach ( $b as $r ) {
		if ( $r['id'] === $me ) {
			$my = $r['rank'];
		}
	}
	return apply_filters( 'th_challenge_out', array_merge(
		$c,
		array(
			'creator_name' => get_the_author_meta( 'display_name', $c['creator'] ),
			'joined'       => in_array( $me, $c['members'], true ),
			'invited_me'   => in_array( $me, $c['invited'], true ),
			'board'        => $b,
			'my_rank'      => $my,
			'status'       => $c['end'] < th_today() ? 'finished' : ( $c['start'] > th_today() ? 'upcoming' : 'live' ),
			'days_left'    => max( 0, th_days_between( th_today(), $c['end'] ) ),
		)
	), $c );
}

/* ================= REST ================= */

add_action( 'rest_api_init', 'th_register_batch1_routes' );

function th_register_batch1_routes() {
	$food = th_mod_perm( 'food_logging' );
	$rec  = th_mod_perm( 'recipes' );
	$pts  = th_mod_perm( 'points' );
	$bud  = th_mod_perm( 'gym_buddies' );
	$chal = th_mod_perm( array( 'challenges', 'buddy_challenges' ) );
	$lb   = th_mod_perm( 'leaderboards' );
	$r    = function ( $path, $method, $cb, $perm ) {
		register_rest_route( TH_NS, $path, array( 'methods' => $method, 'callback' => $cb, 'permission_callback' => $perm ) );
	};

	/* food */
	$r( '/foods', 'GET', 'th_rest_foods', $food );
	$r( '/food-log', 'GET', 'th_rest_food_day', $food );
	$r( '/food-log', 'POST', 'th_rest_log_food', $food );
	$r( '/food-log/(?P<id>\d+)', 'DELETE', function ( WP_REST_Request $q ) { global $wpdb; $wpdb->delete( th_table( 'food_log' ), array( 'id' => (int) $q['id'], 'user_id' => get_current_user_id() ) ); return array( 'deleted' => true ); }, $food );
	$r( '/food-log/intake', 'GET', 'th_rest_intake', th_perm() );

	/* recipes */
	$r( '/recipes', 'GET', 'th_rest_recipes', $rec );
	$r( '/recipes', 'POST', 'th_rest_save_recipe', $rec );
	$r( '/recipes/(?P<id>\d+)', 'GET', 'th_rest_recipe', $rec );
	$r( '/recipes/(?P<id>\d+)', 'PUT', 'th_rest_save_recipe', $rec );
	$r( '/recipes/(?P<id>\d+)', 'DELETE', 'th_rest_delete_recipe', $rec );
	$r( '/recipes/(?P<id>\d+)/share', 'POST', 'th_rest_share_recipe', th_mod_perm( 'recipe_library' ) );
	$r( '/recipes/(?P<id>\d+)/save', 'POST', 'th_rest_toggle_save_recipe', th_mod_perm( 'recipe_library' ) );
	$r( '/recipes/(?P<id>\d+)/rate', 'POST', 'th_rest_rate_recipe', th_mod_perm( 'recipe_library' ) );

	/* rewards */
	$r(
		'/rewards',
		'GET',
		function ( WP_REST_Request $q ) {
			$uid = th_target_user( $q );
			return is_wp_error( $uid ) ? $uid : th_reward_summary( th_reward_data( $uid ) );
		},
		$pts
	);

	/* buddies */
	$r( '/buddies', 'GET', 'th_rest_buddies', $bud );
	$r( '/buddies/search', 'GET', 'th_rest_find_people', $bud );
	$r( '/buddies/request', 'POST', 'th_rest_buddy_request', $bud );
	$r( '/buddies/requests/(?P<id>\d+)', 'POST', 'th_rest_buddy_respond', $bud );
	$r( '/buddies/(?P<id>\d+)', 'DELETE', 'th_rest_remove_buddy', $bud );
	$r( '/buddies/block', 'POST', 'th_rest_block_user', th_perm() );
	$r(
		'/buddies/profile',
		'PUT',
		function ( WP_REST_Request $q ) {
			$p = array( 'gym' => substr( sanitize_text_field( (string) $q['gym'] ), 0, 80 ), 'public' => (bool) $q['public'], 'show_pbs' => (bool) $q['show_pbs'], 'leaderboards' => (bool) $q['leaderboards'] );
			update_user_meta( get_current_user_id(), 'th_profile', $p );
			return $p;
		},
		th_perm()
	);

	/* challenges + leaderboard */
	$r( '/challenges', 'GET', 'th_rest_challenges', $chal );
	$r( '/challenges', 'POST', 'th_rest_create_challenge', $chal );
	$r( '/challenges/(?P<id>\d+)', 'GET', 'th_rest_challenge', $chal );
	$r( '/challenges/(?P<id>\d+)', 'DELETE', 'th_rest_delete_challenge', $chal );
	$r( '/challenges/(?P<id>\d+)/join', 'POST', 'th_rest_join_challenge', $chal );
	$r( '/challenges/(?P<id>\d+)/leave', 'POST', 'th_rest_leave_challenge', $chal );
	$r( '/leaderboard', 'GET', 'th_rest_leaderboard', $lb );
}

/* ---------- food ---------- */

function th_rest_foods( WP_REST_Request $q ) {
	global $wpdb;
	$s     = '%' . $wpdb->esc_like( sanitize_text_field( (string) $q['search'] ) ) . '%';
	$limit = min( 1000, max( 1, (int) $q['limit'] ?: 30 ) );
	// Products people added from a barcode stay private to them until an admin approves them.
	return array_map( 'th_food_out', $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'foods' ) . " WHERE ( name LIKE %s OR category LIKE %s ) AND ( source <> 'user' OR created_by = %d ) ORDER BY name LIMIT %d", $s, $s, get_current_user_id(), $limit ), ARRAY_A ) );
}
function th_food_entry_out( $r ) {
	return array( 'id' => (int) $r['id'], 'date' => $r['log_date'], 'meal' => $r['meal'], 'food_id' => $r['food_id'] ? (int) $r['food_id'] : null, 'recipe_id' => $r['recipe_id'] ? (int) $r['recipe_id'] : null, 'name' => $r['name'], 'grams' => null === $r['grams'] ? null : (float) $r['grams'], 'servings' => null === $r['servings'] ? null : (float) $r['servings'], 'kj' => (float) $r['kj'], 'protein' => (float) $r['protein'], 'fat' => (float) $r['fat'], 'carbs' => (float) $r['carbs'] );
}
function th_rest_food_day( WP_REST_Request $q ) {
	global $wpdb;
	$uid  = get_current_user_id();
	$date = preg_match( '/^\d{4}-\d{2}-\d{2}$/', (string) $q['date'] ) ? $q['date'] : th_today();
	$rows = array_map( 'th_food_entry_out', $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'food_log' ) . ' WHERE user_id = %d AND log_date = %s ORDER BY id', $uid, $date ), ARRAY_A ) );
	return array( 'date' => $date, 'entries' => $rows, 'totals' => th_totals( $rows ), 'target_kj' => th_kj_target( $uid ), 'unit' => get_user_meta( $uid, 'th_energy_unit', true ) ?: 'kj' );
}
function th_rest_log_food( WP_REST_Request $q ) {
	global $wpdb;
	$uid  = get_current_user_id();
	$date = preg_match( '/^\d{4}-\d{2}-\d{2}$/', (string) $q['date'] ) ? $q['date'] : th_today();
	$meal = in_array( $q['meal'], array( 'breakfast', 'lunch', 'dinner', 'snacks' ), true ) ? $q['meal'] : 'snacks';
	$ref  = $q['client_ref'] ? substr( sanitize_key( (string) $q['client_ref'] ), 0, 64 ) : null; // offline replays send the same ref twice
	if ( $ref ) {
		$dup = $wpdb->get_var( $wpdb->prepare( 'SELECT id FROM ' . th_table( 'food_log' ) . ' WHERE user_id = %d AND client_ref = %s', $uid, $ref ) );
		if ( $dup ) {
			return new WP_REST_Response( array( 'id' => (int) $dup, 'duplicate' => true ), 200 );
		}
	}
	if ( $q['recipe_id'] ) {
		$p = get_post( (int) $q['recipe_id'] );
		if ( ! $p || 'th_recipe' !== $p->post_type || ( 'publish' !== $p->post_status && (int) $p->post_author !== $uid ) ) {
			return th_err( 'th_not_found', 'Recipe not found.', 404 );
		}
		$s   = max( 0.25, (float) $q['servings'] );
		$per = th_recipe_out( $p )['per'];
		$row = array( 'name' => $p->post_title, 'recipe_id' => $p->ID, 'servings' => $s, 'kj' => round( $per['kj'] * $s ), 'protein' => round( $per['protein'] * $s, 1 ), 'fat' => round( $per['fat'] * $s, 1 ), 'carbs' => round( $per['carbs'] * $s, 1 ) );
	} else {
		$f = th_food( (int) $q['food_id'] );
		$g = (float) $q['grams'];
		if ( ! $f ) {
			return th_err( 'th_food', 'Pick a food.', 400 );
		}
		if ( $g <= 0 || $g >= 5000 ) {
			return th_err( 'th_grams', 'Enter an amount in grams.', 400 );
		}
		$k   = $g / 100;
		$row = array( 'name' => $f['name'], 'food_id' => $f['id'], 'grams' => $g, 'kj' => round( $f['kj'] * $k ), 'protein' => round( $f['protein'] * $k, 1 ), 'fat' => round( $f['fat'] * $k, 1 ), 'carbs' => round( $f['carbs'] * $k, 1 ) );
	}
	$wpdb->insert( th_table( 'food_log' ), array_merge( array( 'user_id' => $uid, 'log_date' => $date, 'meal' => $meal, 'client_ref' => $ref ), $row ) );
	return new WP_REST_Response( array( 'id' => (int) $wpdb->insert_id ), 201 );
}
function th_rest_intake( WP_REST_Request $q ) {
	global $wpdb;
	$uid = th_target_user( $q );
	if ( is_wp_error( $uid ) ) {
		return $uid;
	}
	$days = min( 365, max( 1, (int) $q['days'] ?: 28 ) );
	$rows = $wpdb->get_results( $wpdb->prepare( 'SELECT log_date AS date, SUM(kj) kj, SUM(protein) protein, SUM(fat) fat, SUM(carbs) carbs FROM ' . th_table( 'food_log' ) . ' WHERE user_id = %d AND log_date > %s GROUP BY log_date ORDER BY log_date', $uid, th_add_days( th_today(), -$days ) ), ARRAY_A );
	return array( 'days' => array_map( function ( $r ) { return array( 'date' => $r['date'], 'kj' => (float) $r['kj'], 'protein' => (float) $r['protein'], 'fat' => (float) $r['fat'], 'carbs' => (float) $r['carbs'] ); }, $rows ), 'target_kj' => th_kj_target( $uid ) );
}

/* ---------- recipes ---------- */

function th_rest_recipes( WP_REST_Request $q ) {
	$uid   = get_current_user_id();
	$scope = (string) $q['scope'];
	$args  = array( 'post_type' => 'th_recipe', 'numberposts' => 200 );
	if ( 'mine' === $scope ) {
		$args += array( 'author' => $uid, 'post_status' => array( 'private', 'pending', 'publish', 'draft' ) );
	} elseif ( 'saved' === $scope ) {
		$args += array( 'post_status' => 'publish', 'meta_key' => 'th_saves' );
	} else {
		$args += array( 'post_status' => 'publish' );
	}
	$out = array_map( 'th_recipe_out', get_posts( $args ) );
	if ( 'saved' === $scope ) {
		$out = array_values( array_filter( $out, function ( $r ) { return $r['saved']; } ) );
	}
	usort( $out, function ( $a, $b ) { return ( $b['rating'] ?? 0 ) <=> ( $a['rating'] ?? 0 ); } );
	return $out;
}
function th_rest_recipe( WP_REST_Request $q ) {
	$p = get_post( (int) $q['id'] );
	if ( ! $p || 'th_recipe' !== $p->post_type || ( 'publish' !== $p->post_status && (int) $p->post_author !== get_current_user_id() && ! current_user_can( 'th_manage' ) ) ) {
		return th_err( 'th_not_found', 'Recipe not found.', 404 );
	}
	return th_recipe_out( $p );
}
function th_rest_save_recipe( WP_REST_Request $q ) {
	$uid   = get_current_user_id();
	$title = sanitize_text_field( (string) $q['title'] );
	if ( ! $title ) {
		return th_err( 'th_title', 'Give the recipe a name.', 400 );
	}
	$ings = array();
	foreach ( (array) $q['ingredients'] as $i ) {
		if ( ! empty( $i['food_id'] ) && (float) ( $i['grams'] ?? 0 ) > 0 && th_food( (int) $i['food_id'] ) ) {
			$ings[] = array( 'food_id' => (int) $i['food_id'], 'grams' => min( 5000, (float) $i['grams'] ) );
		}
	}
	if ( ! $ings ) {
		return th_err( 'th_ings', 'Add at least one ingredient.', 400 );
	}
	$id = (int) $q['id'];
	if ( $id ) {
		$p = get_post( $id );
		if ( ! $p || 'th_recipe' !== $p->post_type || (int) $p->post_author !== $uid ) {
			return th_err( 'th_forbidden', 'You can only edit your own recipes.', 403 );
		}
		// An edited library recipe goes back through approval.
		wp_update_post( array( 'ID' => $id, 'post_title' => $title, 'post_content' => sanitize_textarea_field( (string) $q['method'] ), 'post_status' => 'publish' === $p->post_status ? 'pending' : $p->post_status ) );
	} else {
		$id = wp_insert_post( array( 'post_type' => 'th_recipe', 'post_status' => 'private', 'post_title' => $title, 'post_content' => sanitize_textarea_field( (string) $q['method'] ), 'post_author' => $uid ) );
	}
	update_post_meta( $id, 'th_ingredients', $ings );
	update_post_meta( $id, 'th_servings', max( 1, min( 50, (int) $q['servings'] ) ) );
	return th_recipe_out( $id );
}
function th_own_recipe( $id ) {
	$p = get_post( (int) $id );
	return $p && 'th_recipe' === $p->post_type && ( (int) $p->post_author === get_current_user_id() || current_user_can( 'th_manage' ) ) ? $p : null;
}
function th_rest_share_recipe( WP_REST_Request $q ) {
	$p = th_own_recipe( $q['id'] );
	if ( ! $p ) {
		return th_err( 'th_not_found', 'Recipe not found.', 404 );
	}
	wp_update_post( array( 'ID' => $p->ID, 'post_status' => 'pending' ) );
	delete_post_meta( $p->ID, 'th_rejected' );
	return array( 'status' => 'pending' );
}
function th_rest_delete_recipe( WP_REST_Request $q ) {
	$p = th_own_recipe( $q['id'] );
	if ( ! $p ) {
		return th_err( 'th_forbidden', 'You cannot delete this recipe.', 403 );
	}
	wp_trash_post( $p->ID );
	return array( 'deleted' => true );
}
function th_rest_toggle_save_recipe( WP_REST_Request $q ) {
	$p = get_post( (int) $q['id'] );
	if ( ! $p || 'publish' !== $p->post_status || 'th_recipe' !== $p->post_type ) {
		return th_err( 'th_not_found', 'Recipe not found.', 404 );
	}
	$me    = get_current_user_id();
	$saves = array_values( array_filter( array_map( 'intval', (array) get_post_meta( $p->ID, 'th_saves', true ) ) ) );
	$saves = in_array( $me, $saves, true ) ? array_values( array_diff( $saves, array( $me ) ) ) : array_merge( $saves, array( $me ) );
	update_post_meta( $p->ID, 'th_saves', $saves );
	return array( 'saved' => in_array( $me, $saves, true ) );
}
function th_rest_rate_recipe( WP_REST_Request $q ) {
	$p  = get_post( (int) $q['id'] );
	$me = get_current_user_id();
	if ( ! $p || 'publish' !== $p->post_status || 'th_recipe' !== $p->post_type ) {
		return th_err( 'th_not_found', 'Recipe not found.', 404 );
	}
	if ( (int) $p->post_author === $me ) {
		return th_err( 'th_own', "You can't rate your own recipe.", 400 );
	}
	$r        = array_filter( (array) get_post_meta( $p->ID, 'th_ratings', true ), 'is_numeric' );
	$r[ $me ] = max( 1, min( 5, (int) $q['rating'] ) );
	update_post_meta( $p->ID, 'th_ratings', $r );
	return array( 'rated' => true );
}

/* ---------- buddies ---------- */

function th_buddy_card( $u ) {
	global $wpdb;
	$p  = th_profile( $u );
	$rw = th_reward_summary( th_reward_data( $u, false ) );
	$wk = th_week_key( th_today() );
	$pbs = null;
	if ( $p['show_pbs'] ) {
		$pbs = array_map( function ( $b ) { return array( 'name' => $b['name'], 'e1rm' => $b['e1rm'] ); }, array_slice( th_sort_bests( th_personal_bests( $u ) ), 0, 3 ) );
	}
	return array(
		'id'            => (int) $u,
		'name'          => get_the_author_meta( 'display_name', $u ),
		'photo'         => th_photo_url( (int) $u ),
		'gym'           => $p['gym'],
		'level'         => $rw['level'],
		'level_name'    => $rw['name'],
		'week_workouts' => (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM ' . th_table( 'sessions' ) . ' WHERE user_id = %d AND DATE(started_at) >= %s', $u, $wk ) ),
		'last'          => $wpdb->get_var( $wpdb->prepare( 'SELECT MAX(started_at) FROM ' . th_table( 'sessions' ) . ' WHERE user_id = %d', $u ) ),
		'pbs'           => $pbs,
	);
}
function th_sort_bests( $b ) {
	usort( $b, function ( $x, $y ) { return $y['e1rm'] <=> $x['e1rm']; } );
	return $b;
}
function th_rest_buddies() {
	global $wpdb;
	$me  = get_current_user_id();
	$t   = th_table( 'buddies' );
	$out = array( 'profile' => th_profile( $me ), 'buddies' => array(), 'incoming' => array(), 'outgoing' => array() );
	foreach ( th_buddies_of( $me ) as $b ) {
		$out['buddies'][] = array_merge( th_buddy_card( $b['id'] ), array( 'since' => $b['since'] ) );
	}
	foreach ( $wpdb->get_results( $wpdb->prepare( "SELECT * FROM $t WHERE to_id = %d AND status = 'pending'", $me ) ) as $r ) {
		$out['incoming'][] = array_merge( array( 'request_id' => (int) $r->id, 'sent' => $r->created_at ), th_buddy_card( (int) $r->from_id ) );
	}
	foreach ( $wpdb->get_results( $wpdb->prepare( "SELECT * FROM $t WHERE from_id = %d AND status = 'pending'", $me ) ) as $r ) {
		$out['outgoing'][] = array( 'request_id' => (int) $r->id, 'id' => (int) $r->to_id, 'name' => get_the_author_meta( 'display_name', $r->to_id ), 'gym' => th_profile( $r->to_id )['gym'] );
	}
	return $out;
}
function th_rest_find_people( WP_REST_Request $q ) {
	global $wpdb;
	$me = get_current_user_id();
	$s  = strtolower( trim( sanitize_text_field( (string) $q['q'] ) ) );
	if ( strlen( $s ) < 2 ) {
		return array();
	}
	$out = array();
	foreach ( get_users( array( 'role__in' => array( 'th_client', 'th_solo', 'th_trainer' ), 'exclude' => array( $me ), 'number' => 500 ) ) as $u ) {
		$p = th_profile( $u->ID );
		if ( ! $p['public'] || 'active' !== th_user_status( $u->ID ) || th_blocked( $me, $u->ID ) ) {
			continue;
		}
		if ( false === strpos( strtolower( $u->display_name ), $s ) && false === strpos( strtolower( $p['gym'] ), $s ) ) {
			continue;
		}
		$rel   = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . th_table( 'buddies' ) . " WHERE status IN ('pending','accepted') AND ((from_id = %d AND to_id = %d) OR (from_id = %d AND to_id = %d))", $me, $u->ID, $u->ID, $me ) );
		$out[] = array( 'id' => $u->ID, 'name' => $u->display_name, 'gym' => $p['gym'], 'relation' => $rel ? ( 'accepted' === $rel->status ? 'buddy' : ( (int) $rel->from_id === $me ? 'sent' : 'incoming' ) ) : null );
		if ( count( $out ) >= 20 ) {
			break;
		}
	}
	return $out;
}
function th_rest_buddy_request( WP_REST_Request $q ) {
	global $wpdb;
	$me  = get_current_user_id();
	$uid = (int) $q['user_id'];
	if ( $uid === $me || ! get_userdata( $uid ) ) {
		return th_err( 'th_user', 'Pick someone else.', 400 );
	}
	if ( th_blocked( $me, $uid ) ) {
		return th_err( 'th_blocked', 'You cannot add this person.', 403 );
	}
	$t  = th_table( 'buddies' );
	$ex = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM $t WHERE (from_id = %d AND to_id = %d) OR (from_id = %d AND to_id = %d)", $me, $uid, $uid, $me ) );
	if ( $ex && 'declined' !== $ex->status ) {
		return th_err( 'th_exists', 'accepted' === $ex->status ? 'Already buddies.' : 'A request is already waiting.', 409 );
	}
	$recent = (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM $t WHERE from_id = %d AND created_at = %s", $me, th_today() ) );
	if ( $recent >= 30 ) {
		return th_err( 'th_slow_down', 'Too many requests today.', 429 );
	}
	if ( $ex ) {
		$wpdb->update( $t, array( 'status' => 'pending', 'from_id' => $me, 'to_id' => $uid, 'created_at' => th_today() ), array( 'id' => $ex->id ) );
	} else {
		$wpdb->insert( $t, array( 'from_id' => $me, 'to_id' => $uid, 'status' => 'pending', 'created_at' => th_today() ) );
	}
	return array( 'sent' => true );
}
function th_rest_buddy_respond( WP_REST_Request $q ) {
	global $wpdb;
	$n = $wpdb->update( th_table( 'buddies' ), array( 'status' => $q['accept'] ? 'accepted' : 'declined', 'created_at' => th_today() ), array( 'id' => (int) $q['id'], 'to_id' => get_current_user_id(), 'status' => 'pending' ) );
	return $n ? array( 'done' => true ) : th_err( 'th_not_found', 'Request not found.', 404 );
}
function th_rest_remove_buddy( WP_REST_Request $q ) {
	global $wpdb;
	$me  = get_current_user_id();
	$uid = (int) $q['id'];
	$wpdb->query( $wpdb->prepare( 'DELETE FROM ' . th_table( 'buddies' ) . " WHERE status <> 'blocked' AND ((from_id = %d AND to_id = %d) OR (from_id = %d AND to_id = %d))", $me, $uid, $uid, $me ) );
	return array( 'removed' => true );
}
function th_rest_block_user( WP_REST_Request $q ) {
	global $wpdb;
	$me  = get_current_user_id();
	$uid = (int) $q['user_id'];
	$wpdb->query( $wpdb->prepare( 'DELETE FROM ' . th_table( 'buddies' ) . ' WHERE (from_id = %d AND to_id = %d) OR (from_id = %d AND to_id = %d)', $me, $uid, $uid, $me ) );
	$wpdb->insert( th_table( 'buddies' ), array( 'from_id' => $me, 'to_id' => $uid, 'status' => 'blocked', 'created_at' => th_today() ) );
	return array( 'blocked' => true );
}

/* ---------- challenges ---------- */

function th_rest_challenges() {
	global $wpdb;
	$me  = get_current_user_id();
	$out = array();
	foreach ( $wpdb->get_results( 'SELECT * FROM ' . th_table( 'challenges' ) . ' WHERE deleted = 0 ORDER BY end_date' ) as $row ) {
		$c = th_challenge_norm( $row );
		if ( th_can_see_challenge( $c, $me ) ) {
			$out[] = th_challenge_out( $c );
		}
	}
	usort( $out, function ( $a, $b ) { return ( 'finished' === $a['status'] ) <=> ( 'finished' === $b['status'] ) ?: strcmp( $a['end'], $b['end'] ); } );
	return $out;
}
function th_rest_challenge( WP_REST_Request $q ) {
	$c = th_challenge_row( (int) $q['id'] );
	return $c && th_can_see_challenge( $c, get_current_user_id() ) ? th_challenge_out( $c ) : th_err( 'th_not_found', 'Challenge not found.', 404 );
}
function th_rest_create_challenge( WP_REST_Request $q ) {
	global $wpdb;
	$me    = get_current_user_id();
	$role  = th_user_role( $me );
	$title = sanitize_text_field( (string) $q['title'] );
	if ( ! $title ) {
		return th_err( 'th_title', 'Give the challenge a name.', 400 );
	}
	if ( ! in_array( $q['metric'], array( 'workouts', 'volume', 'weight_loss_pct', 'points' ), true ) ) {
		return th_err( 'th_metric', 'Pick what to compete on.', 400 );
	}
	$period = in_array( $q['period'], array( 'week', 'month', 'year', 'custom' ), true ) ? $q['period'] : 'week';
	if ( 'custom' === $period ) {
		$start = (string) $q['start'];
		$end   = (string) $q['end'];
		if ( ! preg_match( '/^\d{4}-\d{2}-\d{2}$/', $start ) || ! preg_match( '/^\d{4}-\d{2}-\d{2}$/', $end ) || $end < $start ) {
			return th_err( 'th_dates', 'Pick a start and end date.', 400 );
		}
	} else {
		list( $start, $end ) = th_period_range( $period );
	}
	$kind    = 'admin' === $role ? 'admin' : ( 'trainer' === $role ? 'trainer' : 'buddy' );
	$allowed = 'buddy' === $kind ? array_column( th_buddies_of( $me ), 'id' ) : ( 'trainer' === $kind ? th_get_clients_of( $me ) : array() );
	$invited = array_values( array_intersect( array_map( 'intval', (array) $q['invite'] ), $allowed ) );
	if ( 'buddy' === $kind ) {
		$on = th_modules_for_user( $me );
		if ( empty( $on['buddy_challenges'] ) ) {
			return th_err( 'th_module_off', 'Buddy challenges are switched off.', 403 );
		}
		if ( ! $invited ) {
			return th_err( 'th_invite', 'Invite at least one buddy.', 400 );
		}
	}
	$wpdb->insert(
		th_table( 'challenges' ),
		array( 'kind' => $kind, 'creator_id' => $me, 'title' => $title, 'metric' => $q['metric'], 'period' => $period, 'start_date' => $start, 'end_date' => $end, 'audience' => 'admin' === $kind ? 'everyone' : ( 'trainer' === $kind ? 'clients' : 'buddies' ), 'members' => wp_json_encode( 'buddy' === $kind ? array( $me ) : array() ), 'invited' => wp_json_encode( $invited ), 'created_at' => th_today() )
	);
	return new WP_REST_Response( th_challenge_out( th_challenge_row( (int) $wpdb->insert_id ) ), 201 );
}
function th_rest_join_challenge( WP_REST_Request $q ) {
	$me = get_current_user_id();
	$c  = th_challenge_row( (int) $q['id'] );
	if ( ! $c || ! th_can_see_challenge( $c, $me ) ) {
		return th_err( 'th_not_found', 'Challenge not found.', 404 );
	}
	if ( ! in_array( th_user_role( $me ), array( 'client', 'solo' ), true ) ) {
		return th_err( 'th_forbidden', 'Only members can join challenges.', 403 );
	}
	$c['members'][] = $me;
	$c['invited']   = array_diff( $c['invited'], array( $me ) );
	th_challenge_save( $c );
	return array( 'joined' => true );
}
function th_rest_leave_challenge( WP_REST_Request $q ) {
	$me = get_current_user_id();
	$c  = th_challenge_row( (int) $q['id'] );
	if ( ! $c ) {
		return th_err( 'th_not_found', 'Challenge not found.', 404 );
	}
	$c['members'] = array_diff( $c['members'], array( $me ) );
	$c['invited'] = array_diff( $c['invited'], array( $me ) );
	th_challenge_save( $c );
	return array( 'left' => true );
}
function th_rest_delete_challenge( WP_REST_Request $q ) {
	global $wpdb;
	$c = th_challenge_row( (int) $q['id'] );
	if ( ! $c || ( $c['creator'] !== get_current_user_id() && ! current_user_can( 'th_manage' ) ) ) {
		return th_err( 'th_forbidden', 'You cannot delete this challenge.', 403 );
	}
	$wpdb->update( th_table( 'challenges' ), array( 'deleted' => 1 ), array( 'id' => $c['id'] ) );
	return array( 'deleted' => true );
}
function th_rest_leaderboard( WP_REST_Request $q ) {
	$me     = get_current_user_id();
	$metric = in_array( $q['metric'], array( 'workouts', 'volume', 'points', 'weight_loss_pct' ), true ) ? $q['metric'] : 'points';
	list( $s, $e ) = th_period_range( in_array( $q['period'], array( 'week', 'month', 'year' ), true ) ? $q['period'] : 'month' );
	$e      = $e > th_today() ? th_today() : $e;
	$mygym  = th_profile( $me )['gym'];
	$rows   = array();
	foreach ( get_users( array( 'role__in' => array( 'th_client', 'th_solo' ), 'number' => 1000 ) ) as $u ) {
		$p = th_profile( $u->ID );
		if ( ! $p['leaderboards'] || 'active' !== th_user_status( $u->ID ) ) {
			continue;
		}
		if ( 'buddies' === $q['scope'] && $u->ID !== $me && ! th_is_buddy( $u->ID, $me ) ) {
			continue;
		}
		if ( 'gym' === $q['scope'] && ( ! $mygym || $p['gym'] !== $mygym ) ) {
			continue;
		}
		$v = th_metric_for( $u->ID, $metric, $s, $e );
		if ( $v > 0 || $u->ID === $me ) {
			$rows[] = array( 'id' => $u->ID, 'name' => $u->display_name, 'gym' => $p['gym'], 'value' => $v, 'me' => $u->ID === $me );
		}
	}
	usort( $rows, function ( $a, $b ) { return $b['value'] <=> $a['value']; } );
	foreach ( $rows as $i => &$r ) {
		$r['rank'] = $i + 1;
	}
	return $rows;
}

/* ---------- moderation + profile hooks ---------- */

add_filter(
	'rest_post_dispatch',
	function ( $res, $server, $req ) {
		$route = $req->get_route();
		if ( '/' . TH_NS . '/admin/moderation' === $route && 'GET' === $req->get_method() && ! $res->is_error() ) {
			$d            = $res->get_data();
			$d['recipes'] = array_map( 'th_recipe_out', get_posts( array( 'post_type' => 'th_recipe', 'post_status' => 'pending', 'numberposts' => -1 ) ) );
			$res->set_data( $d );
		}
		if ( '/' . TH_NS . '/admin/overview' === $route && ! $res->is_error() ) {
			$d                       = $res->get_data();
			$d['pending']['recipes'] = count( get_posts( array( 'post_type' => 'th_recipe', 'post_status' => 'pending', 'numberposts' => -1, 'fields' => 'ids' ) ) );
			$res->set_data( $d );
		}
		if ( '/' . TH_NS . '/me' === $route && ! $res->is_error() ) {
			$d              = $res->get_data();
			$d['kj_target'] = th_kj_target( get_current_user_id() );
			$res->set_data( $d );
		}
		return $res;
	},
	10,
	3
);

/** Recipe moderation and kJ target, handled before the core callbacks. */
add_filter(
	'rest_pre_dispatch',
	function ( $result, $server, $req ) {
		$route = $req->get_route();
		if ( '/' . TH_NS . '/admin/moderation' === $route && 'POST' === $req->get_method() && 'recipe' === $req['type'] && current_user_can( 'th_manage' ) ) {
			$p = get_post( (int) $req['id'] );
			if ( ! $p || 'th_recipe' !== $p->post_type ) {
				return th_err( 'th_not_found', 'Recipe not found.', 404 );
			}
			if ( 'approve' === $req['action'] ) {
				wp_update_post( array( 'ID' => $p->ID, 'post_status' => 'publish', 'post_date' => current_time( 'mysql' ), 'post_date_gmt' => current_time( 'mysql', true ) ) );
			} else {
				wp_update_post( array( 'ID' => $p->ID, 'post_status' => 'private' ) );
				update_post_meta( $p->ID, 'th_rejected', 1 );
			}
			return array( 'done' => true );
		}
		if ( '/' . TH_NS . '/me' === $route && 'PATCH' === $req->get_method() && null !== $req['kj_target'] ) {
			$kj = (float) $req['kj_target'];
			if ( $kj < 2000 || $kj > 30000 ) {
				return th_err( 'th_target', 'Enter a daily target between 2,000 and 30,000 kJ.', 400 );
			}
			update_user_meta( get_current_user_id(), 'th_kj_target', (int) round( $kj ) );
		}
		return $result;
	},
	10,
	3
);

/* Reports on recipes and challenges */
add_filter( 'th_report_types', function ( $t ) { return array_merge( $t, array( 'recipe', 'challenge' ) ); } );
add_filter(
	'th_report_target_name',
	function ( $name, $type, $id ) {
		if ( 'challenge' === $type ) {
			$c = th_challenge_row( $id );
			return $c ? $c['title'] : 'Deleted challenge';
		}
		return $name;
	},
	10,
	3
);
add_action(
	'th_report_actioned',
	function ( $rep, $action ) {
		if ( 'remove' === $action && 'recipe' === $rep->type ) {
			wp_update_post( array( 'ID' => (int) $rep->target_id, 'post_status' => 'private' ) );
		}
		if ( 'remove' === $action && 'challenge' === $rep->type ) {
			global $wpdb;
			$wpdb->update( th_table( 'challenges' ), array( 'deleted' => 1 ), array( 'id' => (int) $rep->target_id ) );
		}
	},
	10,
	2
);

/* ================= demo data ================= */

add_action( 'th_demo_seeded', 'th_demo_seed_batch1' );

function th_demo_seed_batch1( $u ) {
	global $wpdb;
	th_install_batch1();
	mt_srand( 7 );
	$food = function ( $name ) use ( $wpdb ) {
		return (int) $wpdb->get_var( $wpdb->prepare( 'SELECT id FROM ' . th_table( 'foods' ) . ' WHERE name = %s', $name ) );
	};
	$profiles = array( 'mia' => 'Newstead Strength Co', 'jack' => 'Newstead Strength Co', 'priya' => 'Chermside Fitness Hub', 'tom' => 'Albion Iron Works', 'alex' => 'CBD Performance Gym', 'ella' => 'Burleigh Beach Training', 'noah' => 'CBD Performance Gym', 'fitdeals' => '' );
	foreach ( $profiles as $login => $gym ) {
		update_user_meta( $u[ $login ], 'th_profile', array( 'gym' => $gym, 'public' => true, 'show_pbs' => ! in_array( $login, array( 'priya', 'tom' ), true ), 'leaderboards' => 'tom' !== $login ) );
	}
	foreach ( array( 'mia' => 6800, 'jack' => 9200, 'priya' => 7200, 'tom' => 8600, 'alex' => 10400, 'ella' => 7000 ) as $login => $kj ) {
		update_user_meta( $u[ $login ], 'th_kj_target', $kj );
	}
	$recipe = function ( $author, $title, $servings, $ings, $method, $status, $days_ago, $saves = array(), $ratings = array() ) use ( $food ) {
		$id = wp_insert_post( array( 'post_type' => 'th_recipe', 'post_status' => $status, 'post_title' => $title, 'post_content' => $method, 'post_author' => $author, 'post_date' => gmdate( 'Y-m-d H:i:s', strtotime( "-$days_ago days" ) ) ) );
		update_post_meta( $id, 'th_ingredients', array_map( function ( $i ) use ( $food ) { return array( 'food_id' => $food( $i[0] ), 'grams' => $i[1] ); }, $ings ) );
		update_post_meta( $id, 'th_servings', $servings );
		update_post_meta( $id, 'th_saves', $saves );
		update_post_meta( $id, 'th_ratings', $ratings );
		return $id;
	};
	$recipe( $u['mia'], 'Protein overnight oats', 1, array( array( 'Rolled oats', 50 ), array( 'Milk, skim', 150 ), array( 'Greek yoghurt, low fat', 100 ), array( 'Whey protein powder', 15 ), array( 'Blueberries', 60 ) ), 'Mix everything in a jar the night before. Top with berries in the morning.', 'publish', 40, array( $u['jack'], $u['priya'], $u['alex'] ), array( $u['jack'] => 5, $u['priya'] => 4, $u['alex'] => 5 ) );
	$recipe( $u['alex'], 'Chicken burrito bowl', 2, array( array( 'Chicken breast, cooked', 300 ), array( 'Brown rice, cooked', 300 ), array( 'Black beans, canned', 120 ), array( 'Tomato', 120 ), array( 'Avocado', 80 ), array( 'Red capsicum', 100 ) ), 'Cook rice. Slice chicken. Build bowls with beans, salsa and avocado.', 'publish', 30, array( $u['mia'], $u['ella'] ), array( $u['mia'] => 5, $u['ella'] => 4, $u['jack'] => 4 ) );
	$recipe( $u['sam'], 'Post-training banana smoothie', 1, array( array( 'Banana', 120 ), array( 'Milk, skim', 250 ), array( 'Whey protein powder', 30 ), array( 'Peanut butter', 15 ), array( 'Honey', 10 ) ), 'Blend until smooth. Drink within an hour of training.', 'publish', 55, array( $u['mia'], $u['jack'], $u['tom'], $u['alex'] ), array( $u['mia'] => 5, $u['jack'] => 5, $u['tom'] => 4 ) );
	$recipe( $u['jack'], 'Beef and veg stir-fry', 3, array( array( 'Beef mince, lean, cooked', 400 ), array( 'Mixed frozen vegetables', 450 ), array( 'White rice, cooked', 450 ), array( 'Soy sauce', 30 ), array( 'Olive oil', 10 ) ), 'Brown the mince, add veg and soy, serve on rice.', 'publish', 20, array( $u['alex'] ), array( $u['alex'] => 4 ) );
	$recipe( $u['priya'], 'Red lentil dahl', 4, array( array( 'Lentils, cooked', 600 ), array( 'Coconut milk, light', 200 ), array( 'Curry paste', 60 ), array( 'Onion', 160 ), array( 'Tomato', 240 ), array( 'Baby spinach', 60 ) ), 'Soften onion, add paste, then lentils, tomato and coconut milk. Stir spinach through at the end.', 'publish', 12, array(), array( $u['mia'] => 5 ) );
	$recipe( $u['tom'], 'Tuna pasta bake', 4, array( array( 'Pasta, cooked', 720 ), array( 'Tuna in springwater', 380 ), array( 'Cheddar cheese', 80 ), array( 'Broccoli, cooked', 270 ), array( 'Milk, skim', 250 ) ), 'Mix pasta, tuna, broccoli and milk in a dish, top with cheese and bake 20 min at 200°C.', 'pending', 1 );
	$recipe( $u['mia'], 'Egg and spinach wrap', 1, array( array( 'Wholemeal tortilla wrap', 60 ), array( 'Egg', 100 ), array( 'Baby spinach', 30 ), array( 'Cheddar cheese', 21 ) ), 'Scramble eggs with spinach, wrap with cheese.', 'private', 8 );

	$menus = array(
		'mia'  => array( array( array( 'Rolled oats', 50 ), array( 'Milk, skim', 200 ), array( 'Blueberries', 60 ) ), array( array( 'Chicken breast, cooked', 120 ), array( 'Brown rice, cooked', 150 ), array( 'Broccoli, cooked', 90 ) ), array( array( 'Salmon, cooked', 120 ), array( 'Sweet potato, cooked', 150 ), array( 'Baby spinach', 30 ) ), array( array( 'Greek yoghurt, low fat', 170 ), array( 'Apple', 150 ) ) ),
		'jack' => array( array( array( 'Egg', 150 ), array( 'Wholemeal bread', 70 ), array( 'Avocado', 50 ) ), array( array( 'Beef mince, lean, cooked', 150 ), array( 'White rice, cooked', 250 ), array( 'Mixed frozen vegetables', 150 ) ), array( array( 'Chicken breast, cooked', 200 ), array( 'Potato, boiled', 250 ), array( 'Broccoli, cooked', 90 ) ), array( array( 'Whey protein powder', 30 ), array( 'Banana', 120 ), array( 'Almonds', 30 ) ) ),
		'alex' => array( array( array( 'Rolled oats', 80 ), array( 'Milk, full cream', 250 ), array( 'Banana', 120 ), array( 'Peanut butter', 20 ) ), array( array( 'Chicken breast, cooked', 150 ), array( 'Wholemeal tortilla wrap', 120 ), array( 'Avocado', 50 ), array( 'Tomato', 120 ) ), array( array( 'Lamb leg, roasted', 180 ), array( 'Sweet potato, cooked', 250 ), array( 'Carrot', 80 ) ), array( array( 'Whey protein powder', 30 ), array( 'Milk, full cream', 250 ), array( 'Almonds', 30 ) ) ),
	);
	$meals = array( 'breakfast', 'lunch', 'dinner', 'snacks' );
	foreach ( $menus as $login => $menu ) {
		for ( $d = 21; $d >= 0; $d-- ) {
			if ( $d > 0 && 1 === mt_rand( 1, 10 ) ) {
				continue;
			}
			$date = th_add_days( th_today(), -$d );
			foreach ( $menu as $mi => $items ) {
				if ( 0 === $d && $mi > 1 ) {
					continue;
				}
				foreach ( $items as $it ) {
					$f = th_food( $food( $it[0] ) );
					$g = round( $it[1] * ( 0.85 + mt_rand( 0, 30 ) / 100 ) );
					$k = $g / 100;
					$wpdb->insert( th_table( 'food_log' ), array( 'user_id' => $u[ $login ], 'log_date' => $date, 'meal' => $meals[ $mi ], 'food_id' => $f['id'], 'name' => $f['name'], 'grams' => $g, 'kj' => round( $f['kj'] * $k ), 'protein' => round( $f['protein'] * $k, 1 ), 'fat' => round( $f['fat'] * $k, 1 ), 'carbs' => round( $f['carbs'] * $k, 1 ) ) );
				}
			}
		}
	}
	foreach ( array( array( 'mia', 'alex', 'accepted', 50 ), array( 'mia', 'ella', 'accepted', 35 ), array( 'jack', 'alex', 'accepted', 28 ), array( 'jack', 'mia', 'accepted', 60 ), array( 'tom', 'mia', 'pending', 1 ), array( 'noah', 'alex', 'pending', 2 ) ) as $b ) {
		$wpdb->insert( th_table( 'buddies' ), array( 'from_id' => $u[ $b[0] ], 'to_id' => $u[ $b[1] ], 'status' => $b[2], 'created_at' => th_add_days( th_today(), -$b[3] ) ) );
	}
	list( $ms, $me ) = th_period_range( 'month' );
	list( $ws, $we ) = th_period_range( 'week' );
	$lme             = th_add_days( $ms, -1 );
	list( $lms )     = th_period_range( 'month', $lme );
	$ch              = function ( $kind, $creator, $title, $metric, $period, $s, $e, $members, $invited = array() ) use ( $wpdb, $u ) {
		$wpdb->insert( th_table( 'challenges' ), array( 'kind' => $kind, 'creator_id' => $creator, 'title' => $title, 'metric' => $metric, 'period' => $period, 'start_date' => $s, 'end_date' => $e, 'audience' => 'admin' === $kind ? 'everyone' : ( 'trainer' === $kind ? 'clients' : 'buddies' ), 'members' => wp_json_encode( array_map( function ( $l ) use ( $u ) { return $u[ $l ]; }, $members ) ), 'invited' => wp_json_encode( array_map( function ( $l ) use ( $u ) { return $u[ $l ]; }, $invited ) ), 'created_at' => th_add_days( th_today(), -5 ) ) );
	};
	$ch( 'buddy', $u['mia'], 'December workout race', 'workouts', 'month', $ms, $me, array( 'mia', 'alex', 'ella' ), array( 'jack' ) );
	$ch( 'buddy', $u['alex'], 'Summer cut', 'weight_loss_pct', 'month', $ms, $me, array( 'alex', 'jack' ) );
	$ch( 'buddy', $u['jack'], 'Volume week', 'volume', 'week', $ws, $we, array( 'jack', 'mia' ) );
	$ch( 'trainer', $u['sam'], "Sam's 6-week volume challenge", 'volume', 'custom', th_add_days( th_today(), -28 ), th_add_days( th_today(), 14 ), array( 'mia', 'jack' ) );
	$ch( 'admin', $u['admin'], 'Trainer Hub: 12 workouts in December', 'workouts', 'month', $ms, $me, array( 'mia', 'jack', 'priya', 'alex', 'ella' ) );
	$ch( 'buddy', $u['mia'], 'November workout race', 'workouts', 'month', $lms, $lme, array( 'mia', 'alex', 'ella' ) );
}

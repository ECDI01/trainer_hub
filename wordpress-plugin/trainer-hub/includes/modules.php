<?php
/**
 * Module registry. 4 core modules are always on; the other 25 can be switched
 * on or off by the admin. A module whose parent is off is treated as off.
 */

defined( 'ABSPATH' ) || exit;

function th_modules() {
	static $modules = null;
	if ( null !== $modules ) {
		return $modules;
	}
	$m = array(
		// key => [ area, name, description, needs (array of keys, any-of if 'any' => true), default, built ]
		'accounts'         => array( 'Core', 'Accounts and roles', 'Admin, trainer, client and solo-user accounts; trainer–client links.', array(), 'core', true ),
		'workouts'         => array( 'Core', 'Workout builder', 'Programs, sets, supersets, templates, assign to clients.', array(), 'core', true ),
		'exercises'        => array( 'Core', 'Exercise library', 'Video library plus trainer uploads.', array(), 'core', true ),
		'progress'         => array( 'Core', 'Progress tracking', 'A chart for every exercise per user (top weight, estimated 1RM, volume, reps); PBs and workout history; trainers see each client\'s charts.', array(), 'core', true ),
		'weight_loss'      => array( 'Progress', 'Weight-loss tracking', 'Weigh-ins, smoothed weight trend against a goal weight and date, weekly rate of loss.', array(), 'on', true ),
		'chat'             => array( 'Coaching', 'Chat', '1-to-1 text messages between trainers and their clients; messages can be reported.', array(), 'on', true ),
		'checkins'         => array( 'Coaching', 'Check-ins', 'Weekly check-in forms with a trainer inbox and replies.', array(), 'on', true ),
		'habits'           => array( 'Coaching', 'Habits', 'Daily habits with ticks, streaks and points.', array(), 'on', true ),
		'form_checks'      => array( 'Coaching', 'Form-check videos', 'Client uploads a video of a set; trainer replies with a verdict and notes pinned to moments in the video.', array( 'chat' ), 'on', true ),
		'food_logging'     => array( 'Nutrition', 'Food logging', 'Macros and kJ per meal against a daily target.', array(), 'on', true ),
		'au_food_db'       => array( 'Nutrition', 'AU food database', 'Australian Food Composition Database as base foods.', array( 'food_logging' ), 'on', false ),
		'barcode'          => array( 'Nutrition', 'Barcode scanning', 'Scan packaged foods (Open Food Facts); new products need admin approval.', array( 'food_logging' ), 'on', true ),
		'recipes'          => array( 'Nutrition', 'Recipes', 'Users build recipes; macros and kJ calculated from ingredients.', array( 'food_logging' ), 'on', true ),
		'recipe_library'   => array( 'Nutrition', 'Shared recipe library', 'Publish recipes for others; ratings, saves, moderation queue.', array( 'recipes' ), 'on', true ),
		'meal_planner'     => array( 'Nutrition', 'Meal planner', 'Weekly plans from recipes and foods.', array( 'recipes' ), 'on', true ),
		'shopping_list'    => array( 'Nutrition', 'Shopping list', 'Built from the meal plan, grouped by aisle.', array( 'meal_planner' ), 'on', true ),
		'points'           => array( 'Engagement', 'Points and levels', 'Points for workouts, habits, logging, posts.', array(), 'on', true ),
		'streaks'          => array( 'Engagement', 'Streaks and badges', 'Streak counters, milestone badges.', array( 'points' ), 'on', true ),
		'challenges'       => array( 'Engagement', 'Challenges', 'Trainer- or admin-run challenges, solo or team.', array(), 'on', true ),
		'leaderboards'     => array( 'Engagement', 'Leaderboards', 'Rankings for challenges, buddy challenges and points.', array( 'any' => true, 'challenges', 'points' ), 'on', true ),
		'buddy_challenges' => array( 'Engagement', 'Buddy challenges', 'Users challenge buddies over a week, month or year, from any gym.', array( 'gym_buddies' ), 'on', true ),
		'gym_buddies'      => array( 'Community', 'Gym buddies', 'Public profile; search, send, accept or decline buddy requests; block and report.', array(), 'on', true ),
		'social_feed'      => array( 'Community', 'Social feed', 'Posts, likes, comments, shared workouts; reporting tools.', array(), 'off', true ),
		'payments'         => array( 'Business', 'Payments', 'Stripe billing for trainer packages.', array(), 'on', true ),
		'sell_programs'    => array( 'Business', 'Sell programs', 'Trainers sell ready-made programs; buyers get the workouts straight away.', array( 'payments' ), 'on', true ),
		'marketplace'      => array( 'Business', 'Trainer marketplace', 'Public trainer directory; members send coaching requests.', array( 'payments' ), 'off', true ),
		'gym_directory'    => array( 'Business', 'Gym directory', 'Directory of gyms. Admin uploads listings; gyms claim and pay yearly to manage theirs.', array( 'payments' ), 'on', true ),
		'classes'          => array( 'Business', 'Group classes and bookings', 'Timetable, capacity, waitlists, attendance.', array(), 'on', true ),
		'wearables'        => array( 'Platform', 'Wearable sync', 'Steps, sleep and resting heart rate from Apple Health, Health Connect, Garmin, Fitbit.', array(), 'on', true ),
		'planner'          => array( 'Training', 'Routine planner', 'Builds a personal workout and gym routine from the member\'s goal, equipment and injuries, and puts it on their calendar.', array(), 'on', true ),
		'offline'          => array( 'Platform', 'Offline mode', 'Log workouts, food, weigh-ins and habits with no signal; they sync when back online.', array(), 'on', true ),
	);
	$modules = array();
	foreach ( $m as $key => $d ) {
		$needs = $d[3];
		$any   = ! empty( $needs['any'] );
		unset( $needs['any'] );
		$modules[ $key ] = array(
			'key'         => $key,
			'area'        => $d[0],
			'name'        => $d[1],
			'description' => $d[2],
			'needs'       => array_values( $needs ),
			'needs_any'   => $any,
			'core'        => 'core' === $d[4],
			'default'     => 'off' !== $d[4],
			'built'       => $d[5],
		);
	}
	return $modules;
}

/** Raw admin switch values (ignores dependencies). */
function th_module_switches() {
	$saved = get_option( 'th_modules', array() );
	$out   = array();
	foreach ( th_modules() as $key => $mod ) {
		if ( $mod['core'] ) {
			$out[ $key ] = true;
		} elseif ( isset( $saved[ $key ] ) ) {
			$out[ $key ] = (bool) $saved[ $key ];
		} else {
			$out[ $key ] = $mod['default'];
		}
	}
	return $out;
}

/** Is a module on, taking parents into account. */
function th_module_enabled( $key, $switches = null ) {
	$mods = th_modules();
	if ( ! isset( $mods[ $key ] ) ) {
		return false;
	}
	$switches = $switches ? $switches : th_module_switches();
	if ( empty( $switches[ $key ] ) ) {
		return false;
	}
	$needs = $mods[ $key ]['needs'];
	if ( ! $needs ) {
		return true;
	}
	$ok = array_map(
		function ( $n ) use ( $switches ) {
			return th_module_enabled( $n, $switches );
		},
		$needs
	);
	return $mods[ $key ]['needs_any'] ? in_array( true, $ok, true ) : ! in_array( false, $ok, true );
}

/** Modules hidden by a trainer for their own clients. */
function th_trainer_hidden_modules( $trainer_id ) {
	$h = get_user_meta( $trainer_id, 'th_hidden_modules', true );
	return is_array( $h ) ? $h : array();
}

/**
 * Effective modules for a given user: admin switches, then the trainer layer
 * (a trainer can hide modules for their clients).
 */
function th_modules_for_user( $user_id ) {
	$switches = th_module_switches();
	$hidden   = array();
	foreach ( th_get_trainers_of( $user_id ) as $tid ) {
		$hidden = array_merge( $hidden, th_trainer_hidden_modules( $tid ) );
	}
	$hidden = array_merge( $hidden, th_premium_locked( $user_id ) ); // solo users without an active membership
	$out    = array();
	foreach ( th_modules() as $key => $mod ) {
		$on = th_module_enabled( $key, $switches );
		if ( $on && ! $mod['core'] && in_array( $key, $hidden, true ) ) {
			$on = false;
		}
		$out[ $key ] = $on;
	}
	return $out;
}

/** Modules the admin marked Premium for solo users (Admin > Billing). */
function th_premium_modules() {
	$p = get_option( 'th_premium_modules', null );
	return is_array( $p ) ? array_values( $p ) : array( 'planner' );
}
/** Premium modules a user cannot use: solo users whose membership is not active. */
function th_premium_locked( $user_id ) {
	if ( ! $user_id || 'solo' !== th_user_role( $user_id ) || 'active' === get_user_meta( $user_id, 'th_solo_status', true ) ) {
		return array();
	}
	$switches = th_module_switches();
	return array_values( array_filter( th_premium_modules(), function ( $k ) use ( $switches ) { return th_module_enabled( $k, $switches ); } ) );
}

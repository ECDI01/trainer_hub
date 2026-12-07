<?php
/**
 * wp-admin screens: Dashboard, Modules, Clients, Progress, Billing.
 */

defined( 'ABSPATH' ) || exit;

add_action( 'admin_menu', 'th_admin_menu' );

function th_admin_menu() {
	add_menu_page( 'Trainer Hub', 'Trainer Hub', 'read', 'trainer-hub', 'th_page_dashboard', 'dashicons-heart', 3 );
	add_submenu_page( 'trainer-hub', 'Dashboard', 'Dashboard', 'read', 'trainer-hub', 'th_page_dashboard' );
	add_submenu_page( 'trainer-hub', 'Modules', 'Modules', 'th_manage', 'trainer-hub-modules', 'th_page_modules' );
	if ( current_user_can( 'th_manage' ) || current_user_can( 'th_trainer' ) ) {
		add_submenu_page( 'trainer-hub', 'Clients', current_user_can( 'th_trainer' ) ? 'My clients' : 'Trainers & clients', 'read', 'trainer-hub-clients', 'th_page_clients' );
	}
	// Explicit "add new" entries: needed so trainers can open post-new.php for CPTs nested under a custom menu.
	add_submenu_page( 'trainer-hub', 'Build a workout', 'Build a workout', 'edit_th_workouts', 'post-new.php?post_type=th_workout' );
	add_submenu_page( 'trainer-hub', 'Add exercise', 'Add exercise', 'edit_th_exercises', 'post-new.php?post_type=th_exercise' );
	add_submenu_page( 'trainer-hub', 'Progress', 'Progress', 'read', 'trainer-hub-progress', 'th_page_progress' );
	if ( current_user_can( 'th_manage' ) || ( current_user_can( 'th_trainer' ) && th_module_enabled( 'payments' ) ) ) {
		add_submenu_page( 'trainer-hub', 'Billing', 'Billing', 'read', 'trainer-hub-billing', 'th_page_billing' );
	}
}

add_action(
	'admin_enqueue_scripts',
	function ( $hook ) {
		$screen = get_current_screen();
		if ( false === strpos( $hook, 'trainer-hub' ) && ( ! $screen || ! in_array( $screen->post_type, array( 'th_workout', 'th_exercise' ), true ) ) ) {
			return;
		}
		wp_enqueue_style( 'th-admin', TH_URL . 'assets/admin.css', array(), TH_VERSION );
		wp_enqueue_script( 'th-admin', TH_URL . 'assets/admin.js', array(), TH_VERSION, true );
	}
);

/** Keep clients and solo users out of the parts of wp-admin they do not need. */
add_action(
	'admin_menu',
	function () {
		if ( current_user_can( 'th_client' ) || current_user_can( 'th_solo' ) ) {
			remove_menu_page( 'index.php' );
		}
	},
	99
);
add_filter(
	'login_redirect',
	function ( $to, $req, $user ) {
		if ( $user instanceof WP_User && array_intersect( array( 'th_trainer', 'th_client', 'th_solo' ), (array) $user->roles ) ) {
			return admin_url( 'admin.php?page=trainer-hub' );
		}
		return $to;
	},
	10,
	3
);

function th_notice() {
	if ( empty( $_GET['th_msg'] ) ) { // phpcs:ignore
		return;
	}
	$type = ! empty( $_GET['th_err'] ) ? 'error' : 'success'; // phpcs:ignore
	printf( '<div class="notice notice-%s is-dismissible"><p>%s</p></div>', esc_attr( $type ), esc_html( wp_unslash( $_GET['th_msg'] ) ) ); // phpcs:ignore
}

function th_back( $page, $msg, $err = false, $extra = array() ) {
	wp_safe_redirect(
		add_query_arg(
			array_merge( array( 'page' => $page, 'th_msg' => rawurlencode( $msg ), 'th_err' => $err ? 1 : null ), $extra ),
			admin_url( 'admin.php' )
		)
	);
	exit;
}

function th_money( $n ) {
	return 'A$' . number_format( (float) $n, 2 );
}

/* ================= Dashboard ================= */

function th_page_dashboard() {
	$uid  = get_current_user_id();
	$role = th_user_role( $uid );
	echo '<div class="wrap th-wrap"><h1>Trainer Hub</h1>';
	th_notice();

	if ( 'admin' === $role ) {
		global $wpdb;
		$counts   = count_users();
		$roles    = $counts['avail_roles'];
		$sessions = (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM ' . th_table( 'sessions' ) . ' WHERE started_at >= %s', gmdate( 'Y-m-d', strtotime( '-30 days' ) ) ) );
		$mrr      = 0;
		foreach ( get_users( array( 'role' => 'th_trainer', 'fields' => 'ID' ) ) as $t ) {
			$mrr += th_trainer_billing( $t )['monthly_total'];
		}
		$on = count( array_filter( th_module_switches() ) );
		echo '<div class="th-cards">';
		th_card( 'Trainers', (int) ( $roles['th_trainer'] ?? 0 ) );
		th_card( 'Clients', (int) ( $roles['th_client'] ?? 0 ) );
		th_card( 'Solo users', (int) ( $roles['th_solo'] ?? 0 ) );
		th_card( 'Workouts logged (30 days)', $sessions );
		th_card( 'Trainer billing per month', th_money( $mrr ) );
		th_card( 'Modules on', $on . ' of ' . count( th_modules() ) );
		echo '</div>';

		echo '<div class="th-grid2"><div class="th-panel"><h2>Demo data</h2>';
		if ( get_option( 'th_demo_loaded' ) ) {
			echo '<p>Demo data is loaded. Open any demo account to see the app\'s data from their side:</p><ul class="th-list">';
			foreach ( th_demo_users() as $du ) {
				printf(
					'<li><strong>%s</strong> <span class="th-pill">%s</span> <a class="button button-small" href="%s">View as %s</a></li>',
					esc_html( $du->display_name ),
					esc_html( ucfirst( th_user_role( $du->ID ) ) ),
					esc_url( wp_nonce_url( admin_url( 'admin-post.php?action=th_switch_user&user=' . $du->ID ), 'th_switch_' . $du->ID ) ),
					esc_html( strtok( $du->display_name, ' ' ) )
				);
			}
			echo '</ul>';
		} else {
			echo '<p>Load a sample trainer, four clients and a solo user with 12 weeks of workouts and weigh-ins.</p>';
			printf( '<form method="post" action="%s">', esc_url( admin_url( 'admin-post.php' ) ) );
			wp_nonce_field( 'th_demo' );
			echo '<input type="hidden" name="action" value="th_demo_seed"><button class="button button-primary">Load demo data</button></form>';
		}
		echo '</div><div class="th-panel"><h2>App API</h2><p>The iOS and Android app talks to:</p>';
		printf( '<p><code>%s</code></p>', esc_html( rest_url( TH_NS ) ) );
		echo '<p>Try a public endpoint: ';
		printf( '<a href="%1$s" target="_blank">%1$s</a></p>', esc_url( rest_url( TH_NS . '/modules' ) ) );
		echo '<p class="description">Sign-in uses WordPress application passwords, issued by <code>POST /auth/token</code>.</p></div></div>';
	} elseif ( 'trainer' === $role ) {
		$b       = th_trainer_billing( $uid );
		$clients = th_get_clients_of( $uid );
		echo '<div class="th-cards">';
		th_card( 'Active clients', $b['active_clients'] );
		th_card( 'Your invite code', '<code class="th-code">' . esc_html( th_invite_code( $uid ) ) . '</code>', true );
		if ( th_module_enabled( 'payments' ) ) {
			th_card( 'This month', th_money( $b['monthly_total'] ) );
		}
		th_card( 'Workouts', count( get_posts( array( 'post_type' => 'th_workout', 'author' => $uid, 'numberposts' => -1, 'fields' => 'ids' ) ) ) );
		echo '</div>';
		echo '<div class="th-panel"><h2>Your clients</h2>';
		th_clients_table( $clients );
		echo '<p><a class="button" href="' . esc_url( admin_url( 'post-new.php?post_type=th_workout' ) ) . '">Build a workout</a> <a class="button" href="' . esc_url( admin_url( 'admin.php?page=trainer-hub-clients' ) ) . '">Add a client</a></p></div>';
	} else {
		th_user_home( $uid );
	}
	th_demo_banner();
	echo '</div>';
}

function th_card( $label, $value, $raw = false ) {
	printf( '<div class="th-card"><div class="th-card-value">%s</div><div class="th-card-label">%s</div></div>', $raw ? $value : esc_html( $value ), esc_html( $label ) ); // phpcs:ignore
}

function th_user_home( $uid ) {
	$mods     = th_modules_for_user( $uid );
	$trainers = th_get_trainers_of( $uid );
	echo '<div class="th-cards">';
	th_card( 'Your trainer', $trainers ? get_userdata( $trainers[0] )->display_name : 'None yet' );
	th_card( 'Workouts logged', count( th_sessions( $uid, 1000 ) ) );
	if ( $mods['weight_loss'] ) {
		$w = th_weight_summary( $uid );
		th_card( 'Trend weight', null === $w['trend_kg'] ? '—' : $w['trend_kg'] . ' kg' );
		th_card( 'Weekly change', null === $w['weekly_rate_kg'] ? '—' : sprintf( '%+.2f kg', $w['weekly_rate_kg'] ) );
	}
	echo '</div><div class="th-panel"><h2>Your workouts</h2>';
	$req = new WP_REST_Request( 'GET' );
	$ws  = th_rest_workouts( $req );
	if ( ! $ws ) {
		echo '<p>No workouts yet.</p>';
	}
	foreach ( $ws as $w ) {
		printf( '<h3>%s</h3><ol class="th-ex-list">', esc_html( $w['title'] ) );
		foreach ( $w['items'] as $it ) {
			printf(
				'<li>%s <span class="th-muted">%d × %s%s</span></li>',
				esc_html( $it['exercise_name'] ),
				(int) $it['sets'],
				esc_html( $it['reps'] ),
				null !== $it['weight_kg'] ? ' @ ' . esc_html( $it['weight_kg'] ) . ' kg' : ''
			);
		}
		echo '</ol>';
	}
	echo '<p class="description">In the mobile app, clients start these workouts and log each set. <a href="' . esc_url( admin_url( 'admin.php?page=trainer-hub-progress' ) ) . '">See your progress charts →</a></p></div>';
}

/* ================= Modules ================= */

function th_page_modules() {
	$switches = th_module_switches();
	$mods     = th_modules();
	echo '<div class="wrap th-wrap"><h1>Modules</h1>';
	th_notice();
	echo '<p>Four core modules are always on. Switch the rest on or off for the whole platform. A module is greyed out while a module it needs is off. Trainers can also hide modules for their own clients.</p>';
	printf( '<form method="post" action="%s" id="th-modules-form">', esc_url( admin_url( 'admin-post.php' ) ) );
	wp_nonce_field( 'th_modules' );
	echo '<input type="hidden" name="action" value="th_save_modules">';
	$area = '';
	foreach ( $mods as $key => $m ) {
		if ( $m['area'] !== $area ) {
			if ( $area ) {
				echo '</div>';
			}
			$area = $m['area'];
			printf( '<h2 class="th-area">%s</h2><div class="th-modules">', esc_html( $area ) );
		}
		$needs_names = array_map( function ( $n ) use ( $mods ) { return $mods[ $n ]['name']; }, $m['needs'] );
		$effective   = th_module_enabled( $key, $switches );
		printf(
			'<label class="th-module %s" data-key="%s" data-needs="%s" data-any="%d">
				<span class="th-switch"><input type="checkbox" name="modules[%s]" value="1" %s %s><span></span></span>
				<span class="th-module-body"><strong>%s</strong> %s %s
				<span class="th-module-desc">%s</span>%s</span>
			</label>',
			esc_attr( $effective ? 'is-on' : '' ),
			esc_attr( $key ),
			esc_attr( implode( ',', $m['needs'] ) ),
			$m['needs_any'] ? 1 : 0,
			esc_attr( $key ),
			checked( $switches[ $key ], true, false ),
			$m['core'] ? 'disabled' : '',
			esc_html( $m['name'] ),
			$m['core'] ? '<span class="th-pill th-pill-core">Core</span>' : '',
			$m['built'] ? '' : '<span class="th-pill th-pill-soon">Coming in a later build</span>',
			esc_html( $m['description'] ),
			$needs_names ? '<span class="th-needs">Needs ' . esc_html( implode( $m['needs_any'] ? ' or ' : ' and ', $needs_names ) ) . '</span>' : ''
		);
	}
	echo '</div><p class="submit"><button class="button button-primary button-hero">Save modules</button></p></form>';
	echo '<h2>Settings</h2>';
	$s = (array) get_option( 'th_settings', array() );
	printf( '<form method="post" action="%s">', esc_url( admin_url( 'admin-post.php' ) ) );
	wp_nonce_field( 'th_settings' );
	echo '<input type="hidden" name="action" value="th_save_settings"><table class="form-table">';
	printf( '<tr><th>App sign-ups</th><td><label><input type="checkbox" name="allow_registration" value="1" %s> Let people create accounts from the app</label></td></tr>', checked( ! empty( $s['allow_registration'] ), true, false ) );
	printf(
		'<tr><th>Default energy unit</th><td><select name="energy_unit"><option value="kj" %s>Kilojoules (kJ)</option><option value="kcal" %s>Calories (kcal)</option></select><p class="description">Users can switch between kJ and calories in the app.</p></td></tr>',
		selected( $s['energy_unit'] ?? 'kj', 'kj', false ),
		selected( $s['energy_unit'] ?? 'kj', 'kcal', false )
	);
	echo '</table><p><button class="button">Save settings</button></p></form></div>';
}

add_action(
	'admin_post_th_save_modules',
	function () {
		if ( ! current_user_can( 'th_manage' ) ) {
			wp_die( 'Not allowed.' );
		}
		check_admin_referer( 'th_modules' );
		$in  = (array) ( $_POST['modules'] ?? array() ); // phpcs:ignore
		$out = array();
		foreach ( th_modules() as $k => $m ) {
			$out[ $k ] = $m['core'] ? true : ! empty( $in[ $k ] );
		}
		update_option( 'th_modules', $out );
		th_back( 'trainer-hub-modules', 'Modules saved.' );
	}
);

add_action(
	'admin_post_th_save_settings',
	function () {
		if ( ! current_user_can( 'th_manage' ) ) {
			wp_die( 'Not allowed.' );
		}
		check_admin_referer( 'th_settings' );
		update_option(
			'th_settings',
			array(
				'allow_registration' => empty( $_POST['allow_registration'] ) ? 0 : 1,
				'energy_unit'        => ( $_POST['energy_unit'] ?? 'kj' ) === 'kcal' ? 'kcal' : 'kj',
			)
		);
		th_back( 'trainer-hub-modules', 'Settings saved.' );
	}
);

/* ================= Clients ================= */

function th_clients_table( $clients, $trainer_id = 0 ) {
	if ( ! $clients ) {
		echo '<p>No clients linked yet.</p>';
		return;
	}
	echo '<table class="widefat striped"><thead><tr><th>Client</th><th>Last workout</th><th>Trend weight</th><th>Weekly change</th><th></th></tr></thead><tbody>';
	foreach ( $clients as $cid ) {
		$c = th_client_summary( $cid );
		$w = th_module_enabled( 'weight_loss' ) ? th_weight_summary( $cid ) : null;
		printf(
			'<tr><td>%s <strong>%s</strong><br><span class="th-muted">%s</span></td><td>%s</td><td>%s</td><td>%s</td><td><a class="button button-small" href="%s">Progress</a> %s</td></tr>',
			get_avatar( $cid, 28 ),
			esc_html( $c['name'] ),
			esc_html( $c['email'] ),
			$c['last_workout'] ? esc_html( human_time_diff( strtotime( $c['last_workout'] ) ) . ' ago' ) : '—',
			$w && null !== $w['trend_kg'] ? esc_html( $w['trend_kg'] . ' kg' ) : '—',
			$w && null !== $w['weekly_rate_kg'] ? esc_html( sprintf( '%+.2f kg', $w['weekly_rate_kg'] ) ) : '—',
			esc_url( admin_url( 'admin.php?page=trainer-hub-progress&user_id=' . $cid ) ),
			$trainer_id ? sprintf(
				'<a class="button-link-delete" href="%s" onclick="return confirm(\'Remove this client? Their history is kept.\')">Remove</a>',
				esc_url( wp_nonce_url( admin_url( 'admin-post.php?action=th_unlink&trainer=' . $trainer_id . '&client=' . $cid ), 'th_unlink' ) )
			) : ''
		);
	}
	echo '</tbody></table>';
}

function th_page_clients() {
	$uid = get_current_user_id();
	echo '<div class="wrap th-wrap">';
	th_notice();
	if ( th_is_trainer( $uid ) ) {
		$b = th_trainer_billing( $uid );
		echo '<h1>My clients</h1><div class="th-grid2"><div class="th-panel">';
		printf( '<h2>Invite code</h2><p class="th-code-big">%s</p><p>Clients enter this code when they sign up in the app, and they are linked to you straight away.</p>', esc_html( th_invite_code( $uid ) ) );
		echo '</div><div class="th-panel"><h2>Add a client by email</h2>';
		printf( '<form method="post" action="%s">', esc_url( admin_url( 'admin-post.php' ) ) );
		wp_nonce_field( 'th_link' );
		echo '<input type="hidden" name="action" value="th_link"><p><input type="text" name="name" placeholder="Name" class="regular-text"></p><p><input type="email" name="email" placeholder="client@example.com" class="regular-text" required></p><p><button class="button button-primary">Add client</button></p>';
		if ( th_module_enabled( 'payments' ) ) {
			printf( '<p class="description">Your first %d clients are free, then %s per active client per month.</p>', (int) $b['free_clients'], esc_html( th_money( $b['price_per_client'] ) ) );
		}
		echo '</form></div></div><div class="th-panel"><h2>Clients</h2>';
		th_clients_table( th_get_clients_of( $uid ), $uid );
		echo '</div>';

		// Trainer layer of module toggles.
		$hidden = th_trainer_hidden_modules( $uid );
		echo '<div class="th-panel"><h2>Features your clients see</h2><p>Hide features your clients don\'t need, for example nutrition if you only coach strength. Only features the platform has switched on are listed.</p>';
		printf( '<form method="post" action="%s">', esc_url( admin_url( 'admin-post.php' ) ) );
		wp_nonce_field( 'th_hidden' );
		echo '<input type="hidden" name="action" value="th_hidden_modules"><div class="th-checkgrid">';
		foreach ( th_modules() as $k => $m ) {
			if ( $m['core'] || ! th_module_enabled( $k ) ) {
				continue;
			}
			printf( '<label><input type="checkbox" name="show[]" value="%s" %s> %s</label>', esc_attr( $k ), checked( ! in_array( $k, $hidden, true ), true, false ), esc_html( $m['name'] ) );
		}
		echo '</div><p><button class="button">Save</button></p></form></div>';
	} else {
		echo '<h1>Trainers &amp; clients</h1>';
		$trainers = get_users( array( 'role' => 'th_trainer' ) );
		$clients  = get_users( array( 'role__in' => array( 'th_client', 'th_solo' ) ) );
		echo '<div class="th-panel"><h2>Link a client to a trainer</h2>';
		if ( ! $trainers || ! $clients ) {
			echo '<p>Create users with the <strong>Trainer</strong> and <strong>Client</strong> roles under Users, or load the demo data from the Dashboard.</p>';
		} else {
			printf( '<form method="post" action="%s" class="th-inline">', esc_url( admin_url( 'admin-post.php' ) ) );
			wp_nonce_field( 'th_link' );
			echo '<input type="hidden" name="action" value="th_link"><select name="trainer">';
			foreach ( $trainers as $t ) {
				printf( '<option value="%d">%s</option>', (int) $t->ID, esc_html( $t->display_name ) );
			}
			echo '</select> → <select name="client">';
			foreach ( $clients as $c ) {
				printf( '<option value="%d">%s (%s)</option>', (int) $c->ID, esc_html( $c->display_name ), esc_html( th_user_role( $c->ID ) ) );
			}
			echo '</select> <button class="button button-primary">Link</button></form>';
		}
		echo '</div><div class="th-panel"><h2>All links</h2>';
		$links = th_all_links();
		if ( ! $links ) {
			echo '<p>No links yet.</p>';
		} else {
			echo '<table class="widefat striped"><thead><tr><th>Trainer</th><th>Client</th><th>Status</th><th>Since</th><th></th></tr></thead><tbody>';
			foreach ( $links as $l ) {
				$t = get_userdata( $l->trainer_id );
				$c = get_userdata( $l->client_id );
				if ( ! $t || ! $c ) {
					continue;
				}
				printf(
					'<tr><td>%s</td><td>%s</td><td><span class="th-pill th-status-%s">%s</span></td><td>%s</td><td>%s</td></tr>',
					esc_html( $t->display_name ),
					esc_html( $c->display_name ),
					esc_attr( $l->status ),
					esc_html( ucfirst( $l->status ) ),
					esc_html( wp_date( 'j M Y', strtotime( $l->created_at ) ) ),
					'active' === $l->status ? sprintf( '<a class="button-link-delete" href="%s">Unlink</a>', esc_url( wp_nonce_url( admin_url( 'admin-post.php?action=th_unlink&trainer=' . $l->trainer_id . '&client=' . $l->client_id ), 'th_unlink' ) ) ) : ''
				);
			}
			echo '</tbody></table>';
		}
		echo '</div>';
	}
	th_demo_banner();
	echo '</div>';
}

add_action(
	'admin_post_th_link',
	function () {
		check_admin_referer( 'th_link' );
		$uid = get_current_user_id();
		if ( th_is_trainer( $uid ) ) {
			$req = new WP_REST_Request( 'POST' );
			$req->set_param( 'email', wp_unslash( $_POST['email'] ?? '' ) ); // phpcs:ignore
			$req->set_param( 'name', wp_unslash( $_POST['name'] ?? '' ) ); // phpcs:ignore
			$res = th_rest_add_client( $req );
			if ( is_wp_error( $res ) ) {
				th_back( 'trainer-hub-clients', $res->get_error_message(), true );
			}
			th_back( 'trainer-hub-clients', 'Client added.' );
		}
		if ( ! current_user_can( 'th_manage' ) ) {
			wp_die( 'Not allowed.' );
		}
		$res = th_link( (int) ( $_POST['trainer'] ?? 0 ), (int) ( $_POST['client'] ?? 0 ) );
		th_back( 'trainer-hub-clients', is_wp_error( $res ) ? $res->get_error_message() : 'Linked.', is_wp_error( $res ) );
	}
);

add_action(
	'admin_post_th_unlink',
	function () {
		check_admin_referer( 'th_unlink' );
		$tid = (int) ( $_GET['trainer'] ?? 0 );
		if ( get_current_user_id() !== $tid && ! current_user_can( 'th_manage' ) ) {
			wp_die( 'Not allowed.' );
		}
		th_unlink( $tid, (int) ( $_GET['client'] ?? 0 ) );
		th_back( 'trainer-hub-clients', 'Client removed. Their history is kept.' );
	}
);

add_action(
	'admin_post_th_hidden_modules',
	function () {
		check_admin_referer( 'th_hidden' );
		if ( ! th_is_trainer() ) {
			wp_die( 'Not allowed.' );
		}
		$show   = array_map( 'sanitize_key', (array) ( $_POST['show'] ?? array() ) );
		$hidden = array();
		foreach ( th_modules() as $k => $m ) {
			if ( ! $m['core'] && th_module_enabled( $k ) && ! in_array( $k, $show, true ) ) {
				$hidden[] = $k;
			}
		}
		update_user_meta( get_current_user_id(), 'th_hidden_modules', $hidden );
		th_back( 'trainer-hub-clients', 'Saved. Your clients will see the change next time the app refreshes.' );
	}
);

/* ================= Progress ================= */

function th_page_progress() {
	$me      = get_current_user_id();
	$users   = array_values( array_unique( th_viewable_users( $me ) ) );
	$target  = isset( $_GET['user_id'] ) ? (int) $_GET['user_id'] : 0; // phpcs:ignore
	if ( ! $target ) {
		// Trainers/admins land on their first client, everyone else on themselves.
		$target = count( $users ) > 1 && ! th_sessions( $me, 1 ) ? $users[1] : $me;
	}
	if ( ! th_can_view_user( $me, $target ) ) {
		wp_die( 'You cannot view this user.' );
	}
	$logged = th_logged_exercises( $target );
	$ex     = isset( $_GET['exercise'] ) ? (int) $_GET['exercise'] : ( $logged ? $logged[0]['exercise_id'] : 0 ); // phpcs:ignore
	$metric = isset( $_GET['metric'] ) && in_array( $_GET['metric'], array( 'top_weight', 'e1rm', 'volume', 'reps' ), true ) ? sanitize_key( $_GET['metric'] ) : 'e1rm'; // phpcs:ignore
	$range  = isset( $_GET['range'] ) && in_array( $_GET['range'], array( '1m', '3m', '6m', '1y', 'all' ), true ) ? sanitize_key( $_GET['range'] ) : '3m'; // phpcs:ignore
	$mods   = th_modules_for_user( $target );
	$tuser  = get_userdata( $target );

	echo '<div class="wrap th-wrap"><h1>Progress' . ( $target !== $me ? ': ' . esc_html( $tuser->display_name ) : '' ) . '</h1>';
	th_notice();

	echo '<form method="get" class="th-filters"><input type="hidden" name="page" value="trainer-hub-progress">';
	if ( count( $users ) > 1 ) {
		echo '<label>Person <select name="user_id" onchange="this.form.exercise.value=\'\';this.form.submit()">';
		foreach ( $users as $u ) {
			$ud = get_userdata( $u );
			if ( $ud ) {
				printf( '<option value="%d" %s>%s%s</option>', (int) $u, selected( $u, $target, false ), esc_html( $ud->display_name ), $u === $me ? ' (me)' : '' );
			}
		}
		echo '</select></label>';
	}
	echo '<label>Exercise <select name="exercise">';
	if ( ! $logged ) {
		echo '<option value="">No workouts logged yet</option>';
	}
	foreach ( $logged as $l ) {
		printf( '<option value="%d" %s>%s (%d sets)</option>', (int) $l['exercise_id'], selected( $l['exercise_id'], $ex, false ), esc_html( $l['name'] ), (int) $l['sets'] );
	}
	echo '</select></label><label>Show <select name="metric">';
	foreach ( array( 'e1rm' => 'Estimated 1RM', 'top_weight' => 'Top weight', 'volume' => 'Volume (kg)', 'reps' => 'Total reps' ) as $k => $label ) {
		printf( '<option value="%s" %s>%s</option>', esc_attr( $k ), selected( $metric, $k, false ), esc_html( $label ) );
	}
	echo '</select></label><label>Range <select name="range">';
	foreach ( array( '1m' => '1 month', '3m' => '3 months', '6m' => '6 months', '1y' => '1 year', 'all' => 'All time' ) as $k => $label ) {
		printf( '<option value="%s" %s>%s</option>', esc_attr( $k ), selected( $range, $k, false ), esc_html( $label ) );
	}
	echo '</select></label><button class="button">Update</button></form>';

	echo '<div class="th-panel">';
	if ( $ex ) {
		$series = th_exercise_series( $target, $ex, $range );
		$best   = $series['best'];
		printf( '<h2>%s</h2>', esc_html( $series['name'] ) );
		echo '<div class="th-cards th-cards-sm">';
		th_card( 'Best estimated 1RM', $best['e1rm'] . ' kg' );
		th_card( 'Heaviest set', $best['top_weight'] . ' kg' );
		th_card( 'Most reps in a set', $best['most_reps'] );
		th_card( 'Workout days in range', count( $series['points'] ) );
		echo '</div>';
		$unit   = in_array( $metric, array( 'reps' ), true ) ? '' : ' kg';
		$points = array_map( function ( $p ) use ( $metric ) { return array( 'x' => $p['date'], 'y' => $p[ $metric ] ); }, $series['points'] );
		echo th_svg_chart( array( array( 'label' => $metric, 'color' => '#2271b1', 'points' => $points, 'dots' => true ) ), array( 'unit' => $unit ) ); // phpcs:ignore
	} else {
		echo '<p>No workouts logged yet. Sets logged in the app show up here as a chart for every exercise.</p>';
	}
	echo '</div>';

	if ( $mods['weight_loss'] ) {
		$w = th_weight_summary( $target, $range );
		echo '<div class="th-panel"><h2>Weight</h2><div class="th-cards th-cards-sm">';
		th_card( 'Trend weight', null === $w['trend_kg'] ? '—' : $w['trend_kg'] . ' kg' );
		th_card( 'Change since start', null === $w['change_kg'] ? '—' : sprintf( '%+.1f kg', $w['change_kg'] ) );
		th_card( 'Weekly rate (4 wks)', null === $w['weekly_rate_kg'] ? '—' : sprintf( '%+.2f kg', $w['weekly_rate_kg'] ) );
		th_card( 'Goal', null === $w['goal_weight_kg'] ? 'Not set' : $w['goal_weight_kg'] . ' kg' . ( $w['projected_goal_date'] ? ' by ' . wp_date( 'j M', strtotime( $w['projected_goal_date'] ) ) : '' ) );
		echo '</div>';
		$raw   = array_map( function ( $e ) { return array( 'x' => $e['date'], 'y' => $e['weight_kg'] ); }, $w['entries'] );
		$trend = array_map( function ( $e ) { return array( 'x' => $e['date'], 'y' => $e['trend_kg'] ); }, $w['entries'] );
		echo th_svg_chart( // phpcs:ignore
			array(
				array( 'label' => 'Scale weight', 'color' => '#a7aaad', 'points' => $raw, 'dots' => true, 'dash' => true ),
				array( 'label' => 'Trend', 'color' => '#00a32a', 'points' => $trend ),
			),
			array( 'unit' => ' kg', 'goal' => $w['goal_weight_kg'] )
		);
		if ( $target === $me ) {
			echo '<div class="th-grid2"><div>';
			printf( '<h3>Add a weigh-in</h3><form method="post" action="%s" class="th-inline">', esc_url( admin_url( 'admin-post.php' ) ) );
			wp_nonce_field( 'th_weighin' );
			printf( '<input type="hidden" name="action" value="th_weighin"><input type="date" name="date" value="%s"> <input type="number" step="0.1" name="weight_kg" placeholder="kg" class="small-text" required> <button class="button">Add</button></form>', esc_attr( current_time( 'Y-m-d' ) ) );
			echo '</div><div>';
			printf( '<h3>Goal</h3><form method="post" action="%s" class="th-inline">', esc_url( admin_url( 'admin-post.php' ) ) );
			wp_nonce_field( 'th_goal' );
			printf(
				'<input type="hidden" name="action" value="th_goal"><input type="number" step="0.1" name="goal_weight_kg" value="%s" placeholder="kg" class="small-text"> by <input type="date" name="goal_date" value="%s"> <button class="button">Save</button></form>',
				esc_attr( (string) $w['goal_weight_kg'] ),
				esc_attr( (string) $w['goal_date'] )
			);
			echo '</div></div>';
		}
		echo '</div>';
	}

	$bests = th_personal_bests( $target );
	echo '<div class="th-grid2"><div class="th-panel"><h2>Personal bests</h2>';
	if ( $bests ) {
		echo '<table class="widefat striped"><thead><tr><th>Exercise</th><th>Heaviest</th><th>Est. 1RM</th><th>Date</th></tr></thead><tbody>';
		foreach ( $bests as $b ) {
			printf( '<tr><td><a href="%s">%s</a></td><td>%s kg</td><td>%s kg</td><td>%s</td></tr>', esc_url( add_query_arg( array( 'page' => 'trainer-hub-progress', 'user_id' => $target, 'exercise' => $b['exercise_id'], 'range' => $range ), admin_url( 'admin.php' ) ) ), esc_html( $b['name'] ), esc_html( $b['top_weight'] ), esc_html( $b['e1rm'] ), esc_html( $b['e1rm_date'] ? wp_date( 'j M Y', strtotime( $b['e1rm_date'] ) ) : '' ) );
		}
		echo '</tbody></table>';
	} else {
		echo '<p>None yet.</p>';
	}
	echo '</div><div class="th-panel"><h2>Recent workouts</h2>';
	$hist = th_sessions( $target, 10 );
	if ( $hist ) {
		echo '<table class="widefat striped"><thead><tr><th>Date</th><th>Workout</th><th>Sets</th><th>Volume</th></tr></thead><tbody>';
		foreach ( $hist as $h ) {
			printf( '<tr><td>%s</td><td>%s</td><td>%d</td><td>%s kg</td></tr>', esc_html( wp_date( 'D j M', strtotime( $h['started_at'] ) ) ), esc_html( $h['workout'] ), (int) $h['set_count'], esc_html( number_format( $h['volume_kg'] ) ) );
		}
		echo '</tbody></table>';
	} else {
		echo '<p>None yet.</p>';
	}
	echo '</div></div>';
	th_demo_banner();
	echo '</div>';
}

add_action(
	'admin_post_th_weighin',
	function () {
		check_admin_referer( 'th_weighin' );
		$res = th_add_weighin( get_current_user_id(), wp_unslash( $_POST ) ); // phpcs:ignore
		th_back( 'trainer-hub-progress', is_wp_error( $res ) ? $res->get_error_message() : 'Weigh-in saved.', is_wp_error( $res ) );
	}
);

add_action(
	'admin_post_th_goal',
	function () {
		check_admin_referer( 'th_goal' );
		$uid = get_current_user_id();
		$g   = sanitize_text_field( wp_unslash( $_POST['goal_weight_kg'] ?? '' ) );
		$d   = sanitize_text_field( wp_unslash( $_POST['goal_date'] ?? '' ) );
		update_user_meta( $uid, 'th_goal_weight', '' === $g ? '' : (float) $g );
		update_user_meta( $uid, 'th_goal_date', $d ? gmdate( 'Y-m-d', strtotime( $d ) ) : '' );
		th_back( 'trainer-hub-progress', 'Goal saved.' );
	}
);

/* ================= Billing ================= */

function th_page_billing() {
	$uid = get_current_user_id();
	$s   = th_billing_settings();
	echo '<div class="wrap th-wrap"><h1>Billing</h1>';
	th_notice();
	if ( isset( $_GET['th_billing'] ) ) { // phpcs:ignore
		echo '<div class="notice notice-success"><p>' . ( 'stub_success' === $_GET['th_billing'] ? 'Subscription started in demo mode (no Stripe keys are set, so no card was charged).' : 'Thanks, your subscription is active.' ) . '</p></div>'; // phpcs:ignore
	}
	$mode_label = array( 'stub' => 'Demo mode: no Stripe keys yet', 'test' => 'Stripe test mode', 'live' => 'Stripe live mode' )[ th_stripe_mode() ];
	printf( '<p><span class="th-pill th-mode-%s">%s</span></p>', esc_attr( th_stripe_mode() ), esc_html( $mode_label ) );

	if ( th_is_trainer( $uid ) ) {
		$b = th_trainer_billing( $uid );
		echo '<div class="th-cards">';
		th_card( 'Active clients', $b['active_clients'] );
		th_card( 'Free clients', $b['free_clients'] );
		th_card( 'Billable clients', $b['billable_clients'] );
		th_card( 'Monthly total', th_money( $b['monthly_total'] ) );
		echo '</div><div class="th-panel">';
		printf( '<p>You pay %s per active client per month after your first %d. Removing a client lowers next month\'s bill automatically.</p>', esc_html( th_money( $b['price_per_client'] ) ), (int) $b['free_clients'] );
		printf( '<p>Subscription status: <strong>%s</strong></p>', esc_html( ucfirst( str_replace( '_', ' ', $b['status'] ) ) ) );
		printf( '<form method="post" action="%s">', esc_url( admin_url( 'admin-post.php' ) ) );
		wp_nonce_field( 'th_billing' );
		if ( 'active' === $b['status'] ) {
			echo '<input type="hidden" name="action" value="th_portal"><button class="button">Manage card and invoices</button>';
		} else {
			echo '<input type="hidden" name="action" value="th_checkout"><button class="button button-primary">Start subscription</button>';
		}
		echo '</form></div>';
	}

	if ( current_user_can( 'th_manage' ) ) {
		echo '<h2>Pricing and Stripe settings</h2>';
		printf( '<form method="post" action="%s">', esc_url( admin_url( 'admin-post.php' ) ) );
		wp_nonce_field( 'th_billing_settings' );
		echo '<input type="hidden" name="action" value="th_billing_settings"><table class="form-table">';
		$row = function ( $key, $label, $type = 'text', $help = '' ) use ( $s ) {
			printf(
				'<tr><th><label for="%1$s">%2$s</label></th><td><input type="%3$s" id="%1$s" name="%1$s" value="%4$s" class="regular-text" %6$s>%5$s</td></tr>',
				esc_attr( $key ),
				esc_html( $label ),
				esc_attr( $type ),
				esc_attr( $s[ $key ] ),
				$help ? '<p class="description">' . wp_kses_post( $help ) . '</p>' : '',
				'number' === $type ? 'step="0.01" min="0"' : ''
			);
		};
		$row( 'free_clients', 'Free clients per trainer', 'number' );
		$row( 'price_per_client', 'Price per extra active client (A$/month)', 'number', 'Must match the Stripe Price below.' );
		$row( 'solo_annual_price', 'Solo user price (A$/year)', 'number', 'Charged through Apple and Google in-app purchase (RevenueCat). Shown in the app only.' );
		$row( 'stripe_publishable', 'Stripe publishable key', 'text', 'Starts with <code>pk_test_</code> or <code>pk_live_</code>.' );
		$row( 'stripe_secret', 'Stripe secret key', 'password', 'Starts with <code>sk_test_</code> for testing. Leave empty to stay in demo mode.' );
		$row( 'stripe_price_id', 'Stripe Price ID', 'text', 'A recurring monthly Price in AUD with per-unit pricing, e.g. <code>price_123</code>.' );
		$row( 'stripe_webhook', 'Stripe webhook signing secret', 'password', 'Point a Stripe webhook at <code>' . esc_html( rest_url( TH_NS . '/billing/stripe-webhook' ) ) . '</code> for <code>checkout.session.completed</code>, <code>customer.subscription.updated</code> and <code>customer.subscription.deleted</code>.' );
		echo '</table><p><button class="button button-primary">Save billing settings</button></p></form>';

		echo '<h2>Trainer subscriptions</h2><table class="widefat striped"><thead><tr><th>Trainer</th><th>Active clients</th><th>Billable</th><th>Monthly</th><th>Status</th></tr></thead><tbody>';
		$any = false;
		foreach ( get_users( array( 'role' => 'th_trainer' ) ) as $t ) {
			$any = true;
			$b   = th_trainer_billing( $t->ID );
			printf( '<tr><td>%s</td><td>%d</td><td>%d</td><td>%s</td><td>%s</td></tr>', esc_html( $t->display_name ), (int) $b['active_clients'], (int) $b['billable_clients'], esc_html( th_money( $b['monthly_total'] ) ), esc_html( ucfirst( $b['status'] ) ) );
		}
		if ( ! $any ) {
			echo '<tr><td colspan="5">No trainers yet.</td></tr>';
		}
		echo '</tbody></table>';
	}
	th_demo_banner();
	echo '</div>';
}

add_action(
	'admin_post_th_billing_settings',
	function () {
		if ( ! current_user_can( 'th_manage' ) ) {
			wp_die( 'Not allowed.' );
		}
		check_admin_referer( 'th_billing_settings' );
		$old = th_billing_settings();
		$in  = wp_unslash( $_POST ); // phpcs:ignore
		update_option(
			'th_billing',
			array(
				'currency'           => 'aud',
				'free_clients'       => max( 0, (int) $in['free_clients'] ),
				'price_per_client'   => max( 0, round( (float) $in['price_per_client'], 2 ) ),
				'solo_annual_price'  => max( 0, round( (float) $in['solo_annual_price'], 2 ) ),
				'stripe_publishable' => sanitize_text_field( $in['stripe_publishable'] ),
				'stripe_secret'      => sanitize_text_field( $in['stripe_secret'] ),
				'stripe_price_id'    => sanitize_text_field( $in['stripe_price_id'] ),
				'stripe_webhook'     => sanitize_text_field( $in['stripe_webhook'] ),
			) + $old
		);
		th_back( 'trainer-hub-billing', 'Billing settings saved.' );
	}
);

add_action(
	'admin_post_th_checkout',
	function () {
		check_admin_referer( 'th_billing' );
		if ( ! th_is_trainer() ) {
			wp_die( 'Not allowed.' );
		}
		$back = admin_url( 'admin.php?page=trainer-hub-billing' );
		$res  = th_billing_checkout( get_current_user_id(), $back, $back );
		if ( is_wp_error( $res ) ) {
			th_back( 'trainer-hub-billing', $res->get_error_message(), true );
		}
		wp_redirect( $res['url'] ); // phpcs:ignore -- Stripe Checkout is off-site.
		exit;
	}
);

add_action(
	'admin_post_th_portal',
	function () {
		check_admin_referer( 'th_billing' );
		if ( ! th_is_trainer() ) {
			wp_die( 'Not allowed.' );
		}
		$back = admin_url( 'admin.php?page=trainer-hub-billing' );
		$res  = th_billing_portal( get_current_user_id(), $back );
		if ( is_wp_error( $res ) ) {
			th_back( 'trainer-hub-billing', $res->get_error_message(), true );
		}
		if ( 'stub' === $res['mode'] ) {
			th_back( 'trainer-hub-billing', 'In demo mode there is no Stripe portal. Add Stripe keys to manage real cards and invoices.' );
		}
		wp_redirect( $res['url'] ); // phpcs:ignore
		exit;
	}
);

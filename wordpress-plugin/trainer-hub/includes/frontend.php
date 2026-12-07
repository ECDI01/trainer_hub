<?php
/**
 * Front-end app at /hub/ (or /?th_app=1 without pretty permalinks).
 * One web app for every role: admin moderation and settings, trainer tools,
 * and the client/solo views. It runs on the REST API with the WordPress login cookie.
 */

defined( 'ABSPATH' ) || exit;

function th_app_url() {
	return get_option( 'permalink_structure' ) ? home_url( '/hub/' ) : add_query_arg( 'th_app', '1', home_url( '/' ) );
}

function th_app_rewrite() {
	add_rewrite_rule( '^hub/?$', 'index.php?th_app=1', 'top' );
}
add_action( 'init', 'th_app_rewrite' );
add_filter(
	'query_vars',
	function ( $v ) {
		$v[] = 'th_app';
		return $v;
	}
);

add_action(
	'template_redirect',
	function () {
		if ( ! get_query_var( 'th_app' ) ) {
			return;
		}
		if ( ! is_user_logged_in() ) {
			wp_safe_redirect( wp_login_url( th_app_url() ) );
			exit;
		}
		nocache_headers();
		th_render_app();
		exit;
	}
);

function th_render_app() {
	$b   = th_billing_settings();
	$cfg = array(
		'root'       => esc_url_raw( rest_url( TH_NS ) ),
		'nonce'      => wp_create_nonce( 'wp_rest' ),
		'logout'     => wp_logout_url( th_app_url() ),
		'solo_price' => (float) $b['solo_annual_price'],
	);
	$v = TH_VERSION;
	?><!DOCTYPE html>
<html <?php language_attributes(); ?>>
<head>
<meta charset="<?php bloginfo( 'charset' ); ?>">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title><?php echo esc_html( get_bloginfo( 'name' ) ); ?> · Trainer Hub</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="<?php echo esc_url( TH_URL . 'assets/app/app.css?ver=' . $v ); ?>">
</head>
<body>
<div id="app"><div class="content"><p>Loading…</p></div></div>
<script>window.TH_CONFIG = <?php echo wp_json_encode( $cfg ); ?>;</script>
<script src="<?php echo esc_url( TH_URL . 'assets/app/core.js?ver=' . $v ); ?>"></script>
<script src="<?php echo esc_url( TH_URL . 'assets/app/ui.js?ver=' . $v ); ?>"></script>
<script src="<?php echo esc_url( TH_URL . 'assets/app/features1.js?ver=' . $v ); ?>"></script>
<script src="<?php echo esc_url( TH_URL . 'assets/app/features2.js?ver=' . $v ); ?>"></script>
<script src="<?php echo esc_url( TH_URL . 'assets/app/features3.js?ver=' . $v ); ?>"></script>
<script src="<?php echo esc_url( TH_URL . 'assets/app/features4.js?ver=' . $v ); ?>"></script>
<script src="<?php echo esc_url( TH_URL . 'assets/app/features5.js?ver=' . $v ); ?>"></script>
<script src="<?php echo esc_url( TH_URL . 'assets/app/features6.js?ver=' . $v ); ?>"></script>
<script src="<?php echo esc_url( TH_URL . 'assets/app/features7.js?ver=' . $v ); ?>"></script>
<script src="<?php echo esc_url( TH_URL . 'assets/app/features8.js?ver=' . $v ); ?>"></script>
<script>TH.boot();</script>
</body>
</html>
	<?php
}

/** Members (and the admin) land in the front-end app after signing in. */
add_filter(
	'login_redirect',
	function ( $to, $requested, $user ) {
		if ( $user instanceof WP_User && ( array_intersect( array( 'th_trainer', 'th_client', 'th_solo' ), (array) $user->roles ) || ( user_can( $user, 'th_manage' ) && ( ! $requested || admin_url() === $requested ) ) ) ) {
			return th_app_url();
		}
		return $to;
	},
	20,
	3
);

/** Members never need wp-admin: send them to the app. */
add_action(
	'admin_init',
	function () {
		if ( wp_doing_ajax() || current_user_can( 'th_manage' ) || current_user_can( 'th_trainer' ) ) {
			return;
		}
		$u = wp_get_current_user();
		if ( array_intersect( array( 'th_client', 'th_solo' ), (array) $u->roles ) && ! isset( $_GET['action'] ) ) { // phpcs:ignore
			wp_safe_redirect( th_app_url() );
			exit;
		}
	}
);

/** Link to the app from the admin bar. */
add_action(
	'admin_bar_menu',
	function ( $bar ) {
		if ( is_user_logged_in() ) {
			$bar->add_node( array( 'id' => 'th-app', 'title' => 'Open Trainer Hub app', 'href' => th_app_url() ) );
		}
	},
	80
);

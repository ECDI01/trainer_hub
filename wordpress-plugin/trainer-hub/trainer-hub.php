<?php
/**
 * Plugin Name:       Trainer Hub
 * Description:       Backend for the personal trainer app: roles and trainer–client links, toggleable modules, workout builder, exercise library, progress tracking, weigh-ins, Stripe billing and a REST API for the iOS/Android app.
 * Version:           0.12.1
 * Requires at least: 6.4
 * Requires PHP:      7.4
 * Author:            Casey
 * License:           GPL-2.0-or-later
 * Text Domain:       trainer-hub
 */

defined( 'ABSPATH' ) || exit;

define( 'TH_VERSION', '0.12.1' );
define( 'TH_FILE', __FILE__ );
define( 'TH_DIR', plugin_dir_path( __FILE__ ) );
define( 'TH_URL', plugin_dir_url( __FILE__ ) );

require_once TH_DIR . 'includes/modules.php';
require_once TH_DIR . 'includes/install.php';
require_once TH_DIR . 'includes/post-types.php';
require_once TH_DIR . 'includes/links.php';
require_once TH_DIR . 'includes/progress.php';
require_once TH_DIR . 'includes/billing.php';
require_once TH_DIR . 'includes/rest.php';
require_once TH_DIR . 'includes/rest-admin.php';
require_once TH_DIR . 'includes/frontend.php';
require_once TH_DIR . 'includes/charts.php';
require_once TH_DIR . 'includes/admin.php';
require_once TH_DIR . 'includes/features1.php';
require_once TH_DIR . 'includes/features2.php';
require_once TH_DIR . 'includes/features3.php';
require_once TH_DIR . 'includes/features4.php';
require_once TH_DIR . 'includes/features5.php';
require_once TH_DIR . 'includes/features6.php';
require_once TH_DIR . 'includes/features7.php';
require_once TH_DIR . 'includes/features8.php';
require_once TH_DIR . 'includes/demo.php';

register_activation_hook( __FILE__, 'th_activate' );

add_action( 'init', function () {
	if ( get_option( 'th_db_version' ) !== TH_VERSION ) {
		th_activate();
	}
}, 20 );

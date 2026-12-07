<?php
/**
 * Batch 8: the admin's "App to-do" list (what has to happen next to ship the apps).
 * The suggested list lives in the front-end (features8.js); the site stores the admin's copy once they change it.
 *
 * @package TrainerHub
 */

defined( 'ABSPATH' ) || exit;

const TH_TODO_PHASES = array( 'try', 'screens', 'testsite', 'backend', 'paid', 'after' );

add_action( 'rest_api_init', 'th_register_todo_routes' );

function th_register_todo_routes() {
	$admin = function () {
		return current_user_can( 'th_manage' ) ? true : th_err( 'th_forbidden', 'Admins only.', 403 );
	};
	register_rest_route(
		TH_NS,
		'/admin/app-todo',
		array(
			array( 'methods' => 'GET', 'callback' => 'th_rest_app_todo', 'permission_callback' => $admin ),
			array( 'methods' => 'PUT', 'callback' => 'th_rest_save_app_todo', 'permission_callback' => $admin ),
		)
	);
}

function th_rest_app_todo() {
	$items = get_option( 'th_app_todo', null );
	return array( 'items' => is_array( $items ) ? $items : null );
}

function th_rest_save_app_todo( WP_REST_Request $q ) {
	$out = array();
	foreach ( array_slice( (array) $q['items'], 0, 200 ) as $x ) {
		$x     = (array) $x;
		$id    = substr( sanitize_key( (string) ( $x['id'] ?? '' ) ), 0, 20 );
		$title = mb_substr( sanitize_text_field( (string) ( $x['title'] ?? '' ) ), 0, 140 );
		if ( '' === $id || '' === $title ) {
			continue;
		}
		$out[] = array(
			'id'     => $id,
			'phase'  => in_array( $x['phase'] ?? '', TH_TODO_PHASES, true ) ? $x['phase'] : 'after',
			'who'    => 'you' === ( $x['who'] ?? '' ) ? 'you' : 'dev',
			'title'  => $title,
			'detail' => mb_substr( sanitize_text_field( (string) ( $x['detail'] ?? '' ) ), 0, 600 ),
			'done'   => ! empty( $x['done'] ),
		);
	}
	update_option( 'th_app_todo', $out, false );
	return array( 'items' => $out );
}

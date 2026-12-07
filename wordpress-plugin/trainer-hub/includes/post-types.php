<?php
/**
 * Exercise library and workout builder (custom post types + editor meta boxes).
 */

defined( 'ABSPATH' ) || exit;

add_action( 'init', 'th_register_post_types' );

function th_register_post_types() {
	if ( post_type_exists( 'th_exercise' ) ) {
		return;
	}
	register_post_type(
		'th_exercise',
		array(
			'labels'          => array(
				'name'          => 'Exercises',
				'singular_name' => 'Exercise',
				'add_new_item'  => 'Add exercise',
				'edit_item'     => 'Edit exercise',
				'all_items'     => 'Exercise library',
				'menu_name'     => 'Exercises',
			),
			'public'          => false,
			'show_ui'         => true,
			'show_in_menu'    => 'trainer-hub',
			'supports'        => array( 'title', 'editor', 'thumbnail', 'author' ),
			'capability_type' => array( 'th_exercise', 'th_exercises' ),
			'map_meta_cap'    => true,
		)
	);
	register_post_type(
		'th_workout',
		array(
			'labels'          => array(
				'name'          => 'Workouts',
				'singular_name' => 'Workout',
				'add_new_item'  => 'Build a workout',
				'edit_item'     => 'Edit workout',
				'all_items'     => 'Workouts',
				'menu_name'     => 'Workouts',
			),
			'public'          => false,
			'show_ui'         => true,
			'show_in_menu'    => 'trainer-hub',
			'supports'        => array( 'title', 'editor', 'author' ),
			'capability_type' => array( 'th_workout', 'th_workouts' ),
			'map_meta_cap'    => true,
		)
	);
}

/** Trainers only see their own workouts in the list. */
add_action(
	'pre_get_posts',
	function ( $q ) {
		if ( is_admin() && $q->is_main_query() && 'th_workout' === $q->get( 'post_type' ) && ! current_user_can( 'th_manage' ) ) {
			$q->set( 'author', get_current_user_id() );
		}
	}
);

/* ---------- Data helpers ---------- */

function th_exercise_data( $post ) {
	$post = get_post( $post );
	if ( ! $post || 'th_exercise' !== $post->post_type ) {
		return null;
	}
	return array(
		'id'           => $post->ID,
		'name'         => $post->post_title,
		'instructions' => wp_strip_all_tags( $post->post_content ),
		'muscle_group' => (string) get_post_meta( $post->ID, 'th_muscle_group', true ),
		'equipment'    => (string) get_post_meta( $post->ID, 'th_equipment', true ),
		'category'     => (string) get_post_meta( $post->ID, 'th_category', true ),
		'video_url'    => (string) get_post_meta( $post->ID, 'th_video_url', true ),
		'image'        => get_the_post_thumbnail_url( $post->ID, 'medium' ) ?: null,
		'created_by'   => (int) $post->post_author,
	);
}

function th_workout_items( $workout_id ) {
	$items = get_post_meta( $workout_id, 'th_items', true );
	return is_array( $items ) ? $items : array();
}

function th_workout_assigned( $workout_id ) {
	$a = get_post_meta( $workout_id, 'th_assigned', true );
	return is_array( $a ) ? array_map( 'intval', $a ) : array();
}

function th_sanitize_items( $raw ) {
	$items = array();
	foreach ( (array) $raw as $row ) {
		$ex = isset( $row['exercise_id'] ) ? (int) $row['exercise_id'] : 0;
		if ( ! $ex || 'th_exercise' !== get_post_type( $ex ) ) {
			continue;
		}
		$items[] = array(
			'exercise_id' => $ex,
			'sets'        => max( 1, min( 20, (int) ( $row['sets'] ?? 3 ) ) ),
			'reps'        => sanitize_text_field( $row['reps'] ?? '10' ),
			'weight_kg'   => isset( $row['weight_kg'] ) && '' !== $row['weight_kg'] ? round( (float) $row['weight_kg'], 2 ) : null,
			'rest_sec'    => max( 0, (int) ( $row['rest_sec'] ?? 90 ) ),
			'superset'    => sanitize_text_field( $row['superset'] ?? '' ),
			'notes'       => sanitize_text_field( $row['notes'] ?? '' ),
		);
	}
	return $items;
}

function th_workout_data( $post ) {
	$post = get_post( $post );
	if ( ! $post || 'th_workout' !== $post->post_type ) {
		return null;
	}
	$items = array();
	foreach ( th_workout_items( $post->ID ) as $it ) {
		$it['exercise_name'] = get_the_title( $it['exercise_id'] );
		$items[]             = $it;
	}
	return array(
		'id'          => $post->ID,
		'title'       => $post->post_title,
		'notes'       => wp_strip_all_tags( $post->post_content ),
		'trainer_id'  => (int) $post->post_author,
		'is_template' => (bool) get_post_meta( $post->ID, 'th_is_template', true ),
		'assigned_to' => th_workout_assigned( $post->ID ),
		'items'       => $items,
		'updated_at'  => mysql_to_rfc3339( $post->post_modified_gmt ),
	);
}

/* ---------- Meta boxes ---------- */

add_action(
	'add_meta_boxes',
	function () {
		add_meta_box( 'th_exercise_details', 'Exercise details', 'th_exercise_metabox', 'th_exercise', 'normal', 'high' );
		add_meta_box( 'th_workout_builder', 'Exercises in this workout', 'th_workout_metabox', 'th_workout', 'normal', 'high' );
		add_meta_box( 'th_workout_assign', 'Assign to clients', 'th_workout_assign_metabox', 'th_workout', 'side' );
	}
);

function th_exercise_metabox( $post ) {
	wp_nonce_field( 'th_save_exercise', 'th_exercise_nonce' );
	$fields = array(
		'th_muscle_group' => 'Muscle group',
		'th_equipment'    => 'Equipment',
		'th_category'     => 'Category',
		'th_video_url'    => 'Demo video URL',
	);
	echo '<table class="form-table">';
	foreach ( $fields as $k => $label ) {
		printf(
			'<tr><th><label for="%1$s">%2$s</label></th><td><input type="%4$s" class="regular-text" id="%1$s" name="%1$s" value="%3$s"></td></tr>',
			esc_attr( $k ),
			esc_html( $label ),
			esc_attr( get_post_meta( $post->ID, $k, true ) ),
			'th_video_url' === $k ? 'url' : 'text'
		);
	}
	echo '</table><p class="description">Use the main editor above for coaching cues and instructions.</p>';
}

add_action(
	'save_post_th_exercise',
	function ( $post_id ) {
		if ( ! isset( $_POST['th_exercise_nonce'] ) || ! wp_verify_nonce( sanitize_key( $_POST['th_exercise_nonce'] ), 'th_save_exercise' ) ) {
			return;
		}
		if ( ! current_user_can( 'edit_post', $post_id ) ) {
			return;
		}
		foreach ( array( 'th_muscle_group', 'th_equipment', 'th_category' ) as $k ) {
			update_post_meta( $post_id, $k, sanitize_text_field( wp_unslash( $_POST[ $k ] ?? '' ) ) );
		}
		update_post_meta( $post_id, 'th_video_url', esc_url_raw( wp_unslash( $_POST['th_video_url'] ?? '' ) ) );
	}
);

function th_workout_metabox( $post ) {
	wp_nonce_field( 'th_save_workout', 'th_workout_nonce' );
	$items     = th_workout_items( $post->ID );
	$exercises = get_posts(
		array(
			'post_type'   => 'th_exercise',
			'numberposts' => -1,
			'orderby'     => 'title',
			'order'       => 'ASC',
		)
	);
	$options = '<option value="">Choose exercise…</option>';
	foreach ( $exercises as $e ) {
		$options .= sprintf( '<option value="%d">%s</option>', $e->ID, esc_html( $e->post_title ) );
	}
	echo '<script type="text/template" id="th-ex-options">' . $options . '</script>'; // phpcs:ignore
	echo '<table class="widefat th-builder"><thead><tr><th>Exercise</th><th>Sets</th><th>Reps</th><th>Weight (kg)</th><th>Rest (s)</th><th>Superset</th><th>Notes</th><th></th></tr></thead><tbody id="th-builder-rows">';
	if ( ! $items ) {
		$items = array( array( 'exercise_id' => 0, 'sets' => 3, 'reps' => '10', 'weight_kg' => null, 'rest_sec' => 90, 'superset' => '', 'notes' => '' ) );
	}
	foreach ( $items as $i => $it ) {
		$sel = str_replace( 'value="' . (int) $it['exercise_id'] . '"', 'value="' . (int) $it['exercise_id'] . '" selected', $options );
		printf(
			'<tr><td><select name="th_items[%1$d][exercise_id]">%2$s</select></td>
			<td><input type="number" min="1" max="20" name="th_items[%1$d][sets]" value="%3$s" class="small-text"></td>
			<td><input type="text" name="th_items[%1$d][reps]" value="%4$s" class="small-text" placeholder="8-10"></td>
			<td><input type="number" step="0.5" min="0" name="th_items[%1$d][weight_kg]" value="%5$s" class="small-text"></td>
			<td><input type="number" min="0" name="th_items[%1$d][rest_sec]" value="%6$s" class="small-text"></td>
			<td><input type="text" name="th_items[%1$d][superset]" value="%7$s" class="small-text" placeholder="A"></td>
			<td><input type="text" name="th_items[%1$d][notes]" value="%8$s"></td>
			<td><button type="button" class="button-link th-remove-row" aria-label="Remove">✕</button></td></tr>',
			(int) $i,
			$sel, // phpcs:ignore
			esc_attr( $it['sets'] ),
			esc_attr( $it['reps'] ),
			esc_attr( null === $it['weight_kg'] ? '' : $it['weight_kg'] ),
			esc_attr( $it['rest_sec'] ),
			esc_attr( $it['superset'] ),
			esc_attr( $it['notes'] )
		);
	}
	echo '</tbody></table><p><button type="button" class="button" id="th-add-row">+ Add exercise</button> ';
	printf(
		'<label style="margin-left:1em"><input type="checkbox" name="th_is_template" value="1" %s> Save as a reusable template</label></p>',
		checked( (bool) get_post_meta( $post->ID, 'th_is_template', true ), true, false )
	);
	echo '<p class="description">Give exercises the same superset letter to run them back to back.</p>';
}

function th_workout_assign_metabox( $post ) {
	$owner   = $post->post_author ? (int) $post->post_author : get_current_user_id();
	$clients = current_user_can( 'th_manage' ) && ! th_is_trainer() ? th_all_clients() : th_get_clients_of( $owner );
	$current = th_workout_assigned( $post->ID );
	if ( ! $clients ) {
		echo '<p>No linked clients yet. Link clients under <strong>Trainer Hub → Clients</strong>.</p>';
		return;
	}
	foreach ( $clients as $cid ) {
		$u = get_userdata( $cid );
		if ( ! $u ) {
			continue;
		}
		printf(
			'<label style="display:block;margin:4px 0"><input type="checkbox" name="th_assigned[]" value="%d" %s> %s</label>',
			(int) $cid,
			checked( in_array( (int) $cid, $current, true ), true, false ),
			esc_html( $u->display_name )
		);
	}
}

add_action(
	'save_post_th_workout',
	function ( $post_id ) {
		if ( ! isset( $_POST['th_workout_nonce'] ) || ! wp_verify_nonce( sanitize_key( $_POST['th_workout_nonce'] ), 'th_save_workout' ) ) {
			return;
		}
		if ( ! current_user_can( 'edit_post', $post_id ) || wp_is_post_revision( $post_id ) ) {
			return;
		}
		$items = th_sanitize_items( wp_unslash( $_POST['th_items'] ?? array() ) ); // phpcs:ignore
		update_post_meta( $post_id, 'th_items', $items );
		update_post_meta( $post_id, 'th_is_template', empty( $_POST['th_is_template'] ) ? 0 : 1 );

		$owner   = (int) get_post_field( 'post_author', $post_id );
		$allowed = current_user_can( 'th_manage' ) && ! th_is_trainer() ? th_all_clients() : th_get_clients_of( $owner );
		$picked  = array_map( 'intval', (array) ( $_POST['th_assigned'] ?? array() ) );
		update_post_meta( $post_id, 'th_assigned', array_values( array_intersect( $picked, $allowed ) ) );
	}
);

/* List table columns */
add_filter(
	'manage_th_exercise_posts_columns',
	function ( $cols ) {
		$new = array();
		foreach ( $cols as $k => $v ) {
			$new[ $k ] = $v;
			if ( 'title' === $k ) {
				$new['th_muscle']    = 'Muscle group';
				$new['th_equipment'] = 'Equipment';
			}
		}
		unset( $new['date'] );
		return $new;
	}
);
add_action(
	'manage_th_exercise_posts_custom_column',
	function ( $col, $id ) {
		if ( 'th_muscle' === $col ) {
			echo esc_html( get_post_meta( $id, 'th_muscle_group', true ) );
		} elseif ( 'th_equipment' === $col ) {
			echo esc_html( get_post_meta( $id, 'th_equipment', true ) );
		}
	},
	10,
	2
);
add_filter(
	'manage_th_workout_posts_columns',
	function ( $cols ) {
		$cols['th_count']    = 'Exercises';
		$cols['th_assigned'] = 'Assigned to';
		return $cols;
	}
);
add_action(
	'manage_th_workout_posts_custom_column',
	function ( $col, $id ) {
		if ( 'th_count' === $col ) {
			echo (int) count( th_workout_items( $id ) );
			if ( get_post_meta( $id, 'th_is_template', true ) ) {
				echo ' <span class="th-pill">Template</span>';
			}
		} elseif ( 'th_assigned' === $col ) {
			$names = array();
			foreach ( th_workout_assigned( $id ) as $cid ) {
				$u = get_userdata( $cid );
				if ( $u ) {
					$names[] = $u->display_name;
				}
			}
			echo esc_html( $names ? implode( ', ', $names ) : '—' );
		}
	},
	10,
	2
);

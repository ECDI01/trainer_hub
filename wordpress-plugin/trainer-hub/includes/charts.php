<?php
/**
 * Tiny dependency-free SVG line charts for wp-admin.
 */

defined( 'ABSPATH' ) || exit;

/**
 * @param array $lines  [ [ 'label' => 'Top weight', 'color' => '#2271b1', 'points' => [ ['x' => 'Y-m-d', 'y' => float], ... ], 'dots' => true, 'dash' => false ] ]
 * @param array $opts   unit, goal (float), goal_label, height
 */
function th_svg_chart( $lines, $opts = array() ) {
	$w    = 760;
	$h    = isset( $opts['height'] ) ? (int) $opts['height'] : 300;
	$pad  = array( 'l' => 52, 'r' => 16, 't' => 16, 'b' => 34 );
	$unit = isset( $opts['unit'] ) ? $opts['unit'] : '';

	$xs = array();
	$ys = array();
	foreach ( $lines as $l ) {
		foreach ( $l['points'] as $p ) {
			$xs[] = strtotime( $p['x'] );
			$ys[] = (float) $p['y'];
		}
	}
	if ( ! $xs ) {
		return '<div class="th-empty">No data yet for this range.</div>';
	}
	if ( isset( $opts['goal'] ) && null !== $opts['goal'] ) {
		$ys[] = (float) $opts['goal'];
	}
	$x0 = min( $xs );
	$x1 = max( $xs );
	if ( $x1 === $x0 ) {
		$x0 -= DAY_IN_SECONDS;
		$x1 += DAY_IN_SECONDS;
	}
	$y0   = min( $ys );
	$y1   = max( $ys );
	$span = $y1 - $y0;
	$y0   = $span ? $y0 - $span * 0.08 : $y0 - 1;
	$y1   = $span ? $y1 + $span * 0.08 : $y1 + 1;

	$pw = $w - $pad['l'] - $pad['r'];
	$ph = $h - $pad['t'] - $pad['b'];
	$sx = function ( $t ) use ( $x0, $x1, $pw, $pad ) {
		return round( $pad['l'] + ( $t - $x0 ) / ( $x1 - $x0 ) * $pw, 1 );
	};
	$sy = function ( $v ) use ( $y0, $y1, $ph, $pad ) {
		return round( $pad['t'] + ( 1 - ( $v - $y0 ) / ( $y1 - $y0 ) ) * $ph, 1 );
	};

	$svg = sprintf( '<svg class="th-chart" viewBox="0 0 %d %d" role="img" preserveAspectRatio="xMidYMid meet">', $w, $h );

	// Y gridlines and labels.
	for ( $i = 0; $i <= 4; $i++ ) {
		$v    = $y0 + ( $y1 - $y0 ) * $i / 4;
		$y    = $sy( $v );
		$svg .= sprintf( '<line x1="%d" x2="%d" y1="%s" y2="%s" class="th-grid"/>', $pad['l'], $w - $pad['r'], $y, $y );
		$svg .= sprintf( '<text x="%d" y="%s" class="th-axis" text-anchor="end">%s</text>', $pad['l'] - 6, $y + 4, esc_html( round( $v, 1 ) ) );
	}
	// X labels.
	$ticks = min( 6, max( 2, count( array_unique( $xs ) ) ) );
	for ( $i = 0; $i < $ticks; $i++ ) {
		$t    = $x0 + ( $x1 - $x0 ) * $i / ( $ticks - 1 );
		$svg .= sprintf( '<text x="%s" y="%d" class="th-axis" text-anchor="middle">%s</text>', $sx( $t ), $h - 10, esc_html( wp_date( 'j M', (int) $t ) ) );
	}
	// Goal line.
	if ( isset( $opts['goal'] ) && null !== $opts['goal'] ) {
		$gy   = $sy( (float) $opts['goal'] );
		$svg .= sprintf( '<line x1="%d" x2="%d" y1="%s" y2="%s" class="th-goal"/>', $pad['l'], $w - $pad['r'], $gy, $gy );
		$svg .= sprintf( '<text x="%d" y="%s" class="th-goal-label" text-anchor="end">%s</text>', $w - $pad['r'] - 4, $gy - 6, esc_html( ( $opts['goal_label'] ?? 'Goal' ) . ' ' . $opts['goal'] . $unit ) );
	}
	// Lines.
	foreach ( $lines as $l ) {
		$pts = array();
		foreach ( $l['points'] as $p ) {
			$pts[] = $sx( strtotime( $p['x'] ) ) . ',' . $sy( (float) $p['y'] );
		}
		$svg .= sprintf(
			'<polyline points="%s" fill="none" stroke="%s" stroke-width="%s" %s stroke-linejoin="round" stroke-linecap="round"/>',
			esc_attr( implode( ' ', $pts ) ),
			esc_attr( $l['color'] ),
			! empty( $l['dash'] ) ? '1.5' : '2.5',
			! empty( $l['dash'] ) ? 'stroke-dasharray="4 4"' : ''
		);
		if ( ! empty( $l['dots'] ) ) {
			foreach ( $l['points'] as $p ) {
				$svg .= sprintf(
					'<circle cx="%s" cy="%s" r="3.5" fill="%s"><title>%s: %s%s</title></circle>',
					$sx( strtotime( $p['x'] ) ),
					$sy( (float) $p['y'] ),
					esc_attr( $l['color'] ),
					esc_html( wp_date( 'j M Y', strtotime( $p['x'] ) ) ),
					esc_html( $p['y'] ),
					esc_html( $unit )
				);
			}
		}
	}
	$svg .= '</svg>';

	if ( count( $lines ) > 1 || ! empty( $opts['legend'] ) ) {
		$svg .= '<div class="th-legend">';
		foreach ( $lines as $l ) {
			$svg .= sprintf( '<span><i style="background:%s"></i>%s</span>', esc_attr( $l['color'] ), esc_html( $l['label'] ) );
		}
		$svg .= '</div>';
	}
	return $svg;
}

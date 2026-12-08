/** Small line chart drawn with SVG. Fits its container's width. */
import { useState } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/text';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';

import { fmtDay } from '@/lib/dates';
import { C, F } from '@/lib/theme';

export type Pt = { date: string; y: number };

export function LineChart({ points, color = C.hot, height = 180, unit = '', goal, second }: { points: Pt[]; color?: string; height?: number; unit?: string; goal?: number | null; second?: { points: Pt[]; color: string } }) {
  const [w, setW] = useState(0);
  if (points.length < 2) return <Text style={{ fontFamily: F.body, color: C.mut, fontSize: 13 }}>Log at least two entries to see a chart.</Text>;
  const pad = { l: 40, r: 10, t: 10, b: 22 };
  const all = [...points, ...(second?.points ?? [])].map(p => p.y).concat(goal != null ? [goal] : []);
  let lo = Math.min(...all), hi = Math.max(...all);
  if (hi === lo) { hi += 1; lo -= 1; }
  const span = hi - lo; lo -= span * 0.08; hi += span * 0.08;
  const t0 = +new Date(points[0].date), t1 = +new Date(points[points.length - 1].date) || t0 + 1;
  const X = (d: string) => pad.l + ((+new Date(d) - t0) / Math.max(1, t1 - t0)) * (w - pad.l - pad.r);
  const Y = (v: number) => pad.t + (1 - (v - lo) / (hi - lo)) * (height - pad.t - pad.b);
  const path = (ps: Pt[]) => ps.map((p, i) => `${i ? 'L' : 'M'}${X(p.date).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ');
  const ticks = [lo + (hi - lo) * 0.15, (lo + hi) / 2, hi - (hi - lo) * 0.15];
  const fmt = (v: number) => (Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString('en-AU');
  return (
    <View onLayout={e => setW(e.nativeEvent.layout.width)} style={{ height }} accessible accessibilityLabel={`Chart from ${fmt(points[0].y)}${unit} to ${fmt(points[points.length - 1].y)}${unit}`}>
      {w > 0 && (
        <Svg width={w} height={height}>
          {ticks.map(v => (
            <Line key={v} x1={pad.l} x2={w - pad.r} y1={Y(v)} y2={Y(v)} stroke={C.line} strokeWidth={1} />
          ))}
          {ticks.map(v => (
            <SvgText key={'t' + v} x={pad.l - 6} y={Y(v) + 4} fontSize={10} fill={C.mut} textAnchor="end">{fmt(v)}</SvgText>
          ))}
          {goal != null && <Line x1={pad.l} x2={w - pad.r} y1={Y(goal)} y2={Y(goal)} stroke={C.good} strokeDasharray="5,4" strokeWidth={1.5} />}
          {second && second.points.length > 1 && <Path d={path(second.points)} stroke={second.color} strokeWidth={1.5} fill="none" opacity={0.6} />}
          <Path d={path(points)} stroke={color} strokeWidth={2.5} fill="none" />
          {points.length <= 30 && points.map(p => <Circle key={p.date + p.y} cx={X(p.date)} cy={Y(p.y)} r={3} fill={color} />)}
          <SvgText x={pad.l} y={height - 6} fontSize={10} fill={C.mut}>{fmtDay(points[0].date.slice(0, 10))}</SvgText>
          <SvgText x={w - pad.r} y={height - 6} fontSize={10} fill={C.mut} textAnchor="end">{fmtDay(points[points.length - 1].date.slice(0, 10))}</SvgText>
        </Svg>
      )}
    </View>
  );
}

/** A simple bar for progress toward a target. */
export function Meter({ value, max, color = C.hot }: { value: number; max: number; color?: string }) {
  const pct = Math.max(0, Math.min(1, max ? value / max : 0));
  return (
    <View style={{ height: 10, borderRadius: 5, backgroundColor: C.soft, overflow: 'hidden' }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}>
      <View style={{ width: `${pct * 100}%`, height: '100%', backgroundColor: value > max ? C.bad : color, borderRadius: 5 }} />
    </View>
  );
}

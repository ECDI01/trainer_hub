/** Small building blocks in the Trainer Hub style: white cards, condensed headings, one hot signal colour. */
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';

import { Text, TextInput } from '@/components/text';
import { SafeAreaView } from 'react-native-safe-area-context';

import { addDays, fmtDay } from '@/lib/dates';
import { C, F } from '@/lib/theme';

export function Screen({ title, sub, right, top, children }: { title: string; sub?: string; right?: ReactNode; top?: ReactNode; children: ReactNode }) {
  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <ScrollView contentContainerStyle={s.scroll}>
        <View style={s.head}>
          <View style={{ flex: 1 }}>
            <Text style={s.h1}>{title}</Text>
            {sub ? <Text style={s.sub}>{sub}</Text> : null}
          </View>
          {right}
        </View>
        {top}
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export const Card = ({ children, style, accent }: { children: ReactNode; style?: StyleProp<ViewStyle>; accent?: string }) => (
  <View style={[s.card, accent ? { borderLeftWidth: 5, borderLeftColor: accent } : null, style]}>{children}</View>
);

export const H2 = ({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) => <Text style={[s.h2, style]}>{children}</Text>;
export const H3 = ({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) => <Text style={[s.h3, style]}>{children}</Text>;
export const T = ({ children, mut, small, bold, style, numberOfLines }: { children: ReactNode; mut?: boolean; small?: boolean; bold?: boolean; style?: StyleProp<TextStyle>; numberOfLines?: number }) => (
  <Text numberOfLines={numberOfLines} style={[s.t, small && s.small, mut && { color: C.mut }, bold && { fontFamily: F.semi }, style]}>{children}</Text>
);

export function Pill({ children, tone = 'plain' }: { children: ReactNode; tone?: 'plain' | 'ok' | 'warn' | 'hot' }) {
  const bg = { plain: C.soft, ok: C.goodBg, warn: C.warnBg, hot: C.hotBg }[tone];
  const fg = { plain: C.mut, ok: C.good, warn: C.warn, hot: C.hotDark }[tone];
  return <Text style={[s.pill, { backgroundColor: bg, color: fg }]}>{children}</Text>;
}

export function Button({ label, onPress, kind = 'primary', small, disabled }: { label: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'plain'; small?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.btn, small && s.btnSmall, kind === 'primary' ? s.btnP : kind === 'plain' ? s.btnPlain : s.btnGhost, (pressed || disabled) && { opacity: 0.6 }]}>
      <Text style={[s.btnT, small && { fontSize: 14 }, { color: kind === 'primary' ? '#fff' : C.ink }]}>{label}</Text>
    </Pressable>
  );
}

/** Segmented control / horizontal tab strip. */
export function Seg<K extends string>({ items, value, onChange, scroll }: { items: [K, string][]; value: K; onChange: (k: K) => void; scroll?: boolean }) {
  const inner = items.map(([k, l]) => (
    <Pressable key={k} onPress={() => onChange(k)} accessibilityRole="tab" accessibilityState={{ selected: k === value }} style={[s.segB, k === value && s.segOn]}>
      <Text style={[s.segT, k === value && { color: C.ink }]}>{l}</Text>
    </Pressable>
  ));
  return scroll ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.seg}>{inner}</ScrollView> : <View style={[s.seg, { flexWrap: 'wrap' }]}>{inner}</View>;
}

/** A tappable on/off chip (checkbox or radio look). */
export function Chip({ label, on, onPress, radio }: { label: string; on: boolean; onPress: () => void; radio?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole={radio ? 'radio' : 'checkbox'} accessibilityState={{ checked: on }} style={[s.chip, on && s.chipOn]}>
      <Text style={[s.chipT, on && { color: C.hotDark }]}>{on ? (radio ? '● ' : '✓ ') : ''}{label}</Text>
    </Pressable>
  );
}

export function Field({ label, hint, ...p }: TextInputProps & { label: string; hint?: string }) {
  return (
    <View style={{ gap: 4, flex: p.style ? undefined : 1 }}>
      <Text style={s.label}>{label}{hint ? <Text style={{ color: C.mut, fontFamily: F.body }}> {hint}</Text> : null}</Text>
      <TextInput placeholderTextColor="#9aa0aa" {...p} style={[s.input, p.multiline && { minHeight: 80, textAlignVertical: 'top' }, p.style]} accessibilityLabel={label} />
    </View>
  );
}

/** Pick a date by stepping a day at a time (no extra native modules needed). */
export function DateStep({ value, onChange, label }: { value: string; onChange: (d: string) => void; label?: string }) {
  return (
    <View style={{ gap: 4 }}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <Row>
        <Button kind="ghost" small label="−7" onPress={() => onChange(addDays(value, -7))} />
        <Button kind="ghost" small label="‹" onPress={() => onChange(addDays(value, -1))} />
        <Text numberOfLines={1} adjustsFontSizeToFit style={[s.t, { flex: 1, minWidth: 0, textAlign: 'center', fontFamily: F.semi }]}>{fmtDay(value)}</Text>
        <Button kind="ghost" small label="›" onPress={() => onChange(addDays(value, 1))} />
        <Button kind="ghost" small label="+7" onPress={() => onChange(addDays(value, 7))} />
      </Row>
    </View>
  );
}

export const Empty = ({ children }: { children: ReactNode }) => <View style={s.empty}><Text style={[s.t, { color: C.mut, textAlign: 'center' }]}>{children}</Text></View>;
export const Loading = () => <Empty>Loading…</Empty>;
export const ErrorBox = ({ error }: { error: string }) => <Empty>{error}</Empty>;

export const Row = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.row, style]}>{children}</View>;

export const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  scroll: { padding: 16, paddingBottom: 40, gap: 12 },
  head: { flexDirection: 'row', alignItems: 'flex-end', gap: 12, marginBottom: 4 },
  h1: { fontFamily: F.display, fontSize: 34, color: C.ink, lineHeight: 38 },
  sub: { fontFamily: F.body, fontSize: 14, color: C.mut, marginTop: 2 },
  h2: { fontFamily: F.display, fontSize: 24, color: C.ink, marginTop: 6 },
  h3: { fontFamily: F.display, fontSize: 20, color: C.ink },
  t: { fontFamily: F.body, fontSize: 15, color: C.ink, lineHeight: 21 },
  small: { fontSize: 13, lineHeight: 18 },
  card: { backgroundColor: C.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: C.line, gap: 6 },
  pill: { fontFamily: F.semi, fontSize: 12, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, overflow: 'hidden', alignSelf: 'flex-start' },
  btn: { borderRadius: 10, paddingHorizontal: 16, paddingVertical: 11, alignItems: 'center', justifyContent: 'center' },
  btnSmall: { paddingHorizontal: 12, paddingVertical: 7 },
  btnP: { backgroundColor: C.hot },
  btnGhost: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  btnPlain: { backgroundColor: 'transparent' },
  btnT: { fontFamily: F.semi, fontSize: 15 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  seg: { flexDirection: 'row', gap: 4, backgroundColor: C.soft, borderRadius: 12, padding: 4, alignSelf: 'flex-start' },
  segB: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 9 },
  segOn: { backgroundColor: C.card, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  segT: { fontFamily: F.semi, fontSize: 14, color: C.mut },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: C.line, backgroundColor: C.card },
  chipOn: { borderColor: C.hot, backgroundColor: C.hotBg },
  chipT: { fontFamily: F.medium, fontSize: 14, color: C.ink },
  label: { fontFamily: F.semi, fontSize: 13, color: C.ink },
  input: { borderWidth: 1, borderColor: C.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontFamily: F.body, fontSize: 16, color: C.ink, backgroundColor: '#fff' },
  empty: { padding: 24, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: C.line, alignItems: 'center' },
});

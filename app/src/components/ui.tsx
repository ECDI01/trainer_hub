/** Small building blocks in the Trainer Hub style: white cards, condensed headings, one hot signal colour. */
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { C, F } from '@/lib/theme';

export function Screen({ title, sub, right, children }: { title: string; sub?: string; right?: ReactNode; children: ReactNode }) {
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
export const T = ({ children, mut, small, bold, style }: { children: ReactNode; mut?: boolean; small?: boolean; bold?: boolean; style?: StyleProp<TextStyle> }) => (
  <Text style={[s.t, small && s.small, mut && { color: C.mut }, bold && { fontFamily: F.semi }, style]}>{children}</Text>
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
});

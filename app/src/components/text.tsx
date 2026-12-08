/**
 * Text and TextInput that respect the phone's text-size setting, but only up to a point.
 * Big system font sizes (common on Android) otherwise blow layouts apart: day pills wrap
 * letter by letter and amounts run off the screen. MAX_SCALE keeps text larger for people
 * who need it while the screens stay readable.
 *
 * Web preview only: set localStorage 'th-font-scale' (e.g. '1.3') to imitate a phone's
 * large text setting when checking layouts.
 */
import type { ComponentProps } from 'react';
import { Platform, StyleSheet, Text as RNText, TextInput as RNTextInput } from 'react-native';

export const MAX_SCALE = 1.15;

const webScale = (() => {
  if (Platform.OS !== 'web') return 1;
  try { return Math.min(MAX_SCALE, Number(globalThis.localStorage?.getItem('th-font-scale')) || 1); } catch { return 1; }
})();

function scaled<S>(style: S): S {
  if (webScale === 1) return style;
  const f = StyleSheet.flatten(style as never) as Record<string, unknown> | undefined;
  if (!f) return style;
  return { ...f, fontSize: ((f.fontSize as number) || 14) * webScale, ...(f.lineHeight ? { lineHeight: (f.lineHeight as number) * webScale } : {}) } as S;
}

export function Text(p: ComponentProps<typeof RNText>) {
  return <RNText maxFontSizeMultiplier={MAX_SCALE} {...p} style={scaled(p.style)} />;
}

export function TextInput(p: ComponentProps<typeof RNTextInput>) {
  return <RNTextInput maxFontSizeMultiplier={MAX_SCALE} {...p} style={scaled(p.style)} />;
}

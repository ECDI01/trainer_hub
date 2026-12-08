/** A heading that opens a list to choose from (bottom sheet). */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/text';
import { C, F } from '@/lib/theme';

export function Dropdown<K extends string | number>({ items, value, onChange, title }: { items: [K, string][]; value: K; onChange: (k: K) => void; title: string }) {
  const [open, setOpen] = useState(false);
  const label = items.find(i => i[0] === value)?.[1] ?? 'Choose';
  return (
    <>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={`${title}: ${label}. Tap to change`} hitSlop={6}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, opacity: pressed ? 0.6 : 1, alignSelf: 'flex-start', maxWidth: '100%' })}>
        <Text numberOfLines={1} style={{ fontFamily: F.display, fontSize: 22, color: C.ink, flexShrink: 1 }}>{label}</Text>
        <Ionicons name="chevron-down" size={20} color={C.hot} />
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' }} onPress={() => setOpen(false)} accessibilityLabel="Close" />
        <SafeAreaView edges={['bottom']} style={{ backgroundColor: C.card, borderTopLeftRadius: 18, borderTopRightRadius: 18, maxHeight: '70%' }}>
          <View style={{ padding: 16, paddingBottom: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontFamily: F.display, fontSize: 22, color: C.ink }}>{title}</Text>
            <Pressable onPress={() => setOpen(false)} hitSlop={10} accessibilityLabel="Close"><Ionicons name="close" size={24} color={C.mut} /></Pressable>
          </View>
          <ScrollView contentContainerStyle={{ paddingBottom: 16 }}>
            {items.map(([k, l]) => (
              <Pressable key={String(k)} onPress={() => { onChange(k); setOpen(false); }} accessibilityRole="radio" accessibilityState={{ selected: k === value }}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, backgroundColor: pressed ? C.soft : k === value ? C.hotBg : C.card })}>
                <Text style={{ flex: 1, fontFamily: k === value ? F.semi : F.body, fontSize: 16, color: k === value ? C.hotDark : C.ink }}>{l}</Text>
                {k === value ? <Ionicons name="checkmark" size={20} color={C.hot} /> : null}
              </Pressable>
            ))}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </>
  );
}

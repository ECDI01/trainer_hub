import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View, type ScrollViewInstance } from 'react-native';

import { TextInput } from '@/components/text';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import { C, F } from '@/lib/theme';

type Msg = { id: number; mine: boolean; body: string; created: string };

export default function Chat() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const { act, refresh } = useData();
  const q = useQuery(a => a.messages(+id), [id]);
  const [body, setBody] = useState('');
  const scroll = useRef<ScrollViewInstance>(null);
  const n = q.data?.messages?.length ?? 0;
  useEffect(() => { setTimeout(() => scroll.current?.scrollToEnd({ animated: false }), 50); }, [n]);
  // Opening the chat marks messages read; refresh once so the unread badge clears.
  useEffect(() => { const t = setTimeout(refresh, 300); return () => clearTimeout(t); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const send = async () => {
    const text = body.trim();
    if (!text) return;
    setBody('');
    await act(api => api.sendMessage(+id, text));
  };
  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: C.bg }}>
      <Stack.Screen options={{ title: q.data?.with?.name ?? name ?? 'Chat' }} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
        <ScrollView ref={scroll} contentContainerStyle={{ padding: 16, gap: 8 }}>
          {(q.data?.messages ?? []).map((m: Msg) => (
            <View key={m.id} style={{ alignSelf: m.mine ? 'flex-end' : 'flex-start', maxWidth: '82%', backgroundColor: m.mine ? C.hot : C.card, borderWidth: m.mine ? 0 : 1, borderColor: C.line, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8 }}>
              <T style={{ color: m.mine ? '#fff' : C.ink }}>{m.body}</T>
              <T small style={{ color: m.mine ? '#ffe2d6' : C.mut, fontSize: 11 }}>{m.created.slice(5, 16).replace('-', '/')}</T>
            </View>
          ))}
        </ScrollView>
        <View style={{ flexDirection: 'row', gap: 8, padding: 10, borderTopWidth: 1, borderColor: C.line, backgroundColor: C.card, alignItems: 'flex-end' }}>
          <TextInput value={body} onChangeText={setBody} placeholder="Message" multiline accessibilityLabel="Message" placeholderTextColor="#9aa0aa"
            style={{ flex: 1, maxHeight: 120, borderWidth: 1, borderColor: C.line, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 9, fontFamily: F.body, fontSize: 16, color: C.ink }} />
          <Button label="Send" onPress={send} disabled={!body.trim()} />
        </View>
        {q.error ? <T small mut style={{ padding: 10 }}>{q.error}</T> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

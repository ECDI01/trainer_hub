import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Empty, ErrorBox, Loading, Row, T } from '@/components/ui';
import { useQuery } from '@/lib/data';
import { C, F } from '@/lib/theme';

type Conv = { id: number; name: string; role: string; last: { body: string; created: string; mine: boolean } | null; unread: number };

export const initials = (n: string) => n.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.hotBg, alignItems: 'center', justifyContent: 'center' }}>
      <T style={{ fontFamily: F.semi, color: C.hotDark, fontSize: size * 0.38 }}>{initials(name)}</T>
    </View>
  );
}

export function ChatsTab() {
  const q = useQuery(a => a.conversations());
  if (q.loading && !q.data) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  if (!q.data?.length) return <Empty>No conversations yet. Once you have a trainer you can message them here.</Empty>;
  return (
    <>
      {q.data.map((c: Conv) => (
        <Pressable key={c.id} onPress={() => router.push({ pathname: '/chat/[id]', params: { id: c.id, name: c.name } })} accessibilityRole="button"
          style={({ pressed }) => [{ padding: 12, borderRadius: 14, borderWidth: 1, borderColor: C.line, backgroundColor: pressed ? C.soft : C.card }]}>
          <Row>
            <Avatar name={c.name} />
            <View style={{ flex: 1 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T bold>{c.name}</T>
                <T small mut>{c.last?.created.slice(5, 16).replace('-', '/') ?? ''}</T>
              </Row>
              <T small mut numberOfLines={1}>{c.last ? `${c.last.mine ? 'You: ' : ''}${c.last.body}` : 'Say hi'}</T>
            </View>
            {c.unread ? <View style={{ minWidth: 22, height: 22, borderRadius: 11, backgroundColor: C.hot, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}><T small style={{ color: '#fff' }}>{c.unread}</T></View> : null}
          </Row>
        </Pressable>
      ))}
    </>
  );
}

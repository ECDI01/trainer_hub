import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { Avatar } from '@/screens/coach/chats';
import { Empty, ErrorBox, Loading, Pill, Row, T } from '@/components/ui';
import { useQuery } from '@/lib/data';
import { C } from '@/lib/theme';

export type TrainerCard = { id: number; name: string; bio: string; headline: string; specialties: string[]; location: string; online: boolean; price_note: string; clients: number; programs: { id: number; title: string; price: number }[]; requested?: boolean; coached?: boolean };

export function TrainersTab() {
  const q = useQuery(a => a.trainers());
  if (q.loading && !q.data) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  if (!q.data?.length) return <Empty>No trainers listed yet.</Empty>;
  return (
    <>
      <T small mut>Find a coach who fits you. Ask them a question and they reply in the app.</T>
      {q.data.map((t: TrainerCard) => (
        <Pressable key={t.id} onPress={() => router.push({ pathname: '/trainer/[id]', params: { id: t.id } })} accessibilityRole="button"
          style={({ pressed }) => [{ padding: 14, borderRadius: 14, borderWidth: 1, borderColor: C.line, backgroundColor: pressed ? C.soft : C.card, gap: 6 }]}>
          <Row>
            <Avatar name={t.name} />
            <Row style={{ flex: 1, justifyContent: 'space-between' }}>
              <T bold style={{ flex: 1 }}>{t.name}</T>
              {t.online ? <Pill tone="ok">Online coaching</Pill> : null}
            </Row>
          </Row>
          <T>{t.headline}</T>
          <T small mut>{t.location} · {t.specialties.join(', ')}</T>
          {t.price_note ? <T small>{t.price_note}</T> : null}
        </Pressable>
      ))}
    </>
  );
}

import { Stack, useLocalSearchParams } from 'expo-router';
import { Alert, ScrollView } from 'react-native';

import { Button, Card, ErrorBox, H3, Loading, Row, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import { fmtDay } from '@/lib/dates';
import { BoardList, METRICS, type Challenge } from '@/screens/community/challenges';

export default function ChallengeDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me, act } = useData();
  const q = useQuery(a => a.challenge(+id) as Promise<Challenge & { creator: number }>, [id]);
  if (q.loading && !q.data) return <Loading />;
  if (q.error || !q.data) return <ErrorBox error={q.error ?? 'Not found'} />;
  const c = q.data;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 60 }}>
      <Stack.Screen options={{ title: c.title }} />
      <Card>
        <H3>{METRICS[c.metric]?.[0]}</H3>
        <T small mut>{fmtDay(c.start)} to {fmtDay(c.end)} · set up by {c.creator_name}{c.gym_name ? ` at ${c.gym_name}` : ''}</T>
        {c.prize ? <T small>🏆 Prize: {c.prize}</T> : null}
        <T small>{c.status === 'ended' ? 'This challenge has finished.' : c.status === 'upcoming' ? `Starts ${fmtDay(c.start)}.` : `${c.days_left} days left. Every logged workout counts, at any gym.`}</T>
        <Row>
          {!c.joined && c.status !== 'ended' ? <Button label={c.invited_me ? 'Accept and join' : 'Join'} onPress={() => act(a => a.joinChallenge(c.id), "You're in. Good luck!")} /> : null}
          {c.joined && c.status !== 'ended' && c.creator !== me?.id ? <Button kind="ghost" label="Leave" onPress={() => Alert.alert('Leave this challenge?', c.title, [{ text: 'Stay', style: 'cancel' }, { text: 'Leave', style: 'destructive', onPress: () => act(a => a.leaveChallenge(c.id), 'You left the challenge') }])} /> : null}
          {c.creator === me?.id ? <Button kind="plain" label="Delete" onPress={() => Alert.alert('Delete this challenge?', 'Everyone in it loses the board.', [{ text: 'Keep', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => act(a => a.deleteChallenge(c.id), 'Deleted') }])} /> : null}
        </Row>
      </Card>
      <Card>
        <H3>Leaderboard</H3>
        <BoardList board={c.board} metric={c.metric} />
      </Card>
    </ScrollView>
  );
}

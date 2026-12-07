import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, Card, Chip, Empty, ErrorBox, Field, H2, H3, Loading, Pill, Row, Seg, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import { fmtDay } from '@/lib/dates';
import { C } from '@/lib/theme';

export const METRICS: Record<string, [string, string]> = { workouts: ['Most workouts', 'workouts'], volume: ['Most weight lifted', 'kg'], weight_loss_pct: ['Biggest weight loss', '%'], points: ['Most points', 'pts'] };
export type Board = { id: number; name: string; gym: string | null; value: number; rank: number; me?: boolean };
export type Challenge = { id: number; kind: string; title: string; metric: string; period: string; start: string; end: string; creator_name: string; joined: boolean; invited_me: boolean; board: Board[]; my_rank: number | null; status: string; days_left: number; prize?: string; gym_name?: string; members: number[] };
const KIND: Record<string, string> = { buddy: 'Buddy challenge', trainer: 'From your trainer', admin: 'Site challenge', gym: 'Gym challenge' };

export const fmtVal = (v: number, metric: string) => `${Math.round(v * 10) / 10 >= 1000 ? Math.round(v).toLocaleString('en-AU') : Math.round(v * 10) / 10} ${METRICS[metric]?.[1] ?? ''}`;

export function BoardList({ board, metric }: { board: Board[]; metric: string }) {
  const { me } = useData();
  if (!board.length) return <T small mut>No one on the board yet.</T>;
  return (
    <View style={{ gap: 4 }}>
      {board.map(b => (
        <Row key={b.id} style={{ justifyContent: 'space-between', padding: 6, borderRadius: 8, backgroundColor: b.id === me?.id || b.me ? C.hotBg : 'transparent' }}>
          <T small style={{ flex: 1 }}><T small bold>{b.rank <= 3 ? ['🥇', '🥈', '🥉'][b.rank - 1] : `${b.rank}.`}</T> {b.name}{b.gym ? <T small mut> · {b.gym}</T> : null}</T>
          <T small bold>{fmtVal(b.value, metric)}</T>
        </Row>
      ))}
    </View>
  );
}

export function ChallengesTab() {
  const { me } = useData();
  const [view, setView] = useState<'challenges' | 'boards'>('challenges');
  return (
    <>
      {me?.modules.leaderboards ? <Seg items={[['challenges', 'Challenges'], ['boards', 'Leaderboards']]} value={view} onChange={setView} /> : null}
      {view === 'challenges' ? <List /> : <Boards />}
    </>
  );
}

function List() {
  const { me } = useData();
  const q = useQuery(a => a.challenges());
  const [make, setMake] = useState(false);
  if (q.loading && !q.data) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  const all: Challenge[] = q.data ?? [];
  const live = all.filter(c => c.status !== 'ended');
  const ended = all.filter(c => c.status === 'ended');
  return (
    <>
      {me?.modules.buddy_challenges ? (make ? <NewChallenge onDone={() => setMake(false)} /> : <Button label="+ Challenge your buddies" onPress={() => setMake(true)} />) : null}
      {!all.length && <Empty>No challenges yet.</Empty>}
      {live.map(c => <ChallengeCard key={c.id} c={c} />)}
      {ended.length ? <H2>Finished</H2> : null}
      {ended.slice(0, 6).map(c => <ChallengeCard key={c.id} c={c} />)}
    </>
  );
}

export function ChallengeCard({ c }: { c: Challenge }) {
  return (
    <Pressable onPress={() => router.push({ pathname: '/challenge/[id]', params: { id: c.id } })} accessibilityRole="button"
      style={({ pressed }) => [{ padding: 14, borderRadius: 14, borderWidth: 1, borderColor: c.invited_me ? C.hot : C.line, backgroundColor: pressed ? C.soft : C.card, gap: 4 }]}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T small mut>{KIND[c.kind] ?? c.kind}{c.gym_name ? ` · ${c.gym_name}` : ''}</T>
        {c.invited_me ? <Pill tone="hot">Invited</Pill> : c.status === 'ended' ? <Pill>Ended</Pill> : c.status === 'upcoming' ? <Pill tone="warn">Starts {fmtDay(c.start)}</Pill> : <Pill tone="ok">{c.days_left} days left</Pill>}
      </Row>
      <H3>{c.title}</H3>
      <T small mut>{METRICS[c.metric]?.[0]} · {fmtDay(c.start)} to {fmtDay(c.end)} · {c.members.length} in</T>
      {c.joined && c.my_rank ? <T small bold>You&apos;re #{c.my_rank} of {c.board.length}</T> : null}
    </Pressable>
  );
}

function NewChallenge({ onDone }: { onDone: () => void }) {
  const { act } = useData();
  const buds = useQuery(a => a.buddies());
  const [title, setTitle] = useState('');
  const [metric, setMetric] = useState('workouts');
  const [period, setPeriod] = useState('week');
  const [inv, setInv] = useState<number[]>([]);
  return (
    <Card accent={C.hot}>
      <H3>New buddy challenge</H3>
      <Field label="Name" value={title} onChangeText={setTitle} placeholder="e.g. December grind" />
      <T small bold>Compete on</T>
      <Row style={{ flexWrap: 'wrap' }}>{Object.entries(METRICS).map(([k, [l]]) => <Chip key={k} radio label={l} on={metric === k} onPress={() => setMetric(k)} />)}</Row>
      <T small bold>How long</T>
      <Row style={{ flexWrap: 'wrap' }}>{[['week', 'This week'], ['month', 'This month'], ['year', 'This year']].map(([k, l]) => <Chip key={k} radio label={l} on={period === k} onPress={() => setPeriod(k)} />)}</Row>
      <T small bold>Invite buddies</T>
      <Row style={{ flexWrap: 'wrap' }}>
        {(buds.data?.buddies ?? []).map((b: { id: number; name: string }) => <Chip key={b.id} label={b.name} on={inv.includes(b.id)} onPress={() => setInv(inv.includes(b.id) ? inv.filter(x => x !== b.id) : [...inv, b.id])} />)}
      </Row>
      {!buds.data?.buddies?.length ? <T small mut>Add gym buddies first, then challenge them.</T> : null}
      <Row>
        <Button label="Start challenge" disabled={!title.trim() || !inv.length} onPress={() => act(a => a.createChallenge({ title, metric, period, invite: inv }), 'Challenge started. Your buddies have been invited.').then(r => r !== undefined && onDone())} />
        <Button kind="ghost" label="Cancel" onPress={onDone} />
      </Row>
    </Card>
  );
}

function Boards() {
  const { me } = useData();
  const [scope, setScope] = useState<'everyone' | 'buddies' | 'gym'>('buddies');
  const [metric, setMetric] = useState('points');
  const [period, setPeriod] = useState<'week' | 'month' | 'year'>('month');
  const q = useQuery(a => a.leaderboard(scope, metric, period), [scope, metric, period]);
  return (
    <Card>
      <Seg items={[['buddies', 'Buddies'], ['gym', 'My gym'], ['everyone', 'Everyone']]} value={scope} onChange={setScope} />
      <Row style={{ flexWrap: 'wrap' }}>{Object.entries(METRICS).map(([k, [l]]) => <Chip key={k} radio label={l} on={metric === k} onPress={() => setMetric(k)} />)}</Row>
      <Seg items={[['week', 'Week'], ['month', 'Month'], ['year', 'Year']]} value={period} onChange={setPeriod} />
      {q.data ? <BoardList board={q.data} metric={metric} /> : <Loading />}
      {me && !me.modules.leaderboards ? null : <T small mut>Only people who opted in to leaderboards are shown.</T>}
    </Card>
  );
}

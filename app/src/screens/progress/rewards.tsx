import { View } from 'react-native';

import { Meter } from '@/components/chart';
import { Card, ErrorBox, H2, H3, Loading, Row, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import { fmtDay } from '@/lib/dates';
import { C, F } from '@/lib/theme';

type Badge = { key: string; name: string; desc: string; earned: boolean; have: number; need: number };

export function RewardsTab() {
  const { me } = useData();
  const q = useQuery(a => a.rewards());
  const act = useQuery(a => (me?.modules.wearables ? a.activity(me.id, 30) : Promise.resolve(null)));
  if (q.loading) return <Loading />;
  if (q.error || !q.data) return <ErrorBox error={q.error ?? 'No data'} />;
  const r = q.data;
  const badges: Badge[] = r.badges ?? [];
  return (
    <>
      <Card accent={C.hot}>
        <Row style={{ justifyContent: 'space-between' }}>
          <View>
            <T small mut>Level {r.level}</T>
            <H2 style={{ marginTop: 0 }}>{r.name}</H2>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <T style={{ fontFamily: F.display, fontSize: 30 }}>{Number(r.points).toLocaleString('en-AU')}</T>
            <T small mut>points</T>
          </View>
        </Row>
        {r.next ? <><Meter value={r.points - r.floor} max={r.next - r.floor} /><T small mut>{(r.next - r.points).toLocaleString('en-AU')} points to the next level</T></> : <T small mut>Top level reached.</T>}
      </Card>
      <Row style={{ gap: 8 }}>
        <Card style={{ flex: 1 }}><T small mut>Week streak</T><H3>🔥 {r.week_streak}</H3><T small mut>best {r.stats?.best_week_streak}</T></Card>
        <Card style={{ flex: 1 }}><T small mut>Day streak</T><H3>{r.day_streak}</H3><T small mut>best {r.stats?.best_day_streak}</T></Card>
        <Card style={{ flex: 1 }}><T small mut>Workouts</T><H3>{r.stats?.workouts}</H3><T small mut>{r.stats?.pbs} PBs</T></Card>
      </Row>

      {act.data?.today ? (
        <>
          <H2>Activity</H2>
          <Card>
            <T small mut>From {act.data.devices.map((d: { name: string }) => d.name).join(', ') || 'your phone'}</T>
            <Row style={{ flexWrap: 'wrap', gap: 16 }}>
              <T small><T small bold>{Number(act.data.today.steps ?? 0).toLocaleString('en-AU')}</T> steps today</T>
              <T small><T small bold>{Math.round(act.data.avg_steps_7 ?? 0).toLocaleString('en-AU')}</T> a day this week</T>
              {act.data.avg_sleep_7 ? <T small><T small bold>{act.data.avg_sleep_7.toFixed(1)} h</T> sleep</T> : null}
              {act.data.resting_hr ? <T small><T small bold>{Math.round(act.data.resting_hr)}</T> resting bpm</T> : null}
            </Row>
          </Card>
        </>
      ) : null}

      <H2>Badges</H2>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {badges.map(b => (
          <View key={b.key} style={{ width: '48%', flexGrow: 1, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: b.earned ? C.hot : C.line, backgroundColor: b.earned ? C.hotBg : C.card, gap: 4 }}>
            <T small bold>{b.earned ? '🏅 ' : ''}{b.name}</T>
            <T small mut>{b.desc}</T>
            {!b.earned && <Meter value={b.have} max={b.need} />}
          </View>
        ))}
      </View>

      <H2>Recent points</H2>
      <Card>
        {(r.recent ?? []).map((e: { date: string; pts: number; why: string }, i: number) => (
          <Row key={i} style={{ justifyContent: 'space-between' }}><T small style={{ flex: 1 }}>{fmtDay(e.date)} · {e.why}</T><T small bold style={{ color: C.good }}>+{e.pts}</T></Row>
        ))}
      </Card>
    </>
  );
}

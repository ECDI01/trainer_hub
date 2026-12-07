import { View } from 'react-native';

import { DayEventCard, startWorkout } from '@/components/day-event';
import { Button, Card, H2, H3, Loading, Row, T } from '@/components/ui';
import { byDate, classDate, classTime } from '@/lib/cal';
import { useData, useQuery } from '@/lib/data';
import { addDays, fmtDay, fmtTime, monday, today } from '@/lib/dates';
import { C, CAL, F } from '@/lib/theme';
import type { Enrollment, Klass, Workout } from '@/lib/types';

type Sess = { id: number; date: string; workout: string; set_count: number; volume: number };

function Stat({ num, label, hot }: { num: string | number; label: string; hot?: boolean }) {
  return (
    <View style={{ flex: 1, padding: 12, borderRadius: 14, borderWidth: 1, backgroundColor: hot ? C.hot : C.card, borderColor: hot ? C.hot : C.line }}>
      <T style={{ fontFamily: F.display, fontSize: 28, lineHeight: 32, color: hot ? '#fff' : C.ink }}>{num}</T>
      <T small style={{ color: hot ? '#fff' : C.mut }}>{label}</T>
    </View>
  );
}

export function TodayTab({ go }: { go: (tab: string) => void }) {
  const { me } = useData();
  const q = useQuery(async api => {
    const [cal, cls, ws, hist, rw] = await Promise.all([
      me!.modules.sell_programs || me!.modules.planner ? api.calendar().catch(() => []) : [],
      me!.modules.classes ? api.classes().catch(() => []) : [],
      api.workouts(),
      api.sessions(me!.id, 30),
      me!.modules.points ? api.rewards().catch(() => null) : null,
    ]);
    return { cal: cal as Enrollment[], cls: cls as Klass[], ws: ws as Workout[], hist: hist as Sess[], rw: rw as { points: number; level: number; week_streak: number } | null };
  });
  if (!q.data) return <Loading />;
  const { cal, cls, ws, hist, rw } = q.data, t = today(), wk = monday(t);
  const days = byDate(cal), now = days[t] || [];
  const next = Object.keys(days).filter(d => d > t && d <= addDays(t, 6)).sort().flatMap(d => days[d]).slice(0, 3);
  const doneWeek = hist.filter(h => h.date.slice(0, 10) >= wk).length;
  const booked = cls.filter(c => !c.past && c.my_status === 'booked');
  const lastTitle = hist[0]?.workout, upNext = ws.find(w => w.title !== lastTitle) || ws[0];

  return (
    <>
      <Row style={{ alignItems: 'stretch' }}>
        <Stat num={doneWeek} label="Workouts this week" hot />
        {rw ? <Stat num={`🔥 ${rw.week_streak}`} label="Week streak" /> : <Stat num={booked.length} label="Classes booked" />}
        {rw ? <Stat num={rw.points.toLocaleString('en-AU')} label={`Level ${rw.level}`} /> : null}
      </Row>

      <H2>Today</H2>
      {now.length ? now.map(ev => <DayEventCard key={ev.e.id + ev.d.date} ev={ev} />) : upNext ? (
        <Card accent={C.hot}>
          <T small mut>Up next</T>
          <H3>{upNext.title}</H3>
          <T small mut>{upNext.items.length} exercises · about {Math.round(upNext.items.reduce((a, i) => a + i.sets * (45 + i.rest_sec), 0) / 60)} min</T>
          <Row style={{ justifyContent: 'flex-end' }}><Button label="Start workout" onPress={() => startWorkout(upNext.id)} /></Row>
        </Card>
      ) : (
        <Card><H3>Nothing planned today</H3><T small mut>Pick a program or let the AI planner build a workout.</T>
          <Row style={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            {me!.modules.planner || me!.locked?.includes('planner') ? <Button kind="ghost" small label="AI planner" onPress={() => go('planner')} /> : null}
            {me!.modules.sell_programs ? <Button kind="ghost" small label="Programs" onPress={() => go('store')} /> : null}
          </Row></Card>
      )}

      {booked[0] ? (
        <Card accent={CAL.class}>
          <T small mut>Next class</T>
          <H3>{booked[0].title}</H3>
          <T small mut>{fmtDay(classDate(booked[0]))}, {fmtTime(classTime(booked[0]))} · {booked[0].location}</T>
        </Card>
      ) : null}

      {next.length ? <><H2>Coming up</H2>{next.map(ev => <DayEventCard key={ev.e.id + ev.d.date} ev={ev} compact showDate />)}</> : null}

      {hist.length ? (
        <Card>
          <H3>Recent workouts</H3>
          {hist.slice(0, 5).map(h => (
            <Row key={h.id} style={{ justifyContent: 'space-between' }}>
              <T small style={{ flex: 1 }}>{fmtDay(h.date.slice(0, 10))} · {h.workout}</T>
              <T small mut>{h.set_count} sets · {Math.round(h.volume).toLocaleString('en-AU')} kg</T>
            </Row>
          ))}
        </Card>
      ) : null}
    </>
  );
}

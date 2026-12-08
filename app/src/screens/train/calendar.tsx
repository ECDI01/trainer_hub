import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';

import { DayEventCard } from '@/components/day-event';
import { Button, Card, H2, H3, Loading, Row, Seg, T } from '@/components/ui';
import { byDate, classDate, classTime, enrColor } from '@/lib/cal';
import { useData, useQuery } from '@/lib/data';
import { addDays, fmtLong, fmtMonth, fmtTime, monday, today } from '@/lib/dates';
import { C, CAL, F, calText } from '@/lib/theme';
import type { Enrollment, Klass } from '@/lib/types';

const DOW = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const monthStart = (d: string) => `${d.slice(0, 7)}-01`;
const shiftMonth = (d: string, n: number) => { const [y, m] = d.split('-').map(Number), x = new Date(y, m - 1 + n, 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-01`; };

export function CalendarTab({ uid }: { uid?: number } = {}) {
  const { me, act, api } = useData();
  const t = today();
  const [mode, setMode] = useState<'month' | 'week'>('month');
  const [cursor, setCursor] = useState(t);
  const [sel, setSel] = useState(t);
  const q = useQuery(async a => ({ cal: (await a.calendar(uid).catch(() => [])) as Enrollment[], cls: (me!.modules.classes && !uid ? await a.classes().catch(() => []) : []) as Klass[] }), [uid]);
  if (!q.data) return <Loading />;
  const { cal, cls } = q.data, days = byDate(cal), booked = cls.filter(c => c.my_status);
  const kls = (d: string) => booked.filter(c => classDate(c) === d);
  const month = monthStart(cursor), gridStart = mode === 'month' ? monday(month) : monday(cursor);
  const cells = Array.from({ length: mode === 'month' ? 42 : 7 }, (_, i) => addDays(gridStart, i));
  const weeks = [0, 1, 2, 3, 4, 5].map(w => cells.slice(w * 7, w * 7 + 7)).filter(w => w.length && (mode === 'week' || w.some(d => d.slice(0, 7) === month.slice(0, 7))));
  const move = (n: number) => setCursor(mode === 'month' ? shiftMonth(month, n) : addDays(cursor, 7 * n));
  const evs = days[sel] || [], kc = kls(sel);

  return (
    <>
      <Card style={{ padding: 10 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Button kind="plain" small label="‹" onPress={() => move(-1)} />
          <Pressable onPress={() => { setCursor(t); setSel(t); }} accessibilityLabel="Go to today"><H3>{mode === 'month' ? fmtMonth(month) : `Week of ${fmtLong(gridStart).split(',')[0]} ${+gridStart.slice(8)}`}</H3></Pressable>
          <Button kind="plain" small label="›" onPress={() => move(1)} />
        </Row>
        <Row style={{ justifyContent: 'center', marginBottom: 4 }}><Seg items={[['month', 'Month'], ['week', 'Week']]} value={mode} onChange={setMode} /></Row>
        <View style={st.week}>{DOW.map((d, i) => <Text key={i} style={st.dow}>{d}</Text>)}</View>
        {weeks.map(w => (
          <View key={w[0]} style={st.week}>
            {w.map(d => {
              const ev = days[d] || [], k = kls(d), out = mode === 'month' && d.slice(0, 7) !== month.slice(0, 7);
              return (
                <Pressable key={d} onPress={() => setSel(d)} accessibilityLabel={fmtLong(d)} style={[st.cell, mode === 'week' && { minHeight: 80 }, sel === d && st.sel, out && { opacity: 0.4 }]}>
                  <Text style={[st.num, d === t && st.today]}>{+d.slice(8)}</Text>
                  {ev.map(x => <View key={x.e.id} style={[st.bar, { backgroundColor: x.color, opacity: x.d.done ? 0.5 : 1 }]} />)}
                  {k.map(c => <View key={c.id} style={[st.bar, { backgroundColor: CAL.class }]} />)}
                </Pressable>
              );
            })}
          </View>
        ))}
      </Card>

      {cal.length || booked.length ? (
        <Card>
          <H3>On this calendar</H3>
          {booked.length ? <Row><View style={[st.dot, { backgroundColor: CAL.class }]} /><T small style={{ flex: 1 }}>Classes · {booked.filter(c => !c.past).length} upcoming</T></Row> : null}
          {cal.map(e => (
            <Row key={e.id} style={{ alignItems: 'flex-start' }}>
              <View style={[st.dot, { backgroundColor: enrColor(e), marginTop: 5 }]} />
              <View style={{ flex: 1 }}>
                <T small bold>{e.title}</T>
                <T small mut>{e.start} to {e.end} · by {e.trainer_name}{e.scheduled_by ? ` · scheduled by ${e.scheduled_by}` : ''}{e.increment_kg ? ` · +${e.increment_kg} kg a week` : ''}</T>
              </View>
              {!e.scheduled_by || me!.role === 'trainer' ? <Button kind="ghost" small label="Remove" onPress={() => act(api.unschedule(e.id), 'Removed from your calendar')} /> : null}
            </Row>
          ))}
        </Card>
      ) : null}

      <H2>{sel === t ? 'Today' : fmtLong(sel)}</H2>
      {evs.map(ev => <DayEventCard key={ev.e.id} ev={ev} />)}
      {kc.map(c => (
        <Card key={c.id} accent={CAL.class}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}><H3>{c.title}</H3><T small mut>{fmtTime(classTime(c))} · {c.duration} min · {c.location}</T></View>
            <Text style={[st.chip, { backgroundColor: CAL.class, color: calText(CAL.class) }]}>{c.my_status === 'waitlist' ? `Waitlist #${c.my_place}` : 'Booked'}</Text>
          </Row>
        </Card>
      ))}
      {!evs.length && !kc.length ? <T mut>Nothing planned. Rest up.</T> : null}
    </>
  );
}

const st = StyleSheet.create({
  week: { flexDirection: 'row' },
  dow: { flex: 1, textAlign: 'center', fontFamily: F.semi, fontSize: 11, color: C.mut, paddingVertical: 6 },
  cell: { flex: 1, minHeight: 54, borderRadius: 8, padding: 3, gap: 2 },
  sel: { backgroundColor: C.hotBg },
  num: { fontFamily: F.semi, fontSize: 13, color: C.ink, textAlign: 'center', alignSelf: 'center', width: 24, height: 24, lineHeight: 24, borderRadius: 12, overflow: 'hidden' },
  today: { backgroundColor: C.hot, color: '#fff' },
  bar: { height: 6, borderRadius: 3 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  chip: { fontFamily: F.semi, fontSize: 12, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, overflow: 'hidden' },
});

import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { EntryCard } from '@/components/entry-card';
import { Button, Card, H2, H3, Row, Screen, T } from '@/components/ui';
import { classes, entries, entryColor } from '@/lib/demo';
import { addDays, fmtLong, fmtMonth, fmtTime, monday, today } from '@/lib/dates';
import { useStore } from '@/lib/store';
import { C, CAL, F, calText } from '@/lib/theme';

const DOW = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const monthStart = (d: string) => `${d.slice(0, 7)}-01`;
const shiftMonth = (d: string, n: number) => {
  const [y, m] = d.split('-').map(Number), x = new Date(y, m - 1 + n, 1);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-01`;
};

export default function Calendar() {
  const { user, data } = useStore();
  const t = today();
  const [month, setMonth] = useState(monthStart(t));
  const [sel, setSel] = useState(t);
  const gridStart = monday(month), gridEnd = addDays(gridStart, 41);
  const list = entries(user.id, data, gridStart, gridEnd);
  const booked = classes(user, data).filter(c => c.mine);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const weeks = [0, 1, 2, 3, 4, 5].map(w => cells.slice(w * 7, w * 7 + 7)).filter(w => w.some(d => d.slice(0, 7) === month.slice(0, 7)));
  const dayEntries = list.filter(e => e.date === sel), dayClasses = booked.filter(c => c.date === sel);
  const sources = [...new Set(list.map(e => e.source))];

  return (
    <Screen title="Calendar" sub="Your programs, AI plan and classes in one place.">
      <Card style={{ padding: 10 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Button kind="plain" small label="‹" onPress={() => setMonth(shiftMonth(month, -1))} />
          <Pressable onPress={() => { setMonth(monthStart(t)); setSel(t); }}><H3>{fmtMonth(month)}</H3></Pressable>
          <Button kind="plain" small label="›" onPress={() => setMonth(shiftMonth(month, 1))} />
        </Row>
        <View style={st.week}>{DOW.map((d, i) => <Text key={i} style={st.dow}>{d}</Text>)}</View>
        {weeks.map(w => (
          <View key={w[0]} style={st.week}>
            {w.map(d => {
              const ev = list.filter(e => e.date === d), kc = booked.filter(c => c.date === d), out = d.slice(0, 7) !== month.slice(0, 7);
              return (
                <Pressable key={d} onPress={() => setSel(d)} accessibilityLabel={fmtLong(d)} style={[st.cell, sel === d && st.sel, out && { opacity: 0.4 }]}>
                  <Text style={[st.num, d === t && st.today]}>{+d.slice(8)}</Text>
                  {ev.map(e => <View key={e.key} style={[st.bar, { backgroundColor: entryColor(e), opacity: e.done ? 0.5 : 1 }]} />)}
                  {kc.map(c => <View key={c.id} style={[st.bar, { backgroundColor: CAL.class }]} />)}
                </Pressable>
              );
            })}
          </View>
        ))}
        <Row style={{ flexWrap: 'wrap', marginTop: 8, gap: 12 }}>
          {[...sources.map(k => [k === 'trainer' ? 'From your trainer' : k === 'ai' ? 'AI planner' : 'Your program', CAL[k]] as const), ['Classes', CAL.class] as const].map(([l, c]) => (
            <Row key={l} style={{ gap: 5 }}><View style={[st.dot, { backgroundColor: c }]} /><T small mut>{l}</T></Row>
          ))}
        </Row>
      </Card>

      <H2>{sel === t ? 'Today' : fmtLong(sel)}</H2>
      {dayEntries.map(e => <EntryCard key={e.key} e={e} />)}
      {dayClasses.map(c => (
        <Card key={c.id} accent={CAL.class}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}><H3>{c.title}</H3><T small mut>{fmtTime(c.time)} · {c.minutes} min · {c.location}</T></View>
            <Text style={[st.chip, { backgroundColor: CAL.class, color: calText(CAL.class) }]}>{c.mine === 'waitlist' ? 'Waitlist' : 'Booked'}</Text>
          </Row>
        </Card>
      ))}
      {!dayEntries.length && !dayClasses.length ? <T mut>Nothing planned. Rest up.</T> : null}
    </Screen>
  );
}

const st = StyleSheet.create({
  week: { flexDirection: 'row' },
  dow: { flex: 1, textAlign: 'center', fontFamily: F.semi, fontSize: 11, color: C.mut, paddingVertical: 6 },
  cell: { flex: 1, minHeight: 54, borderRadius: 8, padding: 3, gap: 2, alignItems: 'stretch' },
  sel: { backgroundColor: C.hotBg },
  num: { fontFamily: F.semi, fontSize: 13, color: C.ink, textAlign: 'center', alignSelf: 'center', width: 24, height: 24, lineHeight: 24, borderRadius: 12, overflow: 'hidden' },
  today: { backgroundColor: C.hot, color: '#fff' },
  bar: { height: 6, borderRadius: 3 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  chip: { fontFamily: F.semi, fontSize: 12, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, overflow: 'hidden' },
});

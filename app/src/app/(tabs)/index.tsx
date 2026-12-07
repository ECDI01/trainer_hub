import { router } from 'expo-router';
import { View } from 'react-native';

import { EntryCard } from '@/components/entry-card';
import { Button, Card, H2, H3, Row, Screen, T, s } from '@/components/ui';
import { classes, entries } from '@/lib/demo';
import { addDays, fmtDay, fmtLong, fmtTime, monday, today } from '@/lib/dates';
import { useStore } from '@/lib/store';
import { C, CAL } from '@/lib/theme';

function Stat({ num, label, hot }: { num: string | number; label: string; hot?: boolean }) {
  return (
    <View style={[s.card, { flex: 1, gap: 0, backgroundColor: hot ? C.hot : C.card, borderColor: hot ? C.hot : C.line }]}>
      <T style={{ fontFamily: 'BarlowCondensed_700Bold', fontSize: 30, lineHeight: 34, color: hot ? '#fff' : C.ink }}>{num}</T>
      <T small style={{ color: hot ? '#fff' : C.mut }}>{label}</T>
    </View>
  );
}

export default function Today() {
  const { user, data } = useStore();
  const t = today(), wk = monday(t);
  const all = entries(user.id, data, wk, addDays(t, 6));
  const now = all.filter(e => e.date === t);
  const next = all.filter(e => e.date > t).slice(0, 3);
  const doneWeek = all.filter(e => e.date >= wk && e.date <= addDays(wk, 6) && e.done).length;
  const planWeek = all.filter(e => e.date >= wk && e.date <= addDays(wk, 6)).length;
  const booked = classes(user, data).filter(c => c.mine === 'booked');
  const first = user.name.split(' ')[0];

  return (
    <Screen title={`Hi ${first}`} sub={fmtLong(t)}>
      <Row style={{ alignItems: 'stretch' }}>
        <Stat num={`${doneWeek}/${planWeek}`} label="This week" hot />
        <Stat num={`🔥 ${user.streakWeeks}`} label="Week streak" />
        <Stat num={user.points.toLocaleString('en-AU')} label={`Level ${user.level}`} />
      </Row>

      <H2>Today</H2>
      {now.length ? now.map(e => <EntryCard key={e.key} e={e} />) : (
        <Card><H3>Rest day</H3><T mut small>Nothing planned today. Recover, or book a class.</T>
          <Row style={{ justifyContent: 'flex-end' }}><Button kind="ghost" small label="Find a class" onPress={() => router.push('/classes')} /></Row></Card>
      )}

      {booked[0] ? (
        <Card accent={CAL.class}>
          <T small mut>Next class</T>
          <H3>{booked[0].title}</H3>
          <T small mut>{fmtDay(booked[0].date)}, {fmtTime(booked[0].time)} · {booked[0].location}</T>
        </Card>
      ) : null}

      <H2>Coming up</H2>
      {next.length ? next.map(e => <EntryCard key={e.key} e={e} compact />) : <T mut>Nothing else this week.</T>}
    </Screen>
  );
}

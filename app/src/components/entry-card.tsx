import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, Card, H3, Pill, Row, T } from '@/components/ui';
import { entryColor, type Entry } from '@/lib/demo';
import { fmtDay, today } from '@/lib/dates';

const SOURCE = { trainer: 'Set by your trainer', program: 'Your program', ai: 'AI planner' } as const;

export function EntryCard({ e, compact }: { e: Entry; compact?: boolean }) {
  const isToday = e.date === today();
  return (
    <Card accent={entryColor(e)}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1, gap: 2 }}>
          <T small mut>{isToday ? SOURCE[e.source] : `${fmtDay(e.date)} · ${SOURCE[e.source]}`}</T>
          <H3>{e.workout.title}</H3>
          <T small mut>{e.source === 'ai' ? 'Built around your recovery' : `${e.label} · week ${e.week}`}{e.source === 'trainer' ? ` · by ${e.by}` : ''}</T>
        </View>
        {e.done ? <Pill tone="ok">Done</Pill> : null}
      </Row>
      {!compact
        ? e.workout.items.map(it => (
            <Row key={it.exercise} style={{ justifyContent: 'space-between' }}>
              <T small style={{ flex: 1 }}>{it.exercise}</T>
              <T small mut>{it.sets} × {it.reps}{it.kg != null ? ` · ${it.kg} kg` : ''}</T>
            </Row>
          ))
        : null}
      {!e.done && e.date <= today() ? (
        <Row style={{ justifyContent: 'flex-end', marginTop: 6 }}>
          <Button label={isToday ? 'Start workout' : 'Log it now'} onPress={() => router.push({ pathname: '/workout/[key]', params: { key: e.key } })} />
        </Row>
      ) : null}
    </Card>
  );
}

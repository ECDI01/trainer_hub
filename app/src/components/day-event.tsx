import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, Card, H3, Pill, Row, T } from '@/components/ui';
import { enrLabel, type DayEvent } from '@/lib/cal';
import { fmtDay, today } from '@/lib/dates';

export const startWorkout = (workoutId: number, add?: number) => router.push({ pathname: '/log', params: { id: String(workoutId), ...(add !== undefined ? { add: String(add) } : {}) } });

export function DayEventCard({ ev, compact, showDate }: { ev: DayEvent; compact?: boolean; showDate?: boolean }) {
  const { e, d, color } = ev, t = today(), w = d.workout!;
  return (
    <Card accent={color}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1, gap: 2 }}>
          <T small mut>{showDate ? `${fmtDay(d.date)} · ` : ''}{enrLabel(e)}</T>
          <H3>{w.title}</H3>
          <T small mut>{e.title} · week {d.week}{d.add_kg ? ` · +${d.add_kg} kg` : ''}</T>
        </View>
        {d.done ? <Pill tone="ok">Done</Pill> : null}
      </Row>
      {!compact ? w.items.map((it, i) => (
        <Row key={i} style={{ justifyContent: 'space-between' }}>
          <T small style={{ flex: 1 }}>{it.name}</T>
          <T small mut>{it.sets} × {it.reps}{it.weight_kg ? ` · ${it.weight_kg} kg` : ''}</T>
        </Row>
      )) : null}
      {!d.done && d.date <= t ? (
        <Row style={{ justifyContent: 'flex-end', marginTop: 6 }}>
          <Button label={d.date === t ? 'Start workout' : 'Log it now'} onPress={() => startWorkout(w.id, d.add_kg)} />
        </Row>
      ) : null}
    </Card>
  );
}

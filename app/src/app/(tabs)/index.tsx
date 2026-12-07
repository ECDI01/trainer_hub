import { useState } from 'react';

import { Screen, Seg } from '@/components/ui';
import { useData } from '@/lib/data';
import { CalendarTab } from '@/screens/train/calendar';
import { ClassesTab } from '@/screens/train/classes';
import { PlannerTab } from '@/screens/train/planner';
import { ProgramsTab } from '@/screens/train/programs';
import { TodayTab } from '@/screens/train/today';
import { WorkoutsTab } from '@/screens/train/workouts';

type Key = 'today' | 'calendar' | 'planner' | 'store' | 'classes' | 'workouts';

export default function Train() {
  const { me } = useData();
  const m = me?.modules ?? {};
  const locked: string[] = me?.locked ?? [];
  const member = me?.role === 'client' || me?.role === 'solo';
  const items: [Key, string][] = [
    ['today', 'Today'],
    ['calendar', 'Calendar'],
    ...(member && (m.planner || locked.includes('planner')) ? [['planner', 'AI planner'] as [Key, string]] : []),
    ...(m.sell_programs ? [['store', 'Programs'] as [Key, string]] : []),
    ...(m.classes ? [['classes', 'Classes'] as [Key, string]] : []),
    ['workouts', 'Workouts'],
  ];
  const [tab, setTab] = useState<Key>('today');
  const cur = items.some(i => i[0] === tab) ? tab : 'today';
  const go = (t: string) => setTab(t as Key);
  return (
    <Screen title="Train" sub={me ? `Hi ${me.name.split(' ')[0]}` : undefined} top={<Seg scroll items={items} value={cur} onChange={setTab} />}>
      {cur === 'today' && <TodayTab go={go} />}
      {cur === 'calendar' && <CalendarTab />}
      {cur === 'planner' && <PlannerTab />}
      {cur === 'store' && <ProgramsTab />}
      {cur === 'classes' && <ClassesTab />}
      {cur === 'workouts' && <WorkoutsTab />}
    </Screen>
  );
}

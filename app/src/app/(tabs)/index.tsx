import { useState } from 'react';

import { Screen, Seg } from '@/components/ui';
import { useData } from '@/lib/data';
import { CalendarTab } from '@/screens/train/calendar';
import { ClassesTab } from '@/screens/train/classes';
import { PlannerTab } from '@/screens/train/planner';
import { ProgramsTab } from '@/screens/train/programs';
import { TodayTab } from '@/screens/train/today';
import { WorkoutsTab } from '@/screens/train/workouts';
import { AdminOverview, AppTodo } from '@/screens/admin/admin';
import { Library, TrainerPrograms } from '@/screens/trainer/training';

type Key = 'today' | 'calendar' | 'planner' | 'store' | 'classes' | 'workouts';

export default function Home() {
  const { me } = useData();
  if (me?.role === 'trainer') return <TrainerHome />;
  if (me?.role === 'admin') return <AdminHome />;
  return <Train />;
}

function TrainerHome() {
  const [tab, setTab] = useState<'workouts' | 'programs' | 'library'>('workouts');
  return (
    <Screen title="Training" top={<Seg items={[['workouts', 'Workouts'], ['programs', 'Programs'], ['library', 'Exercises']]} value={tab} onChange={setTab} />}>
      {tab === 'workouts' && <WorkoutsTab />}
      {tab === 'programs' && <TrainerPrograms />}
      {tab === 'library' && <Library />}
    </Screen>
  );
}

function AdminHome() {
  const [tab, setTab] = useState<'overview' | 'todo'>('overview');
  return (
    <Screen title="Overview" top={<Seg items={[['overview', 'Overview'], ['todo', 'App to-do']]} value={tab} onChange={setTab} />}>
      {tab === 'overview' && <AdminOverview />}
      {tab === 'todo' && <AppTodo />}
    </Screen>
  );
}

function Train() {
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

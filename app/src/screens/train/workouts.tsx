import { router } from 'expo-router';
import { Alert, View } from 'react-native';

import { startWorkout } from '@/components/day-event';
import { Button, Card, Empty, H3, Loading, Row, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import type { Workout } from '@/lib/types';

export function WorkoutsTab() {
  const { me, act, api } = useData();
  const q = useQuery(async a => (await a.workouts()) as Workout[]);
  if (!q.data) return <Loading />;
  const canEdit = (w: Workout) => me!.role === 'admin' || w.trainer_id === me!.id;
  const del = (w: Workout) => Alert.alert(`Delete ${w.title}?`, 'It will be removed from your workouts.', [
    { text: 'Keep', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: () => act(api.deleteWorkout(w.id), 'Workout deleted') },
  ]);
  const build = me!.role !== 'client';
  return (
    <>
      {build ? <Row style={{ justifyContent: 'flex-end' }}><Button label="+ New workout" onPress={() => router.push('/builder')} /></Row> : null}
      {q.data.length ? q.data.map(w => (
        <Card key={w.id}>
          <H3>{w.title}</H3>
          <T small mut numberOfLines={2}>{w.items.map(i => i.exercise_name).join(', ')}</T>
          {me!.role === 'trainer' && w.assigned_to?.length ? <T small mut>Assigned to {w.assigned_to.length} client{w.assigned_to.length === 1 ? '' : 's'}</T> : null}
          <Row style={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            {canEdit(w) ? <><Button kind="ghost" small label="Delete" onPress={() => del(w)} /><Button kind="ghost" small label="Edit" onPress={() => router.push({ pathname: '/builder', params: { id: String(w.id) } })} /></> : null}
            {me!.role !== 'trainer' && me!.role !== 'admin' ? <Button small label="Start" onPress={() => startWorkout(w.id)} /> : null}
          </Row>
        </Card>
      )) : <View><Empty>{build ? 'No workouts yet. Build your first one.' : 'Your trainer has not given you any workouts yet.'}</Empty></View>}
    </>
  );
}

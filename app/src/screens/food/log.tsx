import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { Meter } from '@/components/chart';
import { energy } from '@/components/food-picker';
import { Button, Card, DateStep, ErrorBox, Field, H3, Loading, Row, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import { today } from '@/lib/dates';
import { C } from '@/lib/theme';

type Entry = { id: number; meal: string; name: string; grams: number | null; servings: number | null; kj: number; protein: number; fat: number; carbs: number };
const MEALS = ['breakfast', 'lunch', 'dinner', 'snacks'];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function FoodLogTab() {
  const { me, act } = useData();
  const [date, setDate] = useState(today());
  const q = useQuery(a => a.foodDay(date), [date]);
  const [editT, setEditT] = useState<string | null>(null);
  const u = me?.energy_unit;
  if (q.loading && !q.data) return <Loading />;
  if (q.error || !q.data) return <ErrorBox error={q.error ?? 'No data'} />;
  const d = q.data;
  const left = d.target_kj - d.totals.kj;
  const del = (e: Entry) => Alert.alert('Remove this?', e.name, [{ text: 'Keep', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => act(api => api.deleteFood(e.id), 'Removed') }]);
  return (
    <>
      <DateStep value={date} onChange={setDate} />
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <H3>{energy(d.totals.kj, u)}</H3>
          <Pressable onPress={() => setEditT(editT == null ? String(d.target_kj) : null)} accessibilityRole="button"><T small mut>of {energy(d.target_kj, u)} ✎</T></Pressable>
        </Row>
        <Meter value={d.totals.kj} max={d.target_kj} />
        <T small mut>{left >= 0 ? `${energy(left, u)} left` : `${energy(-left, u)} over`}</T>
        <T small>Protein {Math.round(d.totals.protein)} g · Fat {Math.round(d.totals.fat)} g · Carbs {Math.round(d.totals.carbs)} g</T>
        {editT != null && (
          <Row style={{ alignItems: 'flex-end' }}>
            <Field label="Daily target (kJ)" value={editT} onChangeText={setEditT} keyboardType="number-pad" />
            <Button small label="Save" onPress={() => act(api => api.setKjTarget(editT), 'Target saved').then(r => r && setEditT(null))} />
          </Row>
        )}
      </Card>
      {MEALS.map(m => {
        const items: Entry[] = d.entries.filter((e: Entry) => e.meal === m);
        const kj = items.reduce((s, e) => s + e.kj, 0);
        return (
          <Card key={m}>
            <Row style={{ justifyContent: 'space-between' }}>
              <H3>{cap(m)}</H3>
              <T small mut>{kj ? energy(kj, u) : ''}</T>
            </Row>
            {items.map(e => (
              <Pressable key={e.id} onLongPress={() => del(e)} accessibilityHint="Long press to remove">
                <Row style={{ justifyContent: 'space-between' }}>
                  <View style={{ flex: 1 }}><T small>{e.name}</T><T small mut>{e.grams ? `${e.grams} g` : `${e.servings} serve${e.servings === 1 ? '' : 's'}`} · Protein {e.protein} g · Fat {e.fat} g · Carbs {e.carbs} g</T></View>
                  <T small>{energy(e.kj, u)}</T>
                  <Pressable onPress={() => del(e)} hitSlop={10} accessibilityLabel={`Remove ${e.name}`}><T small style={{ color: C.mut }}>✕</T></Pressable>
                </Row>
              </Pressable>
            ))}
            <Button small kind="ghost" label={`+ Add to ${m}`} onPress={() => router.push({ pathname: '/food-add', params: { date, meal: m, to: 'log' } })} />
          </Card>
        );
      })}
    </>
  );
}

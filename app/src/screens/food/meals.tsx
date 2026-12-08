import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { energy } from '@/components/food-picker';
import { Button, Card, ErrorBox, Field, H2, H3, Loading, Row, Seg, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import { addDays, fmtDay, monday, today } from '@/lib/dates';
import { C } from '@/lib/theme';

type Item = { id: number; meal: string; name: string; amount: string; kj: number; protein: number; logged: boolean };
type Day = { date: string; items: Item[]; totals: { kj: number; protein: number } };

export function MealsTab() {
  const { me } = useData();
  const [wk, setWk] = useState(monday(today()));
  const [view, setView] = useState<'plan' | 'shop'>('plan');
  return (
    <>
      <Row style={{ justifyContent: 'space-between' }}>
        <Button small kind="ghost" label="‹" onPress={() => setWk(addDays(wk, -7))} />
        <T bold numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>Week of {fmtDay(wk)}</T>
        <Button small kind="ghost" label="›" onPress={() => setWk(addDays(wk, 7))} />
      </Row>
      {me?.modules.shopping_list ? <Seg items={[['plan', 'Meal plan'], ['shop', 'Shopping list']]} value={view} onChange={setView} /> : null}
      {view === 'plan' ? <Plan wk={wk} /> : <Shopping wk={wk} />}
    </>
  );
}

function Plan({ wk }: { wk: string }) {
  const { me, act } = useData();
  const q = useQuery(a => a.mealPlan(me!.id, wk), [wk]);
  if (q.loading && !q.data) return <Loading />;
  if (q.error || !q.data) return <ErrorBox error={q.error ?? 'No data'} />;
  const u = me?.energy_unit;
  return (
    <>
      <Row>
        <Button small kind="ghost" label="Copy last week" onPress={() => act(api => api.copyPlanWeek(me!.id, wk), 'Copied last week')} />
      </Row>
      {q.data.days.map((d: Day) => (
        <Card key={d.date} accent={d.date === today() ? C.hot : undefined}>
          <Row style={{ justifyContent: 'space-between' }}>
            <H3>{fmtDay(d.date)}</H3>
            <T small mut>{d.totals.kj ? `${energy(d.totals.kj, u)} of ${energy(q.data.target_kj, u)}` : ''}</T>
          </Row>
          {d.items.map(it => (
            <Row key={it.id} style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <T small>{it.name}</T>
                <T small mut>{it.meal} · {it.amount} · {energy(it.kj, u)}</T>
              </View>
              {it.logged ? <T small style={{ color: C.good }}>Logged ✓</T> : d.date <= today() ? <Button small kind="ghost" label="Log" onPress={() => act(api => api.logPlanItem(it.id), 'Logged to your food diary')} /> : null}
              <Pressable hitSlop={10} accessibilityLabel={`Remove ${it.name}`} onPress={() => Alert.alert('Remove from plan?', it.name, [{ text: 'Keep', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => act(api => api.deletePlanItem(it.id), 'Removed') }])}><T small mut>✕</T></Pressable>
            </Row>
          ))}
          <Button small kind="ghost" label="+ Add" onPress={() => router.push({ pathname: '/food-add', params: { date: d.date, meal: 'dinner', to: 'plan' } })} />
        </Card>
      ))}
    </>
  );
}

function Shopping({ wk }: { wk: string }) {
  const { act } = useData();
  const q = useQuery(a => a.shopping(wk), [wk]);
  const [add, setAdd] = useState('');
  if (q.loading && !q.data) return <Loading />;
  if (q.error || !q.data) return <ErrorBox error={q.error ?? 'No data'} />;
  type It = { key: string; name: string; amount?: string; checked: boolean };
  const aisles: { name: string; items: It[] }[] = [...q.data.aisles, ...(q.data.extra?.length ? [{ name: 'Extras', items: q.data.extra }] : [])];
  return (
    <>
      <T small mut>Built from this week&apos;s meal plan. Tick things off as you shop.</T>
      <Row style={{ alignItems: 'flex-end' }}>
        <Field label="Add an item" value={add} onChangeText={setAdd} placeholder="e.g. paper towel" />
        <Button small label="Add" disabled={!add.trim()} onPress={() => act(api => api.shopAdd(wk, add.trim())).then(() => setAdd(''))} />
      </Row>
      {aisles.map(a => (
        <Card key={a.name}>
          <H3>{a.name}</H3>
          {a.items.map(i => (
            <Pressable key={i.key} onPress={() => act(api => api.shopToggle(wk, i.key))} accessibilityRole="checkbox" accessibilityState={{ checked: i.checked }} accessibilityLabel={`${i.name}${i.amount ? `, ${i.amount}` : ''}`}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 8, borderTopWidth: 1, borderColor: C.soft, opacity: pressed ? 0.6 : 1 })}>
              <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: i.checked ? C.good : C.line, backgroundColor: i.checked ? C.good : C.card, alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
                {i.checked ? <T small bold style={{ color: '#fff' }}>✓</T> : null}
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T style={i.checked ? { color: C.mut, textDecorationLine: 'line-through' } : undefined}>{i.name}</T>
                {i.amount ? <T small mut>{i.amount}</T> : null}
              </View>
            </Pressable>
          ))}
        </Card>
      ))}
      {!aisles.length && <H2>Nothing to buy yet</H2>}
      <Row><Button small kind="ghost" label="Clear ticks" onPress={() => act(api => api.shopClear(wk), 'Cleared')} /></Row>
    </>
  );
}

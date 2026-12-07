import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { energy, FoodPicker, type Food } from '@/components/food-picker';
import { Button, Card, Field, H3, Row, T } from '@/components/ui';
import { useData } from '@/lib/data';
import { C } from '@/lib/theme';

type Ing = { food_id: number; name: string; grams: string; kj: number; protein: number };

export default function RecipeEdit() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { api, me, act } = useData();
  const [title, setTitle] = useState('');
  const [servings, setServings] = useState('1');
  const [method, setMethod] = useState('');
  const [ings, setIngs] = useState<Ing[]>([]);
  const [picking, setPicking] = useState(false);

  useEffect(() => {
    if (!id) return;
    (async () => {
      const r = await api.recipe(+id);
      const foods: Food[] = await api.allFoods();
      const byId = new Map(foods.map(f => [f.id, f]));
      setTitle(r.title); setServings(String(r.servings)); setMethod(r.method || '');
      setIngs(r.ingredients.map((i: { food_id: number; grams: number; name: string }) => ({ food_id: i.food_id, name: i.name, grams: String(i.grams), kj: byId.get(i.food_id)?.kj ?? 0, protein: byId.get(i.food_id)?.protein ?? 0 })));
    })();
  }, [api, id]);

  const totKj = ings.reduce((s, i) => s + (i.kj * (+i.grams || 0)) / 100, 0);
  const totP = ings.reduce((s, i) => s + (i.protein * (+i.grams || 0)) / 100, 0);
  const n = Math.max(1, +servings || 1);
  const save = async () => {
    const r = await act(a => a.saveRecipe({ id: id ? +id : undefined, title, servings: n, method, ingredients: ings.map(i => ({ food_id: i.food_id, grams: +i.grams })) }), 'Recipe saved');
    if (r) router.back();
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: id ? 'Edit recipe' : 'New recipe' }} />
      <Field label="Name" value={title} onChangeText={setTitle} placeholder="e.g. Chicken burrito bowl" />
      <Field label="Makes how many serves" value={servings} onChangeText={setServings} keyboardType="number-pad" />
      <Card>
        <H3>Ingredients</H3>
        {ings.map((i, k) => (
          <Row key={k}>
            <T small style={{ flex: 2 }}>{i.name}</T>
            <View style={{ width: 80 }}><Field label="Grams" value={i.grams} onChangeText={v => setIngs(ings.map((x, j) => (j === k ? { ...x, grams: v } : x)))} keyboardType="decimal-pad" style={{ width: 80 }} /></View>
            <Pressable onPress={() => setIngs(ings.filter((_, j) => j !== k))} accessibilityLabel={`Remove ${i.name}`} hitSlop={10}><T mut>✕</T></Pressable>
          </Row>
        ))}
        {ings.length ? <T small mut>Per serve: {energy(totKj / n, me?.energy_unit)} · Protein {Math.round((totP / n) * 10) / 10} g</T> : <T small mut>Add the foods that go in it.</T>}
        <Button small kind="ghost" label={picking ? 'Close' : '+ Add ingredient'} onPress={() => setPicking(!picking)} />
        {picking && (
          <View style={{ borderTopWidth: 1, borderColor: C.line, paddingTop: 10 }}>
            <FoodPicker onPick={f => { setIngs([...ings, { food_id: f.id, name: f.name, grams: String(f.serving_g || 100), kj: f.kj, protein: f.protein }]); setPicking(false); }} />
          </View>
        )}
      </Card>
      <Field label="Method" value={method} onChangeText={setMethod} multiline placeholder="Steps to make it" />
      <Button label="Save recipe" onPress={save} disabled={!title.trim() || !ings.length} />
    </ScrollView>
  );
}

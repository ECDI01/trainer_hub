import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { energy, FoodPicker, type Food } from '@/components/food-picker';
import { Button, Card, Chip, Field, H3, Row, Seg, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import { fmtDay, today } from '@/lib/dates';
import { C } from '@/lib/theme';

const MEALS = ['breakfast', 'lunch', 'dinner', 'snacks'] as const;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
type Recipe = { id: number; title: string; servings: number; per: { kj: number; protein: number; fat: number; carbs: number }; author_name: string };

/** Add a food or recipe to the food log (to=log) or to the meal plan (to=plan). */
export default function FoodAdd() {
  const p = useLocalSearchParams<{ date?: string; meal?: string; to?: string; uid?: string }>();
  const { me, act } = useData();
  const plan = p.to === 'plan';
  const [meal, setMeal] = useState<string>(p.meal && MEALS.includes(p.meal as never) ? p.meal : 'snacks');
  const [src, setSrc] = useState<'foods' | 'recipes'>('foods');
  const [food, setFood] = useState<Food | null>(null);
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [grams, setGrams] = useState('');
  const [serv, setServ] = useState('1');
  const recipes = useQuery(async a => {
    const [mine, saved, lib] = await Promise.all([a.recipes('mine'), a.recipes('saved').catch(() => []), a.recipes('library')]);
    const seen = new Set<number>();
    return [...mine, ...saved, ...lib].filter((r: Recipe) => !seen.has(r.id) && seen.add(r.id));
  });
  const date = p.date || today();

  const save = async () => {
    const d: Record<string, unknown> = { date, meal, user_id: p.uid ? +p.uid : undefined };
    if (recipe) { d.recipe_id = recipe.id; d.servings = +serv || 1; } else if (food) { d.food_id = food.id; d.grams = +grams; }
    const r = await act(api => (plan ? api.addPlanItem(d) : api.logFood(d)), plan ? 'Added to your meal plan' : 'Logged');
    if (r !== undefined) router.back();
  };

  const g = +grams || 0;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: plan ? 'Add to meal plan' : 'Log food' }} />
      <T small mut>{fmtDay(date)}</T>
      <Row style={{ flexWrap: 'wrap' }}>{MEALS.map(m => <Chip key={m} radio label={cap(m)} on={meal === m} onPress={() => setMeal(m)} />)}</Row>

      {food || recipe ? (
        <Card accent={C.hot}>
          <H3>{food?.name ?? recipe?.title}</H3>
          {food ? (
            <>
              <T small mut>{energy(food.kj, me?.energy_unit)} per 100 g</T>
              <Row style={{ flexWrap: 'wrap' }}>
                {[food.serving_g, food.serving_g * 2, 100].filter((v, i, a) => v && a.indexOf(v) === i).map(v => <Chip key={v} label={v === food.serving_g ? `${food.serving_label} (${v} g)` : `${v} g`} on={g === v} onPress={() => setGrams(String(v))} />)}
              </Row>
              <Field label="Amount (grams)" value={grams} onChangeText={setGrams} keyboardType="decimal-pad" />
              {g > 0 && <T small>{energy((food.kj * g) / 100, me?.energy_unit)} · P {Math.round(food.protein * g) / 100} g · F {Math.round(food.fat * g) / 100} g · C {Math.round(food.carbs * g) / 100} g</T>}
            </>
          ) : recipe ? (
            <>
              <T small mut>{energy(recipe.per.kj, me?.energy_unit)} a serve · makes {recipe.servings}</T>
              <Field label="Servings" value={serv} onChangeText={setServ} keyboardType="decimal-pad" />
            </>
          ) : null}
          <Row>
            <Button label={plan ? 'Add to plan' : 'Log it'} onPress={save} disabled={!!food && !(g > 0)} />
            <Button kind="ghost" label="Pick another" onPress={() => { setFood(null); setRecipe(null); }} />
          </Row>
        </Card>
      ) : (
        <>
          <Seg items={[['foods', 'Foods'], ['recipes', 'Recipes']]} value={src} onChange={setSrc} />
          {src === 'foods' ? (
            <FoodPicker onPick={f => { setFood(f); setGrams(String(f.serving_g || 100)); }} />
          ) : (
            <View style={{ gap: 8 }}>
              {(recipes.data ?? []).map((r: Recipe) => (
                <Pressable key={r.id} onPress={() => setRecipe(r)} accessibilityRole="button" style={({ pressed }) => [{ padding: 12, borderRadius: 10, borderWidth: 1, borderColor: C.line, backgroundColor: pressed ? C.soft : C.card }]}>
                  <T bold>{r.title}</T>
                  <T small mut>by {r.author_name} · {energy(r.per.kj, me?.energy_unit)} a serve · P {r.per.protein} g</T>
                </Pressable>
              ))}
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}

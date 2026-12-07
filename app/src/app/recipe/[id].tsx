import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Alert, Pressable, ScrollView } from 'react-native';

import { energy } from '@/components/food-picker';
import { Button, Card, ErrorBox, H2, H3, Loading, Row, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import { today } from '@/lib/dates';
import { C } from '@/lib/theme';
import type { Recipe } from '@/screens/food/recipes';

export default function RecipeDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me, act } = useData();
  const q = useQuery(a => a.recipe(+id) as Promise<Recipe>, [id]);
  if (q.loading && !q.data) return <Loading />;
  if (q.error || !q.data) return <ErrorBox error={q.error ?? 'Not found'} />;
  const r = q.data;
  const u = me?.energy_unit;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 60 }}>
      <Stack.Screen options={{ title: r.title }} />
      <T small mut>by {r.author_name} · makes {r.servings} serve{r.servings === 1 ? '' : 's'}{r.save_count ? ` · saved by ${r.save_count}` : ''}</T>
      <Card accent={C.hot}>
        <H3>Per serve</H3>
        <Row style={{ flexWrap: 'wrap', gap: 14 }}>
          <T small bold>{energy(r.per.kj, u)}</T><T small>Protein {r.per.protein} g</T><T small>Fat {r.per.fat} g</T><T small>Carbs {r.per.carbs} g</T>
        </Row>
      </Card>
      <Row style={{ flexWrap: 'wrap' }}>
        <Button small label="Log a serve today" onPress={() => act(api => api.logFood({ recipe_id: r.id, servings: 1, date: today(), meal: 'dinner' }), 'Logged to dinner')} />
        {me?.modules.meal_planner ? <Button small kind="ghost" label="Add to meal plan" onPress={() => router.push({ pathname: '/food-add', params: { to: 'plan', date: today(), meal: 'dinner' } })} /> : null}
        {!r.mine && <Button small kind="ghost" label={r.saved ? 'Saved ✓' : 'Save'} onPress={() => act(api => api.toggleSaveRecipe(r.id), r.saved ? 'Removed from saved' : 'Saved')} />}
      </Row>
      <H2>Ingredients</H2>
      <Card>
        {r.ingredients.map((i, n) => <Row key={n} style={{ justifyContent: 'space-between' }}><T small style={{ flex: 1 }}>{i.name}</T><T small mut>{i.grams} g</T></Row>)}
      </Card>
      {r.method ? (<><H2>Method</H2><Card><T>{r.method}</T></Card></>) : null}
      {!r.mine && r.status === 'published' ? (
        <Card>
          <H3>Your rating</H3>
          <Row>
            {[1, 2, 3, 4, 5].map(n => (
              <Pressable key={n} onPress={() => act(api => api.rateRecipe(r.id, n), 'Thanks for rating')} accessibilityLabel={`${n} stars`} hitSlop={6}>
                <T style={{ fontSize: 30, color: (r.my_rating ?? 0) >= n ? C.hot : C.line }}>★</T>
              </Pressable>
            ))}
          </Row>
        </Card>
      ) : null}
      {r.mine ? (
        <Row style={{ flexWrap: 'wrap' }}>
          <Button small kind="ghost" label="Edit" onPress={() => router.push({ pathname: '/recipe-edit', params: { id: r.id } })} />
          {me?.modules.recipe_library && r.status === 'private' ? <Button small kind="ghost" label="Share to the library" onPress={() => act(api => api.shareRecipe(r.id), 'Sent for review. It shows in the library once approved.')} /> : null}
          <Button small kind="plain" label="Delete" onPress={() => Alert.alert('Delete this recipe?', r.title, [{ text: 'Keep', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: async () => { await act(api => api.deleteRecipe(r.id), 'Deleted'); router.back(); } }])} />
        </Row>
      ) : null}
    </ScrollView>
  );
}

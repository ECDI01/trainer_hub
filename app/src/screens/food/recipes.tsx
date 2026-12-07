import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable } from 'react-native';

import { energy } from '@/components/food-picker';
import { Button, Empty, ErrorBox, Loading, Pill, Row, Seg, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import { C } from '@/lib/theme';

export type Recipe = {
  id: number; title: string; servings: number; method: string; status: string; author_name: string; mine: boolean; saved: boolean; save_count: number;
  rating: number | null; ratings_count: number; my_rating: number | null;
  ingredients: { food_id: number; grams: number; name: string; kj: number }[];
  per: { kj: number; protein: number; fat: number; carbs: number };
};
const STATUS: Record<string, string> = { private: 'Only you', pending: 'Waiting for review', published: 'In the library', rejected: 'Not approved' };

export function RecipesTab() {
  const { me } = useData();
  const lib = me?.modules.recipe_library;
  const [scope, setScope] = useState<'library' | 'mine' | 'saved'>(lib ? 'library' : 'mine');
  const q = useQuery(a => a.recipes(scope), [scope]);
  return (
    <>
      <Row style={{ justifyContent: 'space-between' }}>
        {lib ? <Seg items={[['library', 'Library'], ['mine', 'Mine'], ['saved', 'Saved']]} value={scope} onChange={setScope} /> : <T bold>My recipes</T>}
        <Button small label="+ New" onPress={() => router.push('/recipe-edit')} />
      </Row>
      {q.loading && !q.data ? <Loading /> : q.error ? <ErrorBox error={q.error} /> : !q.data?.length ? (
        <Empty>{scope === 'mine' ? 'Create your first recipe. Share it and others can cook it too.' : scope === 'saved' ? 'Recipes you save from the library show up here.' : 'No recipes yet.'}</Empty>
      ) : (
        q.data.map((r: Recipe) => (
          <Pressable key={r.id} onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: r.id } })} accessibilityRole="button"
            style={({ pressed }) => [{ padding: 14, borderRadius: 14, borderWidth: 1, borderColor: C.line, backgroundColor: pressed ? C.soft : C.card, gap: 4 }]}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T bold style={{ flex: 1 }}>{r.title}</T>
              {r.rating ? <T small>★ {r.rating} <T small mut>({r.ratings_count})</T></T> : null}
            </Row>
            <T small mut>by {r.author_name} · {energy(r.per.kj, me?.energy_unit)} a serve · P {r.per.protein} g · F {r.per.fat} g · C {r.per.carbs} g</T>
            {r.mine && scope === 'mine' ? <Pill tone={r.status === 'published' ? 'ok' : r.status === 'rejected' ? 'hot' : 'plain'}>{STATUS[r.status] ?? r.status}</Pill> : null}
          </Pressable>
        ))
      )}
    </>
  );
}

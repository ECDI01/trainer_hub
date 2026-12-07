import { useState } from 'react';

import { Empty, Screen, Seg } from '@/components/ui';
import { useData } from '@/lib/data';
import { HabitsTab } from '@/screens/food/habits';
import { FoodLogTab } from '@/screens/food/log';
import { MealsTab } from '@/screens/food/meals';
import { RecipesTab } from '@/screens/food/recipes';

type Key = 'log' | 'meals' | 'recipes' | 'habits';

export default function Food() {
  const { me } = useData();
  const m = me?.modules ?? {};
  const items = ([['log', 'Food log', m.food_logging], ['meals', 'Meal plan', m.meal_planner], ['recipes', 'Recipes', m.recipes], ['habits', 'Habits', m.habits]] as [Key, string, boolean][])
    .filter(i => i[2]).map(([k, l]) => [k, l] as [Key, string]);
  const [tab, setTab] = useState<Key>('log');
  const cur = items.some(i => i[0] === tab) ? tab : items[0]?.[0];
  return (
    <Screen title="Nutrition" top={items.length ? <Seg scroll items={items} value={cur!} onChange={setTab} /> : null}>
      {!items.length && <Empty>Nutrition is switched off on this site.</Empty>}
      {cur === 'log' && <FoodLogTab />}
      {cur === 'meals' && <MealsTab />}
      {cur === 'recipes' && <RecipesTab />}
      {cur === 'habits' && <HabitsTab />}
    </Screen>
  );
}

import { useState } from 'react';

import { Screen, Seg } from '@/components/ui';
import { useData } from '@/lib/data';
import { ChartsTab } from '@/screens/progress/charts';
import { RewardsTab } from '@/screens/progress/rewards';
import { WeightTab } from '@/screens/progress/weight';

type Key = 'charts' | 'weight' | 'rewards';

export default function Progress() {
  const { me } = useData();
  const m = me?.modules ?? {};
  const items: [Key, string][] = [['charts', 'Charts'], ...(m.weight_loss ? [['weight', 'Weight'] as [Key, string]] : []), ...(m.points || m.streaks ? [['rewards', 'Rewards'] as [Key, string]] : [])];
  const [tab, setTab] = useState<Key>('charts');
  const cur = items.some(i => i[0] === tab) ? tab : 'charts';
  return (
    <Screen title="Progress" top={<Seg items={items} value={cur} onChange={setTab} />}>
      {cur === 'charts' && <ChartsTab />}
      {cur === 'weight' && <WeightTab />}
      {cur === 'rewards' && <RewardsTab />}
    </Screen>
  );
}

import { useState } from 'react';

import { Screen, Seg } from '@/components/ui';
import { useData } from '@/lib/data';
import { Listing, TrainerBilling, TrainerClasses } from '@/screens/trainer/business';

type Key = 'classes' | 'listing' | 'billing';

export default function Business() {
  const { me } = useData();
  const m = me?.modules ?? {};
  const items = ([['classes', 'Classes', m.classes], ['listing', 'Marketplace', m.marketplace], ['billing', 'Billing', m.payments]] as [Key, string, boolean][]).filter(i => i[2]).map(([k, l]) => [k, l] as [Key, string]);
  const [tab, setTab] = useState<Key>('classes');
  const cur = items.some(i => i[0] === tab) ? tab : items[0]?.[0];
  return (
    <Screen title="Business" top={items.length ? <Seg items={items} value={cur!} onChange={setTab} /> : null}>
      {cur === 'classes' && <TrainerClasses />}
      {cur === 'listing' && <Listing />}
      {cur === 'billing' && <TrainerBilling />}
    </Screen>
  );
}

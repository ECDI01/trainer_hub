import { useState } from 'react';

import { Empty, Screen, Seg } from '@/components/ui';
import { useData } from '@/lib/data';
import { BuddiesTab } from '@/screens/community/buddies';
import { ChallengesTab } from '@/screens/community/challenges';
import { FeedTab } from '@/screens/community/feed';
import { GymsTab } from '@/screens/community/gyms';
import { TrainersTab } from '@/screens/community/trainers';

type Key = 'feed' | 'challenges' | 'buddies' | 'gyms' | 'trainers';

export default function Community() {
  const { me } = useData();
  const m = me?.modules ?? {};
  const member = me?.role === 'client' || me?.role === 'solo';
  const items = ([
    ['feed', 'Feed', m.social_feed],
    ['challenges', 'Challenges', m.challenges || m.leaderboards || m.buddy_challenges],
    ['buddies', 'Buddies', m.gym_buddies && member],
    ['gyms', 'Gyms', m.gym_directory],
    ['trainers', 'Find a trainer', m.marketplace && member],
  ] as [Key, string, boolean][]).filter(i => i[2]).map(([k, l]) => [k, l] as [Key, string]);
  const [tab, setTab] = useState<Key>('feed');
  const cur = items.some(i => i[0] === tab) ? tab : items[0]?.[0];
  return (
    <Screen title="Community" top={items.length ? <Seg scroll items={items} value={cur!} onChange={setTab} /> : null}>
      {!items.length && <Empty>Community features are switched off on this site.</Empty>}
      {cur === 'feed' && <FeedTab />}
      {cur === 'challenges' && <ChallengesTab />}
      {cur === 'buddies' && <BuddiesTab />}
      {cur === 'gyms' && <GymsTab />}
      {cur === 'trainers' && <TrainersTab />}
    </Screen>
  );
}

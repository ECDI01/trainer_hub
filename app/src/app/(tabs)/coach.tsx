import { useState } from 'react';

import { Empty, Screen, Seg } from '@/components/ui';
import { useData } from '@/lib/data';
import { ChatsTab } from '@/screens/coach/chats';
import { CheckinsTab } from '@/screens/coach/checkins';
import { FormChecksTab } from '@/screens/coach/formchecks';

type Key = 'chat' | 'checkins' | 'form';

export default function Coach() {
  const { me } = useData();
  const m = me?.modules ?? {};
  const items = ([['chat', 'Messages', m.chat], ['checkins', 'Check-ins', m.checkins], ['form', 'Form checks', m.form_checks]] as [Key, string, boolean][]).filter(i => i[2]).map(([k, l]) => [k, l] as [Key, string]);
  const [tab, setTab] = useState<Key>('chat');
  const cur = items.some(i => i[0] === tab) ? tab : items[0]?.[0];
  const coach = me?.trainers?.[0]?.name;
  return (
    <Screen title="Coach" sub={coach ? `Your trainer: ${coach}` : undefined} top={items.length ? <Seg scroll items={items} value={cur!} onChange={setTab} /> : null}>
      {!items.length && <Empty>Coaching tools are switched off on this site.</Empty>}
      {cur === 'chat' && <ChatsTab />}
      {cur === 'checkins' && <CheckinsTab />}
      {cur === 'form' && <FormChecksTab />}
    </Screen>
  );
}

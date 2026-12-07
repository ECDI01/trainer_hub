import { useState } from 'react';

import { Screen, Seg } from '@/components/ui';
import { useData } from '@/lib/data';
import { ChatsTab } from '@/screens/coach/chats';
import { CheckinInbox, FormReview, Leads } from '@/screens/trainer/inbox';

type Key = 'chat' | 'checkins' | 'form' | 'leads';

export default function Inbox() {
  const { me } = useData();
  const m = me?.modules ?? {};
  const items = ([['chat', 'Messages', m.chat], ['checkins', 'Check-ins', m.checkins], ['form', 'Form checks', m.form_checks], ['leads', 'Requests', m.marketplace]] as [Key, string, boolean][]).filter(i => i[2]).map(([k, l]) => [k, l] as [Key, string]);
  const [tab, setTab] = useState<Key>('chat');
  const cur = items.some(i => i[0] === tab) ? tab : items[0]?.[0];
  return (
    <Screen title="Inbox" top={items.length ? <Seg scroll items={items} value={cur!} onChange={setTab} /> : null}>
      {cur === 'chat' && <ChatsTab />}
      {cur === 'checkins' && <CheckinInbox />}
      {cur === 'form' && <FormReview />}
      {cur === 'leads' && <Leads />}
    </Screen>
  );
}

import { Alert } from 'react-native';

import { Button, Card, Empty, H2, H3, Loading, Pill, Row, T } from '@/components/ui';
import { classDate, classTime } from '@/lib/cal';
import { useData, useQuery } from '@/lib/data';
import { fmtDay, fmtTime } from '@/lib/dates';
import type { Klass } from '@/lib/types';

export function ClassesTab() {
  const { act, api } = useData();
  const q = useQuery(async a => (await a.classes()) as Klass[]);
  if (!q.data) return <Loading />;
  const up = q.data.filter(c => !c.past), mine = up.filter(c => c.my_status), rest = up.filter(c => !c.my_status);
  const cancel = (c: Klass) => Alert.alert(c.my_status === 'waitlist' ? 'Leave the waitlist?' : 'Cancel this booking?', 'Your spot goes to the next person waiting.', [
    { text: 'Keep it', style: 'cancel' },
    { text: c.my_status === 'waitlist' ? 'Leave' : 'Cancel booking', style: 'destructive', onPress: () => act(api.cancelBooking(c.id), 'Booking cancelled') },
  ]);
  const card = (c: Klass) => (
    <Card key={c.id}>
      <H3>{c.title}</H3>
      <T small mut>{fmtDay(classDate(c))}, {fmtTime(classTime(c))} · {c.duration} min · {c.location || 'Location TBC'} · with {c.trainer_name}</T>
      {c.notes ? <T small>{c.notes}</T> : null}
      <Row style={{ justifyContent: 'flex-end', flexWrap: 'wrap', marginTop: 6 }}>
        {c.my_status === 'booked' ? <><Pill tone="hot">Booked</Pill><Button kind="ghost" small label="Cancel booking" onPress={() => cancel(c)} /></>
          : c.my_status === 'waitlist' ? <><Pill tone="warn">{`Waitlist #${c.my_place}`}</Pill><Button kind="ghost" small label="Leave waitlist" onPress={() => cancel(c)} /></>
          : <>
              <Pill tone={c.spots_left ? 'ok' : 'warn'}>{c.spots_left ? `${c.spots_left} of ${c.capacity} spots left` : `Full${c.waitlist ? ` · ${c.waitlist} waiting` : ''}`}</Pill>
              <Button small kind={c.spots_left ? 'primary' : 'ghost'} label={c.spots_left ? 'Book' : 'Join waitlist'} onPress={() => act(api.book(c.id), s => (s === 'waitlist' ? "You're on the waitlist. We'll book you in if a spot opens." : 'Booked. See you there!'))} />
            </>}
      </Row>
    </Card>
  );
  return (
    <>
      {mine.length ? <><H2>Your bookings</H2>{mine.map(card)}</> : null}
      <H2>Coming up</H2>
      {rest.length ? rest.map(card) : <Empty>No classes scheduled right now.</Empty>}
    </>
  );
}

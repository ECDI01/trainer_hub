import { Alert, View } from 'react-native';

import { Button, Card, H2, H3, Pill, Row, Screen, T } from '@/components/ui';
import { classes } from '@/lib/demo';
import { fmtDay, fmtTime } from '@/lib/dates';
import { useStore } from '@/lib/store';

export default function Classes() {
  const { user, data, book, unbook } = useStore();
  const list = classes(user, data);
  const mine = list.filter(c => c.mine), rest = list.filter(c => !c.mine);
  const confirmCancel = (id: number, wait: boolean) =>
    Alert.alert(wait ? 'Leave the waitlist?' : 'Cancel this booking?', 'Your spot goes to the next person waiting.', [
      { text: 'Keep it', style: 'cancel' },
      { text: wait ? 'Leave' : 'Cancel booking', style: 'destructive', onPress: () => unbook(id) },
    ]);

  const card = (c: (typeof list)[number]) => (
    <Card key={c.id}>
      <H3>{c.title}</H3>
      <T small mut>{fmtDay(c.date)}, {fmtTime(c.time)} · {c.minutes} min · {c.location} · with {c.coach}</T>
      {c.notes ? <T small>{c.notes}</T> : null}
      <Row style={{ justifyContent: 'flex-end', flexWrap: 'wrap', marginTop: 6 }}>
        {c.mine === 'booked' ? (
          <><Pill tone="hot">Booked</Pill><Button kind="ghost" small label="Cancel booking" onPress={() => confirmCancel(c.id, false)} /></>
        ) : c.mine === 'waitlist' ? (
          <><Pill tone="warn">On the waitlist</Pill><Button kind="ghost" small label="Leave waitlist" onPress={() => confirmCancel(c.id, true)} /></>
        ) : (
          <>
            <Pill tone={c.spots ? 'ok' : 'warn'}>{c.spots ? `${c.spots} of ${c.capacity} spots left` : 'Full'}</Pill>
            <Button small kind={c.spots ? 'primary' : 'ghost'} label={c.spots ? 'Book' : 'Join waitlist'} onPress={() => { book(c.id, !c.spots); Alert.alert(c.spots ? 'Booked. See you there!' : "You're on the waitlist", c.spots ? `${c.title}, ${fmtDay(c.date)} at ${fmtTime(c.time)}.` : "We'll book you in if a spot opens."); }} />
          </>
        )}
      </Row>
    </Card>
  );

  return (
    <Screen title="Classes" sub={user.trainer ? `Open classes plus ${user.trainer.name}'s classes for clients.` : 'Classes open to everyone.'}>
      {mine.length ? <><H2>Your bookings</H2>{mine.map(card)}</> : null}
      <H2>Coming up</H2>
      {rest.length ? rest.map(card) : <View><T mut>No classes scheduled right now.</T></View>}
    </Screen>
  );
}

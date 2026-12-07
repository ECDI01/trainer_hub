import { useState } from 'react';
import { Alert, View } from 'react-native';

import { Button, Card, Chip, DateStep, Empty, ErrorBox, Field, H2, H3, Loading, Pill, Row, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import { addDays, fmtDay, fmtTime, today } from '@/lib/dates';
import { C } from '@/lib/theme';

type Cls = { id: number; title: string; starts: string; duration: number; capacity: number; location: string; booked: number; spots_left: number; waitlist: number; past: boolean; cancelled: boolean; open?: boolean;
  roster: { booking_id: number; id: number; name: string; status: string; attended: boolean | null }[] };

export function TrainerClasses() {
  const { act, me } = useData();
  const q = useQuery(a => a.classes());
  const [make, setMake] = useState(false);
  const [f, setF] = useState({ title: '', date: addDays(today(), 1), time: '07:00', duration: '45', capacity: '10', location: '', notes: '', repeat: '1', open: false });
  if (q.loading && !q.data) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  const list: Cls[] = (q.data ?? []).filter((c: Cls & { trainer: number }) => !c.cancelled && c.trainer === me?.id);
  const upcoming = list.filter(c => !c.past).sort((a, b) => (a.starts < b.starts ? -1 : 1));
  const past = list.filter(c => c.past).sort((a, b) => (a.starts < b.starts ? 1 : -1)).slice(0, 6);
  return (
    <>
      {make ? (
        <Card accent={C.hot}>
          <H3>New class</H3>
          <Field label="Name" value={f.title} onChangeText={v => setF({ ...f, title: v })} placeholder="e.g. Saturday bootcamp" />
          <DateStep value={f.date} onChange={v => setF({ ...f, date: v })} />
          <Row><Field label="Start (24 h)" value={f.time} onChangeText={v => setF({ ...f, time: v })} placeholder="07:00" /><Field label="Minutes" value={f.duration} onChangeText={v => setF({ ...f, duration: v })} keyboardType="number-pad" /></Row>
          <Row><Field label="Spots" value={f.capacity} onChangeText={v => setF({ ...f, capacity: v })} keyboardType="number-pad" /><Field label="Repeat weekly (weeks)" value={f.repeat} onChangeText={v => setF({ ...f, repeat: v })} keyboardType="number-pad" /></Row>
          <Field label="Location" value={f.location} onChangeText={v => setF({ ...f, location: v })} />
          <Field label="Notes" value={f.notes} onChangeText={v => setF({ ...f, notes: v })} multiline />
          <Chip label="Open to everyone, not just my clients" on={f.open} onPress={() => setF({ ...f, open: !f.open })} />
          <Row>
            <Button label="Create" disabled={!f.title.trim()} onPress={() => act(a => a.saveClass(f), n => `${n} class${n === 1 ? '' : 'es'} added`).then(r => r !== undefined && setMake(false))} />
            <Button kind="ghost" label="Cancel" onPress={() => setMake(false)} />
          </Row>
        </Card>
      ) : <Button label="+ New class" onPress={() => setMake(true)} />}
      <H2>Coming up</H2>
      {!upcoming.length && <Empty>No classes coming up.</Empty>}
      {upcoming.map(c => <ClassCard key={c.id} c={c} />)}
      {past.length ? <H2>Recent: mark who came</H2> : null}
      {past.map(c => <ClassCard key={c.id} c={c} />)}
    </>
  );
}

function ClassCard({ c }: { c: Cls }) {
  const { act } = useData();
  const [d, t] = c.starts.split(' ');
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <H3 style={{ flex: 1 }}>{c.title}</H3>
        {c.open ? <Pill tone="ok">Open to all</Pill> : null}
      </Row>
      <T small mut>{fmtDay(d)}, {fmtTime(t)} · {c.duration} min · {c.location}</T>
      <T small>{c.booked} of {c.capacity} booked{c.waitlist ? ` · ${c.waitlist} waiting` : ''}</T>
      {(c.roster ?? []).map(r => (
        <Row key={r.booking_id} style={{ justifyContent: 'space-between' }}>
          <T small style={{ flex: 1 }}>{r.name}{r.status === 'waitlist' ? ' (waitlist)' : ''}</T>
          {c.past && r.status === 'booked' ? (
            <Row>
              <Chip radio label="Came" on={r.attended === true} onPress={() => act(a => a.markAttendance(r.booking_id, true))} />
              <Chip radio label="No-show" on={r.attended === false} onPress={() => act(a => a.markAttendance(r.booking_id, false))} />
            </Row>
          ) : null}
        </Row>
      ))}
      {!c.past ? <View style={{ alignItems: 'flex-end' }}><Button small kind="plain" label="Cancel class" onPress={() => Alert.alert('Cancel this class?', 'Everyone booked is told.', [{ text: 'Keep', style: 'cancel' }, { text: 'Cancel class', style: 'destructive', onPress: () => act(a => a.cancelClass(c.id), 'Class cancelled') }])} /></View> : null}
    </Card>
  );
}

const SPECIALTIES = ['Strength', 'Fat loss', 'Hypertrophy', 'Running', 'Hybrid', 'Mobility', 'Pre and postnatal', 'Women 40+', 'Online coaching'];

export function Listing() {
  const { act } = useData();
  const q = useQuery(a => a.myListing());
  const [f, setF] = useState<Record<string, unknown> | null>(null);
  if (q.loading && !q.data) return <Loading />;
  const v = (f ?? q.data ?? {}) as { listed: boolean; headline: string; specialties: string[]; location: string; online: boolean; price_note: string };
  const set = (k: string, x: unknown) => setF({ ...v, [k]: x });
  const sp = v.specialties ?? [];
  return (
    <Card>
      <H3>Your marketplace listing</H3>
      <Chip label="Show me in Find a trainer" on={!!v.listed} onPress={() => set('listed', !v.listed)} />
      <Field label="Headline" value={v.headline ?? ''} onChangeText={x => set('headline', x)} />
      <Field label="Where you train" value={v.location ?? ''} onChangeText={x => set('location', x)} />
      <Field label="Price note" value={v.price_note ?? ''} onChangeText={x => set('price_note', x)} placeholder="From A$70 a session" />
      <Chip label="I coach online too" on={!!v.online} onPress={() => set('online', !v.online)} />
      <T small bold>Specialties</T>
      <Row style={{ flexWrap: 'wrap' }}>{SPECIALTIES.map(s => <Chip key={s} label={s} on={sp.includes(s)} onPress={() => set('specialties', sp.includes(s) ? sp.filter(x => x !== s) : [...sp, s])} />)}</Row>
      <Button label="Save listing" disabled={!f} onPress={() => act(a => a.saveListing(v), 'Listing saved').then(() => setF(null))} />
    </Card>
  );
}

export function TrainerBilling() {
  const { act } = useData();
  const q = useQuery(async a => ({ b: await a.billing(), s: await a.programSales().catch(() => []) }));
  if (q.loading && !q.data) return <Loading />;
  if (!q.data) return <ErrorBox error={q.error ?? 'No data'} />;
  const { b, s } = q.data;
  return (
    <>
      <Card>
        <H3>Your plan</H3>
        <T>{b.active_clients} active clients · first {b.free_clients} free · A${b.price_per_client} each after that</T>
        <T bold>A${b.monthly_total} a month</T>
        {b.status !== 'active' ? <Button label="Start billing" onPress={() => act(a => a.checkout(), 'Billing started (test mode, nothing charged)')} /> : <Pill tone="ok">Active</Pill>}
        <T small mut>Billing is handled on the website with Stripe. This test version charges nothing.</T>
      </Card>
      <H2>Program sales</H2>
      <Card>
        {s.length ? s.map((x: { id: number; title: string; buyer: string; amount: number; created: string }) => (
          <Row key={x.id} style={{ justifyContent: 'space-between' }}><T small style={{ flex: 1 }}>{fmtDay(x.created)} · {x.title} · {x.buyer}</T><T small bold>A${x.amount}</T></Row>
        )) : <T small mut>No sales yet.</T>}
      </Card>
    </>
  );
}

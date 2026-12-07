import { useState } from 'react';

import { Button, Card, Empty, ErrorBox, Field, H3, Loading, Pill, Row, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';

type P = { id: number; title: string; description: string; price: number; weeks: number; status: string; sales: number; revenue: number; workout_titles: string[]; mine: boolean };

/** A trainer's own programs: publish or unpublish, see sales. */
export function TrainerPrograms() {
  const { act } = useData();
  const q = useQuery(a => a.programs());
  if (q.loading && !q.data) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  const mine: P[] = (q.data ?? []).filter((p: P) => p.mine);
  return (
    <>
      <T small mut>Build new programs day by day on the website. Here you can publish them and see how they sell.</T>
      {!mine.length && <Empty>No programs yet.</Empty>}
      {mine.map(p => (
        <Card key={p.id}>
          <Row style={{ justifyContent: 'space-between' }}><H3 style={{ flex: 1 }}>{p.title}</H3><Pill tone={p.status === 'published' ? 'ok' : 'plain'}>{p.status === 'published' ? 'For sale' : 'Draft'}</Pill></Row>
          <T small mut>{p.weeks} weeks · {+p.price ? `A$${p.price}` : 'Free'} · {p.sales ?? 0} sold · A${p.revenue ?? 0}</T>
          <T small>{p.workout_titles.join(', ')}</T>
          <Row>
            <Button small kind="ghost" label={p.status === 'published' ? 'Unpublish' : 'Publish'} onPress={() => act(a => a.setProgramStatus(p.id, p.status === 'published' ? 'draft' : 'published'), p.status === 'published' ? 'Moved to drafts' : 'Published')} />
          </Row>
        </Card>
      ))}
    </>
  );
}

/** Exercise library with trainer submissions (admin approves them). */
export function Library() {
  const { me, act } = useData();
  const q = useQuery(a => a.exercises());
  const [s, setS] = useState('');
  const [add, setAdd] = useState(false);
  const [f, setF] = useState({ name: '', muscle: '', equipment: '', video: '', instructions: '' });
  if (q.loading && !q.data) return <Loading />;
  type E = { id: number; name: string; muscle: string; equipment: string; status: string; author: number };
  const list: E[] = (q.data ?? []).filter((e: E) => (e.status === 'approved' || e.author === me?.id) && (!s || e.name.toLowerCase().includes(s.toLowerCase())));
  return (
    <>
      {add ? (
        <Card>
          <H3>Add an exercise</H3>
          <Field label="Name" value={f.name} onChangeText={v => setF({ ...f, name: v })} />
          <Row><Field label="Muscle" value={f.muscle} onChangeText={v => setF({ ...f, muscle: v })} /><Field label="Equipment" value={f.equipment} onChangeText={v => setF({ ...f, equipment: v })} /></Row>
          <Field label="Video link" value={f.video} onChangeText={v => setF({ ...f, video: v })} autoCapitalize="none" />
          <Field label="How to do it" value={f.instructions} onChangeText={v => setF({ ...f, instructions: v })} multiline />
          <Row>
            <Button label="Send for approval" disabled={!f.name.trim()} onPress={() => act(a => a.createExercise(f), me?.role === 'admin' ? 'Added' : 'Sent. An admin approves it before others see it.').then(r => r && setAdd(false))} />
            <Button kind="ghost" label="Cancel" onPress={() => setAdd(false)} />
          </Row>
        </Card>
      ) : <Button label="+ Add an exercise" onPress={() => setAdd(true)} />}
      <Field label="Search" value={s} onChangeText={setS} />
      <Card>
        {list.slice(0, 80).map(e => (
          <Row key={e.id} style={{ justifyContent: 'space-between' }}>
            <T small style={{ flex: 1 }}>{e.name}</T>
            <T small mut>{e.status === 'approved' ? `${e.muscle} · ${e.equipment}` : e.status}</T>
          </Row>
        ))}
      </Card>
    </>
  );
}

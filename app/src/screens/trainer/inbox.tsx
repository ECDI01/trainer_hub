import { useState } from 'react';
import { View } from 'react-native';

import { Video } from '@/components/video';
import { Button, Card, Chip, Empty, ErrorBox, Field, H2, H3, Loading, Pill, Row, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import { fmtDay } from '@/lib/dates';
import { C } from '@/lib/theme';

type Q = { q: string; type: string };
type CI = { id: number; title: string; client_name: string; submitted: string; answers: string[]; reply: string; questions: Q[]; context: { workouts: number; weight_change: number | null; avg_kj: number | null; habits_pct: number | null } };

export function CheckinInbox() {
  const q = useQuery(a => a.checkinInbox());
  if (q.loading && !q.data) return <Loading />;
  if (q.error || !q.data) return <ErrorBox error={q.error ?? 'No data'} />;
  return (
    <>
      {q.data.waiting.length ? q.data.waiting.map((c: CI) => <CheckinCard key={c.id} c={c} />) : <Empty>No check-ins waiting for a reply.</Empty>}
      {q.data.missing.length ? (
        <Card><H3>Not sent yet</H3>{q.data.missing.map((m: { client: number; client_name: string; title: string; due: string }) => <T key={m.client + m.title} small>{m.client_name} · {m.title} · due {fmtDay(m.due)}</T>)}</Card>
      ) : null}
      {q.data.reviewed.length ? <H2>Replied</H2> : null}
      {q.data.reviewed.slice(0, 8).map((c: CI) => (
        <Card key={c.id}><T bold>{c.client_name}</T><T small mut>{c.title} · {fmtDay(c.submitted)}</T><T small>You: {c.reply}</T></Card>
      ))}
    </>
  );
}

function CheckinCard({ c }: { c: CI }) {
  const { act } = useData();
  const [reply, setReply] = useState('');
  const x = c.context;
  return (
    <Card accent={C.hot}>
      <Row style={{ justifyContent: 'space-between' }}><H3>{c.client_name}</H3><T small mut>{fmtDay(c.submitted)}</T></Row>
      <T small mut>{x.workouts} workouts · {x.weight_change == null ? 'no weigh-ins' : `${x.weight_change > 0 ? '+' : ''}${x.weight_change} kg`} · {x.avg_kj ? `${Math.round(x.avg_kj).toLocaleString('en-AU')} kJ a day` : 'no food logged'} · {x.habits_pct == null ? 'no habits' : `${x.habits_pct}% habits`}</T>
      {c.questions.map((q, i) => <View key={i}><T small mut>{q.q}</T><T small>{c.answers[i] ? (q.type === 'scale' ? `${c.answers[i]} / 10` : c.answers[i]) : 'No answer'}</T></View>)}
      <Field label="Your reply" value={reply} onChangeText={setReply} multiline />
      <Button label="Send reply" disabled={!reply.trim()} onPress={() => act(a => a.replyCheckin(c.id, reply), 'Reply sent')} />
    </Card>
  );
}

type FC = { id: number; client_name: string; exercise: string; note: string; created: string; status: string; verdict: string | null; feedback: string; notes: { t: number; text: string }[]; video_url: string | null };
const VERDICTS: [string, string][] = [['good', 'Looks good'], ['tweak', 'Small tweaks'], ['redo', 'Needs work']];

export function FormReview() {
  const q = useQuery(a => a.formChecks());
  if (q.loading && !q.data) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  const list: FC[] = q.data ?? [];
  const waiting = list.filter(f => f.status === 'waiting');
  return (
    <>
      {waiting.length ? waiting.map(f => <ReviewCard key={f.id} f={f} />) : <Empty>No form checks waiting.</Empty>}
      {list.length > waiting.length ? <H2>Reviewed</H2> : null}
      {list.filter(f => f.status !== 'waiting').map(f => (
        <Card key={f.id}><Row style={{ justifyContent: 'space-between' }}><T bold>{f.client_name} · {f.exercise}</T><Pill>{VERDICTS.find(v => v[0] === f.verdict)?.[1] ?? ''}</Pill></Row><T small>{f.feedback}</T></Card>
      ))}
    </>
  );
}

function ReviewCard({ f }: { f: FC }) {
  const { act } = useData();
  const [verdict, setVerdict] = useState('');
  const [feedback, setFeedback] = useState('');
  const [notes, setNotes] = useState<{ t: string; text: string }[]>([{ t: '', text: '' }]);
  return (
    <Card accent={C.hot}>
      <H3>{f.client_name} · {f.exercise}</H3>
      <T small mut>{f.created}</T>
      {f.note ? <T small>“{f.note}”</T> : null}
      {f.video_url ? <Video uri={f.video_url} /> : <T small mut>The video is on the website (demo data has no real video).</T>}
      <Row style={{ flexWrap: 'wrap' }}>{VERDICTS.map(([k, l]) => <Chip key={k} radio label={l} on={verdict === k} onPress={() => setVerdict(k)} />)}</Row>
      <Field label="Feedback" value={feedback} onChangeText={setFeedback} multiline />
      <T small bold>Notes at moments in the video</T>
      {notes.map((n, i) => (
        <Row key={i}>
          <View style={{ width: 80 }}><Field label="Second" value={n.t} onChangeText={v => setNotes(notes.map((x, j) => (j === i ? { ...x, t: v } : x)))} keyboardType="number-pad" style={{ width: 80 }} /></View>
          <Field label="Note" value={n.text} onChangeText={v => setNotes(notes.map((x, j) => (j === i ? { ...x, text: v } : x)))} />
        </Row>
      ))}
      <Button small kind="ghost" label="+ Another note" onPress={() => setNotes([...notes, { t: '', text: '' }])} />
      <Button label="Send review" disabled={!verdict} onPress={() => act(a => a.reviewFormCheck(f.id, { verdict, feedback, notes: notes.map(n => ({ t: +n.t || 0, text: n.text })) }), 'Review sent')} />
    </Card>
  );
}

export function Leads() {
  const { act } = useData();
  const q = useQuery(a => a.leads());
  if (q.loading && !q.data) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  if (!q.data?.length) return <Empty>No coaching requests yet. They come from your marketplace listing.</Empty>;
  return q.data.map((l: { id: number; name: string; role: string; message: string; status: string; created: string }) => (
    <Card key={l.id} accent={l.status === 'pending' ? C.hot : undefined}>
      <Row style={{ justifyContent: 'space-between' }}><H3>{l.name}</H3><T small mut>{fmtDay(l.created)}</T></Row>
      <T>{l.message}</T>
      {l.status === 'pending' ? (
        <Row>
          <Button small label="Take them on" onPress={() => act(a => a.answerLead(l.id, true), `${l.name} is now your client`)} />
          <Button small kind="ghost" label="Decline" onPress={() => act(a => a.answerLead(l.id, false), 'Declined')} />
        </Row>
      ) : <Pill tone={l.status === 'accepted' ? 'ok' : 'plain'}>{l.status}</Pill>}
    </Card>
  ));
}

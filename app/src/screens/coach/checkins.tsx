import { useState } from 'react';
import { View } from 'react-native';

import { Button, Card, Chip, Empty, ErrorBox, Field, H2, H3, Loading, Row, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import { fmtDay } from '@/lib/dates';
import { C } from '@/lib/theme';

type Q = { q: string; type: 'scale' | 'yesno' | 'number' | 'text' };
type Due = { form_id: number; title: string; due: string; questions: Q[] };
type Done = { id: number; title: string; due: string; submitted: string; answers: string[]; reply: string; reviewed: string | null; questions: Q[]; trainer_name?: string };

export function CheckinsTab() {
  const q = useQuery(a => a.checkins());
  if (q.loading && !q.data) return <Loading />;
  if (q.error || !q.data) return <ErrorBox error={q.error ?? 'No data'} />;
  const due: Due[] = q.data.due;
  const hist: Done[] = q.data.history;
  return (
    <>
      {due.map(d => <DueForm key={d.form_id + d.due} d={d} />)}
      {!due.length && <Empty>Nothing due. Your next check-in shows here when it&apos;s due.</Empty>}
      {hist.length ? <H2>Past check-ins</H2> : null}
      {hist.map(h => (
        <Card key={h.id}>
          <Row style={{ justifyContent: 'space-between' }}><H3>{h.title}</H3><T small mut>{fmtDay(h.submitted)}</T></Row>
          {h.questions.map((x, i) => (
            <View key={i}><T small mut>{x.q}</T><T small>{h.answers[i] ? (x.type === 'scale' ? `${h.answers[i]} / 10` : h.answers[i]) : 'No answer'}</T></View>
          ))}
          {h.reply ? <View style={{ backgroundColor: C.hotBg, padding: 10, borderRadius: 10 }}><T small bold>Coach reply</T><T small>{h.reply}</T></View> : <T small mut>Waiting for your coach to reply.</T>}
        </Card>
      ))}
    </>
  );
}

function DueForm({ d }: { d: Due }) {
  const { act } = useData();
  const [a, setA] = useState<string[]>(d.questions.map(() => ''));
  const set = (i: number, v: string) => setA(a.map((x, j) => (j === i ? v : x)));
  return (
    <Card accent={C.hot}>
      <H3>{d.title}</H3>
      <T small mut>Due {fmtDay(d.due)}</T>
      {d.questions.map((x, i) => (
        <View key={i} style={{ gap: 6, marginTop: 6 }}>
          {x.type === 'text' || x.type === 'number' ? (
            <Field label={x.q} value={a[i]} onChangeText={v => set(i, v)} multiline={x.type === 'text'} keyboardType={x.type === 'number' ? 'decimal-pad' : 'default'} />
          ) : (
            <>
              <T small bold>{x.q}</T>
              <Row style={{ flexWrap: 'wrap', gap: 6 }}>
                {(x.type === 'yesno' ? ['Yes', 'No'] : Array.from({ length: 10 }, (_, k) => String(k + 1))).map(v => <Chip key={v} radio label={v} on={a[i] === v} onPress={() => set(i, v)} />)}
              </Row>
            </>
          )}
        </View>
      ))}
      <Button label="Send check-in" onPress={() => act(api => api.submitCheckin(d.form_id, a), 'Check-in sent to your coach')} />
    </Card>
  );
}

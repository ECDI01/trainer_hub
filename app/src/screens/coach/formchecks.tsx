import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { View } from 'react-native';

import { Video } from '@/components/video';
import { Button, Card, Chip, Empty, ErrorBox, Field, H2, H3, Loading, Pill, Row, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import { C } from '@/lib/theme';

type FC = { id: number; exercise: string; note: string; created: string; status: string; verdict: 'good' | 'tweak' | 'redo' | null; feedback: string; notes: { t: number; text: string }[]; trainer_name: string; video_url: string | null };
const VERDICT = { good: ['Looks good', 'ok'], tweak: ['Small tweaks', 'warn'], redo: ['Needs work', 'hot'] } as const;
const mmss = (t: number) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;

export function FormChecksTab() {
  const { act } = useData();
  const list = useQuery(a => a.formChecks());
  const exs = useQuery(a => a.exercises());
  const [open, setOpen] = useState(false);
  const [ex, setEx] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [note, setNote] = useState('');
  const [file, setFile] = useState<{ uri: string; type: string; size: number; name: string } | null>(null);

  const pick = async (camera: boolean) => {
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['videos'], videoMaxDuration: 60, quality: 0.7 };
    if (camera) { const p = await ImagePicker.requestCameraPermissionsAsync(); if (!p.granted) return; }
    const r = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (r.canceled || !r.assets?.[0]) return;
    const a = r.assets[0];
    setFile({ uri: a.uri, type: a.mimeType || 'video/mp4', size: a.fileSize || 0, name: a.fileName || 'form-check.mp4' });
  };
  const send = async () => {
    const r = await act(api => api.submitFormCheck({ exercise_id: ex, note, file }), 'Sent to your coach');
    if (r) { setOpen(false); setFile(null); setNote(''); setEx(null); }
  };
  const found = (exs.data ?? []).filter((e: { name: string }) => !search || e.name.toLowerCase().includes(search.toLowerCase())).slice(0, 12);

  return (
    <>
      {!open ? <Button label="+ New form check" onPress={() => setOpen(true)} /> : (
        <Card accent={C.hot}>
          <H3>Send a form check</H3>
          <T small mut>Film one set from the side. Up to 60 seconds.</T>
          <Field label="Exercise" value={search} onChangeText={setSearch} placeholder="Search exercises" />
          <Row style={{ flexWrap: 'wrap' }}>
            {found.map((e: { id: number; name: string }) => <Chip key={e.id} radio label={e.name} on={ex === e.id} onPress={() => setEx(e.id)} />)}
          </Row>
          <Row>
            <Button small kind="ghost" label="Record video" onPress={() => pick(true)} />
            <Button small kind="ghost" label="Choose video" onPress={() => pick(false)} />
          </Row>
          {file ? <T small>Video ready: {file.name}</T> : null}
          <Field label="Note for your coach" value={note} onChangeText={setNote} multiline placeholder="e.g. Last set at 60 kg, knees felt off" />
          <Row><Button label="Send" onPress={send} disabled={!ex || !file} /><Button kind="ghost" label="Cancel" onPress={() => setOpen(false)} /></Row>
        </Card>
      )}
      {list.loading && !list.data ? <Loading /> : list.error ? <ErrorBox error={list.error} /> : !list.data?.length ? <Empty>No form checks yet.</Empty> : (
        <>
          <H2>Your form checks</H2>
          {list.data.map((f: FC) => (
            <Card key={f.id}>
              <Row style={{ justifyContent: 'space-between' }}>
                <H3 style={{ flex: 1 }}>{f.exercise}</H3>
                {f.verdict ? <Pill tone={VERDICT[f.verdict][1]}>{VERDICT[f.verdict][0]}</Pill> : <Pill>Waiting</Pill>}
              </Row>
              <T small mut>{f.created.slice(0, 10)} · {f.trainer_name}</T>
              {f.note ? <T small>“{f.note}”</T> : null}
              {f.video_url ? <Video uri={f.video_url} /> : null}
              {f.feedback ? <View style={{ backgroundColor: C.hotBg, padding: 10, borderRadius: 10, gap: 4 }}><T small bold>Coach feedback</T><T small>{f.feedback}</T>
                {f.notes.map((n, i) => <T key={i} small><T small bold>{mmss(n.t)}</T> {n.text}</T>)}</View> : null}
            </Card>
          ))}
        </>
      )}
    </>
  );
}

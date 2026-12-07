import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { Avatar } from '@/screens/coach/chats';
import { Button, Card, Chip, Empty, ErrorBox, Field, Loading, Row, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import { C } from '@/lib/theme';

type Post = { id: number; user: number; name: string; body: string; audience: string; created: string; likes: number; liked: boolean; mine: boolean;
  workout: { title: string; sets: number; volume: number } | null; comments: { id: number; user: number; name: string; body: string; mine: boolean }[] };

export const openProfile = (id: number) => router.push({ pathname: '/person/[id]', params: { id } });

export function FeedTab() {
  const { me, act, api } = useData();
  const q = useQuery(a => a.feed());
  const [body, setBody] = useState('');
  const [aud, setAud] = useState<'everyone' | 'buddies'>('everyone');
  const [attach, setAttach] = useState(false);
  const post = () => act(a => a.createPost({ body, audience: aud, attach }), 'Posted').then(r => { if (r !== undefined) { setBody(''); setAttach(false); } });
  const more = (p: Post) => Alert.alert('Post options', undefined, [
    ...(p.mine || me?.role === 'admin' ? [{ text: 'Delete post', style: 'destructive' as const, onPress: () => act(a => a.deletePost(p.id), 'Deleted') }] : []),
    ...(!p.mine ? [{ text: 'Report post', onPress: () => act(api.report('post', p.id, 'Reported from the app'), 'Thanks. An admin will look at it.') }] : []),
    { text: 'Close', style: 'cancel' as const },
  ]);
  return (
    <>
      <Card>
        <Field label="Share something" value={body} onChangeText={setBody} multiline placeholder="New PB? Tough session? Tell your buddies." />
        <Row style={{ flexWrap: 'wrap' }}>
          <Chip radio label="Everyone" on={aud === 'everyone'} onPress={() => setAud('everyone')} />
          <Chip radio label="Buddies only" on={aud === 'buddies'} onPress={() => setAud('buddies')} />
          <Chip label="Attach my last workout" on={attach} onPress={() => setAttach(!attach)} />
        </Row>
        <Button label="Post" onPress={post} disabled={!body.trim()} />
      </Card>
      {q.loading && !q.data ? <Loading /> : q.error ? <ErrorBox error={q.error} /> : !q.data?.length ? <Empty>No posts yet. Be the first.</Empty> : q.data.map((p: Post) => <PostCard key={p.id} p={p} onMore={() => more(p)} />)}
    </>
  );
}

function PostCard({ p, onMore }: { p: Post; onMore: () => void }) {
  const { act } = useData();
  const [c, setC] = useState('');
  return (
    <Card>
      <Row>
        <Pressable onPress={() => openProfile(p.user)} accessibilityRole="link"><Avatar name={p.name} size={36} /></Pressable>
        <Pressable onPress={() => openProfile(p.user)} style={{ flex: 1 }}><T bold>{p.name}</T><T small mut>{p.created.slice(0, 16).replace('T', ' ')}{p.audience === 'buddies' ? ' · buddies' : ''}</T></Pressable>
        <Pressable onPress={onMore} hitSlop={10} accessibilityLabel="Post options"><T mut>•••</T></Pressable>
      </Row>
      <T>{p.body}</T>
      {p.workout ? (
        <View style={{ backgroundColor: C.soft, borderRadius: 10, padding: 10 }}>
          <T small bold>🏋️ {p.workout.title}</T>
          <T small mut>{p.workout.sets} sets · {Math.round(p.workout.volume).toLocaleString('en-AU')} kg lifted</T>
        </View>
      ) : null}
      <Row>
        <Pressable onPress={() => act(a => a.likePost(p.id))} accessibilityRole="button" accessibilityState={{ selected: p.liked }} hitSlop={8}>
          <T small style={{ color: p.liked ? C.hot : C.mut }}>{p.liked ? '♥' : '♡'} {p.likes}</T>
        </Pressable>
        <T small mut>💬 {p.comments.length}</T>
      </Row>
      {p.comments.map(k => (
        <Pressable key={k.id} onLongPress={() => k.mine && Alert.alert('Delete comment?', k.body, [{ text: 'Keep', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => act(a => a.deleteComment(k.id)) }])}>
          <T small><T small bold>{k.name}</T> {k.body}</T>
        </Pressable>
      ))}
      <Row style={{ alignItems: 'flex-end' }}>
        <Field label="Comment" value={c} onChangeText={setC} placeholder="Add a comment" />
        <Button small kind="ghost" label="Send" disabled={!c.trim()} onPress={() => act(a => a.commentPost(p.id, c)).then(r => r !== undefined && setC(''))} />
      </Row>
    </Card>
  );
}

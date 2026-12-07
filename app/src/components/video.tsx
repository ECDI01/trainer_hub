import { useVideoPlayer, VideoView } from 'expo-video';

/** Plays a form-check video with the system controls. */
export function Video({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri);
  return <VideoView player={player} style={{ width: '100%', aspectRatio: 9 / 16, maxHeight: 420, borderRadius: 12, backgroundColor: '#000' }} nativeControls contentFit="contain" />;
}

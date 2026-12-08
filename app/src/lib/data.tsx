/**
 * App data: starts the engine, keeps the signed-in person, and tells screens when data changed.
 * Screens read with useQuery(fn) and change things with act(promise, message).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, StyleSheet } from 'react-native';

import { Text } from '@/components/text';

import { getApi, getTH, initEngine, type Api, type ThGlobal } from '@/engine';
import { C, F } from '@/lib/theme';

 
export type Me = Record<string, any> & { id: number; name: string; role: 'admin' | 'trainer' | 'client' | 'solo'; modules: Record<string, boolean>; locked: string[] };
export type DemoUser = { id: number; name: string; role: Me['role']; email: string };

type Ctx = {
  ready: boolean;
  me: Me | null;
  users: DemoUser[];
  version: number;
  api: Api;
  TH: ThGlobal;
  switchUser: (id: number) => Promise<void>;
  reset: () => Promise<void>;
  refresh: () => void;
  toast: (msg: string) => void;
  act: <T>(p: Promise<T> | ((api: Api) => Promise<T>), ok?: string | ((r: T) => string | null)) => Promise<T | undefined>;
};
const DataCtx = createContext<Ctx | null>(null);
const USER_KEY = 'trainer-hub-user';

export function DataProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [me, setMe] = useState<Me | null>(null);
  const [users, setUsers] = useState<DemoUser[]>([]);
  const [version, setVersion] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const fade = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadMe = useCallback(async () => { const a = getApi(); setMe(await a.me()); setUsers(await a.demoUsers()); }, []);

  useEffect(() => {
    (async () => {
      const a = await initEngine();
      const saved = Number(globalThis.localStorage?.getItem(USER_KEY)) || 3;
      a.switchUser(saved);
      await loadMe();
      setReady(true);
    })();
  }, [loadMe]);

  const toast = useCallback((m: string) => {
    setMsg(m);
    Animated.timing(fade, { toValue: 1, duration: 150, useNativeDriver: true }).start();
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => Animated.timing(fade, { toValue: 0, duration: 250, useNativeDriver: true }).start(() => setMsg(null)), 2800);
  }, [fade]);

  const value = useMemo<Ctx | null>(() => {
    if (!ready) return null;
    const api = getApi();
    const refresh = () => { setVersion(v => v + 1); loadMe().catch(() => {}); };
    return {
      ready, me, users, version, api, TH: getTH(),
      switchUser: async id => { api.switchUser(id); globalThis.localStorage?.setItem(USER_KEY, String(id)); await loadMe(); setVersion(v => v + 1); },
      reset: async () => { api.reset(); await loadMe(); setVersion(v => v + 1); toast('Demo data reset'); },
      refresh,
      toast,
      act: async (p, ok) => {
        try {
          const r = await (typeof p === 'function' ? p(api) : p);
          refresh();
          const m = typeof ok === 'function' ? ok(r) : ok;
          if (m) toast(m);
          return r;
        } catch (e) {
          toast(e instanceof Error ? e.message : 'Something went wrong.');
          return undefined;
        }
      },
    };
  }, [ready, me, users, version, loadMe, toast]);

  if (!value) return null;
  return (
    <DataCtx.Provider value={value}>
      {children}
      {msg ? (
        <Animated.View pointerEvents="none" style={[st.toast, { opacity: fade }]} accessibilityLiveRegion="polite">
          <Text style={st.toastT}>{msg}</Text>
        </Animated.View>
      ) : null}
    </DataCtx.Provider>
  );
}

export function useData() {
  const c = useContext(DataCtx);
  if (!c) throw new Error('useData must be used inside DataProvider');
  return c;
}

/** Load data and reload it whenever anything changes. */
export function useQuery<T>(fn: (api: Api) => Promise<T>, deps: unknown[] = []) {
  const { api, version, me } = useData();
  const [state, setState] = useState<{ data: T | undefined; error: string | null; loading: boolean }>({ data: undefined, error: null, loading: true });
  useEffect(() => {
    let live = true;
    fn(api).then(data => live && setState({ data, error: null, loading: false }), e => live && setState({ data: undefined, error: e instanceof Error ? e.message : String(e), loading: false }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, version, me?.id, ...deps]);
  return state;
}

const st = StyleSheet.create({
  toast: { position: 'absolute', left: 20, right: 20, bottom: 100, backgroundColor: C.side, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center' },
  toastT: { color: '#fff', fontFamily: F.medium, fontSize: 15, textAlign: 'center' },
});

/** App state for demo mode, saved on the phone with AsyncStorage. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { DB_VERSION, USERS, seed, userData, type Db, type DemoUser, type Session, type UserData } from './demo';

const KEY = 'trainer-hub-app-demo';

type Store = {
  ready: boolean;
  user: DemoUser;
  data: UserData;
  switchUser: (id: number) => void;
  reset: () => void;
  book: (classId: number, full: boolean) => void;
  unbook: (classId: number) => void;
  finish: (s: Session) => void;
};
const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<Db>(seed);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then(raw => {
        const saved = raw ? (JSON.parse(raw) as Db) : null;
        if (saved && saved.v === DB_VERSION) setDb(saved);
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);
  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEY, JSON.stringify(db)).catch(() => {});
  }, [db, ready]);

  const change = useCallback((fn: (d: UserData) => UserData) => {
    setDb(prev => ({ ...prev, data: { ...prev.data, [prev.userId]: fn(userData(prev, prev.userId)) } }));
  }, []);

  const value = useMemo<Store>(() => {
    const user = USERS.find(u => u.id === db.userId) ?? USERS[0];
    return {
      ready,
      user,
      data: userData(db, user.id),
      switchUser: id => setDb(prev => ({ ...prev, userId: id })),
      reset: () => setDb(seed()),
      book: (id, full) => change(d => ({ ...d, bookings: { ...d.bookings, [id]: full ? 'waitlist' : 'booked' } })),
      unbook: id => change(d => { const b = { ...d.bookings }; delete b[id]; return { ...d, bookings: b }; }),
      finish: s => change(d => ({ ...d, sessions: [...d.sessions.filter(x => x.key !== s.key), s], done: { ...d.done, [s.key]: true } })),
    };
  }, [db, ready, change]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside StoreProvider');
  return s;
}

import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { useData, useQuery } from '@/lib/data';
import { C, F } from '@/lib/theme';

type Icon = ComponentProps<typeof Ionicons>['name'];
const tab = (title: string, icon: Icon, show = true) => ({
  title,
  href: show ? undefined : null,
  tabBarIcon: ({ color, size }: { color: ColorValue; size: number }) => <Ionicons name={icon} color={String(color)} size={size} />,
});

export default function TabsLayout() {
  const { me } = useData();
  const role = me?.role ?? 'client';
  const member = role === 'client' || role === 'solo';
  const unread = useQuery(a => a.unreadCount()).data as number | undefined;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.hot,
        tabBarInactiveTintColor: '#9aa0aa',
        tabBarStyle: { backgroundColor: C.side, borderTopColor: C.side },
        tabBarLabelStyle: { fontFamily: F.semi, fontSize: 11, lineHeight: 14 },
      }}>
      <Tabs.Screen name="index" options={tab('Train', 'barbell-outline')} />
      <Tabs.Screen name="progress" options={tab('Progress', 'stats-chart-outline', member)} />
      <Tabs.Screen name="food" options={tab('Food', 'nutrition-outline', member)} />
      <Tabs.Screen name="coach" options={{ ...tab('Coach', 'chatbubbles-outline', role === 'client'), tabBarBadge: unread || undefined }} />
      <Tabs.Screen name="community" options={tab('Social', 'people-outline', member)} />
      <Tabs.Screen name="more" options={tab(member ? 'Profile' : 'More', member ? 'person-outline' : 'menu-outline')} />
    </Tabs>
  );
}

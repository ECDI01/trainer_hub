import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { C, F } from '@/lib/theme';

type Icon = ComponentProps<typeof Ionicons>['name'];
const tab = (title: string, icon: Icon) => ({
  title,
  tabBarIcon: ({ color, size }: { color: ColorValue; size: number }) => <Ionicons name={icon} color={String(color)} size={size} />,
});

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.hot,
        tabBarInactiveTintColor: '#9aa0aa',
        tabBarStyle: { backgroundColor: C.side, borderTopColor: C.side },
        tabBarLabelStyle: { fontFamily: F.semi, fontSize: 11, lineHeight: 14 },
      }}>
      <Tabs.Screen name="index" options={tab('Today', 'play-circle-outline')} />
      <Tabs.Screen name="calendar" options={tab('Calendar', 'calendar-outline')} />
      <Tabs.Screen name="classes" options={tab('Classes', 'people-outline')} />
      <Tabs.Screen name="profile" options={tab('Profile', 'person-outline')} />
    </Tabs>
  );
}

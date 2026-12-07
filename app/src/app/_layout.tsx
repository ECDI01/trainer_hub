import { BarlowCondensed_600SemiBold, BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, useFonts } from '@expo-google-fonts/inter';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { DataProvider } from '@/lib/data';
import { C, F } from '@/lib/theme';

SplashScreen.preventAutoHideAsync();

function Ready() {
  useEffect(() => { SplashScreen.hideAsync(); }, []);
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerTintColor: C.hot, headerTitleStyle: { fontFamily: F.display, fontSize: 20, color: C.ink }, contentStyle: { backgroundColor: C.bg } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="log" options={{ title: 'Workout', headerBackTitle: 'Back' }} />
        <Stack.Screen name="builder" options={{ title: 'Workout builder', headerBackTitle: 'Back' }} />
        <Stack.Screen name="program/[id]" options={{ title: 'Program', headerBackTitle: 'Back' }} />
        <Stack.Screen name="food-add" options={{ title: 'Log food', headerBackTitle: 'Back' }} />
        <Stack.Screen name="recipe/[id]" options={{ title: 'Recipe', headerBackTitle: 'Back' }} />
        <Stack.Screen name="client/[id]" options={{ title: 'Client', headerBackTitle: 'Back' }} />
        <Stack.Screen name="chat/[id]" options={{ title: 'Chat', headerBackTitle: 'Back' }} />
        <Stack.Screen name="challenge/[id]" options={{ title: 'Challenge', headerBackTitle: 'Back' }} />
        <Stack.Screen name="gym/[id]" options={{ title: 'Gym', headerBackTitle: 'Back' }} />
        <Stack.Screen name="trainer/[id]" options={{ title: 'Trainer', headerBackTitle: 'Back' }} />
        <Stack.Screen name="person/[id]" options={{ title: 'Profile', headerBackTitle: 'Back' }} />
        <Stack.Screen name="recipe-edit" options={{ title: 'Recipe', headerBackTitle: 'Back' }} />
      </Stack>
    </>
  );
}

export default function Layout() {
  const [fonts] = useFonts({ BarlowCondensed_600SemiBold, BarlowCondensed_700Bold, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  if (!fonts) return null;
  return (
    <DataProvider>
      <Ready />
    </DataProvider>
  );
}

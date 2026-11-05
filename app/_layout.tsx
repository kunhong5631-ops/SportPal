import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { AuthProvider, useAuth } from "../src/store/AuthContext";

SplashScreen.preventAutoHideAsync();

// Never hold the splash screen longer than this, even if the profile is slow to load (offline)
const MAX_SPLASH_MS = 6000;

function RootNavigator() {
  const { user, loading } = useAuth();
  // Only the first auth check holds the splash. After that the navigator stays
  // mounted, so the auth screens aren't torn down mid sign-in.
  const [ready, setReady] = useState(false);
  if (!loading && !ready) setReady(true);

  useEffect(() => {
    const timeout = setTimeout(() => setReady(true), MAX_SPLASH_MS);
    return () => clearTimeout(timeout);
  }, []);

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  if (!ready) return null;

  const signedIn = !!user;
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="index" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="edit-profile" />
        <Stack.Screen name="edit-avatar" />
        <Stack.Screen name="game-chat/[gameId]" />
        <Stack.Screen name="tournament/[tournamentId]" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <RootNavigator />
    </AuthProvider>
  );
}

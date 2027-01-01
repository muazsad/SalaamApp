import { MarkaziText_600SemiBold } from '@expo-google-fonts/markazi-text/600SemiBold';
import { MarkaziText_700Bold } from '@expo-google-fonts/markazi-text/700Bold';
import { ReadexPro_400Regular } from '@expo-google-fonts/readex-pro/400Regular';
import { ReadexPro_500Medium } from '@expo-google-fonts/readex-pro/500Medium';
import { ReadexPro_600SemiBold } from '@expo-google-fonts/readex-pro/600SemiBold';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { DefaultTheme, type ErrorBoundaryProps, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { ErrorState } from '@/components/ErrorState';
import { Screen } from '@/components/Screen';
import { AppStack } from '@/features/auth/components/AppStack';
import { testSite } from '@/features/test-site';
import { queryClient, refetchWhenOpened } from '@/lib/query';
import { colors } from '@/theme';

SplashScreen.preventAutoHideAsync();

/** What shows for a moment while a screen opens. The router's own color is gray. */
const routerTheme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: colors.paper } };

export default function RootLayout() {
  const [loaded, error] = useFonts({
    MarkaziText_600SemiBold,
    MarkaziText_700Bold,
    ReadexPro_400Regular,
    ReadexPro_500Medium,
    ReadexPro_600SemiBold,
  });
  // If a font cannot load, the app still opens, in the phone's own font.
  const ready = loaded || error !== null;

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  useEffect(refetchWhenOpened, []);

  if (!ready) return null;
  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style="dark" />
      {testSite && <testSite.Banner />}
      <ThemeProvider value={routerTheme}>
        <AppStack />
      </ThemeProvider>
    </QueryClientProvider>
  );
}

/** Takes the place of the whole app when drawing a screen fails. Without it, all that is left is a blank page. */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  useEffect(() => void SplashScreen.hide(), []);
  return (
    <>
      {testSite && <testSite.Banner />}
      <Screen>
        <ErrorState
          message="Something went wrong in the app. Try again. If it keeps happening, please tell the school."
          onRetry={() => {
            queryClient.clear(); // what was loaded may be what went wrong
            void retry();
          }}
        />
      </Screen>
    </>
  );
}

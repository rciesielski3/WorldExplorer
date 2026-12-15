import React, { Suspense } from "react";
import Toast from "react-native-toast-message";
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from "@expo-google-fonts/inter";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import * as Font from "expo-font";
import "./i18n";
import { logger } from "./utils/logger";

import { SafeAreaProvider } from "react-native-safe-area-context";
import { NavigationContainer, useNavigationContainerRef } from "@react-navigation/native";
import { createStackNavigator } from "@react-navigation/stack";

import { ErrorBoundary } from "./src/components/ErrorBoundary";
import { AppNavBar } from "./src/components/Navigation/AppNavBar";
import { ThemedStatusBar } from "./src/components/ThemedStatusBar";
import { ThemeProvider } from "./context/ThemeContext";
import { PreferencesProvider } from "./context/PreferencesContext";
import { PremiumProvider } from "./context/PremiumContext";
import { AdsConsentProvider } from "./context/AdsConsentContext";
import { FavoritesProvider } from "./context/FavoritesContext";
import { QuizHistoryProvider } from "./context/QuizHistoryContext";
import HomeScreen from "./screens/HomeScreen";
import ExploreScreen from "./screens/ExploreScreen";
import MapScreen from "./screens/MapScreen";
import QuizScreen from "./screens/quiz/QuizScreen";
import SettingsScreen from "./screens/SettingsScreen";
import CountryDetailsScreen from "./screens/CountryDetailsScreen";
import QuizResultsScreen from "./screens/quiz/QuizResultsScreen";
import { ComparisonScreen } from "./screens/ComparisonScreen";
import { FavoritesScreen } from "./screens/FavoritesScreen";
import type { RootStackParamList } from "./types/navigation";
import { spacing } from "./theme/tokens";
import { SplashScreen } from "./components/SplashScreen";
import { useNavBarInset } from "./hooks/useNavBarInset";
import { restoreLanguageWithTimeout } from "./utils/language";
import { initializeNotifications } from "./src/components/NotificationService";
import { useDailyReminderRefresh } from "./hooks/useDailyReminderRefresh";
import { SkeletonList } from "./src/components/ui/SkeletonList";
import { ScreenBackground } from "./src/components/ScreenBackground";

const LazyQuizStatsScreen = React.lazy(() =>
  import("./screens/QuizStatsScreen").then((m) => ({ default: m.QuizStatsScreen })),
);

const QUIZ_STATS_SKELETON_ROW_HEIGHT = 88;

// React Navigation only accepts `Stack.Screen`/`Stack.Group` as direct
// children of a navigator, so the lazy screen must be wrapped in its own
// component rather than having `<Suspense>` sit between `Stack.Navigator`
// and `Stack.Screen`.
function QuizStatsFallback() {
  const navBarInset = useNavBarInset();
  return (
    <View style={{ flex: 1 }}>
      <ScreenBackground gradient="explore" />
      <View style={{ padding: spacing.md, paddingBottom: spacing.md + navBarInset }}>
        <SkeletonList
          rows={4}
          rowHeight={QUIZ_STATS_SKELETON_ROW_HEIGHT}
          testID="quiz-stats-fallback"
        />
      </View>
    </View>
  );
}

function QuizStatsScreenWrapper(props: React.ComponentProps<typeof LazyQuizStatsScreen>) {
  return (
    <Suspense fallback={<QuizStatsFallback />}>
      <LazyQuizStatsScreen {...props} />
    </Suspense>
  );
}

const Stack = createStackNavigator<RootStackParamList>();

// Owns the focused-route state so route changes re-render only the navigator
// and the overlay nav bar, not the provider tree above.
function RootNavigation() {
  const { t } = useTranslation();
  const navigationRef = useNavigationContainerRef<RootStackParamList>();
  const [routeName, setRouteName] = React.useState<string | undefined>(undefined);
  const syncRoute = React.useCallback(() => {
    setRouteName(navigationRef.getCurrentRoute()?.name);
  }, [navigationRef]);
  useDailyReminderRefresh();
  React.useEffect(() => {
    void initializeNotifications();
  }, []);

  return (
    <NavigationContainer ref={navigationRef} onReady={syncRoute} onStateChange={syncRoute}>
      <Stack.Navigator initialRouteName="Home" screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Home" component={HomeScreen} options={{ title: "World Explorer" }} />
        <Stack.Screen name="Explore" component={ExploreScreen} options={{ title: t("explore") }} />
        <Stack.Screen name="Map" component={MapScreen} options={{ title: t("map") }} />
        <Stack.Screen name="Quiz" component={QuizScreen} options={{ title: t("quiz") }} />
        <Stack.Screen
          name="QuizResults"
          component={QuizResultsScreen}
          options={{ title: t("yourScore") }}
        />
        <Stack.Screen
          name="Settings"
          component={SettingsScreen}
          options={{ title: t("settings") }}
        />
        <Stack.Screen
          name="CountryDetails"
          component={CountryDetailsScreen}
          options={{ title: t("countryDetails") }}
        />
        <Stack.Screen
          name="Comparison"
          component={ComparisonScreen}
          options={{ title: t("compareCountries") }}
        />
        <Stack.Screen
          name="Favorites"
          component={FavoritesScreen}
          options={{ title: t("favorites") }}
        />
        <Stack.Screen
          name="QuizStats"
          component={QuizStatsScreenWrapper}
          options={{ title: t("quizStatistics") }}
        />
      </Stack.Navigator>
      <AppNavBar navigationRef={navigationRef} routeName={routeName} />
      <Toast />
    </NavigationContainer>
  );
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    "Inter-Regular": Inter_400Regular,
    "Inter-Medium": Inter_500Medium,
    "Inter-SemiBold": Inter_600SemiBold,
    "Inter-Bold": Inter_700Bold,
  });

  React.useEffect(() => {
    if (fontError) {
      logger.warn("Fonts failed to load", {
        context: "App",
        timestamp: new Date().toISOString(),
        metadata: { error: fontError?.message },
      });
    }
  }, [fontError]);

  const [languageReady, setLanguageReady] = React.useState(false);
  React.useEffect(() => {
    // Never rejects in practice; the flag is set either way so the app cannot hang on the splash.
    void restoreLanguageWithTimeout()
      .catch(() => undefined)
      .then(() => setLanguageReady(true));
  }, []);

  if ((!fontsLoaded && !fontError) || !languageReady) {
    return <SplashScreen />;
  }

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <PremiumProvider>
          <AdsConsentProvider>
            <PreferencesProvider>
              <ThemeProvider>
                <ThemedStatusBar />
                <FavoritesProvider>
                  <QuizHistoryProvider>
                    <RootNavigation />
                  </QuizHistoryProvider>
                </FavoritesProvider>
              </ThemeProvider>
            </PreferencesProvider>
          </AdsConsentProvider>
        </PremiumProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

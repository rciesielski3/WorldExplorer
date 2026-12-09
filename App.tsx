import React, { Suspense } from "react";
import Toast from "react-native-toast-message";
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_700Bold,
} from "@expo-google-fonts/inter";
import { ActivityIndicator } from "react-native";
import { useTranslation } from "react-i18next";
import * as Font from "expo-font";
import "./i18n";
import { logger } from "./utils/logger";

import { SafeAreaProvider } from "react-native-safe-area-context";
import { NavigationContainer } from "@react-navigation/native";
import { createStackNavigator } from "@react-navigation/stack";

import { ErrorBoundary } from "./src/components/ErrorBoundary";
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
import { fixedColors } from "./theme/tokens";

const LazyQuizStatsScreen = React.lazy(() =>
  import("./screens/QuizStatsScreen").then((m) => ({ default: m.QuizStatsScreen })),
);

// React Navigation only accepts `Stack.Screen`/`Stack.Group` as direct
// children of a navigator, so the lazy screen must be wrapped in its own
// component rather than having `<Suspense>` sit between `Stack.Navigator`
// and `Stack.Screen`.
function QuizStatsScreenWrapper(props: React.ComponentProps<typeof LazyQuizStatsScreen>) {
  return (
    <Suspense fallback={<ActivityIndicator size="large" color={fixedColors.loader} />}>
      <LazyQuizStatsScreen {...props} />
    </Suspense>
  );
}

const Stack = createStackNavigator<RootStackParamList>();

export default function App() {
  const { t } = useTranslation();

  const [fontsLoaded, fontError] = useFonts({
    "Inter-Regular": Inter_400Regular,
    "Inter-Medium": Inter_500Medium,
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

  if (!fontsLoaded && !fontError) {
    return (
      <ActivityIndicator
        size="large"
        color={fixedColors.loader}
        style={{ flex: 1, justifyContent: "center", alignItems: "center" }}
      />
    );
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
                    <NavigationContainer>
                      <Stack.Navigator
                        initialRouteName="Home"
                        screenOptions={{ headerShown: false }}
                      >
                        <Stack.Screen
                          name="Home"
                          component={HomeScreen}
                          options={{ title: "World Explorer" }}
                        />
                        <Stack.Screen
                          name="Explore"
                          component={ExploreScreen}
                          options={{ title: t("explore") }}
                        />
                        <Stack.Screen
                          name="Map"
                          component={MapScreen}
                          options={{ title: t("map") }}
                        />
                        <Stack.Screen
                          name="Quiz"
                          component={QuizScreen}
                          options={{ title: t("quiz") }}
                        />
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
                      <Toast />
                    </NavigationContainer>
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

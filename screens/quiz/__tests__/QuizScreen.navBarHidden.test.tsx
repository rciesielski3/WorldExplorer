import "react-native-gesture-handler/jestSetup";
import React from "react";
import { AppState, BackHandler, StyleSheet, Text, View } from "react-native";
import { render, fireEvent, act } from "@testing-library/react-native";
import { NavigationContainer, createNavigationContainerRef } from "@react-navigation/native";
import { createStackNavigator } from "@react-navigation/stack";
import { SafeAreaProvider } from "react-native-safe-area-context";
import QuizScreen from "../QuizScreen";
import QuizResultsScreen from "../QuizResultsScreen";
import { AppNavBar } from "../../../src/components/Navigation/AppNavBar";
import { ThemeProvider } from "../../../context/ThemeContext";
import { useIsQuizInProgress } from "../../../hooks/useQuizInProgress";
import { commonTokens } from "../../../theme/tokens";
import * as quizDifficulty from "../../../utils/quizDifficulty";
import type { RootStackParamList } from "../../../types/navigation";
import "../../../i18n";

jest.mock("../../../src/components/AdBanner", () => "AdBanner");

const BOTTOM = 34;
const FULL_INSET = commonTokens.navBar.height + commonTokens.navBar.gap + BOTTOM;

const practiceQuestions = [
  {
    type: "capital" as const,
    params: { countryCode: "DE" },
    options: ["Berlin", "Rome", "Oslo"],
    answer: "Berlin",
  },
];

const Stack = createStackNavigator<RootStackParamList>();
const Stub = () => <View />;

/** Reads the store itself: AppNavBar hides it for every route but Quiz. */
const Flag = () => <Text testID="flag">{String(useIsQuizInProgress())}</Text>;

// The stack finishes its transitions on timers; they are flushed inside act().
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const flush = () =>
  act(async () => {
    jest.runOnlyPendingTimers();
  });

const renderApp = async () => {
  const ref = createNavigationContainerRef<RootStackParamList>();
  function App() {
    const [routeName, setRouteName] = React.useState<string | undefined>("Home");
    const sync = () => setRouteName(ref.getCurrentRoute()?.name);
    return (
      <NavigationContainer ref={ref} onReady={sync} onStateChange={sync}>
        <Stack.Navigator screenOptions={{ headerShown: false, animation: "none" }}>
          <Stack.Screen name="Home" component={Stub} />
          <Stack.Screen name="Quiz" component={QuizScreen} />
          <Stack.Screen name="QuizResults" component={QuizResultsScreen} />
          <Stack.Screen name="Favorites" component={Stub} />
        </Stack.Navigator>
        <AppNavBar navigationRef={ref} routeName={routeName} />
        <Flag />
      </NavigationContainer>
    );
  }
  const screen = render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 375, height: 812 },
        insets: { top: 0, left: 0, right: 0, bottom: BOTTOM },
      }}
    >
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </SafeAreaProvider>,
  );
  await flush();

  const go = async (run: () => void) => {
    await act(async () => {
      run();
    });
    await flush();
  };
  const openQuiz = (params?: RootStackParamList["Quiz"]) => go(() => ref.navigate("Quiz", params));
  const press = (text: string | RegExp) => go(() => fireEvent.press(screen.getByText(text)));
  const answer = () => go(() => fireEvent.press(screen.getByTestId("quiz-answer-option-0")));
  const barShown = () => screen.queryByTestId("app-nav-bar") !== null;
  const inProgress = () => screen.getByTestId("flag").props.children === "true";
  const finish = async () => {
    while (screen.queryByTestId("question-progress")) {
      await answer();
      await press(/Next question|Finish quiz/);
    }
  };
  return { screen, ref, go, openQuiz, press, answer, barShown, inProgress, finish };
};

type App = Awaited<ReturnType<typeof renderApp>>;

/** Bottom clearances of the quiz layout, the question list and the ad. */
const spacingOf = ({ screen }: App) => {
  const layout = StyleSheet.flatten(screen.getByTestId("quiz-layout").props.style);
  return {
    layout: layout.paddingBottom,
    ad: screen.UNSAFE_getByType("AdBanner" as never).props.bottomSpacing,
  };
};

describe("QuizScreen nav bar while answering", () => {
  it("keeps the bar and its clearance on the difficulty selector", async () => {
    const app = await renderApp();
    await app.openQuiz();

    expect(app.screen.getByText("Select Difficulty")).toBeTruthy();
    expect(app.barShown()).toBe(true);
    expect(app.inProgress()).toBe(false);
    expect(spacingOf(app)).toEqual({ layout: FULL_INSET, ad: undefined });
  });

  it("hides the bar from the first question and keeps only the safe-area clearance", async () => {
    const app = await renderApp();
    await app.openQuiz();
    await app.press("Easy");

    expect(app.barShown()).toBe(false);
    expect(spacingOf(app)).toEqual({ layout: BOTTOM, ad: 0 });

    // The answered question, with its Next button, is still part of the quiz.
    await app.answer();
    expect(app.screen.getByText("Next question")).toBeTruthy();
    expect(app.barShown()).toBe(false);
  });

  it("ends the question list with a gap above the ad, not room for the bar", async () => {
    const app = await renderApp();
    await app.openQuiz({ practiceQuestions });

    let node = app.screen.getByTestId("question-progress").parent;
    while (node && !node.props.contentContainerStyle) node = node.parent;
    const style = StyleSheet.flatten(node?.props.contentContainerStyle);
    const bottom = style.paddingBottom ?? style.paddingVertical ?? style.padding;
    // Scrolled to the end, the Next button must not touch the banner.
    expect(bottom).toBeGreaterThanOrEqual(commonTokens.navBar.adSpacer);
    expect(bottom).toBeLessThan(commonTokens.navBar.height);
  });

  it("brings the bar back on the score view, hides it again on Try again", async () => {
    const app = await renderApp();
    await app.openQuiz({ practiceQuestions });
    expect(app.barShown()).toBe(false);
    await app.finish();

    expect(app.screen.getByText("View answers")).toBeTruthy();
    expect(app.barShown()).toBe(true);
    expect(app.inProgress()).toBe(false);
    expect(spacingOf(app)).toEqual({ layout: FULL_INSET, ad: undefined });

    await app.press("Try again");
    expect(app.barShown()).toBe(false);
  });

  it("has lowered the flag by the score view, and opens the results without it", async () => {
    const app = await renderApp();
    await app.openQuiz({ practiceQuestions });
    await app.finish();
    expect(app.inProgress()).toBe(false);

    await app.press("View answers");

    expect(app.ref.getCurrentRoute()?.name).toBe("QuizResults");
    expect(app.inProgress()).toBe(false);
  });

  it("clears the flag when the screen loses focus and sets it again on return", async () => {
    const app = await renderApp();
    await app.openQuiz({ practiceQuestions });
    expect(app.inProgress()).toBe(true);

    await app.go(() => app.ref.navigate("Favorites"));
    expect(app.inProgress()).toBe(false);
    expect(app.barShown()).toBe(true);

    await app.go(() => app.ref.goBack());
    expect(app.ref.getCurrentRoute()?.name).toBe("Quiz");
    expect(app.inProgress()).toBe(true);
    expect(app.barShown()).toBe(false);
  });

  it("keeps the bar hidden while the app is in the background", async () => {
    const listeners: Array<(state: "background") => void> = [];
    // The preset's AppState is already a mock, and restoring a spy would empty it.
    const subscribe = AppState.addEventListener as jest.Mock;
    const original = subscribe.getMockImplementation();
    subscribe.mockImplementation((_type, handler) => {
      listeners.push(handler);
      return { remove: jest.fn() };
    });
    try {
      const app = await renderApp();
      await app.openQuiz({ practiceQuestions });
      // Without a captured listener the event below would reach nobody and prove nothing.
      expect(listeners.length).toBeGreaterThan(0);

      // The quiz is still the screen on top, unlike a blur.
      await app.go(() => listeners.forEach((listener) => listener("background")));

      expect(app.inProgress()).toBe(true);
      expect(app.barShown()).toBe(false);
    } finally {
      subscribe.mockImplementation(original!);
    }
  });

  // "Play Again" replaces the results, leaving the finished quiz screen under the new one.
  it("hides the bar for a run replayed from the results, not for the one beneath", async () => {
    const app = await renderApp();
    await app.openQuiz({ countryQuiz: "CH" });
    await app.finish();
    await app.press("View answers");
    await app.go(() => fireEvent.press(app.screen.getByLabelText("Play Again")));

    expect(app.ref.getRootState()?.routes.map((route) => route.name)).toEqual([
      "Home",
      "Quiz",
      "Quiz",
    ]);
    expect(app.inProgress()).toBe(true);
    expect(app.barShown()).toBe(false);

    await app.go(() => app.ref.goBack());

    expect(app.screen.getByText("View answers")).toBeTruthy();
    expect(app.inProgress()).toBe(false);
    expect(app.barShown()).toBe(true);
  });

  it("leaves the quiz through the top bar back button", async () => {
    const app = await renderApp();
    await app.openQuiz({ practiceQuestions });
    await app.go(() => fireEvent.press(app.screen.getByTestId("back-button")));

    expect(app.ref.getCurrentRoute()?.name).toBe("Home");
    expect(app.inProgress()).toBe(false);
    expect(app.barShown()).toBe(true);
  });

  it("leaves the quiz through the Android hardware back button", async () => {
    const listeners: Array<() => boolean | null | undefined> = [];
    const spy = jest
      .spyOn(BackHandler, "addEventListener")
      .mockImplementation((_event, handler) => {
        listeners.push(handler);
        return { remove: jest.fn() };
      });
    const app = await renderApp();
    await app.openQuiz({ practiceQuestions });

    // React Native asks the newest listener first and stops at the first `true`.
    await app.go(() => {
      [...listeners].reverse().some((listener) => listener());
    });

    expect(app.ref.getCurrentRoute()?.name).toBe("Home");
    expect(app.inProgress()).toBe(false);
    spy.mockRestore();
  });

  it("hides the bar during a country quiz until the params are cleared", async () => {
    const app = await renderApp();
    await app.openQuiz({ countryQuiz: "CH" });
    expect(app.barShown()).toBe(false);

    await app.openQuiz(undefined);
    expect(app.screen.getByText("Select Difficulty")).toBeTruthy();
    expect(app.barShown()).toBe(true);
    expect(app.inProgress()).toBe(false);
  });

  it("keeps the bar when a retry of a finished run fails", async () => {
    const app = await renderApp();
    await app.openQuiz({ countryQuiz: "CH" });
    await app.finish();
    // The finished run's questions stay in the screen when generation fails.
    const spy = jest.spyOn(quizDifficulty, "generateCountryQuestions").mockReturnValueOnce([]);
    await app.press("Try again");

    expect(app.screen.getByText("Questions unavailable")).toBeTruthy();
    expect(app.barShown()).toBe(true);
    expect(app.inProgress()).toBe(false);
    expect(spacingOf(app)).toEqual({ layout: FULL_INSET, ad: undefined });
    spy.mockRestore();
  });

  it("keeps the bar on the error state", async () => {
    const app = await renderApp();
    await app.openQuiz({ countryQuiz: "XX" });

    expect(app.screen.getByText("Questions unavailable")).toBeTruthy();
    expect(app.barShown()).toBe(true);
    expect(app.inProgress()).toBe(false);
    expect(spacingOf(app)).toEqual({ layout: FULL_INSET, ad: undefined });
  });
});

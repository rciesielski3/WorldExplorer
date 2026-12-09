import "react-native-gesture-handler/jestSetup";
import React from "react";
import { render, fireEvent, act } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { NavigationContainer, createNavigationContainerRef } from "@react-navigation/native";
import { createStackNavigator } from "@react-navigation/stack";
import { SafeAreaProvider } from "react-native-safe-area-context";
import QuizScreen from "../QuizScreen";
import QuizResultsScreen from "../QuizResultsScreen";
import { ThemeProvider } from "../../../context/ThemeContext";
import * as QuizHistory from "../../../context/QuizHistoryContext";
import type { RootStackParamList } from "../../../types/navigation";
import { logger } from "../../../utils/logger";
import "../../../i18n";

jest.mock("../../../src/components/AdBanner", () => "AdBanner");

jest.mock("lottie-react-native", () => {
  const React = jest.requireActual("react");
  return React.forwardRef(() => null);
});

// The global reanimated mock lacks what the results screen animates with.
jest.mock("react-native-reanimated", () => {
  const RN = jest.requireActual("react-native");
  const chainable = () => ({ delay: () => chainable(), springify: () => chainable() });
  return {
    __esModule: true,
    default: { createAnimatedComponent: (Component: unknown) => Component, View: RN.View },
    useAnimatedStyle: () => ({}),
    useSharedValue: (value: unknown) => ({ value }),
    withSpring: (value: unknown) => value,
    withTiming: (value: unknown) => value,
    withDelay: (_delay: number, value: unknown) => value,
    ZoomIn: chainable(),
    FadeInUp: chainable(),
    // Used by ScreenBackground / useMotion.
    FadeInDown: chainable(),
    useReducedMotion: () => false,
    withRepeat: (value: unknown) => value,
    cancelAnimation: () => {},
    Easing: { linear: (t: number) => t },
  };
});

const Stack = createStackNavigator<RootStackParamList>();
const navigation = createNavigationContainerRef<RootStackParamList>();

type History = ReturnType<typeof QuizHistory.useQuizHistory>;
let history: History;

const HistoryProbe = () => {
  history = QuizHistory.useQuizHistory();
  return null;
};

const Home = () => null;

const renderApp = async (params?: RootStackParamList["Quiz"]) => {
  const screen = render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 375, height: 812 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <ThemeProvider>
        <QuizHistory.QuizHistoryProvider>
          <HistoryProbe />
          <NavigationContainer ref={navigation}>
            <Stack.Navigator>
              <Stack.Screen name="Home" component={Home} />
              <Stack.Screen name="Quiz" component={QuizScreen} />
              <Stack.Screen name="QuizResults" component={QuizResultsScreen} />
            </Stack.Navigator>
          </NavigationContainer>
        </QuizHistory.QuizHistoryProvider>
      </ThemeProvider>
    </SafeAreaProvider>,
  );
  await act(async () => {});
  await act(async () => {
    navigation.navigate("Quiz", params);
  });
  return screen;
};

type Screen = Awaited<ReturnType<typeof renderApp>>;

const press = async (element: ReturnType<Screen["getByText"]>) => {
  await act(async () => {
    fireEvent.press(element);
  });
};

const answer = (screen: Screen) => press(screen.getByTestId("quiz-answer-option-0"));
const advance = (screen: Screen) => press(screen.getByText(/Next question|Finish quiz/));

const finishQuiz = async (screen: Screen) => {
  while (screen.queryByTestId("question-progress")) {
    await answer(screen);
    await advance(screen);
  }
};

const practiceQuestions = ["DE", "FR"].map((countryCode) => ({
  type: "capital" as const,
  params: { countryCode },
  options: ["Right", "Wrong"],
  answer: "Right",
}));

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe("quiz session recording", () => {
  it("records the session as soon as the last question is answered", async () => {
    const screen = await renderApp({ countryQuiz: "CH" });
    for (let question = 1; question < 5; question += 1) {
      await answer(screen);
      await advance(screen);
    }
    expect(history.getSessions()).toHaveLength(0);

    await answer(screen);

    expect(history.getSessions()).toEqual([
      expect.objectContaining({
        difficulty: "medium",
        score: expect.any(Number),
        timeTaken: expect.any(Number),
        timestamp: expect.any(Number),
      }),
    ]);
    expect(history.getStats()).toEqual(
      expect.objectContaining({ totalQuizzes: 1, currentStreak: 1 }),
    );
    const stored = await AsyncStorage.getItem("worldexplorer_quiz_sessions");
    expect(JSON.parse(stored!)).toHaveLength(1);
  });

  it.each([
    ["a country quiz", { countryQuiz: "CH" }, 5],
    ["a shorter country quiz", { countryQuiz: "AQ" }, 3],
    ["a practice quiz", { practiceQuestions }, 2],
    ["a random quiz", undefined, 10],
  ])("saves how many questions %s had", async (_case, params, total) => {
    const screen = await renderApp(params);
    if (!params) {
      await press(screen.getByText("Easy"));
    }
    await finishQuiz(screen);

    expect(history.getSessions()).toEqual([expect.objectContaining({ total })]);
  });

  it("saves the number of correct answers", async () => {
    const screen = await renderApp({ practiceQuestions });

    await press(screen.getByText("Right"));
    await advance(screen);
    await press(screen.getByText("Wrong"));

    expect(history.getSessions()).toEqual([expect.objectContaining({ score: 1 })]);
  });

  it("saves exactly one session for finishing and then trying again", async () => {
    const screen = await renderApp({ countryQuiz: "CH" });
    await finishQuiz(screen);

    await press(screen.getByText("Try again"));

    expect(screen.getByText("Question 1 of 5")).toBeTruthy();
    expect(history.getSessions()).toHaveLength(1);
  });

  it("saves exactly one session for opening the results twice", async () => {
    const screen = await renderApp({ countryQuiz: "CH" });
    await finishQuiz(screen);

    await press(screen.getByText("View answers"));
    await act(async () => {
      navigation.goBack();
    });
    await press(screen.getByText("View answers"));

    expect(screen.getByText("Play Again")).toBeTruthy();
    expect(history.getSessions()).toHaveLength(1);
  });

  it("saves nothing when the quiz is left before the last answer", async () => {
    const screen = await renderApp({ countryQuiz: "CH" });
    await answer(screen);
    await advance(screen);

    await act(async () => {
      navigation.goBack();
    });

    expect(history.getSessions()).toHaveLength(0);
    expect(history.getStats().currentStreak).toBe(0);
  });

  it.each([
    ["country", { countryQuiz: "CH" }],
    ["practice", { practiceQuestions }],
  ])("saves each finished run of a %s quiz", async (_mode, params) => {
    const screen = await renderApp(params);
    await finishQuiz(screen);

    await press(screen.getByText("Try again"));
    await finishQuiz(screen);

    expect(history.getSessions()).toHaveLength(2);
  });

  it("saves a random quiz with the chosen difficulty, once per run", async () => {
    const screen = await renderApp();
    await press(screen.getByText("Hard"));
    await finishQuiz(screen);
    await press(screen.getByText("Try again"));
    await finishQuiz(screen);

    expect(history.getSessions().map((session) => session.difficulty)).toEqual(["hard", "hard"]);
  });

  it("saves a practice quiz as medium", async () => {
    const screen = await renderApp({ practiceQuestions });
    await finishQuiz(screen);

    expect(history.getSessions()).toEqual([expect.objectContaining({ difficulty: "medium" })]);
  });

  it("logs a failure to save", async () => {
    const error = jest.spyOn(logger, "error").mockImplementation(() => {});
    const real = QuizHistory.useQuizHistory;
    const spy = jest.spyOn(QuizHistory, "useQuizHistory").mockImplementation(() => ({
      ...real(),
      addQuizSession: () => Promise.reject(new Error("disk full")),
    }));

    const screen = await renderApp({ practiceQuestions });
    await finishQuiz(screen);

    expect(error).toHaveBeenCalledWith(
      "Failed to save quiz session",
      expect.objectContaining({ metadata: { error: "Error: disk full" } }),
    );
    spy.mockRestore();
    error.mockRestore();
  });
});

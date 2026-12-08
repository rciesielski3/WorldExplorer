import React from "react";
import { Image } from "react-native";
import { FLAG_ASSETS } from "../../../utils/flagAssets";
import { render, act } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import QuizScreen from "../QuizScreen";
import { ThemeProvider } from "../../../context/ThemeContext";
import i18n from "../../../i18n";

jest.mock("../../../src/components/AdBanner", () => "AdBanner");

const practiceQuestions = [
  {
    type: "capital",
    params: { countryCode: "DE" },
    options: ["Berlin", "Rome", "Oslo"],
    answer: "Berlin",
  },
];

const renderQuizScreen = (questions: object[] = practiceQuestions) =>
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 375, height: 812 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <NavigationContainer>
        <ThemeProvider>
          <QuizScreen
            navigation={{ navigate: jest.fn() } as never}
            route={{ key: "Quiz", name: "Quiz", params: { practiceQuestions: questions } } as never}
          />
        </ThemeProvider>
      </NavigationContainer>
    </SafeAreaProvider>,
  );

afterEach(async () => {
  await act(async () => {
    await i18n.changeLanguage("en");
  });
});

describe("QuizScreen question localization", () => {
  // Practice questions derive their difficulty from the type: capital is "hard".
  it.each([
    ["en", "What is the capital of Germany?", "Capital", "Hard"],
    ["es", "¿Cuál es la capital de Alemania?", "Capital", "Difícil"],
    ["fr", "Quelle est la capitale du pays suivant : Germany ?", "Capitale", "Difficile"],
    ["de", "Was ist die Hauptstadt des Landes Deutschland?", "Hauptstadt", "Schwer"],
    ["pl", "Jaka jest stolica kraju Niemcy?", "Stolica", "Trudny"],
  ])("shows question, type and difficulty in %s", async (language, question, type, difficulty) => {
    await i18n.changeLanguage(language);
    const screen = renderQuizScreen();
    await act(async () => {});

    expect(screen.getByText(question)).toBeTruthy();
    expect(screen.getByText(type)).toBeTruthy();
    expect(screen.getByText(difficulty)).toBeTruthy();
    // Options stay as dataset values.
    expect(screen.getByText("Berlin")).toBeTruthy();
  });

  it("recomposes the question when the language changes mid-quiz", async () => {
    const screen = renderQuizScreen();
    await act(async () => {});

    await act(async () => {
      await i18n.changeLanguage("pl");
    });

    expect(screen.getByText("Jaka jest stolica kraju Niemcy?")).toBeTruthy();
    expect(screen.queryByText("What is the capital of Germany?")).toBeNull();
  });
});

describe("QuizScreen flag question", () => {
  it("shows the flag of the asked country from the params alone", async () => {
    const screen = renderQuizScreen([
      { type: "flag", params: { countryCode: "DE" }, options: ["Germany"], answer: "Germany" },
    ]);
    await act(async () => {});

    const sources = screen.UNSAFE_queryAllByType(Image).map((image) => image.props.source);
    expect(sources).toContain(FLAG_ASSETS["de.png"]);
  });
});

import React from "react";
import { Image } from "react-native";
import { render, fireEvent, act, within } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import QuizScreen from "../QuizScreen";
import { ThemeProvider } from "../../../context/ThemeContext";
import { FLAG_ASSETS } from "../../../utils/flagAssets";
import i18n from "../../../i18n";

jest.mock("../../../src/components/AdBanner", () => "AdBanner");

const navigate = jest.fn();

const screenWith = (params: object | undefined) => (
  <SafeAreaProvider
    initialMetrics={{
      frame: { x: 0, y: 0, width: 375, height: 812 },
      insets: { top: 0, left: 0, right: 0, bottom: 0 },
    }}
  >
    <NavigationContainer>
      <ThemeProvider>
        <QuizScreen
          navigation={{ navigate }}
          route={{ key: "Quiz", name: "Quiz", params: params }}
        />
      </ThemeProvider>
    </NavigationContainer>
  </SafeAreaProvider>
);

type Screen = ReturnType<typeof render>;

const renderCountryQuiz = async (countryCode = "CH") => {
  const screen = render(screenWith({ countryQuiz: countryCode }));
  await act(async () => {});
  return screen;
};

const answerAndAdvance = async (screen: Screen, optionIndex = 0) => {
  await act(async () => {
    fireEvent.press(screen.getByTestId(`quiz-answer-option-${optionIndex}`));
  });
  await act(async () => {
    fireEvent.press(screen.getByText(/Next question|Finish quiz/));
  });
};

const finishQuiz = async (screen: Screen) => {
  while (screen.queryByTestId("question-progress")) {
    await answerAndAdvance(screen);
  }
};

/** Flag images drawn inside the answer buttons, by option index. */
const optionFlags = (screen: Screen) =>
  [0, 1, 2, 3].map(
    (index) =>
      within(screen.getByTestId(`quiz-answer-option-${index}`)).UNSAFE_getByType(Image).props
        .source,
  );

beforeEach(() => {
  navigate.mockClear();
});

afterEach(async () => {
  await act(async () => {
    await i18n.changeLanguage("en");
  });
});

describe("QuizScreen country quiz", () => {
  it("starts at once with 5 questions about the country, without a difficulty choice", async () => {
    const screen = await renderCountryQuiz();

    expect(screen.queryByText("Select Difficulty")).toBeNull();
    expect(screen.getByText("Question 1 of 5")).toBeTruthy();
    expect(screen.getByText("What is the capital of Switzerland?")).toBeTruthy();
    expect(screen.getByText("Bern")).toBeTruthy();
  });

  it("asks fewer questions when the dataset lacks values", async () => {
    const screen = await renderCountryQuiz("AQ");

    expect(screen.getByText("Question 1 of 3")).toBeTruthy();
  });

  it("offers flag images labelled by letter, without naming the countries", async () => {
    const screen = await renderCountryQuiz();
    await answerAndAdvance(screen);

    expect(screen.getByText("Which flag belongs to Switzerland?")).toBeTruthy();
    expect(optionFlags(screen)).toContain(FLAG_ASSETS["ch.png"]);
    ["A", "B", "C", "D"].forEach((letter, index) => {
      expect(screen.getByTestId(`quiz-answer-option-${index}`).props.accessibilityLabel).toBe(
        `Flag ${letter}`,
      );
    });
  });

  it("reports the chosen and correct flag by letter", async () => {
    const screen = await renderCountryQuiz();
    await answerAndAdvance(screen);

    const correct = optionFlags(screen).indexOf(FLAG_ASSETS["ch.png"]);
    const wrong = correct === 0 ? 1 : 0;
    await act(async () => {
      fireEvent.press(screen.getByTestId(`quiz-answer-option-${wrong}`));
    });

    const feedback = within(screen.getByTestId("quiz-feedback"));
    const letter = (index: number) => String.fromCharCode(65 + index);
    expect(feedback.getByText(new RegExp(`Your answer.*Flag ${letter(wrong)}`))).toBeTruthy();
    expect(feedback.getByText(new RegExp(`Correct answer.*Flag ${letter(correct)}`))).toBeTruthy();
  });

  it("asks about currency, language and region", async () => {
    const screen = await renderCountryQuiz();
    await answerAndAdvance(screen);
    await answerAndAdvance(screen);

    expect(screen.getByText("Which of these currencies is used in Switzerland?")).toBeTruthy();
    expect(screen.getByText("CHF")).toBeTruthy();
    await answerAndAdvance(screen);
    expect(screen.getByText("Which of these languages is spoken in Switzerland?")).toBeTruthy();
    expect(screen.getByText("German")).toBeTruthy();
    await answerAndAdvance(screen);
    expect(screen.getByText("Which region is Switzerland in?")).toBeTruthy();
    expect(screen.getByText("Europe")).toBeTruthy();
  });

  it.each([
    ["es", "¿Cuál es la bandera del siguiente país: Suiza?"],
    ["fr", "Quel est le drapeau du pays suivant : Switzerland ?"],
    ["de", "Welche Flagge gehört zum Land Schweiz?"],
    ["pl", "Która flaga należy do kraju Szwajcaria?"],
  ])("localizes the flag question in %s", async (language, prompt) => {
    await i18n.changeLanguage(language);
    const screen = await renderCountryQuiz();
    await act(async () => {
      fireEvent.press(screen.getByTestId("quiz-answer-option-0"));
    });
    await act(async () => {
      fireEvent.press(screen.getByRole("button", { name: i18n.t("quizNextQuestion") }));
    });

    expect(screen.getByText(prompt)).toBeTruthy();
  });

  it("repeats the country quiz from the completion screen", async () => {
    const screen = await renderCountryQuiz();
    await finishQuiz(screen);

    await act(async () => {
      fireEvent.press(screen.getByText("Try again"));
    });

    expect(screen.getByText("Question 1 of 5")).toBeTruthy();
    expect(screen.getByText("What is the capital of Switzerland?")).toBeTruthy();
  });

  it("hands the country, medium difficulty and the time to the results", async () => {
    const screen = await renderCountryQuiz();
    await finishQuiz(screen);

    fireEvent.press(screen.getByText("View answers"));

    expect(navigate).toHaveBeenCalledWith(
      "QuizResults",
      expect.objectContaining({
        countryQuiz: "CH",
        difficulty: "medium",
        timeTaken: expect.any(Number),
        score: expect.any(Number),
      }),
    );
    expect(navigate.mock.calls[0][1].questions).toHaveLength(5);
  });

  it("does not mark a random quiz as a country quiz", async () => {
    const screen = render(screenWith(undefined));
    await act(async () => {});
    await act(async () => {
      fireEvent.press(screen.getByText("Easy"));
    });
    await finishQuiz(screen);

    fireEvent.press(screen.getByText("View answers"));

    expect(navigate.mock.calls[0][1].countryQuiz).toBeUndefined();
  });

  it("returns to the difficulty choice when the Quiz tab clears the params", async () => {
    const screen = await renderCountryQuiz();

    screen.rerender(screenWith(undefined));
    await act(async () => {});

    expect(screen.getByText("Select Difficulty")).toBeTruthy();
    expect(screen.queryByTestId("question-progress")).toBeNull();
  });

  it("explains an unknown country and leads to the normal quiz on request", async () => {
    const screen = await renderCountryQuiz("XX");

    expect(screen.getByText("Questions unavailable")).toBeTruthy();
    expect(screen.queryByText("Select Difficulty")).toBeNull();

    fireEvent.press(screen.getByText("Choose difficulty"));

    expect(navigate).toHaveBeenCalledWith("Quiz", undefined);
  });
});

import React from "react";
import { StyleSheet } from "react-native";
import { render, act } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import QuizScreen from "../QuizScreen";
import { ThemeProvider } from "../../../context/ThemeContext";
import { commonTokens } from "../../../theme/tokens";
import "../../../i18n";

jest.mock("../../../src/components/AdBanner", () => "AdBanner");

const practiceQuestions = [
  {
    type: "capital",
    params: { countryCode: "DE" },
    options: ["Berlin", "Rome", "Oslo"],
    answer: "Berlin",
  },
];

const renderQuiz = async (params: object) => {
  const screen = render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 375, height: 812 },
        insets: { top: 0, left: 0, right: 0, bottom: 34 },
      }}
    >
      <ThemeProvider>
        <NavigationContainer>
          <QuizScreen
            navigation={{ navigate: jest.fn() } as never}
            route={{ key: "Quiz", name: "Quiz", params: params as never }}
          />
        </NavigationContainer>
      </ThemeProvider>
    </SafeAreaProvider>,
  );
  await act(async () => {});
  return screen;
};

describe("QuizScreen nav bar clearance", () => {
  it("reserves the nav bar inset below the content and ad, which keeps the default ad spacer", async () => {
    // The difficulty selector: the bar shows there.
    const { UNSAFE_getByType } = await renderQuiz({});
    const ad = UNSAFE_getByType("AdBanner" as never);
    // No caller override: the ad keeps AdBanner's default clearance above the bar.
    expect(ad.props.bottomSpacing).toBeUndefined();
    expect(commonTokens.navBar.adSpacer).toBeGreaterThanOrEqual(16);

    // The ad sits inside a container padded by the bar inset (bar + gap + 34).
    const inset = commonTokens.navBar.height + commonTokens.navBar.gap + 34;
    let node = ad.parent;
    let padded: number | undefined;
    while (node) {
      const style = StyleSheet.flatten(node.props?.style as never) as { paddingBottom?: number };
      if (style?.paddingBottom === inset) {
        padded = style.paddingBottom;
        break;
      }
      node = node.parent;
    }
    expect(padded).toBe(inset);
  });

  it("drops the bar inset and ad spacer while a question is on screen", async () => {
    const { UNSAFE_getByType, getByTestId } = await renderQuiz({ practiceQuestions });

    expect(UNSAFE_getByType("AdBanner" as never).props.bottomSpacing).toBe(0);
    expect(StyleSheet.flatten(getByTestId("quiz-layout").props.style).paddingBottom).toBe(34);
  });
});

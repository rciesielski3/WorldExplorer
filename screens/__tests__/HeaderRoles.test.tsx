import React from "react";
import { StyleSheet } from "react-native";
import { render, fireEvent, act } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import HomeScreen from "../HomeScreen";
import ExploreScreen from "../ExploreScreen";
import MapScreen from "../MapScreen";
import QuizScreen from "../quiz/QuizScreen";
import { ComparisonScreen } from "../ComparisonScreen";
import { QuizStatsScreen } from "../QuizStatsScreen";
import { ThemeProvider } from "../../context/ThemeContext";
import { countries } from "../../utils/countries";
import { commonTokens } from "../../theme/tokens";
import { WithSafeArea } from "../../tests/safeAreaTestUtils";
import i18n from "../../i18n";

jest.mock("../../src/components/AdBanner", () => "AdBanner");
jest.mock("react-native-maps", () => {
  const React = jest.requireActual("react");
  const { View } = jest.requireActual("react-native");
  const Passthrough = (props: object) => React.createElement(View, props);
  return { __esModule: true, default: Passthrough, Marker: Passthrough };
});

const navigation = { navigate: jest.fn(), goBack: jest.fn() } as any;

const renderScreen = async (screen: React.ReactElement) => {
  const view = render(
    <WithSafeArea>
      <NavigationContainer>
        <ThemeProvider>{screen}</ThemeProvider>
      </NavigationContainer>
    </WithSafeArea>,
  );
  await act(async () => {});
  return view;
};

const route = (name: string, params: object = {}) => ({ key: name, name, params }) as any;

const brazil = countries.find((c) => c.code === "BR")!;

describe("screen reader headers", () => {
  it.each([
    ["Home", <HomeScreen key="h" navigation={navigation} route={route("Home")} />, "homeHeadline"],
    [
      "Explore",
      <ExploreScreen key="e" navigation={navigation} route={route("Explore")} />,
      "exploreCountries",
    ],
    [
      "Quiz selector",
      <QuizScreen key="q" navigation={navigation} route={route("Quiz")} />,
      "selectDifficulty",
    ],
    [
      "Comparison",
      <ComparisonScreen key="c" navigation={navigation} route={route("Comparison")} />,
      "compareCountries",
    ],
    ["QuizStats", <QuizStatsScreen key="s" navigation={navigation} />, "quizStatistics"],
    ["QuizStats achievements", <QuizStatsScreen key="a" navigation={navigation} />, "achievements"],
  ])("%s has a header", async (_name, screen, key) => {
    const view = await renderScreen(screen);
    expect(view.getByRole("header", { name: i18n.t(key) })).toBeTruthy();
  });

  it("draws the difficulty heading large and centred", async () => {
    const view = await renderScreen(<QuizScreen navigation={navigation} route={route("Quiz")} />);
    const heading = view.getByRole("header", { name: i18n.t("selectDifficulty") });
    const style = StyleSheet.flatten(heading.props.style);
    expect(style.fontSize).toBe(commonTokens.typography.displayMd.fontSize);
    expect(style.lineHeight).toBe(commonTokens.typography.displayMd.lineHeight);
    expect(style.textAlign).toBe("center");
    expect(heading.props.numberOfLines).toBeUndefined();
  });

  it("makes the quiz question a header while playing", async () => {
    const view = await renderScreen(<QuizScreen navigation={navigation} route={route("Quiz")} />);
    await act(async () => {
      fireEvent.press(view.getByText("Easy"));
    });
    expect(view.getAllByRole("header")).toHaveLength(1);
  });

  it.each([
    ["en", "Brazil"],
    ["pl", "Brazylia"],
  ])("names the country shown on the map (%s)", async (lng, name) => {
    await i18n.changeLanguage(lng);
    try {
      const view = await renderScreen(
        <MapScreen navigation={navigation} route={route("Map", { country: brazil })} />,
      );
      expect(view.getByRole("header", { name })).toBeTruthy();
      expect(view.getByTestId("map-pin").props.accessibilityLabel).toBe(name);
      expect(view.getByTestId("map-pin").props.accessible).toBe(true);
      // Announced, not drawn: the header stays free of a visible title.
      expect(view.queryByText(name)).toBeNull();
    } finally {
      await i18n.changeLanguage("en");
    }
  });
});

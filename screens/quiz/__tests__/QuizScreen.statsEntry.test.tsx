import React from "react";
import { StyleSheet } from "react-native";
import { render, fireEvent, act } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import QuizScreen from "../QuizScreen";
import { ThemeProvider } from "../../../context/ThemeContext";
import { WithSafeArea } from "../../../tests/safeAreaTestUtils";
import "../../../i18n";

jest.mock("../../../src/components/AdBanner", () => "AdBanner");

let mockTotalQuizzes = 0;
jest.mock("../../../context/QuizHistoryContext", () => ({
  useQuizHistory: () => ({
    getStats: () => ({ totalQuizzes: mockTotalQuizzes, bestScore: 0 }),
    addQuizSession: jest.fn(),
    isLoading: false,
  }),
}));

const navigate = jest.fn();

const renderSelector = async () => {
  const view = render(
    <WithSafeArea>
      <NavigationContainer>
        <ThemeProvider>
          <QuizScreen
            navigation={{ navigate } as any}
            route={{ key: "Quiz", name: "Quiz", params: {} } as any}
          />
        </ThemeProvider>
      </NavigationContainer>
    </WithSafeArea>,
  );
  await act(async () => {});
  return view;
};

describe("Quiz statistics entry on the difficulty selector", () => {
  beforeEach(() => navigate.mockClear());

  it("is hidden until a quiz was completed", async () => {
    mockTotalQuizzes = 0;
    const view = await renderSelector();
    expect(view.queryByText("Quiz Statistics")).toBeNull();
  });

  it("opens the statistics screen", async () => {
    mockTotalQuizzes = 1;
    const view = await renderSelector();
    fireEvent.press(view.getByRole("button", { name: "Quiz Statistics" }));
    expect(navigate).toHaveBeenCalledWith("QuizStats");
  });

  it("leaves once a quiz starts", async () => {
    mockTotalQuizzes = 1;
    const view = await renderSelector();
    await act(async () => {
      fireEvent.press(view.getByText("Easy"));
    });
    expect(view.queryByText("Quiz Statistics")).toBeNull();
  });

  it("is a 48dp target", async () => {
    mockTotalQuizzes = 1;
    const view = await renderSelector();
    let node = view.getByText("Quiz Statistics").parent;
    while (node && !StyleSheet.flatten(node.props.style)?.minHeight) node = node.parent;
    expect(StyleSheet.flatten(node?.props.style).minHeight).toBeGreaterThanOrEqual(48);
  });
});

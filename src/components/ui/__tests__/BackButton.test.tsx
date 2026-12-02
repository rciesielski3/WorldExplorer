import React from "react";
import { render, fireEvent, act } from "@testing-library/react-native";
import { BackButton, goBackOrHome } from "../BackButton";
import { ThemeProvider } from "../../../../context/ThemeContext";
import "../../../../i18n";

const renderBtn = (ui: React.ReactElement) => render(<ThemeProvider>{ui}</ThemeProvider>);

describe("BackButton", () => {
  it("shows the localized label by default and calls onPress", async () => {
    const onPress = jest.fn();
    const { getByLabelText, getByText } = renderBtn(<BackButton onPress={onPress} />);
    await act(async () => {});
    expect(getByText("Back")).toBeTruthy();
    fireEvent.press(getByLabelText("Go back"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("hides the text label when showLabel is false but keeps the a11y label", async () => {
    const { getByLabelText, queryByText } = renderBtn(
      <BackButton onPress={jest.fn()} showLabel={false} />,
    );
    await act(async () => {});
    expect(queryByText("Back")).toBeNull();
    expect(getByLabelText("Go back")).toBeTruthy();
  });
});

describe("goBackOrHome", () => {
  it("goes back when possible", () => {
    const nav = { goBack: jest.fn(), navigate: jest.fn(), canGoBack: () => true };
    goBackOrHome(nav);
    expect(nav.goBack).toHaveBeenCalled();
    expect(nav.navigate).not.toHaveBeenCalled();
  });
  it("navigates Home when there is no history", () => {
    const nav = { goBack: jest.fn(), navigate: jest.fn(), canGoBack: () => false };
    goBackOrHome(nav);
    expect(nav.navigate).toHaveBeenCalledWith("Home");
  });
});

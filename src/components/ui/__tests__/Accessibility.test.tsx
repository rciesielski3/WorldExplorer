import React from "react";
import { Text } from "react-native";
import { render, fireEvent, act } from "@testing-library/react-native";
import { ThemeProvider } from "../../../../context/ThemeContext";
import { SearchBar } from "../SearchBar";
import { Card } from "../Card";
// Side effect: initializes the shared i18next instance (default "en").
import "../../../../i18n";

describe("Accessibility labels", () => {
  it("SearchBar labels the input and the clear button", async () => {
    const onSearch = jest.fn();
    const { getByLabelText, getByTestId } = render(
      <ThemeProvider>
        <SearchBar onSearch={onSearch} placeholder="Find a country" />
      </ThemeProvider>,
    );
    await act(async () => {});

    fireEvent.changeText(getByLabelText("Find a country"), "Pol");
    fireEvent.press(getByLabelText("Clear search"));

    expect(onSearch).toHaveBeenLastCalledWith("");
    expect(getByTestId("search-input").props.value).toBe("");
  });

  it("Card exposes a button role only when pressable", async () => {
    const onPress = jest.fn();
    const { getByTestId } = render(
      <ThemeProvider>
        <Card onPress={onPress} testID="pressable-card" accessibilityLabel="Open card">
          <Text>Body</Text>
        </Card>
        <Card testID="static-card">
          <Text>Body</Text>
        </Card>
      </ThemeProvider>,
    );
    await act(async () => {});

    const card = getByTestId("pressable-card");
    expect(card.props.accessibilityRole).toBe("button");
    expect(card.props.accessibilityLabel).toBe("Open card");
    fireEvent.press(card);
    expect(onPress).toHaveBeenCalled();
    expect(getByTestId("static-card").props.accessibilityRole).toBeUndefined();
  });
});

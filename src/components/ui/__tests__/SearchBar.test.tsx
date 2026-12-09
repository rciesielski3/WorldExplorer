import React from "react";
import { StyleSheet } from "react-native";
import { render, fireEvent, act, waitFor } from "@testing-library/react-native";
import { SearchBar } from "../SearchBar";
import { ThemeProvider } from "../../../../context/ThemeContext";
import { commonTokens } from "../../../../theme/tokens";
import { renderWithTheme, themeFor } from "./renderWithTheme";

describe("SearchBar", () => {
  it("should call onSearch with query", async () => {
    const onSearch = jest.fn();
    const { getByTestId } = render(
      <ThemeProvider>
        <SearchBar onSearch={onSearch} />
      </ThemeProvider>,
    );

    await act(async () => {});

    const input = getByTestId("search-input");
    fireEvent.changeText(input, "USA");

    expect(onSearch).toHaveBeenCalledWith("USA");
  });

  it("should clear search on clear button press", async () => {
    const onSearch = jest.fn();
    const { getByTestId } = render(
      <ThemeProvider>
        <SearchBar onSearch={onSearch} />
      </ThemeProvider>,
    );

    await act(async () => {});

    const input = getByTestId("search-input");
    fireEvent.changeText(input, "USA");

    await waitFor(() => {
      expect(getByTestId("clear-btn")).toBeTruthy();
    });

    fireEvent.press(getByTestId("clear-btn"));

    expect(onSearch).toHaveBeenCalledWith("");
  });
});

describe("SearchBar focus ring, controlled value and clear target", () => {
  const renderBar = (props: Partial<React.ComponentProps<typeof SearchBar>> = {}) =>
    renderWithTheme(<SearchBar onSearch={jest.fn()} {...props} />);

  it("draws a visible ring from the primary token only while focused", async () => {
    const { getByTestId } = await renderBar();
    const ringColor = () =>
      StyleSheet.flatten(getByTestId("search-container").props.style).borderColor;

    expect(ringColor()).not.toBe(themeFor("light").colors.primary);
    fireEvent(getByTestId("search-input"), "focus");
    expect(ringColor()).toBe(themeFor("light").colors.primary);
    fireEvent(getByTestId("search-input"), "blur");
    expect(ringColor()).not.toBe(themeFor("light").colors.primary);
  });

  it("keeps the border width constant so focusing does not shift the layout", async () => {
    const { getByTestId } = await renderBar();
    const width = () => StyleSheet.flatten(getByTestId("search-container").props.style).borderWidth;
    const before = width();
    fireEvent(getByTestId("search-input"), "focus");
    expect(width()).toBe(before);
    expect(before).toBe(commonTokens.focusRingWidth);
  });

  it("shows a changed `value` prop in the input without calling onSearch", async () => {
    const onSearch = jest.fn();
    const { getByTestId, rerenderUi } = await renderBar({ onSearch, value: "abc" });
    expect(getByTestId("search-input").props.value).toBe("abc");

    rerenderUi(<SearchBar onSearch={onSearch} value="" />);
    expect(getByTestId("search-input").props.value).toBe("");
    expect(onSearch).not.toHaveBeenCalled();
  });

  it("keeps typed text when the parent echoes the same value back", async () => {
    const Parent = () => {
      const [q, setQ] = React.useState("");
      return <SearchBar onSearch={setQ} value={q} />;
    };
    const { getByTestId } = await renderWithTheme(<Parent />);
    fireEvent.changeText(getByTestId("search-input"), "pol");
    expect(getByTestId("search-input").props.value).toBe("pol");
  });

  it("gives the clear button a 48dp target", async () => {
    const { getByTestId } = await renderBar({ initialValue: "x" });
    const style = StyleSheet.flatten(getByTestId("clear-btn").props.style);
    expect(style.minWidth).toBeGreaterThanOrEqual(48);
    expect(style.minHeight).toBeGreaterThanOrEqual(48);
  });
});

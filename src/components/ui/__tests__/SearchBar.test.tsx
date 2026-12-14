import React from "react";
import { StyleSheet } from "react-native";
import { render, fireEvent, act, waitFor } from "@testing-library/react-native";
import { SearchBar } from "../SearchBar";
import { ThemeProvider } from "../../../../context/ThemeContext";
import { commonTokens } from "../../../../theme/tokens";
import { MODES, renderWithTheme, themeFor } from "./renderWithTheme";
import { over, parse, ratio } from "../../../../tests/contrast";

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

  it("shows no clear button for an empty field and labels it once there is text", async () => {
    const { queryByTestId, getByTestId } = await renderBar();
    expect(queryByTestId("clear-btn")).toBeNull();
    fireEvent.changeText(getByTestId("search-input"), "x");
    expect(getByTestId("clear-btn").props.accessibilityRole).toBe("button");
    expect(getByTestId("clear-btn").props.accessibilityLabel).toBeTruthy();
  });

  it("empties the input, reports an empty query and hides the clear button when cleared", async () => {
    const onSearch = jest.fn();
    const { getByTestId, queryByTestId } = await renderBar({ onSearch, initialValue: "pol" });
    fireEvent.press(getByTestId("clear-btn"));
    expect(getByTestId("search-input").props.value).toBe("");
    expect(onSearch).toHaveBeenCalledTimes(1);
    expect(onSearch).toHaveBeenCalledWith("");
    expect(queryByTestId("clear-btn")).toBeNull();
  });
});

describe.each(MODES)("SearchBar filled variant (%s)", (mode) => {
  it("has a solid, outlined box with a readable placeholder", async () => {
    const theme = themeFor(mode);
    const { getByTestId } = await renderWithTheme(<SearchBar onSearch={jest.fn()} filled />, mode);
    const box = StyleSheet.flatten(getByTestId("search-container").props.style);
    expect(box.backgroundColor).toBe(theme.colors.surface);
    expect(box.borderColor).toBe(theme.colors.borderStrong);

    const input = getByTestId("search-input");
    expect(StyleSheet.flatten(input.props.style).backgroundColor).toBe("transparent");
    const placeholder = over(parse(input.props.placeholderTextColor), parse(theme.colors.surface));
    expect(ratio(placeholder, parse(theme.colors.surface))).toBeGreaterThanOrEqual(4.5);
  });

  it("outlines the box at 3:1 against the fill and the backdrop behind it", async () => {
    const theme = themeFor(mode);
    const { getByTestId } = await renderWithTheme(<SearchBar onSearch={jest.fn()} filled />, mode);
    const border = parse(
      StyleSheet.flatten(getByTestId("search-container").props.style).borderColor as string,
    );
    const { background, surface } = theme.colors;
    const { a, b, c } = theme.backdrop;

    for (const behind of [surface, background, a, b, c]) {
      expect(ratio(border, parse(behind))).toBeGreaterThanOrEqual(3);
    }
  });
});

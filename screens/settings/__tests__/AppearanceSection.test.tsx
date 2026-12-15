import React from "react";
import { Text } from "react-native";
import { act, fireEvent } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import { AppearanceSection } from "../AppearanceSection";
import { useTheme } from "../../../context/ThemeContext";
import { renderSection } from "./helpers";
import i18n from "../../../i18n";
import en from "../../../locales/en.json";

jest.mock("@react-native-picker/picker", () => {
  const ReactActual = jest.requireActual("react");
  const PickerMock = ({ children, ...props }: { children: React.ReactNode }) =>
    ReactActual.createElement("Picker", props, children);
  PickerMock.Item = () => null;
  return { Picker: PickerMock };
});

const Mode = () => {
  const { isDarkMode, themePreference } = useTheme();
  return <Text testID="mode">{`${themePreference}:${isDarkMode ? "dark" : "light"}`}</Text>;
};

describe("AppearanceSection", () => {
  it("offers system, light and dark as radios with the stored one checked", async () => {
    const view = await renderSection(<AppearanceSection />, "dark");
    const group = view.getByLabelText(en.themeLabel);
    expect(group.props.accessibilityRole).toBe("radiogroup");
    expect(view.getByLabelText(en.themeDark).props.accessibilityState.checked).toBe(true);
    expect(view.getByLabelText(en.themeLight).props.accessibilityState.checked).toBe(false);
    expect(view.getByLabelText(en.themeSystem).props.accessibilityState.checked).toBe(false);
  });

  it("choosing a mode applies it at once and persists it", async () => {
    const view = await renderSection(
      <>
        <AppearanceSection />
        <Mode />
      </>,
    );
    expect(view.getByTestId("mode").props.children).toBe("light:light");
    await act(async () => {
      fireEvent.press(view.getByLabelText(en.themeDark));
    });
    expect(view.getByTestId("mode").props.children).toBe("dark:dark");
    expect(AsyncStorage.setItem).toHaveBeenCalledWith("app_theme_preference", "dark");
    await act(async () => {
      fireEvent.press(view.getByLabelText(en.themeSystem));
    });
    expect(view.getByTestId("mode").props.children).toBe("system:light");
    expect(AsyncStorage.removeItem).toHaveBeenCalledWith("app_theme_preference");
  });

  it("keeps the legacy dark-mode toggle ids out of the screen", async () => {
    const view = await renderSection(<AppearanceSection />);
    expect(view.queryByTestId("toggle-dark-mode")).toBeNull();
    expect(view.getByText(en.appearance)).toBeTruthy();
    expect(view.getByText(en.language)).toBeTruthy();
  });

  it("header icon is a sun in light and a moon in dark, and follows a change", async () => {
    const view = await renderSection(<AppearanceSection />, "light");
    const icons = () =>
      view
        .UNSAFE_getAllByType(MaterialCommunityIcons)
        .map((i: { props: { name: string } }) => i.props.name);
    expect(icons()).toContain("white-balance-sunny");
    await act(async () => {
      fireEvent.press(view.getByLabelText(en.themeDark));
    });
    expect(icons()).toContain("weather-night");
    expect(icons()).not.toContain("white-balance-sunny");
  });

  it("labels the language picker", async () => {
    const view = await renderSection(<AppearanceSection />);
    expect(view.getByLabelText(en.language, { includeHiddenElements: true })).toBeTruthy();
  });

  it("saves the chosen language and applies it", async () => {
    const view = await renderSection(<AppearanceSection />);
    const picker = view.getByLabelText(en.language, { includeHiddenElements: true });
    await act(async () => {
      picker.props.onValueChange("pl");
    });
    expect(await AsyncStorage.getItem("worldexplorer_language")).toBe("pl");
    expect(i18n.language).toBe("pl");
    await act(async () => {
      await i18n.changeLanguage("en");
    });
  });

  it("ignores an unsupported language value", async () => {
    const view = await renderSection(<AppearanceSection />);
    const picker = view.getByLabelText(en.language, { includeHiddenElements: true });
    await act(async () => {
      picker.props.onValueChange("xx");
    });
    expect(await AsyncStorage.getItem("worldexplorer_language")).toBeNull();
    expect(i18n.language).toBe("en");
  });

  it("reverts the picker and does not save when switching the language fails", async () => {
    const spy = jest.spyOn(i18n, "changeLanguage").mockRejectedValueOnce(new Error("boom"));
    const view = await renderSection(<AppearanceSection />);
    const picker = () => view.getByLabelText(en.language, { includeHiddenElements: true });
    await act(async () => {
      picker().props.onValueChange("pl");
    });
    expect(picker().props.selectedValue).toBe("en");
    expect(await AsyncStorage.getItem("worldexplorer_language")).toBeNull();
    spy.mockRestore();
  });
});

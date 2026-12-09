import React from "react";
import { Text } from "react-native";
import { useColorScheme } from "react-native";
import { act, fireEvent, render } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ThemeProvider, useTheme } from "../ThemeContext";

const THEME_KEY = "app_theme_preference";
const mockScheme = useColorScheme as jest.Mock;

const Probe = () => {
  const { themePreference, isDarkMode, setThemePreference, toggleTheme } = useTheme();
  return (
    <>
      <Text testID="pref">{themePreference}</Text>
      <Text testID="mode">{isDarkMode ? "dark" : "light"}</Text>
      <Text testID="set-system" onPress={() => void setThemePreference("system")}>
        s
      </Text>
      <Text testID="set-light" onPress={() => void setThemePreference("light")}>
        l
      </Text>
      <Text testID="set-dark" onPress={() => void setThemePreference("dark")}>
        d
      </Text>
      <Text testID="toggle" onPress={toggleTheme}>
        t
      </Text>
    </>
  );
};

const mount = async (stored?: string | null) => {
  await AsyncStorage.clear();
  if (stored !== undefined && stored !== null) await AsyncStorage.setItem(THEME_KEY, stored);
  (AsyncStorage.setItem as jest.Mock).mockClear();
  const view = render(
    <ThemeProvider>
      <Probe />
    </ThemeProvider>,
  );
  await act(async () => {
    for (let i = 0; i < 10; i++) await Promise.resolve();
  });
  return view;
};

const press = async (view: Awaited<ReturnType<typeof mount>>, id: string) => {
  await act(async () => {
    fireEvent.press(view.getByTestId(id));
  });
};

describe("ThemeContext preference (system | light | dark)", () => {
  beforeEach(() => {
    mockScheme.mockReturnValue("light");
  });
  afterEach(() => {
    mockScheme.mockReturnValue("light");
  });

  it("defaults to system when nothing is stored and follows the OS scheme", async () => {
    mockScheme.mockReturnValue("dark");
    const view = await mount(null);
    expect(view.getByTestId("pref").props.children).toBe("system");
    expect(view.getByTestId("mode").props.children).toBe("dark");
  });

  it.each(["light", "dark"])(
    "loads the legacy stored value %s as an explicit choice",
    async (v) => {
      // OS says the opposite, so only an explicit preference can produce this mode.
      mockScheme.mockReturnValue(v === "dark" ? "light" : "dark");
      const view = await mount(v);
      expect(view.getByTestId("pref").props.children).toBe(v);
      expect(view.getByTestId("mode").props.children).toBe(v);
    },
  );

  it("loads a stored system value", async () => {
    mockScheme.mockReturnValue("dark");
    const view = await mount("system");
    expect(view.getByTestId("pref").props.children).toBe("system");
    expect(view.getByTestId("mode").props.children).toBe("dark");
  });

  it.each(["banana", "DARK", "{", "true", "undefined", "null", " "])(
    "treats corrupt stored value %j as system without crashing",
    async (raw) => {
      mockScheme.mockReturnValue("dark");
      const view = await mount(raw);
      expect(view.getByTestId("pref").props.children).toBe("system");
      expect(view.getByTestId("mode").props.children).toBe("dark");
    },
  );

  it("falls back to system when reading storage fails", async () => {
    mockScheme.mockReturnValue("dark");
    (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error("boom"));
    const view = await mount(null);
    expect(view.getByTestId("pref").props.children).toBe("system");
    expect(view.getByTestId("mode").props.children).toBe("dark");
  });

  it("follows OS changes while the preference is system", async () => {
    const view = await mount(null);
    expect(view.getByTestId("mode").props.children).toBe("light");
    mockScheme.mockReturnValue("dark");
    view.rerender(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(view.getByTestId("mode").props.children).toBe("dark");
  });

  it("stops following the OS after an explicit choice and persists it", async () => {
    const view = await mount(null);
    await press(view, "set-light");
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(THEME_KEY, "light");

    mockScheme.mockReturnValue("dark");
    view.rerender(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(view.getByTestId("pref").props.children).toBe("light");
    expect(view.getByTestId("mode").props.children).toBe("light");
  });

  it("choosing system again persists system and follows the OS again", async () => {
    mockScheme.mockReturnValue("dark");
    const view = await mount("light");
    expect(view.getByTestId("mode").props.children).toBe("light");

    await press(view, "set-system");
    expect(AsyncStorage.removeItem).toHaveBeenCalledWith(THEME_KEY);
    expect(view.getByTestId("mode").props.children).toBe("dark");
  });

  it("toggleTheme flips the effective mode into an explicit choice", async () => {
    mockScheme.mockReturnValue("dark");
    const view = await mount(null);
    await press(view, "toggle");
    expect(view.getByTestId("pref").props.children).toBe("light");
    expect(view.getByTestId("mode").props.children).toBe("light");
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(THEME_KEY, "light");
  });

  it("keeps the in-memory choice when persisting fails", async () => {
    const view = await mount(null);
    (AsyncStorage.setItem as jest.Mock).mockRejectedValueOnce(new Error("disk full"));
    await press(view, "set-dark");
    expect(view.getByTestId("pref").props.children).toBe("dark");
    expect(view.getByTestId("mode").props.children).toBe("dark");
  });

  it("exposes setThemePreference and the preference on theme consumers", async () => {
    const view = await mount("dark");
    await press(view, "set-light");
    expect(view.getByTestId("mode").props.children).toBe("light");
  });

  it("choosing system removes the stored key instead of writing a value (downgrade safety)", async () => {
    const view = await mount("dark");
    (AsyncStorage.removeItem as jest.Mock).mockClear();
    (AsyncStorage.setItem as jest.Mock).mockClear();
    await press(view, "set-system");
    expect(AsyncStorage.removeItem).toHaveBeenCalledWith(THEME_KEY);
    expect(AsyncStorage.setItem).not.toHaveBeenCalled();
    expect(await AsyncStorage.getItem(THEME_KEY)).toBeNull();
    expect(view.getByTestId("pref").props.children).toBe("system");
  });

  it("keeps system in memory when removing the key fails", async () => {
    const view = await mount("dark");
    (AsyncStorage.removeItem as jest.Mock).mockRejectedValueOnce(new Error("io"));
    await press(view, "set-system");
    expect(view.getByTestId("pref").props.children).toBe("system");
  });
});

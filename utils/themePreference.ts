import AsyncStorage from "@react-native-async-storage/async-storage";

export const THEME_STORAGE_KEY = "app_theme_preference";

export type StoredThemePreference = "system" | "light" | "dark";

/** Stored values: "light" and "dark" are the legacy format; anything else means "system". */
export const parseStoredPreference = (raw: string | null): StoredThemePreference =>
  raw === "light" || raw === "dark" ? raw : "system";

/**
 * Reads the persisted theme choice without ThemeProvider (for the splash, which
 * renders while the provider is still loading). A missing, corrupt or
 * unreadable value yields "system", the same default the provider uses.
 */
export async function readThemePreference(): Promise<StoredThemePreference> {
  try {
    return parseStoredPreference(await AsyncStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "system";
  }
}

import { I18nManager } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import i18n from "../i18n";
import { logger } from "./logger";

export const SUPPORTED_LANGUAGES = ["en", "es", "fr", "de", "pl"] as const;
export type AppLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const LANGUAGE_STORAGE_KEY = "worldexplorer_language";
const DEFAULT_LANGUAGE: AppLanguage = "en";

/** Maps a locale tag such as "pl_PL" or "es-MX" to a supported language, else undefined. */
export function toSupportedLanguage(tag: string | null | undefined): AppLanguage | undefined {
  const base = tag?.split(/[-_]/)[0]?.toLowerCase();
  return SUPPORTED_LANGUAGES.find((language) => language === base);
}

/** The device language when the app has it, else English. */
export function getDeviceLanguage(): AppLanguage {
  let tag: string | undefined;
  try {
    tag = I18nManager.getConstants?.()?.localeIdentifier || undefined;
  } catch {
    tag = undefined;
  }
  if (!tag) {
    try {
      tag = Intl.DateTimeFormat().resolvedOptions().locale;
    } catch {
      tag = undefined;
    }
  }
  return toSupportedLanguage(tag) ?? DEFAULT_LANGUAGE;
}

/** The saved choice if there is a valid one, otherwise the device language. */
export async function resolveInitialLanguage(): Promise<AppLanguage> {
  try {
    const stored = toSupportedLanguage(await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY));
    if (stored) {
      return stored;
    }
  } catch (error) {
    logger.warn("Failed to load saved language", {
      context: "language",
      timestamp: new Date().toISOString(),
      metadata: { error: error instanceof Error ? error.message : String(error) },
    });
  }
  return getDeviceLanguage();
}

/** Applies the saved or device language to i18n. Call before the first text renders. */
export async function restoreLanguage(): Promise<AppLanguage> {
  const language = await resolveInitialLanguage();
  try {
    if (i18n.language !== language) {
      await i18n.changeLanguage(language);
    }
  } catch (error) {
    logger.warn("Failed to apply language", {
      context: "language",
      timestamp: new Date().toISOString(),
      metadata: { error: error instanceof Error ? error.message : String(error) },
    });
    return toSupportedLanguage(i18n.language) ?? DEFAULT_LANGUAGE;
  }
  return language;
}

export const RESTORE_LANGUAGE_TIMEOUT_MS = 2000;

/**
 * restoreLanguage, but gives up after `timeoutMs` when storage hangs and uses the
 * device language, so the app never waits on the splash for it.
 */
export async function restoreLanguageWithTimeout(
  timeoutMs: number = RESTORE_LANGUAGE_TIMEOUT_MS,
): Promise<AppLanguage> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<"timeout">((resolve) => {
    timer = setTimeout(() => resolve("timeout"), timeoutMs);
  });
  try {
    const result = await Promise.race([restoreLanguage(), timedOut]);
    if (result !== "timeout") {
      return result;
    }
    const fallback = getDeviceLanguage();
    try {
      await i18n.changeLanguage(fallback);
    } catch {
      // Keep whatever language is active.
    }
    return fallback;
  } finally {
    clearTimeout(timer);
  }
}

/** Switches the UI language and remembers the choice for the next start. */
export async function setAppLanguage(language: AppLanguage): Promise<void> {
  await i18n.changeLanguage(language);
  try {
    await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch (error) {
    logger.warn("Failed to save language", {
      context: "language",
      timestamp: new Date().toISOString(),
      metadata: { error: error instanceof Error ? error.message : String(error) },
    });
  }
}

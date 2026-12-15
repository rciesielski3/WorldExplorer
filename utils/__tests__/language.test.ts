import { I18nManager } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import i18n from "../../i18n";
import {
  LANGUAGE_STORAGE_KEY,
  getDeviceLanguage,
  resolveInitialLanguage,
  restoreLanguage,
  setAppLanguage,
  toSupportedLanguage,
} from "../language";

const setLocale = (localeIdentifier: string | undefined) =>
  jest.spyOn(I18nManager, "getConstants").mockReturnValue({
    isRTL: false,
    doLeftAndRightSwapInRTL: true,
    localeIdentifier,
  });

describe("language persistence", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    await i18n.changeLanguage("en");
    setLocale("en_US");
  });
  afterEach(() => jest.restoreAllMocks());

  it.each([
    ["pl_PL", "pl"],
    ["es-MX", "es"],
    ["DE", "de"],
    ["fr", "fr"],
    ["ja_JP", undefined],
    ["", undefined],
    [null, undefined],
  ])("maps %p to %p", (tag, expected) => {
    expect(toSupportedLanguage(tag)).toBe(expected);
  });

  it("uses a supported device language", () => {
    setLocale("pl_PL");
    expect(getDeviceLanguage()).toBe("pl");
  });

  it("falls back to English for an unsupported device language", () => {
    setLocale("ja_JP");
    expect(getDeviceLanguage()).toBe("en");
  });

  it("prefers the saved choice over the device language", async () => {
    setLocale("pl_PL");
    await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, "de");
    await expect(resolveInitialLanguage()).resolves.toBe("de");
  });

  it("ignores an invalid saved value", async () => {
    setLocale("fr_FR");
    await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, "xx");
    await expect(resolveInitialLanguage()).resolves.toBe("fr");
  });

  it("falls back to the device language when storage fails", async () => {
    setLocale("es_ES");
    (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error("disk"));
    await expect(resolveInitialLanguage()).resolves.toBe("es");
  });

  it("restoreLanguage applies the saved language to i18n", async () => {
    await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, "pl");
    await restoreLanguage();
    expect(i18n.language).toBe("pl");
  });

  it("setAppLanguage switches the UI and saves the choice", async () => {
    await setAppLanguage("de");
    expect(i18n.language).toBe("de");
    expect(await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("de");
  });

  it("setAppLanguage still switches the UI when saving fails", async () => {
    (AsyncStorage.setItem as jest.Mock).mockRejectedValueOnce(new Error("disk"));
    await expect(setAppLanguage("fr")).resolves.toBeUndefined();
    expect(i18n.language).toBe("fr");
  });
});

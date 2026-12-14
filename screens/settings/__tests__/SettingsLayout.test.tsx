import fs from "fs";
import path from "path";
import React from "react";
import { ScrollView, StyleSheet } from "react-native";
import { act, render } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SettingsScreen } from "../../SettingsScreen";
import { ThemeProvider } from "../../../context/ThemeContext";
import { PreferencesProvider } from "../../../context/PreferencesContext";
import { THEMES, Rgba, over, parse, ratio } from "../../../tests/contrast";
import { commonTokens } from "../../../theme/tokens";
import "../../../i18n";

jest.mock("@react-native-picker/picker", () => {
  const ReactActual = jest.requireActual("react");
  const PickerMock = ({ children }: { children: React.ReactNode }) =>
    ReactActual.createElement("Picker", null, children);
  PickerMock.Item = () => null;
  return { Picker: PickerMock };
});
jest.mock("../../../context/PremiumContext", () => ({
  usePremium: () => ({
    error: "Purchases are not available right now.",
    isConfigured: true,
    isEnabled: true,
    isLoading: false,
    isPremium: false,
    isPurchasing: false,
    isRestoring: false,
    premiumPackage: { identifier: "pkg" },
    purchasePremium: jest.fn(),
    restorePurchases: jest.fn(),
  }),
}));
jest.mock("../../../context/AdsConsentContext", () => ({
  useAdsConsent: () => ({
    canRequestAds: true,
    privacyOptionsRequired: true,
    showPrivacyOptions: jest.fn(),
  }),
}));
jest.mock("../../../context/QuizHistoryContext", () => ({
  useQuizHistory: () => ({ getStats: () => ({ totalQuizzes: 4 }) }),
}));
jest.mock("../../../src/components/NotificationService", () => ({
  loadNotificationSettings: jest.fn().mockResolvedValue({ enabled: true, time: "09:00" }),
  updateNotificationSettings: jest.fn().mockResolvedValue(undefined),
}));

const METRICS = {
  frame: { x: 0, y: 0, width: 320, height: 640 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

/** The parts of a test-renderer instance these checks read (react-test-renderer ships no types here). */
interface Node {
  type: unknown;
  parent: Node | null;
  props: {
    style?: unknown;
    children?: unknown;
    accessibilityRole?: string;
    accessibilityLabel?: string;
    accessibilityState?: { checked?: boolean };
    hitSlop?: { top?: number; bottom?: number };
    numberOfLines?: number;
  };
  findAll(predicate: (node: Node) => boolean): Node[];
}

type FlatStyle = {
  minHeight?: number;
  height?: number;
  backgroundColor?: string;
  color?: string;
};

const styleOf = (node: Node) => (StyleSheet.flatten(node.props.style) ?? {}) as FlatStyle;

const textOf = (node: Node): string =>
  node
    .findAll((n) => n.type === "Text")
    .map((n) => [n.props.children].flat(Infinity).join(""))
    .join(" ")
    .trim();

async function renderScreen(mode: "light" | "dark") {
  await AsyncStorage.clear();
  await AsyncStorage.setItem("app_theme_preference", mode);
  const view = render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <ThemeProvider>
        <PreferencesProvider>
          <SettingsScreen navigation={{ navigate: jest.fn(), goBack: jest.fn() }} />
        </PreferencesProvider>
      </ThemeProvider>
    </SafeAreaProvider>,
  );
  await act(async () => {
    for (let i = 0; i < 10; i++) await Promise.resolve();
  });
  return view;
}

/** Composites every translucent ancestor fill over the next one, ending on the screen background. */
const backgroundBehind = (node: Node, screenBackground: string): Rgba => {
  const layers: Rgba[] = [];
  for (let n = node.parent; n; n = n.parent) {
    // Composite wrappers repeat their host's style; count each painted layer once.
    const bg = typeof n.type === "string" ? styleOf(n).backgroundColor : undefined;
    if (typeof bg === "string") {
      const rgba = parse(bg);
      layers.push(rgba);
      if (rgba[3] === 1) break;
    }
  }
  return layers.reduceRight(
    (below, top) => over(top, below),
    over(parse(screenBackground), [255, 255, 255, 1]),
  );
};

describe.each(THEMES)("SettingsScreen layout, a11y and contrast (%s theme)", (name, theme) => {
  const mode = name as "light" | "dark";

  it("every interactive control has a 48dp target and a label that contains its visible text", async () => {
    const view = await renderScreen(mode);
    const scroll = view.UNSAFE_getByType(ScrollView) as unknown as Node;
    const controls = scroll.findAll(
      (n) =>
        typeof n.type === "string" &&
        ["button", "switch", "radio"].includes(n.props.accessibilityRole ?? ""),
    );
    expect(controls.length).toBeGreaterThanOrEqual(10);

    for (const control of controls) {
      const label = control.props.accessibilityLabel as string | undefined;
      expect(label).toBeTruthy();
      const style = styleOf(control);
      const slop = control.props.hitSlop ?? {};
      const height =
        Math.max(style.minHeight ?? 0, style.height ?? 0) + (slop.top ?? 0) + (slop.bottom ?? 0);
      expect({ label, ok: height >= commonTokens.touchTarget.minimum }).toEqual({
        label,
        ok: true,
      });

      const visible = textOf(control);
      if (visible) expect(label).toContain(visible);
    }
  });

  it("cards are compact: a third less padding, and matching gaps", async () => {
    const view = await renderScreen(mode);
    const cards = (view.UNSAFE_getByType(ScrollView) as unknown as Node).findAll(
      (n) =>
        typeof n.type === "string" && (n.props as { testID?: string }).testID === "card-surface",
    );
    expect(cards.length).toBeGreaterThanOrEqual(8);
    const { md } = commonTokens.spacing;
    for (const card of cards) {
      const style = styleOf(card) as { padding?: number; marginBottom?: number };
      expect(style.padding).toBe(Math.round((md * 2) / 3));
      expect(style.marginBottom).toBe(md);
    }
  });

  it("each section heading has its icon in a tinted circle", async () => {
    const view = await renderScreen(mode);
    const circles = view.getAllByTestId("section-icon", { includeHiddenElements: true });
    expect(circles.length).toBeGreaterThanOrEqual(6);
    for (const circle of circles) {
      const style = StyleSheet.flatten(circle.props.style);
      expect(style.borderRadius).toBeGreaterThanOrEqual((style.width as number) / 2);
      expect(style.backgroundColor).toBeTruthy();
    }
  });

  it("the privacy options row has its own tint, unlike the card around it", async () => {
    const view = await renderScreen(mode);
    const row = StyleSheet.flatten(view.getByLabelText("Privacy options").props.style);
    expect(row.backgroundColor).toBe(theme.colors.primaryLight);
  });

  it("each switch label is also visible as text next to it", async () => {
    const view = await renderScreen(mode);
    for (const id of [
      "toggle-sound-effects",
      "toggle-haptics",
      "toggle-reduce-motion",
      "notification-toggle",
    ]) {
      const label = view.getByTestId(id).props.accessibilityLabel as string;
      expect(view.getAllByText(label)).toHaveLength(1);
    }
  });

  it("no text is clipped by numberOfLines and no text container has a fixed height", async () => {
    const view = await renderScreen(mode);
    const scroll = view.UNSAFE_getByType(ScrollView) as unknown as Node;
    // The segmented control is a shared primitive with short one-word labels.
    const radiogroups = scroll.findAll((n) => n.props.accessibilityRole === "radiogroup");
    const inRadiogroup = (n: Node) => radiogroups.some((g) => g.findAll((x) => x === n).length > 0);

    const texts = scroll.findAll((n) => n.type === "Text" && !inRadiogroup(n));
    expect(texts.length).toBeGreaterThan(15);
    for (const text of texts) {
      expect({ text: textOf(text), clipped: text.props.numberOfLines }).toEqual({
        text: textOf(text),
        clipped: undefined,
      });
    }

    const withText = scroll.findAll(
      (n) =>
        typeof n.type === "string" &&
        n.type !== "Text" &&
        n.props.accessibilityRole !== "switch" &&
        !inRadiogroup(n) &&
        textOf(n) !== "",
    );
    for (const container of withText) {
      expect({ text: textOf(container).slice(0, 30), height: styleOf(container).height }).toEqual({
        text: textOf(container).slice(0, 30),
        height: undefined,
      });
    }
  });

  it("all text meets 4.5:1 against what is behind it", async () => {
    const view = await renderScreen(mode);
    const scroll = view.UNSAFE_getByType(ScrollView) as unknown as Node;
    const texts = scroll.findAll((n) => n.type === "Text" && textOf(n) !== "");
    expect(texts.length).toBeGreaterThan(15);
    // The selected segment label sits on the moving indicator, not on an ancestor fill.
    const selectedLabels = scroll
      .findAll(
        (n) =>
          n.props.accessibilityRole === "radio" && n.props.accessibilityState?.checked === true,
      )
      .flatMap((radio) => radio.findAll((n) => n.type === "Text"));
    expect(new Set(selectedLabels).size).toBe(1);
    const indicatorFill = parse(theme.colors.primaryFill);
    expect(
      ratio(parse(styleOf(selectedLabels[0]).color as string), indicatorFill),
    ).toBeGreaterThanOrEqual(4.5);
    const failures: string[] = [];
    for (const text of texts) {
      if (selectedLabels.includes(text)) continue;
      const color = styleOf(text).color;
      if (typeof color !== "string") continue;
      const behind = backgroundBehind(text, theme.colors.background);
      const value = ratio(over(parse(color), behind), behind);
      if (value < 4.5) failures.push(`${textOf(text)}: ${value.toFixed(2)}`);
    }
    expect(failures).toEqual([]);
  });
});

describe("Settings sources", () => {
  const dir = path.join(__dirname, "..");
  const files = [
    ...fs
      .readdirSync(dir)
      .filter((f) => f.endsWith(".tsx"))
      .map((f) => path.join(dir, f)),
    path.join(dir, "..", "SettingsScreen.tsx"),
  ];

  it.each(files.map((f) => [path.basename(f), f]))(
    "%s has no Alert and no hardcoded English messages",
    (_n, file) => {
      // Log messages are for developers, not users.
      const source = fs.readFileSync(file, "utf8").replace(/logger\.\w+\(\s*"[^"]*"/g, "logger");
      expect(source).not.toMatch(/\bAlert\b/);
      expect(source).not.toMatch(/["'`](Error|Success|Cancel|Reset|Failed to [^"'`]*)["'`]/);
    },
  );
});

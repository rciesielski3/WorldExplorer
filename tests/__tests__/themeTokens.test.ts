import { lightTheme, darkTheme, fixedColors } from "../../theme/tokens";
import { parse, ratio } from "../../tests/contrast";

// Values that were previously hardcoded as hex literals in the UI. They must
// resolve to the original colour in BOTH themes so the visuals stay unchanged.
const LEGACY_THEME_COLORS = {
  onAccent: "#FFFFFF",
  shadow: "#000000",
  switchThumb: "#FFFFFF",
  textMuted: "#666666",
  successStrong: "#1B7F4C",
  errorStrong: "#B42318",
  info: "#3B82F6",
  countryAction: "#6200EE",
} as const;

describe("theme tokens replacing hardcoded hex colours", () => {
  it.each(Object.entries(LEGACY_THEME_COLORS))(
    "%s keeps its original value in light and dark themes",
    (key, value) => {
      const light = lightTheme.colors[key as keyof typeof lightTheme.colors];
      const dark = darkTheme.colors[key as keyof typeof darkTheme.colors];
      expect(light.toUpperCase()).toBe(value);
      expect(dark.toUpperCase()).toBe(value);
    },
  );

  it("exposes fixed colours with their original values", () => {
    expect(fixedColors.loader).toBe("#6366F1");
    expect(fixedColors.splash).toEqual({
      background: "#FFFFFF",
      title: "#1F1F1F",
      spinner: "#1E88E5",
    });
    expect(fixedColors.splashDark.background).toBe("#0D1117");
    expect(fixedColors.errorBoundary.background.toUpperCase()).toBe("#0B0B16");
    expect(fixedColors.mapDark.geometry.toUpperCase()).toBe("#1D2C4D");
  });
});

describe("filled accent pairings", () => {
  it("uses darker fills with white content in light mode", () => {
    expect(lightTheme.colors).toMatchObject({
      primaryFill: "#0277BD",
      successFill: "#1B7F4C",
      errorFill: "#B42318",
      onFill: "#FFFFFF",
    });
  });

  it("keeps the pastel fills with dark content in dark mode", () => {
    const { colors } = darkTheme;
    expect(colors.primaryFill).toBe(colors.primary);
    expect(colors.successFill).toBe(colors.success);
    expect(colors.errorFill).toBe(colors.error);
    expect(colors.onFill).toBe(colors.background);
  });
});

describe("secondary text that meets AA (textSubtle)", () => {
  it("is a dark grey in light mode, where textSecondary is under 4.5:1", () => {
    expect(lightTheme.colors.textSubtle).toBe("#424245");
  });

  it("stays muted in dark mode, keeping the hierarchy under the primary text", () => {
    expect(darkTheme.colors.textSubtle).toBe("rgba(240,246,252,0.65)");
  });
});

describe("error boundary button", () => {
  it("keeps its white label at 4.5:1", () => {
    const { button, buttonText } = fixedColors.errorBoundary;
    expect(ratio(parse(buttonText), parse(button))).toBeGreaterThanOrEqual(4.5);
  });
});

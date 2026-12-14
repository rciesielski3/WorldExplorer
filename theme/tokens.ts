// theme/tokens.ts — WorldExplorer Design Tokens

// ─── Palette (raw values, not exported) ────────────────────────────────────

const palette = {
  // Sky Blue — primary brand colour
  skyBlue700: "#0D47A1",
  skyBlue500: "#1E88E5",
  skyBlue400: "#42A5F5",
  skyBlue300: "#64B5F6",
  skyBlueBg: "rgba(30,136,229,0.12)",
  skyBlueBorder: "rgba(30,136,229,0.25)",

  // Earth Green — secondary accent (maps, success)
  earthGreen500: "#43A047",
  earthGreen400: "#66BB6A",
  earthGreen300: "#81C784",
  earthGreenBg: "rgba(67,160,71,0.12)",

  // Ocean Blue — tertiary accent
  oceanBlue500: "#0277BD",
  oceanBlue400: "#039BE5",
  oceanBlue300: "#4FC3F7",
  oceanBlueBg: "rgba(2,119,189,0.12)",

  // Amber — quiz streaks, warnings
  amber500: "#F59E0B",
  amberBg: "rgba(245,158,11,0.13)",

  // Semantic — success
  successLight: "#43A047",
  successDark: "#81C784",
  successBgLight: "rgba(67,160,71,0.12)",
  successBgDark: "rgba(129,199,132,0.12)",
  successBorderLight: "rgba(67,160,71,0.25)",
  successBorderDark: "rgba(129,199,132,0.25)",

  // Semantic — error
  errorLight: "#E53935",
  errorDark: "#EF9A9A",
  errorBgLight: "rgba(229,57,53,0.12)",
  errorBgDark: "rgba(239,154,154,0.12)",
  errorBorderLight: "rgba(229,57,53,0.25)",
  errorBorderDark: "rgba(239,154,154,0.25)",

  // Semantic — warning (same in both modes)
  warning: "#F59E0B",
  warningBg: "rgba(245,158,11,0.12)",

  // Dark mode backgrounds
  dark900: "#0D1117",
  dark800: "#222E48",
  dark700: "#1C2128",
  cardBgDark: "rgba(34, 46, 72, 0.96)",
  cardBorderDark: "rgba(255,255,255,0.14)",

  // Dark mode text
  textDark: "#F0F6FC",
  textSecondaryDark: "rgba(240,246,252,0.55)",
  textSubtleDark: "rgba(240,246,252,0.65)",
  textTertiaryDark: "rgba(240,246,252,0.28)",
  textOnCard: "#FFFFFF",
  textOnCardSecondary: "#E5E5E7",

  // Light mode backgrounds
  lightBg: "#F5F7FA",
  lightBg2: "#FFFFFF",
  lightCard: "rgba(255, 255, 255, 0.98)",
  lightBorder: "rgba(0,0,0,0.08)",

  // Light mode text
  lightText: "#1A1F2E",
  lightTextSecondary: "rgba(26,31,46,0.60)",
  lightTextTertiary: "rgba(26,31,46,0.35)",
  lightTextOnCard: "#000000",
  lightTextOnCardSecondary: "#424245",

  // Neutral Blue Grey — 'default' gradient for screens with no section branding
  neutralGrey300: "#90A4AE",
  neutralGrey400: "#78909C",
  neutralGrey500: "#607D8B",
  neutralGrey700: "#455A64",

  // Animated backdrop (ScreenBackground): three soft blobs + dot/globe grid
  backdropLightA: "#CFE8FF",
  backdropLightB: "#D9F5E6",
  backdropLightC: "#FFE9C7",
  backdropLightGrid: "rgba(30,136,229,0.16)",
  backdropDarkA: "#0F2A50",
  backdropDarkB: "#0A322C",
  backdropDarkC: "#3A2A10",
  backdropDarkGrid: "rgba(120,180,255,0.14)",

  // Hero gradients (daily country, details, results) + the scrim kept under their text
  heroLightFrom: "#6DB8F2",
  heroLightVia: "#2F6FE4",
  heroLightTo: "#6D5AE6",
  heroLightScrim: "rgba(8,20,40,0.45)",
  heroDarkFrom: "#2F80FF",
  heroDarkVia: "#7C3AED",
  heroDarkTo: "#DB2777",
  heroDarkScrim: "rgba(0,0,0,0.15)",

  // Hairline that separates the hero from the backdrop
  heroLightBorder: "rgba(255,255,255,0.45)",
  heroDarkBorder: "rgba(255,255,255,0.28)",

  // Home action card accents: solid icon tile (white icon), card tint and border
  accentBlue: "#1E88E5",
  accentGreen: "#2E7D32",
  accentViolet: "#7C3AED",
  accentPink: "#DB2777",
  accentAmber: "#B45309",

  // Glass card fill: `surface` at 78 % alpha (no blur dependency) and the dim behind dialogs
  glassLight: "rgba(255,255,255,0.78)",
  glassDark: "rgba(34,46,72,0.78)",
  modalScrimLight: "rgba(8,20,40,0.5)",
  modalScrimDark: "rgba(0,0,0,0.6)",
} as const;

// ─── Common tokens (shared between light and dark themes) ──────────────────

export const commonTokens = {
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
  },
  borderRadius: {
    sm: 6,
    md: 10,
    lg: 14,
    xl: 20,
    full: 999,
  },
  typography: {
    display: { fontFamily: "Inter-Bold", fontSize: 32, lineHeight: 40 },
    displayLg: { fontFamily: "Inter-Bold", fontSize: 28, lineHeight: 34 },
    displayMd: { fontFamily: "Inter-Bold", fontSize: 22, lineHeight: 28 },
    displaySm: { fontFamily: "Inter-Bold", fontSize: 18, lineHeight: 24 },
    titleLg: { fontFamily: "Inter-Bold", fontSize: 16, lineHeight: 22 },
    titleMd: { fontFamily: "Inter-Bold", fontSize: 14, lineHeight: 20 },
    bodyLg: { fontFamily: "Inter-Regular", fontSize: 15, lineHeight: 22 },
    bodyMd: { fontFamily: "Inter-Regular", fontSize: 13, lineHeight: 19 },
    bodySm: { fontFamily: "Inter-Regular", fontSize: 11, lineHeight: 16 },
    caption: { fontFamily: "Inter-Regular", fontSize: 10, lineHeight: 14 },
    label: { fontFamily: "Inter-Bold", fontSize: 10, lineHeight: 14, letterSpacing: 0.8 },
    // Action labels. Nothing tappable is set below 14sp; pills and chips use the small one.
    button: { fontFamily: "Inter-SemiBold", fontSize: 16, lineHeight: 22 },
    buttonSmall: { fontFamily: "Inter-SemiBold", fontSize: 14, lineHeight: 20 },
  },
  shadows: {
    sm: {
      elevation: 2,
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.1,
      shadowRadius: 2,
    },
    md: {
      elevation: 4,
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.15,
      shadowRadius: 4,
    },
    lg: {
      elevation: 8,
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 8,
    },
  },
  touchTarget: {
    minimum: 48,
  },
  /** Width of the border drawn around a focused input. */
  focusRingWidth: 2,
  layout: {
    // Content wider than this (dp) is capped and centered on tablets,
    // foldables and phones in landscape.
    maxContentWidth: 720,
  },
  // Floating nav bar (App-level overlay). `gap` is the space between the bar
  // and the bottom safe-area inset; `adSpacer` is the minimum clearance
  // between an ad banner and the bar (AdMob accidental-click policy).
  // Quiz combo badge: the row it appears in keeps this minimum height so the
  // question card below does not jump (a minimum, so large fonts can grow it).
  combo: {
    slotMinHeight: 28,
  },
  navBar: {
    height: 56,
    gap: 16,
    adSpacer: 16,
    touchTarget: 48,
    iconSize: 24,
  },
} as const;

// ─── Motion tokens (durations in ms; springs for Reanimated withSpring) ─────

export const motion = {
  duration: { micro: 200, enter: 350, celebrate: 1000 },
  spring: {
    soft: { damping: 16, stiffness: 180 },
    pop: { damping: 10, stiffness: 220 },
  },
  stagger: { step: 60, max: 6 },
  /** Wrong-answer shake: one horizontal sweep, `offsets` (dp) spread evenly over `duration` ms. */
  shake: { duration: 240, offsets: [0, -7, 6, -4, 3, 0] },
  /** Correct-answer pulse: scales up to `peak` and back over the `micro` duration. */
  pulse: { peak: 1.04 },
} as const;

// ─── Fixed colours (identical in every theme) ──────────────────────────────
// For surfaces rendered outside ThemeProvider (splash, root loader, error
// boundary), static StyleSheets and third-party style payloads (Google Maps).

export const fixedColors = {
  /** Root/lazy-screen loading spinner */
  loader: "#6366F1",
  /** Strip behind a loaded AdMob banner */
  adBannerBackground: "rgba(189, 189, 189, 0.43)",
  splash: {
    background: "#FFFFFF",
    title: "#1F1F1F",
    spinner: "#1E88E5",
  },
  /** Splash in dark mode (same roles as `splash`) */
  splashDark: {
    background: "#0D1117",
    title: "#FFFFFF",
    spinner: "#64B5F6",
  },
  errorBoundary: {
    background: "#0B0B16",
    icon: "#EF4444",
    title: "#FFFFFF",
    body: "#9CA3AF",
    detailBackground: "#1F2937",
    detailText: "#F87171",
    button: "#1E88E5",
    buttonText: "#FFFFFF",
    dismissText: "#9CA3AF",
  },
  /** Google Maps night style payload (MapScreen) */
  mapDark: {
    geometry: "#1D2C4D",
    labelFill: "#8EC3B9",
    labelStroke: "#1A3646",
    water: "#0E1626",
    road: "#304A7D",
    administrative: "#17263C",
    landscape: "#163759",
  },
} as const;

// ─── Convenience re-exports (backward-compatible) ──────────────────────────

export const spacing = commonTokens.spacing;
export const radius = commonTokens.borderRadius;
export const typography = commonTokens.typography;

// ─── Theme types ───────────────────────────────────────────────────────────

export type ThemeColors = {
  background: string;
  surface: string;
  card: string;
  cardBorder: string;
  primary: string;
  primaryLight: string;
  primaryBorder: string;
  secondary: string;
  secondaryBg: string;
  ocean: string;
  oceanBg: string;
  /** Alias for secondary (Earth Green) — backward-compatible */
  teal: string;
  tealBg: string;
  amber: string;
  amberBg: string;
  success: string;
  successBg: string;
  successBorder: string;
  warning: string;
  warningBg: string;
  error: string;
  errorBg: string;
  errorBorder: string;
  /** Slightly elevated background for error icon containers */
  errorIconBg: string;
  /** Subtle elevated surface for secondary buttons and card containers */
  surfaceSubtle: string;
  /** Surface variant for input backgrounds and inactive states */
  surfaceVariant: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  /** High-contrast text color for use on cards (WCAG AA 4.5:1 compliant) */
  textOnCard: string;
  /** Secondary text color for use on cards (WCAG AA 4.5:1 compliant) */
  textOnCardSecondary: string;
  button: string;
  /** Content (text/icons) drawn on saturated fills such as badges, FABs and filled buttons */
  onAccent: string;
  /** `surface` at ~78 % alpha for `Card variant="glass"` over the animated backdrop */
  surfaceGlass: string;
  /** Dim layer behind modal dialogs */
  modalScrim: string;
  /** Colour of drop shadows */
  shadow: string;
  /** Thumb of the custom toggle switch when it is off (the on thumb is `onFill`) */
  switchThumb: string;
  /** Track of the custom toggle switch when it is off; 3:1 against cards and `switchThumb` */
  switchTrackOff: string;
  /** Muted text for secondary labels on light surfaces (e.g. capital name) */
  textMuted: string;
  /** Solid fill for a correct quiz answer */
  successStrong: string;
  /** Solid fill / text for an incorrect quiz answer or inline setting error */
  errorStrong: string;
  /**
   * Accent fills that carry `onFill` text at 4.5:1 (filled buttons, badges, the
   * score badge). `successFill` is also the correct-answer outline.
   */
  primaryFill: string;
  successFill: string;
  errorFill: string;
  /** Text/icons on the `*Fill` colours: white in light, dark in dark mode */
  onFill: string;
  /**
   * Muted secondary text at 4.5:1 on screens, cards and dimmed answer rows,
   * where `textSecondary` is just under that in both themes.
   */
  textSubtle: string;
  /** Solid amber fill behind onAccent glyphs (skipped quiz answers) */
  warningStrong: string;
  /** Informational blue for secondary actions and inline links */
  info: string;
  /** Fill of the call-to-action button on the country details screen */
  countryAction: string;
  /**
   * Higher-contrast variant of `button`, for text/icons drawn directly on
   * a `primaryLight`-tinted background (e.g. HomeScreen's quiz stats
   * badge). `button` alone fails WCAG AA (~3:1) against that tint in
   * light mode; this token is tuned to clear 4.5:1 in both themes.
   */
  buttonStrong: string;
  buttonText: string;
  border: string;
};

export type ThemeGradients = {
  home: readonly [string, string, ...string[]];
  explore: readonly [string, string, ...string[]];
  map: readonly [string, string, ...string[]];
  /** Neutral gradient for screens without a specific section colour (e.g. Settings). */
  default: readonly [string, string, ...string[]];
};

/**
 * Tokens for `ScreenBackground`'s scrim + gradient tint layers.
 * - `scrim` brings the world-map photo close to the solid theme background
 *   so text/cards keep their designed WCAG AA contrast.
 * - `gradientOpacity` keeps the brand-gradient tint subtle — strong enough
 *   to read as section identity, faint enough not to shift text contrast.
 */
export type ThemeOverlay = {
  scrim: string;
  gradientOpacity: number;
};

/** Colours of the animated screen backdrop (blobs a/b/c, dot + globe grid). */
export type ThemeBackdrop = { a: string; b: string; c: string; grid: string };

/** Hero gradient stops plus the scrim that keeps text on top at AA contrast. */
export type ThemeHero = {
  from: string;
  via: string;
  to: string;
  scrim: string;
  border: string;
};

export type AccentKey = "explore" | "map" | "quiz" | "favorites" | "settings";

export type ThemeAccents = Record<AccentKey, { solid: string; tint: string; border: string }>;

export type RegionGradientKey =
  "Europe" | "Asia" | "Americas" | "Africa" | "Oceania" | "Antarctic" | "default";

/** Two-stop card gradient per region. Always draw text on top over a scrim. */
export type RegionGradients = Record<RegionGradientKey, [string, string]>;

export type TypographyStyles = typeof commonTokens.typography;

export type TypographyShortcuts = {
  sizes: {
    title: (typeof commonTokens.typography)["titleLg"];
    subtitle: (typeof commonTokens.typography)["titleMd"];
  };
  weights: {
    bold: string;
    medium: string;
  };
};

export type Theme = {
  colors: ThemeColors;
  gradients: ThemeGradients;
  overlay: ThemeOverlay;
  backdrop: ThemeBackdrop;
  hero: ThemeHero;
  accents: ThemeAccents;
  regionGradients: RegionGradients;
  spacing: typeof commonTokens.spacing;
  typography: TypographyStyles & TypographyShortcuts;
  shadows: typeof commonTokens.shadows;
  isDarkMode: boolean;
  toggleTheme: () => void;
};

/** @deprecated Use ThemeColors directly. Kept for backward compatibility. */
export type DarkTheme = { colors: ThemeColors };

// ─── Typography Shortcuts ──────────────────────────────────────────────────

const typographyShortcuts: TypographyShortcuts = {
  sizes: {
    title: commonTokens.typography.titleLg,
    subtitle: commonTokens.typography.titleMd,
  },
  weights: {
    bold: "Inter-Bold",
    medium: "Inter-Medium",
  },
};

// Home card accents, light theme: the same solids, tint and border tuned per theme.
const lightAccents: ThemeAccents = {
  explore: {
    solid: palette.accentBlue,
    tint: "rgba(30,136,229,0.10)",
    border: "rgba(30,136,229,0.45)",
  },
  map: {
    solid: palette.accentGreen,
    tint: "rgba(46,125,50,0.10)",
    border: "rgba(46,125,50,0.45)",
  },
  quiz: {
    solid: palette.accentViolet,
    tint: "rgba(124,58,237,0.10)",
    border: "rgba(124,58,237,0.45)",
  },
  favorites: {
    solid: palette.accentPink,
    tint: "rgba(219,39,119,0.10)",
    border: "rgba(219,39,119,0.45)",
  },
  settings: {
    solid: palette.accentAmber,
    tint: "rgba(180,83,9,0.10)",
    border: "rgba(180,83,9,0.45)",
  },
};

// Home card accents, dark theme: the same solids, tint and border tuned per theme.
const darkAccents: ThemeAccents = {
  explore: {
    solid: palette.accentBlue,
    tint: "rgba(30,136,229,0.18)",
    border: "rgba(30,136,229,0.70)",
  },
  map: {
    solid: palette.accentGreen,
    tint: "rgba(46,125,50,0.18)",
    border: "rgba(46,125,50,0.70)",
  },
  quiz: {
    solid: palette.accentViolet,
    tint: "rgba(124,58,237,0.18)",
    border: "rgba(124,58,237,0.70)",
  },
  favorites: {
    solid: palette.accentPink,
    tint: "rgba(219,39,119,0.18)",
    border: "rgba(219,39,119,0.70)",
  },
  settings: {
    solid: palette.accentAmber,
    tint: "rgba(180,83,9,0.18)",
    border: "rgba(180,83,9,0.70)",
  },
};

// ─── Light theme ───────────────────────────────────────────────────────────

export const lightTheme = {
  colors: {
    background: palette.lightBg,
    surface: palette.lightBg2,
    card: palette.lightCard,
    cardBorder: palette.lightBorder,
    primary: palette.skyBlue500,
    primaryLight: palette.skyBlueBg,
    primaryBorder: palette.skyBlueBorder,
    secondary: palette.earthGreen500,
    secondaryBg: palette.earthGreenBg,
    ocean: palette.oceanBlue500,
    oceanBg: palette.oceanBlueBg,
    teal: palette.earthGreen500,
    tealBg: palette.earthGreenBg,
    amber: palette.amber500,
    amberBg: palette.amberBg,
    success: palette.successLight,
    successBg: palette.successBgLight,
    successBorder: palette.successBorderLight,
    warning: palette.warning,
    warningBg: palette.warningBg,
    error: palette.errorLight,
    errorBg: palette.errorBgLight,
    errorBorder: palette.errorBorderLight,
    errorIconBg: "rgba(229,57,53,0.15)",
    surfaceSubtle: "rgba(0,0,0,0.03)",
    surfaceVariant: "rgba(0,0,0,0.05)",
    text: palette.lightText,
    textSecondary: palette.lightTextSecondary,
    textTertiary: palette.lightTextTertiary,
    textOnCard: palette.lightTextOnCard,
    textOnCardSecondary: palette.lightTextOnCardSecondary,
    button: palette.skyBlue500,
    onAccent: "#FFFFFF",
    surfaceGlass: palette.glassLight,
    modalScrim: palette.modalScrimLight,
    shadow: "#000000",
    switchThumb: "#FFFFFF",
    switchTrackOff: "#6B7280",
    textMuted: "#666666",
    successStrong: "#1B7F4C",
    errorStrong: "#B42318",
    textSubtle: palette.lightTextOnCardSecondary,
    warningStrong: "#B45309",
    primaryFill: palette.oceanBlue500,
    successFill: "#1B7F4C",
    errorFill: "#B42318",
    onFill: "#FFFFFF",
    info: "#3B82F6",
    countryAction: "#6200EE",
    buttonStrong: palette.skyBlue700,
    buttonText: "#FFFFFF",
    border: palette.lightBorder,
  } satisfies ThemeColors,
  spacing: commonTokens.spacing,
  typography: {
    ...commonTokens.typography,
    ...typographyShortcuts,
  },
  shadows: commonTokens.shadows,
  gradients: {
    home: [palette.skyBlue500, palette.oceanBlue500] as const,
    explore: [palette.earthGreen500, palette.skyBlue500] as const,
    map: [palette.oceanBlue500, palette.earthGreen500] as const,
    default: [palette.neutralGrey500, palette.neutralGrey700] as const,
  } satisfies ThemeGradients,
  backdrop: {
    a: palette.backdropLightA,
    b: palette.backdropLightB,
    c: palette.backdropLightC,
    grid: palette.backdropLightGrid,
  } satisfies ThemeBackdrop,
  hero: {
    from: palette.heroLightFrom,
    via: palette.heroLightVia,
    to: palette.heroLightTo,
    scrim: palette.heroLightScrim,
    border: palette.heroLightBorder,
  } satisfies ThemeHero,
  accents: lightAccents,
  regionGradients: {
    Europe: ["#5B8DEF", "#2F5FD0"],
    Asia: ["#F2994A", "#C2561A"],
    Americas: ["#34B58A", "#0E7F5E"],
    Africa: ["#E8B04A", "#B7791F"],
    Oceania: ["#2BB5C9", "#0E7490"],
    Antarctic: ["#8FB8DE", "#4F7CA8"],
    default: ["#78909C", "#455A64"],
  } satisfies RegionGradients,
  overlay: {
    // Derived from lightBg so the scrim matches the solid background it
    // stands in for; opaque enough to preserve text/card contrast over the
    // world-map photo.
    scrim: "rgba(245,247,250,0.85)",
    gradientOpacity: 0.16,
  } satisfies ThemeOverlay,
};

// ─── Dark theme ────────────────────────────────────────────────────────────

export const darkTheme = {
  colors: {
    background: palette.dark900,
    surface: palette.dark800,
    card: palette.cardBgDark,
    cardBorder: palette.cardBorderDark,
    primary: palette.skyBlue300,
    primaryLight: palette.skyBlueBg,
    primaryBorder: palette.skyBlueBorder,
    secondary: palette.earthGreen300,
    secondaryBg: palette.earthGreenBg,
    ocean: palette.oceanBlue300,
    oceanBg: palette.oceanBlueBg,
    teal: palette.earthGreen300,
    tealBg: palette.earthGreenBg,
    amber: palette.amber500,
    amberBg: palette.amberBg,
    success: palette.successDark,
    successBg: palette.successBgDark,
    successBorder: palette.successBorderDark,
    warning: palette.warning,
    warningBg: palette.warningBg,
    error: palette.errorDark,
    errorBg: palette.errorBgDark,
    errorBorder: palette.errorBorderDark,
    errorIconBg: "rgba(239,154,154,0.18)",
    surfaceSubtle: "rgba(255,255,255,0.05)",
    surfaceVariant: "rgba(255,255,255,0.08)",
    text: palette.textDark,
    textSecondary: palette.textSecondaryDark,
    textTertiary: palette.textTertiaryDark,
    textOnCard: palette.textOnCard,
    textOnCardSecondary: palette.textOnCardSecondary,
    button: palette.skyBlue300,
    onAccent: "#FFFFFF",
    surfaceGlass: palette.glassDark,
    modalScrim: palette.modalScrimDark,
    shadow: "#000000",
    switchThumb: "#FFFFFF",
    switchTrackOff: "#7A8294",
    textMuted: "#666666",
    successStrong: "#1B7F4C",
    errorStrong: "#B42318",
    textSubtle: palette.textSubtleDark,
    warningStrong: "#B45309",
    primaryFill: palette.skyBlue300,
    successFill: palette.successDark,
    errorFill: palette.errorDark,
    onFill: palette.dark900,
    info: "#3B82F6",
    countryAction: "#6200EE",
    // Already ~7.5:1 against the tinted background in dark mode, so the
    // "strong" variant reuses the same colour as `button` here.
    buttonStrong: palette.skyBlue300,
    buttonText: "#FFFFFF",
    border: palette.cardBorderDark,
  } satisfies ThemeColors,
  spacing: commonTokens.spacing,
  typography: {
    ...commonTokens.typography,
    ...typographyShortcuts,
  },
  shadows: commonTokens.shadows,
  gradients: {
    home: [palette.skyBlue300, palette.oceanBlue300] as const,
    explore: [palette.earthGreen300, palette.skyBlue300] as const,
    map: [palette.oceanBlue300, palette.earthGreen300] as const,
    default: [palette.neutralGrey300, palette.neutralGrey400] as const,
  } satisfies ThemeGradients,
  backdrop: {
    a: palette.backdropDarkA,
    b: palette.backdropDarkB,
    c: palette.backdropDarkC,
    grid: palette.backdropDarkGrid,
  } satisfies ThemeBackdrop,
  hero: {
    from: palette.heroDarkFrom,
    via: palette.heroDarkVia,
    to: palette.heroDarkTo,
    scrim: palette.heroDarkScrim,
    border: palette.heroDarkBorder,
  } satisfies ThemeHero,
  accents: darkAccents,
  regionGradients: {
    Europe: ["#1D4ED8", "#1E3A8A"],
    Asia: ["#B45309", "#7C2D12"],
    Americas: ["#047857", "#064E3B"],
    Africa: ["#A16207", "#713F12"],
    Oceania: ["#0E7490", "#164E63"],
    Antarctic: ["#3B6A99", "#1E3A5F"],
    default: ["#455A64", "#263238"],
  } satisfies RegionGradients,
  overlay: {
    // Derived from dark900 so the scrim matches the solid background it
    // stands in for; opaque enough to preserve text/card contrast over the
    // world-map photo.
    scrim: "rgba(13,17,23,0.82)",
    gradientOpacity: 0.2,
  } satisfies ThemeOverlay,
};

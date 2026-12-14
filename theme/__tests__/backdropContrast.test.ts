import { lightTheme, darkTheme } from "../tokens";
type Theme = typeof lightTheme | typeof darkTheme;

type Rgba = [number, number, number, number];

function parse(color: string): Rgba {
  const hex = color.match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  const m = color.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/);
  if (!m) throw new Error(`Unparseable colour ${color}`);
  return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])];
}

/** Composite `top` (with its own alpha times `extra`) over an opaque `bottom`. */
function over(top: string, bottom: Rgba, extra = 1): Rgba {
  const [r, g, b, a] = parse(top);
  const alpha = a * extra;
  return [
    r * alpha + bottom[0] * (1 - alpha),
    g * alpha + bottom[1] * (1 - alpha),
    b * alpha + bottom[2] * (1 - alpha),
    1,
  ];
}

function luminance([r, g, b]: Rgba): number {
  const f = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function ratio(a: Rgba, b: Rgba): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Peak opacity of the blob radial gradients in ScreenBackground (stopOpacity 0.9;
// blob c is additionally drawn at 0.6).
const BLOB_PEAK = 0.9;
const BLOB_C_EXTRA = 0.6;

/** Every opaque surface text can land on directly over the backdrop, worst cases only. */
function backdropSurfaces(theme: Theme): { name: string; color: Rgba }[] {
  const bg = parse(theme.colors.background);
  const { a, b, c } = theme.backdrop;
  const bases: { name: string; color: Rgba }[] = [
    { name: "background", color: bg },
    { name: "base gradient end a", color: over(a, bg) },
    { name: "base gradient end b", color: over(b, bg) },
  ];
  const out: { name: string; color: Rgba }[] = [];
  for (const base of bases) {
    out.push(base);
    out.push({ name: `blob a over ${base.name}`, color: over(a, base.color, BLOB_PEAK) });
    out.push({ name: `blob b over ${base.name}`, color: over(b, base.color, BLOB_PEAK) });
    out.push({
      name: `blob c over ${base.name}`,
      color: over(c, base.color, BLOB_PEAK * BLOB_C_EXTRA),
    });
  }
  // Brand tint on top of each of the above.
  const tinted: { name: string; color: Rgba }[] = [];
  for (const s of out) {
    for (const [key, stops] of Object.entries(theme.gradients)) {
      for (const stop of stops) {
        tinted.push({
          name: `${s.name} + ${key} tint ${stop}`,
          color: over(stop, s.color, theme.overlay.gradientOpacity),
        });
      }
    }
  }
  return [...out, ...tinted];
}

describe.each([
  ["light", lightTheme],
  ["dark", darkTheme],
])("backdrop contrast (%s)", (_name, theme) => {
  it.each(["text", "textSubtle"] as const)("%s keeps 4.5:1 over every backdrop surface", (key) => {
    for (const surface of backdropSurfaces(theme)) {
      const fg = over(theme.colors[key], surface.color);
      expect({ surface: surface.name, ratio: ratio(fg, surface.color) >= 4.5 }).toEqual({
        surface: surface.name,
        ratio: true,
      });
    }
  });
});

describe.each([
  ["light", lightTheme],
  ["dark", darkTheme],
])("hero contrast (%s)", (_name, theme) => {
  it.each(["from", "via", "to"] as const)("white text over hero.%s + scrim keeps 4.5:1", (stop) => {
    const surface = over(theme.hero.scrim, parse(theme.hero[stop]));
    expect(ratio([255, 255, 255, 1], surface)).toBeGreaterThanOrEqual(4.5);
  });
});

describe.each([
  ["light", lightTheme],
  ["dark", darkTheme],
])("glass surface contrast (%s)", (_name, theme) => {
  it("surfaceGlass is the surface colour at 78% alpha", () => {
    const [sr, sg, sb] = parse(theme.colors.surface);
    const [gr, gg, gb, ga] = parse(theme.colors.surfaceGlass);
    expect([gr, gg, gb]).toEqual([sr, sg, sb]);
    expect(ga).toBeCloseTo(0.78, 2);
  });

  it.each(["text", "textSubtle"] as const)(
    "%s keeps 4.5:1 on a glass card over every backdrop surface",
    (key) => {
      for (const surface of backdropSurfaces(theme)) {
        const glass = over(theme.colors.surfaceGlass, surface.color);
        const fg = over(theme.colors[key], glass);
        expect({ surface: surface.name, ok: ratio(fg, glass) >= 4.5 }).toEqual({
          surface: surface.name,
          ok: true,
        });
      }
    },
  );

  it("modalScrim is translucent (alpha strictly between 0 and 1) so the screen stays visible", () => {
    const alpha = parse(theme.colors.modalScrim)[3];
    expect(alpha).toBeGreaterThan(0);
    expect(alpha).toBeLessThan(1);
  });
});

const WHITE: Rgba = [255, 255, 255, 1];

describe.each([
  ["light", lightTheme],
  ["dark", darkTheme],
])("hero call to action and region cards (%s)", (_name, theme) => {
  it("keeps hero.via text on the white button at 4.5:1", () => {
    expect(ratio(parse(theme.hero.via), WHITE)).toBeGreaterThanOrEqual(4.5);
  });

  // CountryCard and the country header draw white text over a region gradient + hero.scrim.
  it.each(Object.entries(theme.regionGradients))(
    "white text over the %s gradient + scrim keeps 4.5:1",
    (_region, stops) => {
      for (const stop of stops) {
        expect(ratio(WHITE, over(theme.hero.scrim, parse(stop)))).toBeGreaterThanOrEqual(4.5);
      }
    },
  );
});

const ACCENTS = ["explore", "map", "quiz", "favorites", "settings"] as const;

describe.each([
  ["light", lightTheme],
  ["dark", darkTheme],
])("home card accents (%s)", (_name, theme) => {
  const { colors, backdrop, accents } = theme;

  it("gives every card its own colour", () => {
    expect(new Set(ACCENTS.map((key) => accents[key].solid)).size).toBe(ACCENTS.length);
  });

  it.each(ACCENTS)("%s: white icon on the solid tile keeps 3:1", (key) => {
    expect(ratio(parse(colors.onAccent), parse(accents[key].solid))).toBeGreaterThanOrEqual(3);
  });

  it.each(ACCENTS)("%s: text keeps 4.5:1 on the tinted card over the backdrop", (key) => {
    const behind = [colors.background, backdrop.a, backdrop.b].map((c) =>
      over(c, parse(colors.background)),
    );
    for (const surface of behind) {
      const card = over(accents[key].tint, over(colors.card, surface));
      for (const text of [colors.text, colors.textSubtle]) {
        expect(ratio(over(text, card), card)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

// Dark only: light `textSecondary` is known to sit just under AA, where `textSubtle` is used.
describe("secondary text on the navy surfaces (dark)", () => {
  const { colors } = darkTheme;

  it.each([
    ["surface", colors.surface],
    ["card", colors.card],
  ])("textSecondary keeps 4.5:1 on the %s", (_name, fill) => {
    const surface = over(fill, parse(colors.background));
    expect(ratio(over(colors.textSecondary, surface), surface)).toBeGreaterThanOrEqual(4.5);
  });
});

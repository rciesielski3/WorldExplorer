import { THEMES, over, parse, ratio } from "../../tests/contrast";

describe.each(THEMES)("fact tile gradient (%s)", (_name, theme) => {
  const ends = theme.tileGradient.map(parse);

  it("is two opaque colours that tint the plain surface", () => {
    expect(ends).toHaveLength(2);
    for (const end of ends) {
      expect(end[3]).toBe(1);
      expect(end).not.toEqual(parse(theme.colors.surface));
    }
  });

  it.each(["text", "textSubtle"] as const)("%s keeps 4.5:1 on both ends", (key) => {
    for (const end of ends) {
      expect(ratio(over(parse(theme.colors[key]), end), end)).toBeGreaterThanOrEqual(4.5);
    }
  });

  // PopulationBar draws its track and fill on the same gradient.
  it("keeps the population bar fill at 3:1 against its track", () => {
    for (const end of ends) {
      const track = over(parse(theme.colors.surfaceVariant), end);
      expect(ratio(parse(theme.colors.primaryFill), track)).toBeGreaterThanOrEqual(3);
    }
  });
});

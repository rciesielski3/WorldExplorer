import { WORLD_POPULATION, getWorldShare } from "../worldPopulation";

describe("getWorldShare", () => {
  it("returns the percentage of the world population", () => {
    expect(getWorldShare(80_000_000, 8_000_000_000)).toBeCloseTo(1, 10);
    expect(getWorldShare(WORLD_POPULATION / 2)).toBeCloseTo(50, 10);
  });

  it.each([undefined, 0, -1, NaN, Infinity])("returns null for population %s", (population) => {
    expect(getWorldShare(population as number | undefined)).toBeNull();
  });

  it("returns null when the world population is not positive", () => {
    expect(getWorldShare(100, 0)).toBeNull();
    expect(getWorldShare(100, NaN)).toBeNull();
  });

  it("never exceeds 100 %", () => {
    expect(getWorldShare(WORLD_POPULATION * 3)).toBe(100);
  });

  it("documents a plausible world population", () => {
    expect(WORLD_POPULATION).toBeGreaterThan(8_000_000_000);
    expect(WORLD_POPULATION).toBeLessThan(9_000_000_000);
  });
});

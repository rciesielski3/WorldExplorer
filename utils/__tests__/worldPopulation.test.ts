import { MIN_SHOWN_SHARE_PERCENT, WORLD_POPULATION, getWorldShare } from "../worldPopulation";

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

  it("is exactly 100 at the world population and clamped just above it", () => {
    expect(getWorldShare(WORLD_POPULATION)).toBe(100);
    expect(getWorldShare(WORLD_POPULATION + 1)).toBe(100);
  });

  it("stays just below 100 for one person fewer than the world", () => {
    const share = getWorldShare(WORLD_POPULATION - 1_000);
    expect(share).not.toBeNull();
    expect(share as number).toBeLessThan(100);
    expect(share as number).toBeGreaterThan(99.99);
  });

  it("returns a tiny positive share for a single person", () => {
    const share = getWorldShare(1);
    expect(share).toBeGreaterThan(0);
    expect(share).toBeLessThan(MIN_SHOWN_SHARE_PERCENT);
  });

  it("treats a negative zero and a non-number as unusable", () => {
    expect(getWorldShare(-0)).toBeNull();
    expect(getWorldShare("5" as unknown as number)).toBeNull();
    expect(getWorldShare(-Infinity)).toBeNull();
  });
});

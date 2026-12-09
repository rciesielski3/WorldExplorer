/**
 * World population used for the "share of world population" bar.
 * Value: 8,161,972,572 people, mid-2024 estimate.
 * Source: United Nations, World Population Prospects 2024 (medium variant).
 * The country figures in data/countries.json are not from the same year, so
 * the UI only ever shows the share as an approximation ("≈").
 */
export const WORLD_POPULATION = 8_161_972_572;
export const WORLD_POPULATION_YEAR = 2024;

/** Smallest share shown as a number; below it the label says "less than". */
export const MIN_SHOWN_SHARE_PERCENT = 0.01;

/** Share of the world population in percent, or null when it cannot be computed. */
export function getWorldShare(
  population: number | undefined,
  worldPopulation: number = WORLD_POPULATION,
): number | null {
  if (
    typeof population !== "number" ||
    !Number.isFinite(population) ||
    population <= 0 ||
    !Number.isFinite(worldPopulation) ||
    worldPopulation <= 0
  ) {
    return null;
  }
  return Math.min(100, (population / worldPopulation) * 100);
}

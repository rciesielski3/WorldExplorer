import type { Theme, RegionGradientKey } from "../../../theme/tokens";

/** i18n keys for the regions the data set names; other regions show their raw name. */
export const REGION_KEYS: Record<string, string> = {
  Europe: "regionEurope",
  Asia: "regionAsia",
  Americas: "regionAmericas",
  Africa: "regionAfrica",
  Oceania: "regionOceania",
  Polar: "regionPolar",
  Antarctic: "regionAntarctic",
  "Antarctic Ocean": "regionAntarcticOcean",
};

/** Region gradient stops (D3: per region, same on the card and on the details header). */
export const getRegionGradient = (
  theme: Pick<Theme, "regionGradients">,
  region: string | undefined,
) => theme.regionGradients[region as RegionGradientKey] ?? theme.regionGradients.default;

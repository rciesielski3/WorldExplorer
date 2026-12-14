import { CAPITAL_TIME_ZONES, formatCapitalTime } from "../capitalTime";
import { countries, getCountryByCode } from "../countries";

const country = (code: string) => getCountryByCode(code)!;
const JANUARY = new Date(Date.UTC(2026, 0, 15, 12, 0));
const JULY = new Date(Date.UTC(2026, 6, 15, 12, 0));
// Polish uses a 24-hour clock, which keeps the expectations unambiguous.
const at = (code: string, date: Date) => formatCapitalTime(country(code), date, "pl");

describe("CAPITAL_TIME_ZONES", () => {
  it("has a zone for every country in the data", () => {
    const missing = countries.map((c) => c.code).filter((code) => !CAPITAL_TIME_ZONES[code]);
    expect(missing).toEqual([]);
  });

  it("only names zones Intl accepts", () => {
    for (const timeZone of Object.values(CAPITAL_TIME_ZONES)) {
      expect(() => new Intl.DateTimeFormat("en", { timeZone })).not.toThrow();
    }
  });
});

describe("formatCapitalTime", () => {
  it("follows daylight saving time", () => {
    expect(at("PL", JANUARY)).toBe("13:00");
    expect(at("PL", JULY)).toBe("14:00");
  });

  it.each([
    ["US", "7:00"], // Washington, not Honolulu or Los Angeles
    ["AU", "23:00"], // Canberra, not Perth
    ["BR", "9:00"], // Brasília, not Manaus
    ["ES", "13:00"], // Madrid, not the Canary Islands
    ["RU", "15:00"], // Moscow, not Kaliningrad
    ["UZ", "17:00"], // Tashkent, the second zone in the system table
  ])("uses the capital's zone in a multi-zone country (%s)", (code, expected) => {
    expect(at(code, JANUARY)).toBe(expected);
  });

  it("formats for the UI language", () => {
    expect(formatCapitalTime(country("PL"), JANUARY, "en")).toMatch(/^1:00\sPM$/);
  });

  describe("fallback to the static standard offset", () => {
    const RealIntl = global.Intl;
    afterEach(() => {
      global.Intl = RealIntl;
    });

    const breakZones = () => {
      global.Intl = {
        ...RealIntl,
        DateTimeFormat: jest.fn(() => {
          throw new RangeError("Invalid time zone specified");
        }),
      } as unknown as typeof Intl;
    };

    it("is used when the runtime rejects the zone", () => {
      breakZones();
      expect(at("PL", JULY)).toBe("13:00");
      expect(at("IN", JANUARY)).toBe("17:30");
    });

    it("is used when Intl is missing", () => {
      global.Intl = undefined as unknown as typeof Intl;
      expect(at("PL", JULY)).toBe("13:00");
    });

    it.each([
      ["US", "07:00"],
      ["FR", "13:00"],
      ["GB", "12:00"],
    ])("takes the capital's offset where a country has several (%s)", (code, expected) => {
      breakZones();
      expect(at(code, JANUARY)).toBe(expected);
    });

    it("gives nothing when there is neither a zone nor an offset", () => {
      const unknown = { code: "ZZ", timezones: [] } as unknown as (typeof countries)[number];
      expect(formatCapitalTime(unknown, JANUARY, "pl")).toBeNull();
    });
  });
});

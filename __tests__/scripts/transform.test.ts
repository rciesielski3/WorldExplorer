import { transformCountries } from "../../scripts/countries/transform";

const base = {
  alpha2Code: "TV",
  alpha3Code: "TUV",
  name: "Tuvalu",
  languages: [{ name: "Tuvaluan" }],
};

describe("transformCountries currencies", () => {
  it("strips footnote markers from currency codes", () => {
    const [country] = transformCountries(
      [{ ...base, currencies: [{ code: "AUD" }, { code: "TVD[G]" }] }],
      [],
    );
    expect(country.currencies).toEqual(["AUD", "TVD"]);
  });

  it("drops codes that are only a marker and tolerates missing currencies", () => {
    const [marked] = transformCountries([{ ...base, currencies: [{ code: "[G]" }] }], []);
    expect(marked.currencies).toEqual([]);
    const [none] = transformCountries([base], []);
    expect(none.currencies).toEqual([]);
  });
});

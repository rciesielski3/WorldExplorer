import AsyncStorage from "@react-native-async-storage/async-storage";
import { getDoc } from "firebase/firestore";
import { fetchHistoricalFacts } from "../historicalFacts";

const getDocMock = getDoc as jest.Mock;

describe("fetchHistoricalFacts", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    getDocMock.mockReset();
  });

  it("returns the facts of an existing document and caches them", async () => {
    getDocMock.mockResolvedValue({ exists: () => true, data: () => ({ facts: ["A"] }) });
    await expect(fetchHistoricalFacts("DE")).resolves.toEqual(["A"]);
    getDocMock.mockRejectedValue(new Error("offline"));
    await expect(fetchHistoricalFacts("DE")).resolves.toEqual(["A"]);
  });

  it("returns an empty list (no failure) when the country has no facts document", async () => {
    getDocMock.mockResolvedValue({ exists: () => false });
    await expect(fetchHistoricalFacts("XX")).resolves.toEqual([]);
  });

  it("throws when the fetch failed and nothing is cached", async () => {
    getDocMock.mockRejectedValue(new Error("offline"));
    await expect(fetchHistoricalFacts("DE")).rejects.toThrow("offline");
  });
});

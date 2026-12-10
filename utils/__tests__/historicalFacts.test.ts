import AsyncStorage from "@react-native-async-storage/async-storage";
import { getDoc } from "firebase/firestore";
import { fetchHistoricalFacts, preloadAllFacts } from "../historicalFacts";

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

  it("falls back to the cached facts of that country when the fetch fails", async () => {
    getDocMock.mockResolvedValue({ exists: () => true, data: () => ({ facts: ["Cached"] }) });
    await fetchHistoricalFacts("DE");
    getDocMock.mockRejectedValue(new Error("offline"));
    await expect(fetchHistoricalFacts("DE")).resolves.toEqual(["Cached"]);
  });

  it("still rejects when only another country is cached", async () => {
    getDocMock.mockResolvedValue({ exists: () => true, data: () => ({ facts: ["Cached"] }) });
    await fetchHistoricalFacts("DE");
    getDocMock.mockRejectedValue(new Error("offline"));
    await expect(fetchHistoricalFacts("FR")).rejects.toThrow("offline");
  });

  it("rejects with the fetch error when the cache is unreadable", async () => {
    await AsyncStorage.setItem("worldexplorer_facts_cache", "{not json");
    getDocMock.mockRejectedValue(new Error("offline"));
    await expect(fetchHistoricalFacts("DE")).rejects.toThrow("offline");
  });

  it("returns an empty list for a document without a facts field", async () => {
    getDocMock.mockResolvedValue({ exists: () => true, data: () => ({}) });
    await expect(fetchHistoricalFacts("DE")).resolves.toEqual([]);
  });

  it("returns fetched facts even when writing the cache fails", async () => {
    getDocMock.mockResolvedValue({ exists: () => true, data: () => ({ facts: ["A"] }) });
    jest.spyOn(AsyncStorage, "setItem").mockRejectedValueOnce(new Error("disk full"));
    await expect(fetchHistoricalFacts("DE")).resolves.toEqual(["A"]);
  });

  it("preloadAllFacts keeps going when one country fails", async () => {
    getDocMock
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({ exists: () => true, data: () => ({ facts: ["A"] }) });
    await expect(preloadAllFacts(["DE", "FR"])).resolves.toBeUndefined();
    expect(getDocMock).toHaveBeenCalledTimes(2);
  });
});

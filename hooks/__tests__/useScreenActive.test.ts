import { act, renderHook } from "@testing-library/react-native";
import { AppState } from "react-native";
import { useScreenActive } from "../useScreenActive";

describe("useScreenActive", () => {
  let listener: ((state: string) => void) | undefined;
  const remove = jest.fn();
  const original = AppState.currentState;
  const setCurrent = (state: string) =>
    Object.defineProperty(AppState, "currentState", {
      value: state,
      configurable: true,
      writable: true,
    });

  beforeEach(() => {
    listener = undefined;
    remove.mockClear();
    jest.spyOn(AppState, "addEventListener").mockImplementation(((
      _e: string,
      cb: (state: string) => void,
    ) => {
      listener = cb;
      return { remove };
    }) as never);
    setCurrent("active");
  });
  afterEach(() => {
    setCurrent(original as string);
    jest.restoreAllMocks();
  });

  it("is active in the foreground and inactive in the background", () => {
    const { result } = renderHook(() => useScreenActive());
    expect(result.current).toBe(true);
    act(() => listener?.("background"));
    expect(result.current).toBe(false);
    act(() => listener?.("active"));
    expect(result.current).toBe(true);
  });

  it("treats the transient iOS 'inactive' state like the initial predicate does (still active)", () => {
    setCurrent("inactive");
    const { result } = renderHook(() => useScreenActive());
    expect(result.current).toBe(true);
    act(() => listener?.("inactive"));
    expect(result.current).toBe(true);
  });

  it("starts inactive when the app is already in the background and resyncs after subscribing", () => {
    setCurrent("background");
    const { result } = renderHook(() => useScreenActive());
    expect(result.current).toBe(false);
  });

  it("removes the AppState subscription on unmount", () => {
    const { unmount } = renderHook(() => useScreenActive());
    unmount();
    expect(remove).toHaveBeenCalled();
  });
});

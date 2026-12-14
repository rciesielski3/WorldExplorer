import { act, renderHook } from "@testing-library/react-native";
import {
  cancelAnimation,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useThemeFade } from "../useThemeFade";
import { motion } from "../../theme/tokens";

const writes: number[] = [];
let current = 0;
const sharedValue = {
  get value() {
    return current;
  },
  set value(next: number) {
    writes.push(next);
    current = next;
  },
};

type Props = { value: string; reduced?: boolean };

const setup = (initial: string) =>
  renderHook(({ value }: Props) => useThemeFade(value, value), {
    initialProps: { value: initial } as Props,
  });

describe("useThemeFade", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    current = 0;
    writes.length = 0;
    // The mock creates a new object per render and does not run worklets: keep one stable.
    (useSharedValue as jest.Mock).mockImplementation(() => sharedValue);
    (useReducedMotion as jest.Mock).mockReturnValue(false);
    (withTiming as jest.Mock).mockClear();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it("has no overlay before the first change", () => {
    expect(setup("a").result.current.from).toBeNull();
  });

  it("shows the previous value, then unmounts the overlay when the fade is over", () => {
    const { result, rerender } = setup("a");
    rerender({ value: "b" });
    expect(result.current.from).toBe("a");
    act(() => {
      jest.advanceTimersByTime(motion.duration.enter);
    });
    expect(result.current.from).toBeNull();
  });

  it("two quick changes show the intermediate colour on the overlay and still end with no overlay", () => {
    const { result, rerender } = setup("a");
    rerender({ value: "b" });
    act(() => {
      jest.advanceTimersByTime(100);
    });
    rerender({ value: "c" });
    expect(result.current.from).toBe("b");
    // The first change's timer must not unmount the overlay mid-second-fade.
    act(() => {
      jest.advanceTimersByTime(motion.duration.enter - 100);
    });
    expect(result.current.from).toBe("b");
    act(() => {
      jest.advanceTimersByTime(100);
    });
    expect(result.current.from).toBeNull();
  });

  it("starts a second quick fade where the first one was, not at full strength", () => {
    const { rerender } = setup("a");
    rerender({ value: "b" });
    current = 0.4; // mid-fade (the mock does not animate): the old layer is 40% visible
    writes.length = 0;
    rerender({ value: "c" });
    expect(writes[0]).toBeCloseTo(0.6);
    expect(withTiming).toHaveBeenLastCalledWith(0, { duration: motion.duration.enter });
  });

  it("applies a change at once, with no overlay, when motion is reduced", () => {
    (useReducedMotion as jest.Mock).mockReturnValue(true);
    const { result, rerender } = setup("a");
    rerender({ value: "b" });
    expect(result.current.from).toBeNull();
  });

  it("keeps no overlay when re-rendered with an unchanged value", () => {
    const { result, rerender } = setup("a");
    rerender({ value: "a" });
    expect(result.current.from).toBeNull();
    expect(jest.getTimerCount()).toBe(0);
  });

  it("three quick changes show the latest previous colour and end with no overlay", () => {
    const { result, rerender } = setup("a");
    rerender({ value: "b" });
    act(() => {
      jest.advanceTimersByTime(50);
    });
    rerender({ value: "c" });
    act(() => {
      jest.advanceTimersByTime(50);
    });
    rerender({ value: "d" });
    expect(result.current.from).toBe("c");
    expect(jest.getTimerCount()).toBe(1);
    act(() => {
      jest.advanceTimersByTime(motion.duration.enter);
    });
    expect(result.current.from).toBeNull();
  });

  it("drops a running fade and its timer when motion becomes reduced before the next change", () => {
    const { result, rerender } = setup("a");
    rerender({ value: "b" });
    expect(result.current.from).toBe("a");
    current = 0.4; // mid-fade (the mock does not animate): the old layer is 40% visible
    writes.length = 0;
    (cancelAnimation as jest.Mock).mockClear();
    (useReducedMotion as jest.Mock).mockReturnValue(true);
    rerender({ value: "c" });
    expect(result.current.from).toBeNull();
    expect(jest.getTimerCount()).toBe(0);
    expect(cancelAnimation).toHaveBeenCalledWith(sharedValue);
    expect(writes).toEqual([0]);
  });

  it("does not update state after unmount", () => {
    const { rerender, unmount } = setup("a");
    rerender({ value: "b" });
    unmount();
    expect(() => jest.advanceTimersByTime(motion.duration.enter * 2)).not.toThrow();
    expect(jest.getTimerCount()).toBe(0);
  });
});

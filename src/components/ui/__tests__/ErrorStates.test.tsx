import React from "react";
import { StyleSheet } from "react-native";
import { act, fireEvent } from "@testing-library/react-native";
import i18n from "../../../../i18n";
import ErrorCard from "../ErrorCard";
import { RetryErrorBanner } from "../RetryErrorBanner";
import { SkeletonList } from "../SkeletonList";
import { MODES, renderWithTheme } from "./renderWithTheme";
import type { ApiError } from "../../../../types/errors";

jest.mock("expo-haptics", () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
}));

const apiError = (over: Partial<ApiError> = {}): ApiError =>
  ({
    type: "NETWORK",
    message: "No connection",
    retryable: true,
    ...over,
  }) as ApiError;

const LONG =
  "The server could not be reached because the connection was interrupted several times in a row while loading the list";

describe.each(MODES)("ErrorCard (%s)", (mode) => {
  afterEach(async () => {
    await act(async () => {
      await i18n.changeLanguage("en");
    });
  });

  it("fires onRetry exactly once per tap", async () => {
    const onRetry = jest.fn();
    const { findByRole } = await renderWithTheme(
      <ErrorCard error={apiError()} onRetry={onRetry} />,
      mode,
    );
    await act(async () => {
      fireEvent.press(await findByRole("button", { name: "Retry" }));
    });
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("ignores a second tap while the retry is still running", async () => {
    let finish: () => void = () => undefined;
    const onRetry = jest.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const { findByRole } = await renderWithTheme(
      <ErrorCard error={apiError()} onRetry={onRetry} />,
      mode,
    );
    const retry = await findByRole("button", { name: "Retry" });
    await act(async () => {
      fireEvent.press(retry);
      fireEvent.press(retry);
    });
    expect(onRetry).toHaveBeenCalledTimes(1);
    await act(async () => finish());
    await act(async () => {
      fireEvent.press(retry);
    });
    expect(onRetry).toHaveBeenCalledTimes(2);
  });

  it("still retries when the haptic fails", async () => {
    const haptics = jest.requireMock("expo-haptics");
    haptics.selectionAsync.mockRejectedValueOnce(new Error("no haptics"));
    const onRetry = jest.fn();
    const { findByRole } = await renderWithTheme(
      <ErrorCard error={apiError()} onRetry={onRetry} />,
      mode,
    );
    await act(async () => {
      fireEvent.press(await findByRole("button", { name: "Retry" }));
    });
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("shows the whole message (no truncation) and 48dp buttons", async () => {
    const { findByText, findByRole } = await renderWithTheme(
      <ErrorCard error={apiError({ message: LONG })} onRetry={jest.fn()} showDismissButton />,
      mode,
    );
    expect((await findByText(LONG)).props.numberOfLines).toBeUndefined();
    for (const name of ["Retry", "Dismiss"]) {
      const style = StyleSheet.flatten((await findByRole("button", { name })).props.style);
      expect(style.minHeight).toBeGreaterThanOrEqual(48);
    }
  });

  it("is localized (Polish retry/dismiss/code)", async () => {
    await act(async () => {
      await i18n.changeLanguage("pl");
    });
    const { findByRole, findByText } = await renderWithTheme(
      <ErrorCard error={apiError({ statusCode: 503 })} onRetry={jest.fn()} showDismissButton />,
      mode,
    );
    expect(await findByRole("button", { name: "Ponów" })).toBeTruthy();
    expect(await findByRole("button", { name: "Odrzuć" })).toBeTruthy();
    expect(await findByText("Kod: 503")).toBeTruthy();
  });

  it("labels the alert with its visible message", async () => {
    const { findByTestId } = await renderWithTheme(<ErrorCard error={apiError()} />, mode);
    const card = await findByTestId("error-card");
    expect(card.props.accessibilityLabel).toContain("No connection");
  });
});

describe.each(MODES)("RetryErrorBanner (%s)", (mode) => {
  it("fires onRetry exactly once per tap, label equals visible text", async () => {
    const onRetry = jest.fn();
    const { findByRole, getByText } = await renderWithTheme(
      <RetryErrorBanner visible error="Oops" onRetry={onRetry} />,
      mode,
    );
    const button = await findByRole("button", { name: "Retry" });
    expect(getByText("Retry")).toBeTruthy();
    fireEvent.press(button);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("has no fixed height, 48dp buttons and full message", async () => {
    const { findByTestId, findByText, findByRole } = await renderWithTheme(
      <RetryErrorBanner visible error={LONG} onRetry={jest.fn()} onDismiss={jest.fn()} />,
      mode,
    );
    const banner = StyleSheet.flatten((await findByTestId("retry-error-banner")).props.style);
    expect(banner.height).toBeUndefined();
    expect((await findByText(LONG)).props.numberOfLines).toBeUndefined();
    for (const name of ["Retry", "Dismiss"]) {
      const style = StyleSheet.flatten((await findByRole("button", { name })).props.style);
      expect(style.minHeight).toBeGreaterThanOrEqual(48);
    }
  });

  it("shows localized retry progress and hides actions while retrying", async () => {
    const { findByText, queryByRole } = await renderWithTheme(
      <RetryErrorBanner visible error="Oops" onRetry={jest.fn()} isRetrying retryCount={1} />,
      mode,
    );
    expect(await findByText("Retrying...")).toBeTruthy();
    expect(await findByText("Attempt 1 of 3")).toBeTruthy();
    expect(queryByRole("button", { name: "Retry" })).toBeNull();
  });

  it("renders nothing when not visible", async () => {
    const { queryByTestId } = await renderWithTheme(
      <RetryErrorBanner visible={false} onRetry={jest.fn()} />,
      mode,
    );
    expect(queryByTestId("retry-error-banner")).toBeNull();
  });
});

describe.each(MODES)("SkeletonList (%s)", (mode) => {
  it("renders the requested rows under one loading label", async () => {
    const { findByTestId, getAllByTestId } = await renderWithTheme(
      <SkeletonList rows={4} rowHeight={56} testID="list-skel" />,
      mode,
    );
    const wrapper = await findByTestId("list-skel");
    expect(wrapper.props.accessibilityLabel).toBe("Loading...");
    expect(getAllByTestId("skeleton", { includeHiddenElements: true })).toHaveLength(4);
  });
});

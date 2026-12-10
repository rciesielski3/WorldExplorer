import React from "react";
import i18n from "../../../../i18n";
import { Animated } from "react-native";
import { act, fireEvent } from "@testing-library/react-native";
import { useReducedMotion } from "react-native-reanimated";
import { RetryErrorBanner } from "../RetryErrorBanner";
import { MODES, renderWithTheme } from "./renderWithTheme";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});

describe.each(MODES)("RetryErrorBanner gaps (%s)", (mode) => {
  afterEach(() => {
    (useReducedMotion as jest.Mock).mockReturnValue(false);
    jest.restoreAllMocks();
  });

  it("calls onDismiss once per tap", async () => {
    const onDismiss = jest.fn();
    const { findByRole } = await renderWithTheme(
      <RetryErrorBanner visible error="Oops" onRetry={jest.fn()} onDismiss={onDismiss} />,
      mode,
    );
    fireEvent.press(await findByRole("button", { name: "Dismiss" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("has no dismiss button when showDismiss is false or onDismiss is missing", async () => {
    const first = await renderWithTheme(
      <RetryErrorBanner
        visible
        error="Oops"
        onRetry={jest.fn()}
        onDismiss={jest.fn()}
        showDismiss={false}
      />,
      mode,
    );
    await first.findByTestId("retry-error-banner");
    expect(first.queryByRole("button", { name: "Dismiss" })).toBeNull();
    first.unmount();
    const second = await renderWithTheme(
      <RetryErrorBanner visible error="Oops" onRetry={jest.fn()} />,
      mode,
    );
    await second.findByTestId("retry-error-banner");
    expect(second.queryByRole("button", { name: "Dismiss" })).toBeNull();
  });

  it("hides retry and dismiss while retrying", async () => {
    const { findByText, queryByRole } = await renderWithTheme(
      <RetryErrorBanner
        visible
        error="Oops"
        onRetry={jest.fn()}
        onDismiss={jest.fn()}
        isRetrying
      />,
      mode,
    );
    await findByText("Retrying...");
    expect(queryByRole("button", { name: "Dismiss" })).toBeNull();
    expect(queryByRole("button", { name: "Retry" })).toBeNull();
  });

  it("shows no attempt line when retryCount is 0", async () => {
    const { findByText, queryByText } = await renderWithTheme(
      <RetryErrorBanner visible error="Oops" onRetry={jest.fn()} retryCount={0} />,
      mode,
    );
    await findByText("Oops");
    expect(queryByText(/Attempt/)).toBeNull();
  });

  it("shows an Error message, and the generic text when there is none", async () => {
    const withError = await renderWithTheme(
      <RetryErrorBanner visible error={new Error("Boom")} onRetry={jest.fn()} />,
      mode,
    );
    expect(await withError.findByText("Boom")).toBeTruthy();
    withError.unmount();
    const generic = await renderWithTheme(<RetryErrorBanner visible onRetry={jest.fn()} />, mode);
    expect(await generic.findByText("An error occurred. Please try again.")).toBeTruthy();
    generic.unmount();
    const emptyMessage = await renderWithTheme(
      <RetryErrorBanner visible error={new Error("")} onRetry={jest.fn()} />,
      mode,
    );
    expect(await emptyMessage.findByText("An error occurred. Please try again.")).toBeTruthy();
  });

  it("toggles with visible", async () => {
    const view = await renderWithTheme(
      <RetryErrorBanner visible={false} error="Oops" onRetry={jest.fn()} />,
      mode,
    );
    expect(view.queryByTestId("retry-error-banner")).toBeNull();
    await act(async () => {
      view.rerenderUi(<RetryErrorBanner visible error="Oops" onRetry={jest.fn()} />);
    });
    expect(view.getByTestId("retry-error-banner")).toBeTruthy();
    await act(async () => {
      view.rerenderUi(<RetryErrorBanner visible={false} error="Oops" onRetry={jest.fn()} />);
    });
    expect(view.queryByTestId("retry-error-banner")).toBeNull();
  });

  it("fades in with 0 ms when motion is reduced and with a duration otherwise", async () => {
    const timing = jest.spyOn(Animated, "timing");
    (useReducedMotion as jest.Mock).mockReturnValue(true);
    const reducedView = await renderWithTheme(
      <RetryErrorBanner visible error="Oops" onRetry={jest.fn()} />,
      mode,
    );
    await reducedView.findByTestId("retry-error-banner");
    expect(timing).toHaveBeenCalled();
    expect(timing.mock.calls[timing.mock.calls.length - 1][1].duration).toBe(0);
    reducedView.unmount();
    timing.mockClear();
    (useReducedMotion as jest.Mock).mockReturnValue(false);
    const normal = await renderWithTheme(
      <RetryErrorBanner visible error="Oops" onRetry={jest.fn()} />,
      mode,
    );
    await normal.findByTestId("retry-error-banner");
    expect(timing.mock.calls[timing.mock.calls.length - 1][1].duration).toBeGreaterThan(0);
  });

  it("has an alert role and a retry button with the visible label text", async () => {
    const { findByTestId, findByRole, getByText } = await renderWithTheme(
      <RetryErrorBanner visible error="Oops" onRetry={jest.fn()} onDismiss={jest.fn()} />,
      mode,
    );
    expect((await findByTestId("retry-error-banner")).props.accessibilityRole).toBe("alert");
    await findByRole("button", { name: "Retry" });
    expect(getByText("Retry")).toBeTruthy();
    expect(getByText("Dismiss")).toBeTruthy();
  });
});

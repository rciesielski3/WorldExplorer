import React from "react";
import i18n from "../../../../i18n";
import { act, fireEvent } from "@testing-library/react-native";
import ErrorCard from "../ErrorCard";
import { MODES, renderWithTheme } from "./renderWithTheme";
import type { ApiError } from "../../../../types/errors";

jest.mock("../../../../utils/logger", () => ({
  logger: { warn: jest.fn(), error: jest.fn(), info: jest.fn(), debug: jest.fn() },
}));

jest.mock("expo-haptics", () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
}));

const apiError = (over: Partial<ApiError> = {}): ApiError =>
  ({ type: "NETWORK", message: "No connection", retryable: true, ...over }) as ApiError;

beforeAll(async () => {
  await i18n.changeLanguage("en");
});

describe.each(MODES)("ErrorCard gaps (%s)", (mode) => {
  it("hides the retry button for a non-retryable error", async () => {
    const { queryByRole, findByTestId } = await renderWithTheme(
      <ErrorCard error={apiError({ retryable: false })} onRetry={jest.fn()} />,
      mode,
    );
    await findByTestId("error-card");
    expect(queryByRole("button", { name: "Retry" })).toBeNull();
  });

  it("hides the retry button when showRetryButton is false", async () => {
    const { queryByRole, findByTestId } = await renderWithTheme(
      <ErrorCard error={apiError()} onRetry={jest.fn()} showRetryButton={false} />,
      mode,
    );
    await findByTestId("error-card");
    expect(queryByRole("button", { name: "Retry" })).toBeNull();
  });

  it("does not crash when retry is pressed without an onRetry handler", async () => {
    const { findByRole } = await renderWithTheme(<ErrorCard error={apiError()} />, mode);
    await act(async () => {
      fireEvent.press(await findByRole("button", { name: "Retry" }));
    });
    expect(await findByRole("button", { name: "Retry" })).toBeTruthy();
  });

  it("catches a rejected onRetry, logs it and stays usable for another retry", async () => {
    const { logger } = jest.requireMock("../../../../utils/logger");
    logger.warn.mockClear();
    const unhandled = jest.fn();
    process.on("unhandledRejection", unhandled);
    const onRetry = jest
      .fn<Promise<void>, []>()
      .mockRejectedValueOnce(new Error("still offline"))
      .mockResolvedValueOnce(undefined);
    const { findByRole } = await renderWithTheme(
      <ErrorCard error={apiError()} onRetry={onRetry} />,
      mode,
    );
    await act(async () => {
      fireEvent.press(await findByRole("button", { name: "Retry" }));
    });
    await act(async () => {
      await new Promise((resolve) => setImmediate(resolve));
    });
    process.off("unhandledRejection", unhandled);
    expect(unhandled).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledTimes(1);

    await act(async () => {
      fireEvent.press(await findByRole("button", { name: "Retry" }));
    });
    expect(onRetry).toHaveBeenCalledTimes(2);
  });

  it("still retries, twice, when the haptic throws synchronously", async () => {
    const haptics = jest.requireMock("expo-haptics");
    haptics.selectionAsync.mockImplementationOnce(() => {
      throw new Error("no haptics");
    });
    const onRetry = jest.fn<Promise<void>, []>().mockResolvedValue(undefined);
    const { findByRole } = await renderWithTheme(
      <ErrorCard error={apiError()} onRetry={onRetry} />,
      mode,
    );
    await act(async () => {
      fireEvent.press(await findByRole("button", { name: "Retry" }));
    });
    await act(async () => {
      fireEvent.press(await findByRole("button", { name: "Retry" }));
    });
    expect(onRetry).toHaveBeenCalledTimes(2);
  });

  it("ignores a second tap while the first retry is still running, then allows another", async () => {
    let finish: () => void = () => undefined;
    const onRetry = jest
      .fn<Promise<void>, []>()
      .mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            finish = resolve;
          }),
      )
      .mockResolvedValue(undefined);
    const { findByRole } = await renderWithTheme(
      <ErrorCard error={apiError()} onRetry={onRetry} />,
      mode,
    );
    const button = await findByRole("button", { name: "Retry" });
    await act(async () => {
      fireEvent.press(button);
      fireEvent.press(button);
    });
    expect(onRetry).toHaveBeenCalledTimes(1);

    await act(async () => {
      finish();
    });
    await act(async () => {
      fireEvent.press(button);
    });
    expect(onRetry).toHaveBeenCalledTimes(2);
  });

  it("calls onDismiss once per tap and still dismisses when the haptic fails", async () => {
    const haptics = jest.requireMock("expo-haptics");
    haptics.selectionAsync.mockRejectedValueOnce(new Error("no haptics"));
    const onDismiss = jest.fn();
    const { findByRole } = await renderWithTheme(
      <ErrorCard error={apiError()} onDismiss={onDismiss} showDismissButton />,
      mode,
    );
    await act(async () => {
      fireEvent.press(await findByRole("button", { name: "Dismiss" }));
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("does not show a dismiss button by default and omits the code without statusCode", async () => {
    const { queryByRole, queryByText, findByTestId } = await renderWithTheme(
      <ErrorCard error={apiError()} onRetry={jest.fn()} />,
      mode,
    );
    await findByTestId("error-card");
    expect(queryByRole("button", { name: "Dismiss" })).toBeNull();
    expect(queryByText(/^Code:/)).toBeNull();
  });

  it("button labels equal their visible text", async () => {
    const { findByRole, getByText } = await renderWithTheme(
      <ErrorCard error={apiError()} onRetry={jest.fn()} showDismissButton />,
      mode,
    );
    await findByRole("button", { name: "Retry" });
    await findByRole("button", { name: "Dismiss" });
    expect(getByText("Retry")).toBeTruthy();
    expect(getByText("Dismiss")).toBeTruthy();
  });
});

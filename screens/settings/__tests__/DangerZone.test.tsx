import React from "react";
import { Alert } from "react-native";
import { act, fireEvent } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DangerZone } from "../DangerZone";
import { renderSection } from "./helpers";
import en from "../../../locales/en.json";
import { logger } from "../../../utils/logger";

jest.mock("../../../utils/logger", () => ({
  logger: { error: jest.fn(), warn: jest.fn(), info: jest.fn(), debug: jest.fn() },
}));

const mockReset = jest.fn();
jest.mock("../../../src/components/NotificationService", () => ({
  resetReminder: (...a: unknown[]) => mockReset(...a),
}));

const storage = AsyncStorage as unknown as Record<string, jest.Mock>;

describe("DangerZone (reset data)", () => {
  let alertSpy: jest.SpyInstance;

  beforeEach(() => {
    alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    jest.clearAllMocks();
    mockReset.mockResolvedValue(undefined);
  });
  afterEach(() => alertSpy.mockRestore());

  const open = async () => {
    const view = await renderSection(<DangerZone />);
    storage.clear.mockClear();
    await act(async () => {
      fireEvent.press(view.getByLabelText(en.resetData));
    });
    return view;
  };

  it("asks for confirmation in a dialog and clears nothing until confirmed", async () => {
    const view = await open();
    expect(view.getByText(en.resetDataWarning)).toBeTruthy();
    expect(storage.clear).not.toHaveBeenCalled();
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it("cancel closes the dialog and clears nothing", async () => {
    const view = await open();
    await act(async () => {
      fireEvent.press(view.getByTestId("confirm-dialog-cancel"));
    });
    expect(storage.clear).not.toHaveBeenCalled();
    expect(view.queryByText(en.resetDataWarning)).toBeNull();
  });

  it("confirm runs the same single AsyncStorage.clear() and nothing else", async () => {
    const view = await open();
    storage.setItem.mockClear();
    storage.removeItem.mockClear();
    await act(async () => {
      fireEvent.press(view.getByTestId("confirm-dialog-confirm"));
    });
    expect(storage.clear).toHaveBeenCalledTimes(1);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.removeItem).not.toHaveBeenCalled();
    expect(storage.multiRemove).toBeUndefined();
    // Result is a localized notice, never a native Alert.
    expect(view.getByText(en.resetDataSuccess)).toBeTruthy();
    expect(view.getByText(en.success)).toBeTruthy();
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it("also cancels the scheduled reminder, only after confirming", async () => {
    const view = await open();
    expect(mockReset).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.press(view.getByTestId("confirm-dialog-confirm"));
    });
    expect(mockReset).toHaveBeenCalledTimes(1);
  });

  it("cancels the reminder before clearing storage", async () => {
    const view = await open();
    const order: string[] = [];
    mockReset.mockImplementation(async () => void order.push("reset"));
    storage.clear.mockImplementationOnce(async () => void order.push("clear"));
    await act(async () => {
      fireEvent.press(view.getByTestId("confirm-dialog-confirm"));
    });
    expect(order).toEqual(["reset", "clear"]);
  });

  it("does not clear storage and shows the failure notice when the cancel fails", async () => {
    const view = await open();
    mockReset.mockRejectedValueOnce(new Error("native"));
    await act(async () => {
      fireEvent.press(view.getByTestId("confirm-dialog-confirm"));
    });
    expect(storage.clear).not.toHaveBeenCalled();
    expect(view.getByText(en.resetDataFailed)).toBeTruthy();
    expect(logger.error).toHaveBeenCalledTimes(1);
  });

  it("tells the screen after a successful reset only", async () => {
    const onReset = jest.fn();
    const view = await renderSection(<DangerZone onReset={onReset} />);
    await act(async () => {
      fireEvent.press(view.getByLabelText(en.resetData));
    });
    mockReset.mockRejectedValueOnce(new Error("native"));
    await act(async () => {
      fireEvent.press(view.getByTestId("confirm-dialog-confirm"));
    });
    expect(onReset).not.toHaveBeenCalled();
  });

  it("calls onReset after a successful reset", async () => {
    const onReset = jest.fn();
    const view = await renderSection(<DangerZone onReset={onReset} />);
    await act(async () => {
      fireEvent.press(view.getByLabelText(en.resetData));
    });
    await act(async () => {
      fireEvent.press(view.getByTestId("confirm-dialog-confirm"));
    });
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it("a double tap on Confirm clears once", async () => {
    const view = await open();
    const confirm = view.getByTestId("confirm-dialog-confirm");
    await act(async () => {
      fireEvent.press(confirm);
      fireEvent.press(confirm);
    });
    expect(storage.clear).toHaveBeenCalledTimes(1);
  });

  it("shows a localized error notice and logs when clearing fails", async () => {
    const view = await open();
    storage.clear.mockRejectedValueOnce(new Error("disk"));
    await act(async () => {
      fireEvent.press(view.getByTestId("confirm-dialog-confirm"));
    });
    expect(view.getByText(en.resetDataFailed)).toBeTruthy();
    expect(view.getByText(en.error)).toBeTruthy();
    expect(logger.error).toHaveBeenCalledTimes(1);
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it("can reset again after a failed attempt", async () => {
    const view = await open();
    storage.clear.mockRejectedValueOnce(new Error("disk"));
    await act(async () => {
      fireEvent.press(view.getByTestId("confirm-dialog-confirm"));
    });
    await act(async () => {
      // The notice has one button.
      fireEvent.press(view.getByTestId("confirm-dialog-confirm"));
    });
    await act(async () => {
      fireEvent.press(view.getByLabelText(en.resetData));
    });
    await act(async () => {
      fireEvent.press(view.getByTestId("confirm-dialog-confirm"));
    });
    expect(storage.clear).toHaveBeenCalledTimes(2);
  });

  it("the notice can be dismissed", async () => {
    const view = await open();
    await act(async () => {
      fireEvent.press(view.getByTestId("confirm-dialog-confirm"));
    });
    await act(async () => {
      fireEvent.press(view.getByTestId("confirm-dialog-confirm"));
    });
    expect(view.queryByText(en.resetDataSuccess)).toBeNull();
  });

  it("a late confirm tap after a successful reset does not clear again", async () => {
    const view = await open();
    const confirm = view.getByTestId("confirm-dialog-confirm");
    await act(async () => {
      fireEvent.press(confirm);
      // The reset finishes while the modal is still fading out (not yet unmounted).
      for (let i = 0; i < 10; i++) await Promise.resolve();
      fireEvent.press(confirm);
    });
    expect(storage.clear).toHaveBeenCalledTimes(1);
  });
});

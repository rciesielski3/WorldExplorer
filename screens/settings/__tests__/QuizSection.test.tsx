import React from "react";
import { Alert } from "react-native";
import { act, fireEvent } from "@testing-library/react-native";
import { QuizSection } from "../QuizSection";
import { renderSection } from "./helpers";
import en from "../../../locales/en.json";
import * as haptics from "../../../utils/haptics";
import { logger } from "../../../utils/logger";

jest.mock("../../../utils/logger", () => ({
  logger: { error: jest.fn(), warn: jest.fn(), info: jest.fn(), debug: jest.fn() },
}));

let mockTotalQuizzes = 0;
jest.mock("../../../context/QuizHistoryContext", () => ({
  useQuizHistory: () => ({ getStats: () => ({ totalQuizzes: mockTotalQuizzes }) }),
}));

const mockLoad = jest.fn();
const mockUpdate = jest.fn();
const mockEnsure = jest.fn();
jest.mock("../../../src/components/NotificationService", () => ({
  loadNotificationSettings: (...a: unknown[]) => mockLoad(...a),
  updateNotificationSettings: (...a: unknown[]) => mockUpdate(...a),
  ensureNotificationPermission: (...a: unknown[]) => mockEnsure(...a),
}));
describe("QuizSection", () => {
  let alertSpy: jest.SpyInstance;
  beforeEach(() => {
    mockTotalQuizzes = 0;
    mockLoad.mockReset().mockResolvedValue({ enabled: false, time: "09:00" });
    mockUpdate.mockReset().mockResolvedValue(undefined);
    mockEnsure.mockReset().mockResolvedValue(true);
    alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    jest.clearAllMocks();
  });
  afterEach(() => alertSpy.mockRestore());

  it("hides the quiz statistics link until a quiz was played", async () => {
    const view = await renderSection(<QuizSection onOpenQuizStats={jest.fn()} />);
    expect(view.queryByTestId("quiz-stats-menu")).toBeNull();
  });

  it("opens the quiz statistics screen", async () => {
    mockTotalQuizzes = 3;
    const open = jest.fn();
    const view = await renderSection(<QuizSection onOpenQuizStats={open} />);
    fireEvent.press(view.getByTestId("quiz-stats-menu"));
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("reports a failed reminder update in a localized dialog, not an Alert", async () => {
    mockUpdate.mockRejectedValue(new Error("boom"));
    const view = await renderSection(<QuizSection onOpenQuizStats={jest.fn()} />);
    await act(async () => {
      fireEvent.press(view.getByTestId("notification-toggle"));
    });
    expect(view.getByText(en.notificationSettingsFailed)).toBeTruthy();
    expect(view.getByText(en.error)).toBeTruthy();
    expect(logger.error).toHaveBeenCalledTimes(1);
    expect(alertSpy).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.press(view.getByTestId("confirm-dialog-confirm"));
    });
    expect(view.queryByText(en.notificationSettingsFailed)).toBeNull();
  });

  it("schedules with the settings only: the reminder text does not name a country", async () => {
    const view = await renderSection(<QuizSection onOpenQuizStats={jest.fn()} />);
    await act(async () => {
      fireEvent.press(view.getByTestId("notification-toggle"));
    });
    expect(mockUpdate).toHaveBeenCalledWith(true, "09:00");
  });

  it("keeps the reminder off and shows a notice when permission is denied", async () => {
    mockEnsure.mockResolvedValue(false);
    const view = await renderSection(<QuizSection onOpenQuizStats={jest.fn()} />);
    await act(async () => {
      fireEvent.press(view.getByTestId("notification-toggle"));
    });
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(view.getByText(en.notificationPermissionDenied)).toBeTruthy();
    expect(view.getByText(en.notificationPermissionDeniedTitle)).toBeTruthy();
    expect(view.queryByTestId("reminder-time-picker")).toBeNull();
  });

  it("asks for permission before scheduling when turning the reminder on", async () => {
    const view = await renderSection(<QuizSection onOpenQuizStats={jest.fn()} />);
    await act(async () => {
      fireEvent.press(view.getByTestId("notification-toggle"));
    });
    expect(mockEnsure).toHaveBeenCalledTimes(1);
    expect(mockUpdate).toHaveBeenCalledWith(true, "09:00");
  });

  it("does not ask for permission when turning the reminder off", async () => {
    mockLoad.mockResolvedValue({ enabled: true, time: "09:00" });
    const view = await renderSection(<QuizSection onOpenQuizStats={jest.fn()} />);
    await act(async () => {
      fireEvent.press(view.getByTestId("notification-toggle"));
    });
    expect(mockEnsure).not.toHaveBeenCalled();
    expect(mockUpdate).toHaveBeenCalledWith(false, "09:00");
  });

  it("ignores taps while a permission request is in flight", async () => {
    let allow!: (value: boolean) => void;
    mockEnsure.mockReturnValue(new Promise<boolean>((resolve) => (allow = resolve)));
    const view = await renderSection(<QuizSection onOpenQuizStats={jest.fn()} />);
    await act(async () => {
      fireEvent.press(view.getByTestId("notification-toggle"));
      fireEvent.press(view.getByTestId("notification-toggle"));
    });
    expect(mockEnsure).toHaveBeenCalledTimes(1);
    await act(async () => allow(true));
    expect(mockUpdate).toHaveBeenCalledTimes(1);
  });

  it("accepts a new tap after a denied request", async () => {
    mockEnsure.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const view = await renderSection(<QuizSection onOpenQuizStats={jest.fn()} />);
    await act(async () => {
      fireEvent.press(view.getByTestId("notification-toggle"));
    });
    await act(async () => {
      fireEvent.press(view.getByTestId("confirm-dialog-confirm"));
    });
    await act(async () => {
      fireEvent.press(view.getByTestId("notification-toggle"));
    });
    expect(mockEnsure).toHaveBeenCalledTimes(2);
    expect(mockUpdate).toHaveBeenCalledWith(true, "09:00");
  });

  it("builds the settings from the latest state after the permission prompt", async () => {
    let loaded!: (value: { enabled: boolean; time: string }) => void;
    mockLoad.mockReturnValue(new Promise((resolve) => (loaded = resolve)));
    let allow!: (value: boolean) => void;
    mockEnsure.mockReturnValue(new Promise<boolean>((resolve) => (allow = resolve)));
    const view = await renderSection(<QuizSection onOpenQuizStats={jest.fn()} />);
    await act(async () => {
      fireEvent.press(view.getByTestId("notification-toggle"));
    });
    await act(async () => loaded({ enabled: false, time: "10:30" }));
    await act(async () => allow(true));
    expect(mockUpdate).toHaveBeenCalledWith(true, "10:30");
  });

  it("shows each piece of copy once, whatever the toggle state", async () => {
    mockLoad.mockResolvedValue({ enabled: true, time: "09:00" });
    const view = await renderSection(<QuizSection onOpenQuizStats={jest.fn()} />);
    expect(view.getAllByText(en.dailyChallengeReminder)).toHaveLength(1);
  });

  it("fires the section's light haptic on the reminder toggle (besides the switch's own)", async () => {
    const spy = jest.spyOn(haptics, "triggerLightHaptic").mockResolvedValue(undefined);
    const view = await renderSection(<QuizSection onOpenQuizStats={jest.fn()} />);
    spy.mockClear();
    await act(async () => {
      fireEvent.press(view.getByTestId("notification-toggle"));
    });
    expect(spy).toHaveBeenCalledTimes(2);
    spy.mockRestore();
  });
});

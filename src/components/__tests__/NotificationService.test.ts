import * as Notifications from "expo-notifications";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  initializeNotifications,
  refreshDailyReminder,
  updateNotificationSettings,
  scheduleNotification,
  cancelNotifications,
  loadNotificationSettings,
  saveNotificationSettings,
  ensureNotificationPermission,
  resetReminder,
} from "../NotificationService";
import { Platform } from "react-native";
import i18n from "../../../i18n";

// NOTE: A bare `jest.mock('expo-notifications')` (Jest automock) requires
// loading the real module first to introspect its shape. expo-notifications
// pulls in expo-modules-core's native module bridge as a side effect of that
// require, which throws under Jest (no native runtime present). An explicit
// factory avoids touching the real module at all, mirroring the
// expo-haptics mock in jest.setup.js.
jest.mock("expo-notifications", () => ({
  scheduleNotificationAsync: jest.fn(),
  cancelAllScheduledNotificationsAsync: jest.fn(),
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  AndroidImportance: { DEFAULT: 5 },
  SchedulableTriggerInputTypes: {
    DAILY: "daily",
  },
}));
jest.mock("@react-native-async-storage/async-storage");

describe("NotificationService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("loadNotificationSettings", () => {
    it("loads notification settings from AsyncStorage", async () => {
      const settings = {
        enabled: true,
        time: "09:00",
      };
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(settings));

      const result = await loadNotificationSettings();

      expect(result).toEqual(settings);
      expect(AsyncStorage.getItem).toHaveBeenCalledWith("worldexplorer_notifications_enabled");
    });

    it("returns default settings if not found", async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);

      const result = await loadNotificationSettings();

      expect(result.enabled).toBe(false);
      expect(result.time).toBe("09:00");
    });
  });

  describe("saveNotificationSettings", () => {
    it("saves settings to AsyncStorage", async () => {
      const settings = { enabled: true, time: "10:00" };
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await saveNotificationSettings(settings);

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        "worldexplorer_notifications_enabled",
        JSON.stringify(settings),
      );
    });
  });

  const schedule = Notifications.scheduleNotificationAsync as jest.Mock;
  const cancelAll = Notifications.cancelAllScheduledNotificationsAsync as jest.Mock;
  const request = () => schedule.mock.calls[0][0];

  describe("scheduleNotification", () => {
    beforeEach(() => schedule.mockResolvedValue("test-id"));
    afterEach(() => jest.restoreAllMocks());

    it.each([
      ["09:00", 9, 0],
      ["23:30", 23, 30],
    ])("repeats once a day at %s, whenever it is scheduled", async (time, hour, minute) => {
      await scheduleNotification(time);

      expect(request().trigger).toEqual({ type: "daily", hour, minute });
    });

    it("posts to its own channel on Android", async () => {
      jest.replaceProperty(Platform, "OS", "android");

      await scheduleNotification("09:00");

      expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledWith("daily-reminder", {
        name: "Country of the day reminder",
        importance: Notifications.AndroidImportance.DEFAULT,
      });
      expect(request().trigger.channelId).toBe("daily-reminder");
    });

    it.each(["en", "de", "es", "fr", "pl"] as const)(
      "uses generic %s copy that stays true every day",
      async (lng) => {
        await i18n.changeLanguage(lng);
        try {
          await scheduleNotification("09:00");
          const copy = jest.requireActual(`../../../locales/${lng}.json`);
          expect(request().content.title).toBe(copy.dailyReminderTitle);
          expect(request().content.body).toBe(copy.dailyReminderBody);
        } finally {
          await i18n.changeLanguage("en");
        }
      },
    );

    it("stores the notification ID", async () => {
      await scheduleNotification("14:00");

      expect(AsyncStorage.setItem).toHaveBeenCalledWith("worldexplorer_notification_id", "test-id");
    });

    it("handles scheduling errors gracefully", async () => {
      schedule.mockRejectedValue(new Error("Scheduling failed"));

      await expect(scheduleNotification("09:00")).resolves.not.toThrow();
    });
  });

  describe("replacing a scheduled reminder", () => {
    let stored: string | null;
    let scheduled: number;

    beforeEach(() => {
      stored = null;
      scheduled = 0;
      (AsyncStorage.getItem as jest.Mock).mockImplementation(async () => stored);
      (AsyncStorage.setItem as jest.Mock).mockImplementation(async (key, value) => {
        if (key === "worldexplorer_notifications_enabled") stored = value;
      });
      cancelAll.mockImplementation(async () => {
        scheduled = 0;
      });
      schedule.mockImplementation(async () => `id-${++scheduled}`);
    });

    it("cancels before scheduling when the settings change", async () => {
      await updateNotificationSettings(true, "09:00");

      expect(cancelAll.mock.invocationCallOrder[0]).toBeLessThan(
        schedule.mock.invocationCallOrder[0],
      );
    });

    it("only cancels when the reminder is turned off", async () => {
      await updateNotificationSettings(false, "09:00");

      expect(cancelAll).toHaveBeenCalled();
      expect(schedule).not.toHaveBeenCalled();
    });

    it("replaces the old hourly reminder of an enabled user", async () => {
      stored = JSON.stringify({ enabled: true, time: "09:00" });
      scheduled = 1;

      await refreshDailyReminder();

      expect(cancelAll).toHaveBeenCalled();
      expect(request().trigger).toEqual({ type: "daily", hour: 9, minute: 0 });
      expect(scheduled).toBe(1);
    });

    it.each([null, JSON.stringify({ enabled: false, time: "09:00" })])(
      "leaves notifications alone when the reminder is off (%s)",
      async (value) => {
        stored = value;

        await refreshDailyReminder();

        expect(cancelAll).not.toHaveBeenCalled();
        expect(schedule).not.toHaveBeenCalled();
      },
    );

    it("does not revive a reminder turned off while it is being refreshed", async () => {
      stored = JSON.stringify({ enabled: true, time: "09:00" });

      await Promise.all([refreshDailyReminder(), updateNotificationSettings(false, "09:00")]);

      expect(scheduled).toBe(0);
    });
  });

  describe("cancelNotifications", () => {
    it("cancels all scheduled notifications", async () => {
      (Notifications.cancelAllScheduledNotificationsAsync as jest.Mock).mockResolvedValue(
        undefined,
      );
      (AsyncStorage.removeItem as jest.Mock).mockResolvedValue(undefined);

      await cancelNotifications();

      expect(Notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalled();
      expect(AsyncStorage.removeItem).toHaveBeenCalledWith("worldexplorer_notification_id");
    });

    it("handles cancellation errors gracefully", async () => {
      (Notifications.cancelAllScheduledNotificationsAsync as jest.Mock).mockRejectedValue(
        new Error("Cancel failed"),
      );

      // Should not throw
      await expect(cancelNotifications()).resolves.not.toThrow();
    });
  });

  describe("ensureNotificationPermission", () => {
    const getPerms = Notifications.getPermissionsAsync as jest.Mock;
    const requestPerms = Notifications.requestPermissionsAsync as jest.Mock;
    afterEach(() => jest.restoreAllMocks());

    it("does not prompt when permission is already granted", async () => {
      getPerms.mockResolvedValue({ granted: true, canAskAgain: true });

      await expect(ensureNotificationPermission()).resolves.toBe(true);
      expect(requestPerms).not.toHaveBeenCalled();
    });

    it("asks when not granted and returns true if the user accepts", async () => {
      getPerms.mockResolvedValue({ granted: false, canAskAgain: true });
      requestPerms.mockResolvedValue({ granted: true });

      await expect(ensureNotificationPermission()).resolves.toBe(true);
      expect(requestPerms).toHaveBeenCalledTimes(1);
    });

    it("returns false when the user declines", async () => {
      getPerms.mockResolvedValue({ granted: false, canAskAgain: true });
      requestPerms.mockResolvedValue({ granted: false });

      await expect(ensureNotificationPermission()).resolves.toBe(false);
    });

    it("returns false without prompting when the system will not ask again", async () => {
      getPerms.mockResolvedValue({ granted: false, canAskAgain: false });

      await expect(ensureNotificationPermission()).resolves.toBe(false);
      expect(requestPerms).not.toHaveBeenCalled();
    });

    it("returns false when the permission check throws", async () => {
      getPerms.mockRejectedValue(new Error("native"));

      await expect(ensureNotificationPermission()).resolves.toBe(false);
    });

    it("creates the Android channel before asking", async () => {
      jest.replaceProperty(Platform, "OS", "android");
      const order: string[] = [];
      (Notifications.setNotificationChannelAsync as jest.Mock).mockImplementation(async () => {
        order.push("channel");
      });
      getPerms.mockResolvedValue({ granted: false, canAskAgain: true });
      requestPerms.mockImplementation(async () => {
        order.push("request");
        return { granted: true };
      });

      await ensureNotificationPermission();

      expect(order).toEqual(["channel", "request"]);
    });
  });

  describe("resetReminder and cancelNotifications result", () => {
    const cancelAllMock = Notifications.cancelAllScheduledNotificationsAsync as jest.Mock;
    beforeEach(() => cancelAllMock.mockReset().mockResolvedValue(undefined));

    it("cancels the OS reminder and forgets the stored id and settings", async () => {
      await resetReminder();
      expect(cancelAllMock).toHaveBeenCalledTimes(1);
      expect(AsyncStorage.removeItem).toHaveBeenCalledWith("worldexplorer_notification_id");
      expect(AsyncStorage.removeItem).toHaveBeenCalledWith("worldexplorer_notifications_enabled");
    });

    it("rejects and keeps the stored settings when the cancel fails", async () => {
      cancelAllMock.mockRejectedValue(new Error("native"));
      await expect(resetReminder()).rejects.toThrow("native");
      expect(AsyncStorage.removeItem).not.toHaveBeenCalled();
    });

    it("a failed reset does not block later changes", async () => {
      cancelAllMock.mockRejectedValueOnce(new Error("native"));
      await expect(resetReminder()).rejects.toThrow();
      await expect(resetReminder()).resolves.toBeUndefined();
    });

    it("runs after a refresh already in flight and cannot be overtaken by it", async () => {
      const order: string[] = [];
      (AsyncStorage.getItem as jest.Mock).mockImplementation(async () => {
        order.push("refresh-read");
        return JSON.stringify({ enabled: true, time: "09:00" });
      });
      (Notifications.scheduleNotificationAsync as jest.Mock).mockImplementation(async () => {
        order.push("schedule");
        return "id";
      });
      cancelAllMock.mockImplementation(async () => {
        order.push("cancel");
      });
      const refresh = refreshDailyReminder();
      const reset = resetReminder();
      await Promise.all([refresh, reset]);
      expect(order.lastIndexOf("cancel")).toBeGreaterThan(order.indexOf("schedule"));
      expect(order[order.length - 1]).toBe("cancel");
    });

    it("cancelNotifications reports success and failure", async () => {
      await expect(cancelNotifications()).resolves.toBe(true);
      cancelAllMock.mockRejectedValue(new Error("native"));
      await expect(cancelNotifications()).resolves.toBe(false);
    });
  });

  describe("initializeNotifications", () => {
    it("sets notification handler", async () => {
      await initializeNotifications();

      expect(Notifications.setNotificationHandler).toHaveBeenCalled();
      const call = (Notifications.setNotificationHandler as jest.Mock).mock.calls[0];
      expect(call[0]).toBeDefined();
    });

    it("handles initialization errors gracefully", async () => {
      (Notifications.setNotificationHandler as jest.Mock).mockImplementation(() => {
        throw new Error("Handler failed");
      });

      // Should not throw
      await expect(initializeNotifications()).resolves.not.toThrow();
    });
  });

  describe("saveNotificationSettings - Error Handling", () => {
    it("logs but does not throw on save error", async () => {
      const settings = { enabled: true, time: "10:00" };
      (AsyncStorage.setItem as jest.Mock).mockRejectedValue(new Error("Save failed"));

      // Should not throw
      await expect(saveNotificationSettings(settings)).resolves.not.toThrow();
    });
  });

  describe("loadNotificationSettings - Error Handling", () => {
    it("returns defaults on parse error", async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue("{ invalid json");

      const result = await loadNotificationSettings();

      expect(result.enabled).toBe(false);
      expect(result.time).toBe("09:00");
    });

    it("returns defaults on storage error", async () => {
      (AsyncStorage.getItem as jest.Mock).mockRejectedValue(new Error("Storage error"));

      const result = await loadNotificationSettings();

      expect(result.enabled).toBe(false);
      expect(result.time).toBe("09:00");
    });
  });
});

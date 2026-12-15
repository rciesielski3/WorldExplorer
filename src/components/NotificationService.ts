import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { logger } from "../../utils/logger";
import i18n from "../../i18n";

export interface NotificationSettings {
  enabled: boolean;
  time: string; // HH:MM format
}

const SETTINGS_KEY = "worldexplorer_notifications_enabled";
const NOTIFICATION_ID_KEY = "worldexplorer_notification_id";
const CHANNEL_ID = "daily-reminder";

// Changes run one after another, so two of them cannot interleave their
// cancel and schedule steps and leave a stale or duplicated reminder.
let pendingChange: Promise<void> = Promise.resolve();

function enqueue(change: () => Promise<void>): Promise<void> {
  const result = pendingChange.then(change);
  pendingChange = result.catch(() => undefined);
  return result;
}

/**
 * Configure notification handler behavior
 */
export async function initializeNotifications(): Promise<void> {
  try {
    // Set notification handler to show notifications even when app is in foreground
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });

    logger.info("Notifications initialized", {
      context: "NotificationService",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.warn("Failed to initialize notifications", {
      context: "NotificationService",
      timestamp: new Date().toISOString(),
      metadata: {
        error: error instanceof Error ? error.message : String(error),
      },
    });
  }
}

/** Creates the Android channel; it must exist before the permission prompt on Android 13+. */
async function ensureChannel(): Promise<void> {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: i18n.t("dailyChallengeReminder"),
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
}

/**
 * Makes sure the app may show notifications: creates the Android channel, then
 * asks for permission unless it is already granted. Resolves false when the
 * user declines or the request fails, so the caller must not schedule.
 */
export async function ensureNotificationPermission(): Promise<boolean> {
  try {
    await ensureChannel();
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) {
      return true;
    }
    if (current.canAskAgain === false) {
      return false;
    }
    const requested = await Notifications.requestPermissionsAsync();
    return requested.granted === true;
  } catch (error) {
    logger.warn("Failed to request notification permission", {
      context: "NotificationService",
      timestamp: new Date().toISOString(),
      metadata: {
        error: error instanceof Error ? error.message : String(error),
      },
    });
    return false;
  }
}

/**
 * Load notification settings from AsyncStorage
 */
export async function loadNotificationSettings(): Promise<NotificationSettings> {
  try {
    const stored = await AsyncStorage.getItem(SETTINGS_KEY);
    if (stored) {
      return JSON.parse(stored) as NotificationSettings;
    }
  } catch (error) {
    logger.warn("Failed to load notification settings", {
      context: "NotificationService",
      timestamp: new Date().toISOString(),
      metadata: {
        error: error instanceof Error ? error.message : String(error),
      },
    });
  }

  // Return defaults if not found or error
  return {
    enabled: false,
    time: "09:00",
  };
}

/**
 * Save notification settings to AsyncStorage
 */
export async function saveNotificationSettings(settings: NotificationSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (error) {
    logger.warn("Failed to save notification settings", {
      context: "NotificationService",
      timestamp: new Date().toISOString(),
      metadata: {
        error: error instanceof Error ? error.message : String(error),
      },
    });
  }
}

/**
 * Schedule a notification repeating every day at the specified time (HH:MM format).
 * The same text is shown each day, so it must not name anything date-dependent.
 */
export async function scheduleNotification(time: string): Promise<void> {
  try {
    const [hour, minute] = time.split(":").map(Number);
    const isAndroid = Platform.OS === "android";

    await ensureChannel();

    const notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title: i18n.t("dailyReminderTitle"),
        body: i18n.t("dailyReminderBody"),
        sound: "default",
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
        ...(isAndroid && { channelId: CHANNEL_ID }),
      },
    });

    // Store notification ID for later cancellation
    await AsyncStorage.setItem(NOTIFICATION_ID_KEY, notificationId);

    logger.info("Notification scheduled", {
      context: "NotificationService",
      timestamp: new Date().toISOString(),
      metadata: { time, notificationId },
    });
  } catch (error) {
    logger.warn("Failed to schedule notification", {
      context: "NotificationService",
      timestamp: new Date().toISOString(),
      metadata: {
        error: error instanceof Error ? error.message : String(error),
      },
    });
  }
}

/**
 * Cancel all scheduled notifications
 */
export async function cancelNotifications(): Promise<boolean> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();

    await AsyncStorage.removeItem(NOTIFICATION_ID_KEY);

    logger.info("Notifications cancelled", {
      context: "NotificationService",
      timestamp: new Date().toISOString(),
    });
    return true;
  } catch (error) {
    logger.warn("Failed to cancel notifications", {
      context: "NotificationService",
      timestamp: new Date().toISOString(),
      metadata: {
        error: error instanceof Error ? error.message : String(error),
      },
    });
    return false;
  }
}

async function replaceReminder({ enabled, time }: NotificationSettings): Promise<void> {
  await cancelNotifications();
  if (enabled) {
    await scheduleNotification(time);
  }
}

/**
 * Update notification settings and reschedule if needed
 */
export function updateNotificationSettings(enabled: boolean, time: string): Promise<void> {
  return enqueue(async () => {
    const settings: NotificationSettings = { enabled, time };
    await saveNotificationSettings(settings);
    await replaceReminder(settings);
  });
}

/**
 * Part of resetting app data: cancels the OS reminder and forgets its stored id
 * and settings. Queued, so a refresh already in flight cannot schedule it again
 * afterwards. Rejects, leaving the stored settings alone, when the cancel fails.
 */
export function resetReminder(): Promise<void> {
  return enqueue(async () => {
    await Notifications.cancelAllScheduledNotificationsAsync();
    await AsyncStorage.removeItem(NOTIFICATION_ID_KEY);
    await AsyncStorage.removeItem(SETTINGS_KEY);
  });
}

/** Schedules an enabled reminder again, with the current trigger and language. */
export function refreshDailyReminder(): Promise<void> {
  return enqueue(async () => {
    const settings = await loadNotificationSettings();
    if (settings.enabled) {
      await replaceReminder(settings);
    }
  });
}

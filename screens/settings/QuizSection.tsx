import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../context/ThemeContext";
import { useQuizHistory } from "../../context/QuizHistoryContext";
import {
  loadNotificationSettings,
  updateNotificationSettings,
  ensureNotificationPermission,
  NotificationSettings,
} from "../../src/components/NotificationService";
import { commonTokens } from "../../theme/tokens";
import { logger } from "../../utils/logger";
import { triggerLightHaptic } from "../../utils/haptics";
import { NoticeDialog, Notice, SectionHeader, ToggleRow, SettingsCard } from "./SettingsParts";

const { spacing, typography, borderRadius, touchTarget } = commonTokens;

/** Cycling step (minutes) used by the reminder time picker's tap-to-advance control. */
const REMINDER_TIME_STEP_MINUTES = 30;

/** Advance a "HH:MM" time string forward by `REMINDER_TIME_STEP_MINUTES`, wrapping at midnight. */
function advanceReminderTime(time: string): string {
  const [hours, minutes] = time.split(":").map(Number);
  const totalMinutes = (hours * 60 + minutes + REMINDER_TIME_STEP_MINUTES) % (24 * 60);
  const nextHours = Math.floor(totalMinutes / 60);
  const nextMinutes = totalMinutes % 60;
  return `${String(nextHours).padStart(2, "0")}:${String(nextMinutes).padStart(2, "0")}`;
}

/** Country-of-the-day reminder and the link to quiz statistics. */
export function QuizSection({ onOpenQuizStats }: { onOpenQuizStats: () => void }) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { getStats } = useQuizHistory();
  const stats = getStats();
  const [notice, setNotice] = React.useState<Notice | null>(null);
  const [notificationSettings, setNotificationSettingsState] = React.useState<NotificationSettings>(
    {
      enabled: false,
      time: "09:00",
    },
  );
  // Mirrors the state so work that resumes after an await sees the latest settings.
  const settingsRef = React.useRef(notificationSettings);
  const setNotificationSettings = (next: NotificationSettings) => {
    settingsRef.current = next;
    setNotificationSettingsState(next);
  };
  const permissionPending = React.useRef(false);

  React.useEffect(() => {
    let isMounted = true;
    void loadNotificationSettings().then((settings) => {
      if (isMounted) {
        setNotificationSettings(settings);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  // Persists a notification settings change and reschedules the reminder.
  const persistNotificationSettings = async (settings: NotificationSettings) => {
    try {
      await updateNotificationSettings(settings.enabled, settings.time);
    } catch (error) {
      logger.error("Failed to persist notification settings", {
        context: "SettingsScreen",
        timestamp: new Date().toISOString(),
        metadata: {
          action: "persistNotificationSettings",
          error: error instanceof Error ? error.message : String(error),
        },
      });
      setNotice({ title: t("error"), message: t("notificationSettingsFailed") });
    }
  };

  const handleNotificationToggle = async () => {
    // The permission prompt is async; a second tap meanwhile must not start another request.
    if (permissionPending.current) return;
    void triggerLightHaptic();
    const turningOn = !settingsRef.current.enabled;
    if (turningOn) {
      permissionPending.current = true;
      let allowed = false;
      try {
        allowed = await ensureNotificationPermission();
      } finally {
        permissionPending.current = false;
      }
      if (!allowed) {
        setNotice({
          title: t("notificationPermissionDeniedTitle"),
          message: t("notificationPermissionDenied"),
        });
        return;
      }
    }
    // Built from the latest settings, so a change made during the prompt is kept.
    const newSettings = { ...settingsRef.current, enabled: turningOn };
    setNotificationSettings(newSettings);
    await persistNotificationSettings(newSettings);
  };

  const handleReminderTimePress = async () => {
    const newSettings = {
      ...settingsRef.current,
      time: advanceReminderTime(settingsRef.current.time),
    };
    setNotificationSettings(newSettings);
    void triggerLightHaptic();
    await persistNotificationSettings(newSettings);
  };

  return (
    <>
      <SettingsCard>
        <SectionHeader icon="bell-outline" title={t("notifications")} />
        <ToggleRow
          label={t("dailyChallengeReminder")}
          value={notificationSettings.enabled}
          onToggle={() => void handleNotificationToggle()}
          iconOn="bell-ring"
          iconOff="bell-off"
          switchTestID="notification-toggle"
          rowTestID="section-notifications"
        />

        {notificationSettings.enabled && (
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: spacing.sm,
              paddingTop: spacing.sm,
            }}
          >
            <Text
              style={{
                fontSize: typography.bodyLg.fontSize,
                fontFamily: typography.bodyLg.fontFamily,
                color: theme.colors.text,
              }}
            >
              {t("remindMeAt")}
            </Text>
            <TouchableOpacity
              onPress={() => void handleReminderTimePress()}
              accessibilityRole="button"
              accessibilityLabel={`${t("remindMeAt")} ${notificationSettings.time}`}
              testID="reminder-time-picker"
              style={{
                paddingVertical: spacing.sm,
                paddingHorizontal: spacing.md,
                minHeight: touchTarget.minimum,
                justifyContent: "center",
                backgroundColor: theme.colors.surfaceSubtle,
                borderRadius: borderRadius.md,
              }}
            >
              <Text
                style={{
                  ...typography.button,
                  color: theme.colors.buttonStrong,
                }}
              >
                {notificationSettings.time}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </SettingsCard>

      {stats.totalQuizzes > 0 && (
        <SettingsCard>
          <TouchableOpacity
            onPress={onOpenQuizStats}
            accessibilityRole="button"
            accessibilityLabel={t("quizStatistics")}
            accessibilityHint={t("a11yViewQuizStats")}
            testID="quiz-stats-menu"
            style={{
              minHeight: touchTarget.minimum,
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              gap: spacing.sm,
            }}
          >
            <MaterialCommunityIcons
              name="chart-box-outline"
              size={24}
              color={theme.colors.primary}
            />
            <Text
              style={{
                flex: 1,
                ...typography.button,
                color: theme.colors.text,
              }}
            >
              {t("quizStatistics")}
            </Text>
            <MaterialCommunityIcons name="arrow-right" size={20} color={theme.colors.primary} />
          </TouchableOpacity>
        </SettingsCard>
      )}
      <NoticeDialog notice={notice} onClose={() => setNotice(null)} />
    </>
  );
}

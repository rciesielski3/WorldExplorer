import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../context/ThemeContext";
import { useQuizHistory } from "../../context/QuizHistoryContext";
import { Card } from "../../src/components/ui/Card";
import {
  loadNotificationSettings,
  updateNotificationSettings,
  NotificationSettings,
} from "../../src/components/NotificationService";
import { commonTokens } from "../../theme/tokens";
import { logger } from "../../utils/logger";
import { countries } from "../../utils/countries";
import { getTodayChallenge } from "../../utils/dailyChallenge";
import { triggerLightHaptic } from "../../utils/haptics";
import { NoticeDialog, Notice, SectionHeader, ToggleRow } from "./SettingsParts";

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

/** Daily-challenge reminder and the link to quiz statistics. */
export function QuizSection({ onOpenQuizStats }: { onOpenQuizStats: () => void }) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { getStats } = useQuizHistory();
  const stats = getStats();
  const [notice, setNotice] = React.useState<Notice | null>(null);
  const [notificationSettings, setNotificationSettings] = React.useState<NotificationSettings>({
    enabled: false,
    time: "09:00",
  });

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

  // Persists a notification settings change via NotificationService, resolving
  // today's daily-challenge country so the scheduled reminder can name it.
  const persistNotificationSettings = async (settings: NotificationSettings) => {
    try {
      const challenge = await getTodayChallenge(countries);
      await updateNotificationSettings(settings.enabled, settings.time, challenge.countryName);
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
    const newSettings = { ...notificationSettings, enabled: !notificationSettings.enabled };
    setNotificationSettings(newSettings);
    void triggerLightHaptic();
    await persistNotificationSettings(newSettings);
  };

  const handleReminderTimePress = async () => {
    const newSettings = {
      ...notificationSettings,
      time: advanceReminderTime(notificationSettings.time),
    };
    setNotificationSettings(newSettings);
    void triggerLightHaptic();
    await persistNotificationSettings(newSettings);
  };

  return (
    <>
      <Card variant="glass" style={{ marginBottom: spacing.lg }}>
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
                  fontSize: typography.bodyLg.fontSize,
                  fontFamily: typography.bodyLg.fontFamily,
                  color: theme.colors.buttonStrong,
                  fontWeight: "600",
                }}
              >
                {notificationSettings.time}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </Card>

      {stats.totalQuizzes > 0 && (
        <Card variant="glass" style={{ marginBottom: spacing.lg }}>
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
                fontSize: typography.bodyLg.fontSize,
                fontFamily: typography.bodyLg.fontFamily,
                color: theme.colors.text,
              }}
            >
              {t("quizStatistics")}
            </Text>
            <MaterialCommunityIcons name="arrow-right" size={20} color={theme.colors.primary} />
          </TouchableOpacity>
        </Card>
      )}
      <NoticeDialog notice={notice} onClose={() => setNotice(null)} />
    </>
  );
}

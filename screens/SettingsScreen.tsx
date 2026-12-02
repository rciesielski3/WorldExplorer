import React from "react";
import {
  View,
  ScrollView,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  AccessibilityInfo,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import packageJson from "../package.json";

import { useTheme } from "../context/ThemeContext";
import { usePremium } from "../context/PremiumContext";
import { useAdsConsent } from "../context/AdsConsentContext";
import { useQuizHistory } from "../context/QuizHistoryContext";
import { Card } from "../src/components/ui/Card";
import { ToggleSwitch } from "../src/components/ui/ToggleSwitch";
import { TopBar } from "../src/components/Navigation/TopBar";
import { FloatingNavBar } from "../src/components/Navigation/FloatingNavBar";
import { ScreenBackground } from "../src/components/ScreenBackground";
import { ContentContainer } from "../src/components/ContentContainer";
import { commonTokens } from "../theme/tokens";
import { Picker } from "@react-native-picker/picker";
import { logger } from "../utils/logger";
import { triggerLightHaptic, triggerMediumHaptic } from "../utils/haptics";
import { countries } from "../utils/countries";
import { getTodayChallenge } from "../utils/dailyChallenge";
import {
  loadNotificationSettings,
  updateNotificationSettings,
  NotificationSettings,
} from "../src/components/NotificationService";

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

interface SettingsScreenProps {
  navigation: any;
}

export function SettingsScreen({ navigation }: SettingsScreenProps) {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [language, setLanguage] = React.useState(i18n.language);
  const [soundEnabled, setSoundEnabled] = React.useState(true);
  const [hapticsEnabled, setHapticsEnabled] = React.useState(true);
  const [notificationSettings, setNotificationSettings] = React.useState<NotificationSettings>({
    enabled: false,
    time: "09:00",
  });
  const { getStats } = useQuizHistory();
  const stats = getStats();

  React.useEffect(() => {
    let isMounted = true;
    loadNotificationSettings().then((settings) => {
      if (isMounted) {
        setNotificationSettings(settings);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  const {
    error: premiumError,
    isConfigured: isPremiumConfigured,
    isEnabled: isPremiumEnabled,
    isLoading: isPremiumLoading,
    isPremium,
    isPurchasing,
    isRestoring,
    premiumPackage,
    purchasePremium,
    restorePurchases,
  } = usePremium();
  const { privacyOptionsRequired, showPrivacyOptions } = useAdsConsent();

  const isPremiumBusy = isPremiumLoading || isPurchasing || isRestoring;
  const canBuyPremium = isPremiumConfigured && Boolean(premiumPackage) && !isPremiumBusy;
  const canRestorePremium = isPremiumConfigured && !isPremiumBusy;

  const handleRestorePurchases = async () => {
    const result = await restorePurchases();
    const messageKey =
      result === "restored"
        ? "restorePurchasesSuccess"
        : result === "nothing"
          ? "restorePurchasesNothing"
          : "restorePurchasesFailed";
    const message = t(messageKey);
    AccessibilityInfo.announceForAccessibility(message);
    Alert.alert(t("restorePurchases"), message);
  };

  const handleLanguageChange = (value: string) => {
    setLanguage(value);
    i18n.changeLanguage(value);
    triggerLightHaptic();
  };

  const handleThemeToggle = async () => {
    await triggerLightHaptic();
    theme.toggleTheme();
  };

  const handleSoundToggle = () => {
    setSoundEnabled(!soundEnabled);
    triggerLightHaptic();
  };

  const handleHapticsToggle = () => {
    setHapticsEnabled(!hapticsEnabled);
    triggerLightHaptic();
  };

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
      Alert.alert("Error", "Failed to update notification settings. Please try again.");
    }
  };

  const handleNotificationToggle = async () => {
    const newSettings = { ...notificationSettings, enabled: !notificationSettings.enabled };
    setNotificationSettings(newSettings);
    triggerLightHaptic();
    await persistNotificationSettings(newSettings);
  };

  const handleReminderTimePress = async () => {
    const newSettings = {
      ...notificationSettings,
      time: advanceReminderTime(notificationSettings.time),
    };
    setNotificationSettings(newSettings);
    triggerLightHaptic();
    await persistNotificationSettings(newSettings);
  };

  const handleResetData = () => {
    triggerMediumHaptic();
    Alert.alert(t("resetData"), t("resetDataWarning"), [
      {
        text: "Cancel",
        onPress: () => {
          // User cancelled reset
        },
        style: "cancel",
      },
      {
        text: "Reset",
        onPress: async () => {
          try {
            // Clear all stored data
            await AsyncStorage.clear();
            Alert.alert("Success", "All app data has been cleared. Please restart the app.");
            // In a production app, you might reload the app here using expo-updates
            // or similar reload mechanism
          } catch (error) {
            logger.error("Failed to reset app data", {
              context: "SettingsScreen",
              timestamp: new Date().toISOString(),
              metadata: {
                action: "resetData",
                error: error instanceof Error ? error.message : String(error),
              },
            });
            Alert.alert("Error", "Failed to reset app data. Please try again.");
          }
        },
        style: "destructive",
      },
    ]);
  };

  const navItems = [
    { name: "Home", icon: "home-outline", color: theme.colors.primary },
    { name: "Explore", icon: "earth", color: theme.colors.secondary },
    { name: "Map", icon: "map-outline", color: theme.colors.ocean },
    { name: "Quiz", icon: "puzzle-outline", color: theme.colors.amber },
    { name: "Favorites", icon: "heart-outline", color: theme.colors.error },
  ];

  return (
    <View style={{ flex: 1 }}>
      <ScreenBackground gradient="default" />
      <TopBar title={t("settings")} />

      <ContentContainer>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            paddingHorizontal: commonTokens.spacing.lg,
            paddingTop: commonTokens.spacing.lg,
            paddingBottom: commonTokens.spacing.xxl + insets.bottom,
          }}
          showsVerticalScrollIndicator={false}
        >
          {/* Appearance Card */}
          <Card style={{ marginBottom: commonTokens.spacing.lg }}>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: commonTokens.spacing.md,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <MaterialCommunityIcons
                  name={theme.isDarkMode ? "weather-night" : "white-balance-sunny"}
                  size={24}
                  color={theme.colors.primary}
                  style={{ marginRight: commonTokens.spacing.md }}
                />
                <Text
                  style={{
                    fontSize: commonTokens.typography.titleLg.fontSize,
                    fontFamily: commonTokens.typography.titleLg.fontFamily,
                    fontWeight: "600",
                    color: theme.colors.text,
                  }}
                >
                  {t("appearance")}
                </Text>
              </View>
            </View>

            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                paddingTop: commonTokens.spacing.md,
                borderTopWidth: 1,
                borderTopColor: theme.colors.border,
              }}
              testID="section-dark-mode"
            >
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontSize: commonTokens.typography.bodySm.fontSize,
                    fontFamily: commonTokens.typography.bodySm.fontFamily,
                    color: theme.colors.textSecondary,
                  }}
                >
                  {theme.isDarkMode ? t("modeOn") : t("modeOff")}
                </Text>
              </View>
              <ToggleSwitch
                value={theme.isDarkMode}
                onToggle={handleThemeToggle}
                accessibilityLabel={t("darkMode")}
                iconOn="weather-night"
                iconOff="white-balance-sunny"
                testID="toggle-dark-mode"
              />
            </View>
          </Card>

          {/* Language Card */}
          <Card style={{ marginBottom: commonTokens.spacing.lg }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                marginBottom: commonTokens.spacing.md,
              }}
            >
              <MaterialCommunityIcons
                name="translate"
                size={24}
                color={theme.colors.primary}
                style={{ marginRight: commonTokens.spacing.md }}
              />
              <Text
                style={{
                  fontSize: commonTokens.typography.titleLg.fontSize,
                  fontFamily: commonTokens.typography.titleLg.fontFamily,
                  fontWeight: "600",
                  color: theme.colors.text,
                }}
              >
                {t("language")}
              </Text>
            </View>

            <View
              style={{
                borderRadius: commonTokens.borderRadius.md,
                backgroundColor: theme.colors.surfaceSubtle,
                marginTop: commonTokens.spacing.md,
                overflow: "hidden",
              }}
            >
              <Picker
                selectedValue={language}
                onValueChange={handleLanguageChange}
                style={{
                  color: theme.colors.text,
                }}
              >
                <Picker.Item label="English" value="en" />
                <Picker.Item label="Español" value="es" />
                <Picker.Item label="Français" value="fr" />
                <Picker.Item label="Deutsch" value="de" />
                <Picker.Item label="Polski" value="pl" />
              </Picker>
            </View>
          </Card>

          {/* Sound & Haptics Card */}
          <Card style={{ marginBottom: commonTokens.spacing.lg }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                marginBottom: commonTokens.spacing.md,
              }}
            >
              <MaterialCommunityIcons
                name="speaker-multiple"
                size={24}
                color={theme.colors.primary}
                style={{ marginRight: commonTokens.spacing.md }}
              />
              <Text
                style={{
                  fontSize: commonTokens.typography.titleLg.fontSize,
                  fontFamily: commonTokens.typography.titleLg.fontFamily,
                  fontWeight: "600",
                  color: theme.colors.text,
                }}
              >
                {t("soundHaptics")}
              </Text>
            </View>

            {/* Sound Toggle */}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                paddingTop: commonTokens.spacing.md,
                paddingBottom: commonTokens.spacing.md,
                borderBottomWidth: 1,
                borderBottomColor: theme.colors.border,
              }}
              testID="section-sound-effects"
            >
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontSize: commonTokens.typography.bodySm.fontSize,
                    fontFamily: commonTokens.typography.bodySm.fontFamily,
                    color: theme.colors.textSecondary,
                  }}
                >
                  {soundEnabled ? t("sound") : ""}
                </Text>
              </View>
              <ToggleSwitch
                value={soundEnabled}
                onToggle={handleSoundToggle}
                accessibilityLabel={t("sound")}
                iconOn="volume-high"
                iconOff="volume-off"
                testID="toggle-sound-effects"
              />
            </View>

            {/* Haptics Toggle */}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                paddingTop: commonTokens.spacing.md,
              }}
              testID="section-haptics"
            >
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontSize: commonTokens.typography.bodySm.fontSize,
                    fontFamily: commonTokens.typography.bodySm.fontFamily,
                    color: theme.colors.textSecondary,
                  }}
                >
                  {hapticsEnabled ? t("hapticFeedback") : ""}
                </Text>
              </View>
              <ToggleSwitch
                value={hapticsEnabled}
                onToggle={handleHapticsToggle}
                accessibilityLabel={t("hapticFeedback")}
                iconOn="vibrate"
                iconOff="vibrate-off"
                testID="toggle-haptics"
              />
            </View>
          </Card>

          {/* Notifications Card */}
          <Card style={{ marginBottom: commonTokens.spacing.lg }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                marginBottom: commonTokens.spacing.md,
              }}
            >
              <MaterialCommunityIcons
                name="bell-outline"
                size={24}
                color={theme.colors.primary}
                style={{ marginRight: commonTokens.spacing.md }}
              />
              <Text
                style={{
                  fontSize: commonTokens.typography.titleLg.fontSize,
                  fontFamily: commonTokens.typography.titleLg.fontFamily,
                  fontWeight: "600",
                  color: theme.colors.text,
                }}
              >
                {t("notifications")}
              </Text>
            </View>

            {/* Daily Challenge Reminder Toggle */}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                paddingTop: commonTokens.spacing.md,
                paddingBottom: notificationSettings.enabled ? commonTokens.spacing.md : 0,
                borderBottomWidth: notificationSettings.enabled ? 1 : 0,
                borderBottomColor: theme.colors.border,
              }}
              testID="section-notifications"
            >
              <View style={{ flex: 1, marginRight: commonTokens.spacing.md }}>
                <Text
                  style={{
                    fontSize: commonTokens.typography.bodyLg.fontSize,
                    fontFamily: commonTokens.typography.bodyLg.fontFamily,
                    color: theme.colors.text,
                  }}
                >
                  {t("dailyChallengeReminder")}
                </Text>
                <Text
                  style={{
                    fontSize: commonTokens.typography.bodySm.fontSize,
                    fontFamily: commonTokens.typography.bodySm.fontFamily,
                    color: theme.colors.textSecondary,
                  }}
                >
                  {notificationSettings.enabled ? t("dailyChallengeReminder") : ""}
                </Text>
              </View>
              <ToggleSwitch
                value={notificationSettings.enabled}
                onToggle={handleNotificationToggle}
                accessibilityLabel={t("dailyChallengeReminder")}
                iconOn="bell-ring"
                iconOff="bell-off"
                testID="notification-toggle"
              />
            </View>

            {/* Reminder Time Picker (only visible when notifications are enabled) */}
            {notificationSettings.enabled && (
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  paddingTop: commonTokens.spacing.md,
                }}
              >
                <Text
                  style={{
                    fontSize: commonTokens.typography.bodyLg.fontSize,
                    fontFamily: commonTokens.typography.bodyLg.fontFamily,
                    color: theme.colors.text,
                  }}
                >
                  {t("remindMeAt")}
                </Text>
                <TouchableOpacity
                  onPress={handleReminderTimePress}
                  accessibilityRole="button"
                  accessibilityLabel={`${t("remindMeAt")} ${notificationSettings.time}`}
                  testID="reminder-time-picker"
                  style={{
                    paddingVertical: commonTokens.spacing.sm,
                    paddingHorizontal: commonTokens.spacing.md,
                    minHeight: 48,
                    justifyContent: "center",
                    backgroundColor: theme.colors.surfaceSubtle,
                    borderRadius: commonTokens.borderRadius.md,
                  }}
                >
                  <Text
                    style={{
                      fontSize: commonTokens.typography.bodyLg.fontSize,
                      fontFamily: commonTokens.typography.bodyLg.fontFamily,
                      color: theme.colors.primary,
                      fontWeight: "600",
                    }}
                  >
                    {notificationSettings.time}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </Card>

          {/* Data & Privacy Card */}
          <Card style={{ marginBottom: commonTokens.spacing.lg }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                marginBottom: commonTokens.spacing.md,
              }}
            >
              <MaterialCommunityIcons
                name="shield-account"
                size={24}
                color={theme.colors.primary}
                style={{ marginRight: commonTokens.spacing.md }}
              />
              <Text
                style={{
                  fontSize: commonTokens.typography.titleLg.fontSize,
                  fontFamily: commonTokens.typography.titleLg.fontFamily,
                  fontWeight: "600",
                  color: theme.colors.text,
                }}
              >
                {t("dataPrivacy")}
              </Text>
            </View>

            <View
              style={{
                gap: commonTokens.spacing.sm,
                marginTop: commonTokens.spacing.md,
              }}
            >
              {privacyOptionsRequired && (
                <TouchableOpacity
                  onPress={() => void showPrivacyOptions()}
                  accessibilityRole="button"
                  accessibilityLabel={t("privacyOptions")}
                  style={{
                    minHeight: 48,
                    justifyContent: "center",
                    paddingVertical: commonTokens.spacing.md,
                    paddingHorizontal: commonTokens.spacing.md,
                    backgroundColor: theme.colors.surface,
                    borderRadius: commonTokens.borderRadius.md,
                    borderLeftWidth: 3,
                    borderLeftColor: theme.colors.primary,
                  }}
                >
                  <Text
                    style={{
                      fontSize: commonTokens.typography.bodyLg.fontSize,
                      fontFamily: commonTokens.typography.bodyLg.fontFamily,
                      color: theme.colors.text,
                      fontWeight: "600",
                    }}
                  >
                    {t("privacyOptions")}
                  </Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={handleResetData}
                accessibilityRole="button"
                accessibilityLabel={t("resetData")}
                style={{
                  paddingVertical: commonTokens.spacing.md,
                  paddingHorizontal: commonTokens.spacing.md,
                  backgroundColor: theme.colors.errorBg,
                  borderRadius: commonTokens.borderRadius.md,
                  borderLeftWidth: 3,
                  borderLeftColor: theme.colors.error,
                }}
              >
                <Text
                  style={{
                    fontSize: commonTokens.typography.bodyLg.fontSize,
                    fontFamily: commonTokens.typography.bodyLg.fontFamily,
                    color: theme.colors.error,
                    fontWeight: "600",
                  }}
                >
                  {t("resetData")}
                </Text>
              </TouchableOpacity>
            </View>
          </Card>

          {/* Premium Card (if enabled) */}
          {isPremiumEnabled && (
            <Card style={{ marginBottom: commonTokens.spacing.lg }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  marginBottom: commonTokens.spacing.md,
                }}
              >
                <MaterialCommunityIcons
                  name="star"
                  size={24}
                  color={theme.colors.amber}
                  style={{ marginRight: commonTokens.spacing.md }}
                />
                <Text
                  style={{
                    fontSize: commonTokens.typography.titleLg.fontSize,
                    fontFamily: commonTokens.typography.titleLg.fontFamily,
                    fontWeight: "600",
                    color: theme.colors.text,
                  }}
                >
                  {t("premium")}
                </Text>
              </View>

              <Text
                style={{
                  fontSize: commonTokens.typography.bodyMd.fontSize,
                  fontFamily: commonTokens.typography.bodyMd.fontFamily,
                  color: theme.colors.textSecondary,
                  marginBottom: commonTokens.spacing.md,
                }}
              >
                {isPremium ? t("premiumActive") : t("premiumDescription")}
              </Text>

              {premiumError ? (
                <Text
                  style={{
                    fontSize: commonTokens.typography.bodySm.fontSize,
                    fontFamily: commonTokens.typography.bodySm.fontFamily,
                    color: theme.colors.error,
                    marginBottom: commonTokens.spacing.md,
                  }}
                >
                  {premiumError}
                </Text>
              ) : null}

              {isPremiumBusy ? (
                <ActivityIndicator
                  color={theme.colors.primary}
                  style={{ marginBottom: commonTokens.spacing.md }}
                />
              ) : null}

              {!isPremium ? (
                <View
                  style={{
                    gap: commonTokens.spacing.sm,
                    marginTop: commonTokens.spacing.md,
                  }}
                >
                  <TouchableOpacity
                    disabled={!canBuyPremium}
                    onPress={purchasePremium}
                    accessibilityRole="button"
                    accessibilityLabel={isPurchasing ? t("loading") : t("buyPremium")}
                    accessibilityState={{ disabled: !canBuyPremium }}
                    style={{
                      paddingVertical: commonTokens.spacing.md,
                      paddingHorizontal: commonTokens.spacing.lg,
                      backgroundColor: canBuyPremium
                        ? theme.colors.primary
                        : theme.colors.textTertiary,
                      borderRadius: commonTokens.borderRadius.md,
                      opacity: canBuyPremium ? 1 : 0.5,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: commonTokens.typography.bodyLg.fontSize,
                        fontFamily: commonTokens.typography.bodyLg.fontFamily,
                        color: theme.colors.onAccent,
                        fontWeight: "600",
                        textAlign: "center",
                      }}
                    >
                      {isPurchasing ? t("loading") : t("buyPremium")}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    disabled={!canRestorePremium}
                    onPress={handleRestorePurchases}
                    accessibilityRole="button"
                    accessibilityLabel={isRestoring ? t("loading") : t("restorePurchases")}
                    accessibilityState={{ disabled: !canRestorePremium }}
                    style={{
                      paddingVertical: commonTokens.spacing.md,
                      paddingHorizontal: commonTokens.spacing.lg,
                      backgroundColor: theme.colors.surfaceSubtle,
                      borderRadius: commonTokens.borderRadius.md,
                      borderWidth: 1,
                      borderColor: theme.colors.border,
                      opacity: canRestorePremium ? 1 : 0.5,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: commonTokens.typography.bodyLg.fontSize,
                        fontFamily: commonTokens.typography.bodyLg.fontFamily,
                        color: theme.colors.text,
                        fontWeight: "600",
                        textAlign: "center",
                      }}
                    >
                      {isRestoring ? t("loading") : t("restorePurchases")}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </Card>
          )}

          {/* Quiz Statistics Card */}
          {stats.totalQuizzes > 0 && (
            <Card style={{ marginBottom: commonTokens.spacing.lg }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  marginBottom: commonTokens.spacing.md,
                }}
              >
                <MaterialCommunityIcons
                  name="chart-box-outline"
                  size={24}
                  color={theme.colors.primary}
                  style={{ marginRight: commonTokens.spacing.md }}
                />
                <Text
                  style={{
                    fontSize: commonTokens.typography.titleLg.fontSize,
                    fontFamily: commonTokens.typography.titleLg.fontFamily,
                    fontWeight: "600",
                    color: theme.colors.text,
                  }}
                >
                  {t("quizStatistics")}
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => navigation.navigate("QuizStats")}
                accessibilityRole="button"
                accessibilityLabel={t("quizStatistics")}
                accessibilityHint={t("a11yViewQuizStats")}
                style={{
                  paddingVertical: commonTokens.spacing.md,
                  paddingHorizontal: commonTokens.spacing.md,
                  backgroundColor: theme.colors.surfaceSubtle,
                  borderRadius: commonTokens.borderRadius.md,
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
                testID="quiz-stats-menu"
              >
                <Text
                  style={{
                    fontSize: commonTokens.typography.bodyLg.fontSize,
                    fontFamily: commonTokens.typography.bodyLg.fontFamily,
                    color: theme.colors.text,
                  }}
                >
                  {t("quizStatistics")}
                </Text>
                <MaterialCommunityIcons name="arrow-right" size={20} color={theme.colors.primary} />
              </TouchableOpacity>
            </Card>
          )}

          {/* About Card */}
          <Card style={{ marginBottom: commonTokens.spacing.lg }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                marginBottom: commonTokens.spacing.md,
              }}
            >
              <MaterialCommunityIcons
                name="information-outline"
                size={24}
                color={theme.colors.primary}
                style={{ marginRight: commonTokens.spacing.md }}
              />
              <Text
                style={{
                  fontSize: commonTokens.typography.titleLg.fontSize,
                  fontFamily: commonTokens.typography.titleLg.fontFamily,
                  fontWeight: "600",
                  color: theme.colors.text,
                }}
              >
                {t("aboutApp")}
              </Text>
            </View>

            <Text
              style={{
                fontSize: commonTokens.typography.bodyMd.fontSize,
                fontFamily: commonTokens.typography.bodyMd.fontFamily,
                color: theme.colors.textSecondary,
                marginBottom: commonTokens.spacing.md,
                lineHeight: 22,
              }}
              numberOfLines={3}
              ellipsizeMode="tail"
            >
              {t("aboutAppBrief")}
            </Text>
          </Card>

          {/* Version Card */}
          <Card
            style={{
              marginBottom: commonTokens.spacing.lg,
              backgroundColor: theme.colors.surfaceSubtle,
            }}
          >
            <View style={{ alignItems: "center" }}>
              <Text
                style={{
                  fontSize: commonTokens.typography.bodyMd.fontSize,
                  fontFamily: commonTokens.typography.bodyMd.fontFamily,
                  color: theme.colors.textSecondary,
                  marginBottom: commonTokens.spacing.xs,
                }}
              >
                {t("appVersion")}
              </Text>
              <Text
                style={{
                  fontSize: commonTokens.typography.displaySm.fontSize,
                  fontFamily: commonTokens.typography.displaySm.fontFamily,
                  color: theme.colors.primary,
                  fontWeight: "700",
                }}
              >
                v{packageJson.version}
              </Text>
              <Text
                style={{
                  fontSize: commonTokens.typography.bodySm.fontSize,
                  fontFamily: commonTokens.typography.bodySm.fontFamily,
                  color: theme.colors.textTertiary,
                  marginTop: commonTokens.spacing.xs,
                }}
              >
                © {new Date().getFullYear()} Adateo Rafał Ciesielski
              </Text>
            </View>
          </Card>
        </ScrollView>
      </ContentContainer>

      {/* Floating Navigation Bar */}
      <FloatingNavBar
        currentRoute="Settings"
        onNavigate={(routeName: string) => navigation.navigate(routeName)}
        items={navItems}
      />
    </View>
  );
}

export default SettingsScreen;

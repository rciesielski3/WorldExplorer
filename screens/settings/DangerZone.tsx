import React from "react";
import { Text, TouchableOpacity } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../context/ThemeContext";
import { ConfirmDialog } from "../../src/components/ui/ConfirmDialog";
import { commonTokens } from "../../theme/tokens";
import { resetReminder } from "../../src/components/NotificationService";
import { logger } from "../../utils/logger";
import { triggerMediumHaptic } from "../../utils/haptics";
import { NoticeDialog, Notice, SectionHeader, SettingsCard } from "./SettingsParts";

const { spacing, typography, borderRadius, touchTarget } = commonTokens;

/** Reset data: confirm first, then clear all stored data (same as before the redesign). */
export function DangerZone({ onReset }: { onReset?: () => void }) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const [confirmVisible, setConfirmVisible] = React.useState(false);
  const [notice, setNotice] = React.useState<Notice | null>(null);
  // ConfirmDialog has no double-tap guard and state updates are async, so a ref
  // set synchronously keeps a second tap from clearing twice.
  const resetting = React.useRef(false);

  const handleResetPress = () => {
    void triggerMediumHaptic();
    setConfirmVisible(true);
  };

  const handleConfirm = () => {
    if (resetting.current) return;
    resetting.current = true;
    setConfirmVisible(false);
    void (async () => {
      try {
        // The reminder lives in the OS scheduler, so clearing storage alone leaves it ringing.
        // Cancel it first: if that fails nothing is wiped, so no orphan is left without settings.
        await resetReminder();
        await AsyncStorage.clear();
        onReset?.();
        setNotice({ title: t("success"), message: t("resetDataSuccess") });
      } catch (error) {
        logger.error("Failed to reset app data", {
          context: "SettingsScreen",
          timestamp: new Date().toISOString(),
          metadata: {
            action: "resetData",
            error: error instanceof Error ? error.message : String(error),
          },
        });
        setNotice({ title: t("error"), message: t("resetDataFailed") });
        // Only a failure re-arms the button; after success a late tap on the
        // fading dialog must not clear again.
        resetting.current = false;
      }
    })();
  };

  return (
    <SettingsCard>
      <SectionHeader icon="shield-account" title={t("dataPrivacy")} />
      <TouchableOpacity
        onPress={handleResetPress}
        accessibilityRole="button"
        accessibilityLabel={t("resetData")}
        style={{
          minHeight: touchTarget.minimum,
          justifyContent: "center",
          paddingVertical: spacing.md,
          paddingHorizontal: spacing.md,
          backgroundColor: theme.colors.errorFill,
          borderRadius: borderRadius.md,
        }}
      >
        <Text
          style={{
            ...typography.button,
            color: theme.colors.onFill,
          }}
        >
          {t("resetData")}
        </Text>
      </TouchableOpacity>
      <ConfirmDialog
        visible={confirmVisible}
        title={t("resetData")}
        message={t("resetDataWarning")}
        confirmLabel={t("resetConfirm")}
        cancelLabel={t("cancel")}
        destructive
        onConfirm={handleConfirm}
        onCancel={() => setConfirmVisible(false)}
      />
      <NoticeDialog notice={notice} onClose={() => setNotice(null)} />
    </SettingsCard>
  );
}

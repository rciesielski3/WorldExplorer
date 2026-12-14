import React from "react";
import { AccessibilityInfo, ActivityIndicator, Text, TouchableOpacity, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../context/ThemeContext";
import { usePremium } from "../../context/PremiumContext";
import { Card } from "../../src/components/ui/Card";
import { commonTokens } from "../../theme/tokens";
import { NoticeDialog, Notice, SectionHeader } from "./SettingsParts";

const { spacing, typography, borderRadius, touchTarget } = commonTokens;

/** Premium purchase and restore. Renders nothing unless premium is enabled. */
export function PremiumCard() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const [notice, setNotice] = React.useState<Notice | null>(null);
  // A second press can land before `isRestoring` disables the button.
  const restoring = React.useRef(false);
  const {
    error,
    isConfigured,
    isEnabled,
    isLoading,
    isPremium,
    isPurchasing,
    isRestoring,
    premiumPackage,
    purchasePremium,
    restorePurchases,
  } = usePremium();

  if (!isEnabled) return null;

  const isBusy = isLoading || isPurchasing || isRestoring;
  const canBuy = isConfigured && Boolean(premiumPackage) && !isBusy;
  const canRestore = isConfigured && !isBusy;
  const buyLabel = isPurchasing ? t("loading") : t("buyPremium");
  const restoreLabel = isRestoring ? t("loading") : t("restorePurchases");

  const handleRestore = async () => {
    if (restoring.current) return;
    restoring.current = true;
    const result = await restorePurchases().finally(() => {
      restoring.current = false;
    });
    const messageKey =
      result === "restored"
        ? "restorePurchasesSuccess"
        : result === "nothing"
          ? "restorePurchasesNothing"
          : "restorePurchasesFailed";
    const message = t(messageKey);
    AccessibilityInfo.announceForAccessibility(message);
    setNotice({ title: t("restorePurchases"), message });
  };

  const buttonText = {
    fontSize: typography.bodyLg.fontSize,
    fontFamily: typography.bodyLg.fontFamily,
    fontWeight: "600" as const,
    textAlign: "center" as const,
  };

  return (
    <Card variant="glass" style={{ marginBottom: spacing.lg }}>
      <SectionHeader icon="star" title={t("premium")} iconColor={theme.colors.amber} />
      <Text
        style={{
          fontSize: typography.bodyMd.fontSize,
          fontFamily: typography.bodyMd.fontFamily,
          color: theme.colors.textSubtle,
          marginBottom: spacing.md,
        }}
      >
        {isPremium ? t("premiumActive") : t("premiumDescription")}
      </Text>

      {error ? (
        <View
          style={{
            borderLeftWidth: 3,
            borderLeftColor: theme.colors.error,
            paddingLeft: spacing.sm,
            marginBottom: spacing.md,
          }}
        >
          <Text
            style={{
              fontSize: typography.bodyMd.fontSize,
              fontFamily: typography.bodyMd.fontFamily,
              color: theme.colors.text,
            }}
          >
            {error}
          </Text>
        </View>
      ) : null}

      {isBusy ? (
        <ActivityIndicator color={theme.colors.primary} style={{ marginBottom: spacing.md }} />
      ) : null}

      {!isPremium ? (
        <View style={{ gap: spacing.sm }}>
          <TouchableOpacity
            disabled={!canBuy}
            onPress={purchasePremium}
            accessibilityRole="button"
            accessibilityLabel={buyLabel}
            accessibilityState={{ disabled: !canBuy }}
            style={{
              minHeight: touchTarget.minimum,
              justifyContent: "center",
              paddingVertical: spacing.md,
              paddingHorizontal: spacing.lg,
              backgroundColor: theme.colors.primaryFill,
              borderRadius: borderRadius.md,
              opacity: canBuy ? 1 : 0.5,
            }}
          >
            <Text style={[buttonText, { color: theme.colors.onFill }]}>{buyLabel}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            disabled={!canRestore}
            onPress={handleRestore}
            accessibilityRole="button"
            accessibilityLabel={restoreLabel}
            accessibilityState={{ disabled: !canRestore }}
            style={{
              minHeight: touchTarget.minimum,
              justifyContent: "center",
              paddingVertical: spacing.md,
              paddingHorizontal: spacing.lg,
              backgroundColor: theme.colors.surfaceSubtle,
              borderRadius: borderRadius.md,
              borderWidth: 1,
              borderColor: theme.colors.border,
              opacity: canRestore ? 1 : 0.5,
            }}
          >
            <Text style={[buttonText, { color: theme.colors.text }]}>{restoreLabel}</Text>
          </TouchableOpacity>
        </View>
      ) : null}
      <NoticeDialog notice={notice} onClose={() => setNotice(null)} />
    </Card>
  );
}

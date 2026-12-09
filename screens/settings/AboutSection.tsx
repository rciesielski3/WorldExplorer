import React from "react";
import { Text, TouchableOpacity } from "react-native";
import { useTranslation } from "react-i18next";
import packageJson from "../../package.json";
import { useTheme } from "../../context/ThemeContext";
import { useAdsConsent } from "../../context/AdsConsentContext";
import { Card } from "../../src/components/ui/Card";
import { commonTokens } from "../../theme/tokens";
import { SectionHeader } from "./SettingsParts";

const { spacing, typography, borderRadius, touchTarget } = commonTokens;

/** About text, the ads privacy options entry (when required) and the version. */
export function AboutSection() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { privacyOptionsRequired, showPrivacyOptions } = useAdsConsent();

  return (
    <>
      <Card variant="glass" style={{ marginBottom: spacing.lg }}>
        <SectionHeader icon="information-outline" title={t("aboutApp")} />
        <Text
          style={{
            fontSize: typography.bodyMd.fontSize,
            fontFamily: typography.bodyMd.fontFamily,
            lineHeight: typography.bodyMd.lineHeight,
            color: theme.colors.textSubtle,
            marginBottom: privacyOptionsRequired ? spacing.md : 0,
          }}
        >
          {t("aboutAppBrief")}
        </Text>
        {privacyOptionsRequired && (
          <TouchableOpacity
            onPress={() => void showPrivacyOptions()}
            accessibilityRole="button"
            accessibilityLabel={t("privacyOptions")}
            style={{
              minHeight: touchTarget.minimum,
              justifyContent: "center",
              paddingVertical: spacing.md,
              paddingHorizontal: spacing.md,
              backgroundColor: theme.colors.surface,
              borderRadius: borderRadius.md,
              borderLeftWidth: 3,
              borderLeftColor: theme.colors.primary,
            }}
          >
            <Text
              style={{
                fontSize: typography.bodyLg.fontSize,
                fontFamily: typography.bodyLg.fontFamily,
                color: theme.colors.text,
                fontWeight: "600",
              }}
            >
              {t("privacyOptions")}
            </Text>
          </TouchableOpacity>
        )}
      </Card>

      <Card variant="glass" style={{ marginBottom: spacing.lg, alignItems: "center" }}>
        <Text
          style={{
            fontSize: typography.bodyMd.fontSize,
            fontFamily: typography.bodyMd.fontFamily,
            color: theme.colors.textSubtle,
            marginBottom: spacing.xs,
            textAlign: "center",
          }}
        >
          {t("appVersion")}
        </Text>
        <Text
          style={{
            fontSize: typography.displaySm.fontSize,
            fontFamily: typography.displaySm.fontFamily,
            color: theme.colors.buttonStrong,
            fontWeight: "700",
          }}
        >
          v{packageJson.version}
        </Text>
        <Text
          style={{
            fontSize: typography.bodySm.fontSize,
            fontFamily: typography.bodySm.fontFamily,
            color: theme.colors.textSubtle,
            marginTop: spacing.xs,
            textAlign: "center",
          }}
        >
          © {new Date().getFullYear()} Adateo Rafał Ciesielski
        </Text>
      </Card>
    </>
  );
}

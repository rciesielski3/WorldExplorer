import React from "react";
import { Text, TouchableOpacity } from "react-native";
import { useTranslation } from "react-i18next";
import packageJson from "../../package.json";
import { useTheme } from "../../context/ThemeContext";
import { useAdsConsent } from "../../context/AdsConsentContext";
import { commonTokens } from "../../theme/tokens";
import { SectionHeader, SettingsCard } from "./SettingsParts";

const { spacing, typography, borderRadius, touchTarget } = commonTokens;

/** About text, the ads privacy options entry (when required) and the version. */
export function AboutSection() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { privacyOptionsRequired, showPrivacyOptions } = useAdsConsent();

  return (
    <>
      <SettingsCard>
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
              // Tinted: the plain surface colour is nearly the card's own.
              backgroundColor: theme.colors.primaryLight,
              borderRadius: borderRadius.md,
              borderLeftWidth: 3,
              borderLeftColor: theme.colors.primary,
            }}
          >
            <Text
              style={{
                ...typography.button,
                color: theme.colors.text,
              }}
            >
              {t("privacyOptions")}
            </Text>
          </TouchableOpacity>
        )}
      </SettingsCard>

      <SettingsCard style={{ alignItems: "center" }}>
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
      </SettingsCard>
    </>
  );
}

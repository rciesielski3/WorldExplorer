import React from "react";
import { View } from "react-native";
import { Picker } from "@react-native-picker/picker";
import { useTranslation } from "react-i18next";
import { useTheme, type ThemePreference } from "../../context/ThemeContext";
import { SegmentedControl } from "../../src/components/ui/SegmentedControl";
import { commonTokens } from "../../theme/tokens";
import { toSupportedLanguage, setAppLanguage } from "../../utils/language";
import { triggerLightHaptic } from "../../utils/haptics";
import { SectionHeader, SettingsCard } from "./SettingsParts";

const { borderRadius } = commonTokens;

/** Theme (system / light / dark) and language. */
export function AppearanceSection() {
  const { t, i18n } = useTranslation();
  const { theme, themePreference, setThemePreference } = useTheme();
  const [language, setLanguage] = React.useState(toSupportedLanguage(i18n.language) ?? "en");

  const options: { key: ThemePreference; label: string }[] = [
    { key: "system", label: t("themeSystem") },
    { key: "light", label: t("themeLight") },
    { key: "dark", label: t("themeDark") },
  ];

  const handleThemeChange = (preference: ThemePreference) => {
    void triggerLightHaptic();
    void setThemePreference(preference);
  };

  const handleLanguageChange = (value: string) => {
    const next = toSupportedLanguage(value);
    if (!next) return;
    setLanguage(next);
    // A failed switch leaves i18n unchanged, so show the language that is really active.
    void setAppLanguage(next).catch(() => setLanguage(toSupportedLanguage(i18n.language) ?? "en"));
    void triggerLightHaptic();
  };

  return (
    <>
      <SettingsCard>
        <SectionHeader
          icon={theme.isDarkMode ? "weather-night" : "white-balance-sunny"}
          title={t("appearance")}
        />
        <SegmentedControl
          options={options}
          value={themePreference}
          onChange={handleThemeChange}
          accessibilityLabel={t("themeLabel")}
        />
      </SettingsCard>

      <SettingsCard>
        <SectionHeader icon="translate" title={t("language")} />
        <View
          style={{
            borderRadius: borderRadius.md,
            backgroundColor: theme.colors.surfaceSubtle,
            overflow: "hidden",
          }}
        >
          <Picker
            accessibilityLabel={t("language")}
            selectedValue={language}
            onValueChange={handleLanguageChange}
            style={{ color: theme.colors.text }}
          >
            <Picker.Item label="English" value="en" />
            <Picker.Item label="Español" value="es" />
            <Picker.Item label="Français" value="fr" />
            <Picker.Item label="Deutsch" value="de" />
            <Picker.Item label="Polski" value="pl" />
          </Picker>
        </View>
      </SettingsCard>
    </>
  );
}

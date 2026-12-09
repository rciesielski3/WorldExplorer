import React from "react";
import { useTranslation } from "react-i18next";
import { usePreferences } from "../../context/PreferencesContext";
import { Card } from "../../src/components/ui/Card";
import { commonTokens } from "../../theme/tokens";
import { triggerLightHaptic } from "../../utils/haptics";
import { SectionHeader, ToggleRow } from "./SettingsParts";

/** Sound, haptics and reduce motion. Haptics and motion are stored preferences that apply at once. */
export function ExperienceSection() {
  const { t } = useTranslation();
  const { hapticsEnabled, setHapticsEnabled, reduceMotion, setReduceMotion } = usePreferences();
  const [soundEnabled, setSoundEnabled] = React.useState(true);

  return (
    <Card variant="glass" style={{ marginBottom: commonTokens.spacing.lg }}>
      <SectionHeader icon="speaker-multiple" title={t("experience")} />
      <ToggleRow
        label={t("sound")}
        value={soundEnabled}
        onToggle={(value) => {
          void triggerLightHaptic();
          setSoundEnabled(value);
        }}
        iconOn="volume-high"
        iconOff="volume-off"
        switchTestID="toggle-sound-effects"
        rowTestID="section-sound-effects"
        divider
      />
      <ToggleRow
        label={t("hapticFeedback")}
        value={hapticsEnabled}
        onToggle={(value) => {
          // Fired before the flag changes, so turning haptics off still confirms once.
          void triggerLightHaptic();
          void setHapticsEnabled(value);
        }}
        iconOn="vibrate"
        iconOff="vibrate-off"
        switchTestID="toggle-haptics"
        rowTestID="section-haptics"
        divider
      />
      <ToggleRow
        label={t("reduceMotion")}
        value={reduceMotion}
        onToggle={(value) => void setReduceMotion(value)}
        iconOn="motion-pause"
        iconOff="motion-play"
        switchTestID="toggle-reduce-motion"
        rowTestID="section-reduce-motion"
      />
    </Card>
  );
}

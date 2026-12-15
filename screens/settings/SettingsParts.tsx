import React from "react";
import { Text, View, type ViewStyle } from "react-native";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../context/ThemeContext";
import { Card } from "../../src/components/ui/Card";
import { ConfirmDialog } from "../../src/components/ui/ConfirmDialog";
import { ToggleSwitch } from "../../src/components/ui/ToggleSwitch";
import { commonTokens } from "../../theme/tokens";

const { spacing, typography, touchTarget, borderRadius, compactCard } = commonTokens;

const SECTION_ICON_CIRCLE = 36;

/** The glass card every settings section sits in. */
export function SettingsCard({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  return (
    <Card
      variant="glass"
      style={{ padding: compactCard.padding, marginBottom: compactCard.gap, ...style }}
    >
      {children}
    </Card>
  );
}

/** Card heading: icon in a tinted circle and title. The title wraps at large font scales. */
export function SectionHeader({
  icon,
  title,
  iconColor,
  iconBackground,
}: {
  icon: string;
  title: string;
  iconColor?: string;
  iconBackground?: string;
}) {
  const { theme } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", marginBottom: spacing.sm }}>
      <View
        testID="section-icon"
        style={{
          width: SECTION_ICON_CIRCLE,
          height: SECTION_ICON_CIRCLE,
          borderRadius: borderRadius.full,
          alignItems: "center",
          justifyContent: "center",
          marginRight: spacing.sm,
          backgroundColor: iconBackground ?? theme.colors.primaryLight,
        }}
      >
        <MaterialCommunityIcons
          name={icon}
          size={20}
          color={iconColor ?? theme.colors.buttonStrong}
        />
      </View>
      <Text
        accessibilityRole="header"
        style={{
          flex: 1,
          fontSize: typography.displaySm.fontSize,
          fontFamily: typography.displaySm.fontFamily,
          color: theme.colors.text,
        }}
      >
        {title}
      </Text>
    </View>
  );
}

interface ToggleRowProps {
  /** Visible label; also the accessibility label of the switch. */
  label: string;
  value: boolean;
  onToggle: (value: boolean) => void;
  iconOn: string;
  iconOff: string;
  /** testID of the switch; the row gets `section-${rowTestID}`. */
  switchTestID: string;
  rowTestID?: string;
  divider?: boolean;
}

/** A label on the left, a switch on the right; the label wraps instead of clipping. */
export function ToggleRow({
  label,
  value,
  onToggle,
  iconOn,
  iconOff,
  switchTestID,
  rowTestID,
  divider = false,
}: ToggleRowProps) {
  const { theme } = useTheme();
  return (
    <View
      testID={rowTestID}
      style={{
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        minHeight: touchTarget.minimum,
        paddingVertical: spacing.sm,
        borderBottomWidth: divider ? 1 : 0,
        borderBottomColor: theme.colors.border,
      }}
    >
      <Text
        style={{
          flex: 1,
          marginRight: spacing.md,
          fontSize: typography.bodyLg.fontSize,
          fontFamily: typography.bodyLg.fontFamily,
          color: theme.colors.text,
        }}
      >
        {label}
      </Text>
      <ToggleSwitch
        value={value}
        onToggle={onToggle}
        accessibilityLabel={label}
        iconOn={iconOn}
        iconOff={iconOff}
        testID={switchTestID}
      />
    </View>
  );
}

export interface Notice {
  title: string;
  message: string;
}

/** Result or error message; both buttons dismiss, so a double tap is harmless. */
export function NoticeDialog({ notice, onClose }: { notice: Notice | null; onClose: () => void }) {
  const { t } = useTranslation();
  // Keep the last notice so the text does not blank while the Modal fades out.
  const lastNotice = React.useRef<Notice | null>(notice);
  if (notice) lastNotice.current = notice;
  const shown = notice ?? lastNotice.current;
  return (
    <ConfirmDialog
      visible={notice !== null}
      title={shown?.title ?? ""}
      message={shown?.message}
      confirmLabel={t("ok")}
      onConfirm={onClose}
      onCancel={onClose}
    />
  );
}

import React, { useCallback, useEffect, useRef } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import { useTheme } from "../../../context/ThemeContext";
import { useMotion } from "../../../hooks/useMotion";
import { commonTokens, radius, spacing, typography } from "../../../theme/tokens";

export interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel: string;
  /** Styles the confirm button with the danger token. */
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Themed confirm dialog. Backdrop press and Android back both cancel, never
 * confirm. `Modal` keeps Android focus inside; `accessibilityViewIsModal`
 * does the same for iOS VoiceOver.
 */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel,
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const { theme } = useTheme();
  const { reduced, entering } = useMotion();
  const colors = theme.colors;

  // onConfirm fires at most once per open, so a double tap cannot run it twice.
  const confirmed = useRef(false);
  useEffect(() => {
    confirmed.current = false;
  }, [visible]);
  const handleConfirm = useCallback(() => {
    if (confirmed.current) return;
    confirmed.current = true;
    onConfirm();
  }, [onConfirm]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduced ? "none" : "fade"}
      onRequestClose={onCancel}
      statusBarTranslucent
    >
      <View style={styles.root}>
        <Pressable
          testID="confirm-dialog-backdrop"
          accessible={false}
          accessibilityLabel={cancelLabel}
          accessibilityElementsHidden
          importantForAccessibility="no"
          onPress={onCancel}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.modalScrim }]}
        />
        <Animated.View
          testID="confirm-dialog-panel"
          accessibilityViewIsModal
          entering={entering(0)}
          style={[
            styles.panel,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              ...commonTokens.shadows.lg,
            },
          ]}
        >
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
            {title}
          </Text>
          {message ? (
            <Text style={[styles.message, { color: colors.textSubtle }]}>{message}</Text>
          ) : null}
          <View style={styles.actions}>
            <Pressable
              testID="confirm-dialog-cancel"
              accessibilityRole="button"
              accessibilityLabel={cancelLabel}
              onPress={onCancel}
              style={[
                styles.button,
                { backgroundColor: colors.surfaceVariant, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.buttonText, { color: colors.text }]}>{cancelLabel}</Text>
            </Pressable>
            <Pressable
              testID="confirm-dialog-confirm"
              accessibilityRole="button"
              accessibilityLabel={confirmLabel}
              onPress={handleConfirm}
              style={[
                styles.button,
                {
                  backgroundColor: destructive ? colors.errorFill : colors.primaryFill,
                  borderColor: "transparent",
                },
              ]}
            >
              <Text style={[styles.buttonText, { color: colors.onFill }]}>{confirmLabel}</Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.lg },
  panel: {
    width: "100%",
    maxWidth: 400,
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.lg,
  },
  title: { ...typography.displaySm, marginBottom: spacing.sm },
  message: { ...typography.bodyLg, marginBottom: spacing.md },
  actions: { flexDirection: "row", justifyContent: "flex-end", gap: spacing.sm, marginTop: spacing.sm },
  button: {
    minHeight: commonTokens.touchTarget.minimum,
    minWidth: commonTokens.touchTarget.minimum,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: { ...typography.titleLg },
});

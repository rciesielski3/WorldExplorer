import React from "react";
import { StyleSheet, View } from "react-native";

/**
 * A heading for screen readers only, on screens whose header shows just Back.
 * It draws nothing, but keeps a size so TalkBack can still focus it.
 */
export function ScreenReaderHeader({ label }: { label: string }) {
  return (
    <View
      accessible
      collapsable={false}
      accessibilityRole="header"
      accessibilityLabel={label}
      style={styles.header}
    />
  );
}

const styles = StyleSheet.create({
  header: {
    width: 1,
    height: 1,
  },
});

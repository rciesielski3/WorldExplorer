import React from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";

import { spacing } from "../../../theme/tokens";
import { Skeleton } from "./Skeleton";

export interface SkeletonListProps {
  rows?: number;
  rowHeight: number;
  testID?: string;
}

/**
 * A column of Skeleton rows announced once as "Loading..." (the rows
 * themselves are hidden from screen readers).
 */
export function SkeletonList({ rows = 5, rowHeight, testID = "skeleton-list" }: SkeletonListProps) {
  const { t } = useTranslation();
  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={t("loading")}
      accessibilityLiveRegion="polite"
      style={{ gap: spacing.sm }}
    >
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} height={rowHeight} />
      ))}
    </View>
  );
}

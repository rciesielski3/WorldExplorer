import React from "react";
import { View, Text, Image, ImageSourcePropType } from "react-native";
import { useTranslation } from "react-i18next";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import { useTheme } from "../../../context/ThemeContext";
import { commonTokens } from "../../../theme/tokens";
import type { Difficulty, QuestionType } from "../../../utils/quizDifficulty";
import { QUESTION_TYPE_UI } from "../../../utils/quizQuestionText";
import { Badge } from "./Badge";
import { Card } from "./Card";

interface QuestionCardProps {
  question: string;
  questionType: QuestionType;
  difficulty?: Difficulty;
  flagSource?: ImageSourcePropType;
}

const difficultyConfig = {
  easy: { variant: "success" as const, icon: "star-outline" },
  medium: { variant: "secondary" as const, icon: "star-half-full" },
  hard: { variant: "error" as const, icon: "star" },
};

export function QuestionCard({
  question,
  questionType,
  difficulty = "medium",
  flagSource,
}: QuestionCardProps) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const typeUi = QUESTION_TYPE_UI[questionType];

  return (
    <Card style={{ marginBottom: commonTokens.spacing.lg }}>
      <View style={{ gap: commonTokens.spacing.md }}>
        {/* Header with type icon and difficulty badge */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <View
            style={{ flexDirection: "row", alignItems: "center", gap: commonTokens.spacing.sm }}
          >
            <MaterialCommunityIcons name={typeUi.icon} size={20} color={theme.colors.primary} />
            <Text
              style={{
                color: theme.colors.textSubtle,
                fontSize: commonTokens.typography.bodySm.fontSize,
                fontFamily: commonTokens.typography.bodySm.fontFamily,
              }}
            >
              {t(typeUi.labelKey)}
            </Text>
          </View>
          <Badge
            label={t(`difficulty_${difficulty}`)}
            icon={difficultyConfig[difficulty].icon}
            variant={difficultyConfig[difficulty].variant}
          />
        </View>

        {/* Flag image if present */}
        {flagSource && (
          <Image
            source={flagSource}
            style={{
              width: "100%",
              height: 140,
              borderRadius: commonTokens.borderRadius.md,
              marginVertical: commonTokens.spacing.sm,
            }}
            resizeMode="cover"
          />
        )}

        {/* Question text */}
        <Text
          accessibilityRole="header"
          style={{
            color: theme.colors.text,
            fontSize: commonTokens.typography.titleMd.fontSize,
            fontFamily: commonTokens.typography.titleMd.fontFamily,
            fontWeight: "600",
            lineHeight: commonTokens.typography.titleMd.lineHeight,
            textAlign: "center",
          }}
        >
          {question}
        </Text>
      </View>
    </Card>
  );
}

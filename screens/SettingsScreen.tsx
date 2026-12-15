import React from "react";
import { View, ScrollView } from "react-native";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { TopBar } from "../src/components/Navigation/TopBar";
import { goBackOrHome } from "../src/components/ui/BackButton";
import { ScreenBackground } from "../src/components/ScreenBackground";
import { ContentContainer } from "../src/components/ContentContainer";
import { commonTokens } from "../theme/tokens";
import { PremiumCard } from "./settings/PremiumCard";
import { AppearanceSection } from "./settings/AppearanceSection";
import { QuizSection } from "./settings/QuizSection";
import { ExperienceSection } from "./settings/ExperienceSection";
import { AboutSection } from "./settings/AboutSection";
import { DangerZone } from "./settings/DangerZone";

interface SettingsScreenProps {
  navigation: {
    navigate: (screen: "QuizStats" | "Home") => void;
    goBack: () => void;
    canGoBack?: () => boolean;
  };
}
import { ScreenReaderHeader } from "../src/components/ui/ScreenReaderHeader";

/** Settings: composes the section components; each owns its own state and copy. */
export function SettingsScreen({ navigation }: SettingsScreenProps) {
  // Bumped after a data reset so sections that read storage on mount load their state again.
  const [resetCount, setResetCount] = React.useState(0);
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  return (
    <View style={{ flex: 1 }}>
      <ScreenBackground gradient="default" />
      <TopBar showBack onBackPress={() => goBackOrHome(navigation)} />
      <ScreenReaderHeader label={t("settings")} />

      <ContentContainer>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            paddingHorizontal: commonTokens.spacing.lg,
            paddingTop: commonTokens.spacing.md,
            paddingBottom: commonTokens.spacing.xxl + insets.bottom,
          }}
          showsVerticalScrollIndicator={false}
        >
          <PremiumCard />
          <AppearanceSection key={`appearance-${resetCount}`} />
          <QuizSection
            key={`quiz-${resetCount}`}
            onOpenQuizStats={() => navigation.navigate("QuizStats")}
          />
          <ExperienceSection />
          <AboutSection />
          <DangerZone onReset={() => setResetCount((count) => count + 1)} />
        </ScrollView>
      </ContentContainer>
    </View>
  );
}

export default SettingsScreen;

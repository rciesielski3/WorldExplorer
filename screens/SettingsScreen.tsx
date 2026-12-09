import React from "react";
import { View, ScrollView } from "react-native";
import { useTranslation } from "react-i18next";

import { TopBar } from "../src/components/Navigation/TopBar";
import { useNavBarInset } from "../hooks/useNavBarInset";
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
  navigation: { navigate: (screen: "QuizStats") => void };
}

/** Settings: composes the section components; each owns its own state and copy. */
export function SettingsScreen({ navigation }: SettingsScreenProps) {
  const { t } = useTranslation();
  const navBarInset = useNavBarInset();

  return (
    <View style={{ flex: 1 }}>
      <ScreenBackground gradient="default" />
      <TopBar title={t("settings")} />

      <ContentContainer>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            paddingHorizontal: commonTokens.spacing.lg,
            paddingTop: commonTokens.spacing.lg,
            paddingBottom: commonTokens.spacing.xxl + navBarInset,
          }}
          showsVerticalScrollIndicator={false}
        >
          <PremiumCard />
          <AppearanceSection />
          <QuizSection onOpenQuizStats={() => navigation.navigate("QuizStats")} />
          <ExperienceSection />
          <AboutSection />
          <DangerZone />
        </ScrollView>
      </ContentContainer>
    </View>
  );
}

export default SettingsScreen;

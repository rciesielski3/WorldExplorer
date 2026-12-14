import React, { useRef, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Modal,
  TextInput,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StackScreenProps } from "@react-navigation/stack";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import { useTranslation } from "react-i18next";

import { useTheme } from "../context/ThemeContext";
import { countries, getLocalizedCountryName, type Country } from "../utils/countries";
import { getStyles } from "../styles";
import { ComparisonTable } from "../src/components/ui/ComparisonTable";
import EmptyStateCard from "../src/components/ui/EmptyStateCard";
import { ConfirmDialog } from "../src/components/ui/ConfirmDialog";
import { ContentContainer } from "../src/components/ContentContainer";
import { ScreenReaderHeader } from "../src/components/ui/ScreenReaderHeader";
import { ScreenBackground } from "../src/components/ScreenBackground";
import { TopBar } from "../src/components/Navigation/TopBar";
import { goBackOrHome } from "../src/components/ui/BackButton";
import { triggerMediumHaptic } from "../utils/haptics";
import { commonTokens } from "../theme/tokens";
import type { RootStackParamList } from "../types/navigation";

type ComparisonScreenProps = StackScreenProps<RootStackParamList, "Comparison">;

// Two fit side by side on a 320dp screen without horizontal scrolling.
const MAX_COMPARISON_COUNTRIES = 2;

export const ComparisonScreen: React.FC<ComparisonScreenProps> = ({ route, navigation }) => {
  const [selectedCountries, setSelectedCountries] = useState<Country[]>(
    (route.params?.initialCountries || []).slice(0, MAX_COMPARISON_COUNTRIES),
  );
  const [showPicker, setShowPicker] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  // ConfirmDialog has no double-tap guard and state updates are async, so a ref
  // set synchronously keeps a second tap on Clear from confirming twice.
  const clearing = useRef(false);
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const { colors } = theme;
  const styles = getStyles(theme);

  const canAddMore = selectedCountries.length < MAX_COMPARISON_COUNTRIES;

  const availableCountries = React.useMemo(() => {
    const selectedCodes = new Set(selectedCountries.map((s) => s.code));
    const query = searchQuery.toLowerCase();
    return countries.filter(
      (c) =>
        !selectedCodes.has(c.code) &&
        getLocalizedCountryName(c, i18n.language).toLowerCase().includes(query),
    );
  }, [selectedCountries, searchQuery, i18n.language]);

  const handleSelectCountry = (country: Country) => {
    if (canAddMore) {
      setSelectedCountries([...selectedCountries, country]);
      setSearchQuery("");
      setShowPicker(false);
    }
  };

  const handleClearPress = () => {
    clearing.current = false;
    setConfirmClear(true);
  };

  const handleConfirmClear = () => {
    if (clearing.current) return;
    clearing.current = true;
    setConfirmClear(false);
    void triggerMediumHaptic();
    setSelectedCountries([]);
  };

  const handleRemoveCountry = (code: string) => {
    setSelectedCountries(selectedCountries.filter((c) => c.code !== code));
  };

  return (
    <View style={localStyles.root}>
      <ScreenBackground gradient="explore" />
      <TopBar showBack onBackPress={() => goBackOrHome(navigation)} />
      {/* The top bar already covers the top inset. */}
      <SafeAreaView style={localStyles.safeArea} edges={["left", "right", "bottom"]}>
        <ContentContainer>
          <ScrollView contentContainerStyle={localStyles.scrollContent}>
            <ScreenReaderHeader label={t("compareCountries")} />
            {selectedCountries.length === 0 && (
              <View style={localStyles.emptyContainer}>
                <EmptyStateCard
                  icon="scale-balance"
                  title={t("comparisonEmptyTitle")}
                  subtitle={t("comparisonEmptyHint")}
                />
              </View>
            )}

            {/* Selected countries chips */}
            <View style={localStyles.selectedContainer}>
              {selectedCountries.map((country) => (
                <View
                  key={country.code}
                  style={[localStyles.chip, { backgroundColor: colors.primaryFill }]}
                >
                  <Text style={[localStyles.chipText, { color: colors.onFill }]}>
                    {getLocalizedCountryName(country, i18n.language)}
                  </Text>
                  <TouchableOpacity
                    onPress={() => handleRemoveCountry(country.code)}
                    style={localStyles.chipRemove}
                    testID={`remove-country-${country.code}`}
                    accessibilityRole="button"
                    accessibilityLabel={t("a11yRemoveComparisonCountry", {
                      name: getLocalizedCountryName(country, i18n.language),
                    })}
                  >
                    <MaterialCommunityIcons name="close" size={16} color={colors.onFill} />
                  </TouchableOpacity>
                </View>
              ))}
            </View>

            {/* Add more / clear all */}
            <View style={localStyles.actions}>
              {canAddMore && (
                <TouchableOpacity
                  style={[localStyles.addButton, { backgroundColor: colors.primaryFill }]}
                  onPress={() => setShowPicker(true)}
                  testID="add-country-btn"
                  accessibilityRole="button"
                  accessibilityLabel={t("addCountry")}
                >
                  <MaterialCommunityIcons name="plus" size={20} color={colors.onFill} />
                  <Text style={[localStyles.addButtonText, { color: colors.onFill }]}>
                    {t("addCountry")}
                  </Text>
                </TouchableOpacity>
              )}
              {selectedCountries.length > 0 && (
                <TouchableOpacity
                  style={[localStyles.addButton, { backgroundColor: colors.errorFill }]}
                  onPress={handleClearPress}
                  testID="clear-comparison-btn"
                  accessibilityRole="button"
                  accessibilityLabel={t("clearComparison")}
                >
                  <MaterialCommunityIcons name="delete-outline" size={20} color={colors.onFill} />
                  <Text style={[localStyles.addButtonText, { color: colors.onFill }]}>
                    {t("clearComparison")}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* One country is not a comparison yet: say what to do next. */}
            {selectedCountries.length === 1 && (
              <View style={localStyles.emptyContainer}>
                <EmptyStateCard
                  icon="scale-balance"
                  title={t("comparisonAddOneTitle")}
                  subtitle={t("comparisonAddOneHint")}
                />
              </View>
            )}

            {/* Comparison table */}
            {selectedCountries.length >= 2 && (
              <View style={localStyles.tableContainer}>
                <ComparisonTable countries={selectedCountries} />
              </View>
            )}
          </ScrollView>

          {/* Country picker modal */}
          <Modal
            visible={showPicker}
            transparent
            statusBarTranslucent
            animationType="slide"
            onRequestClose={() => setShowPicker(false)}
          >
            <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
              <View style={[localStyles.pickerHeader, { borderBottomColor: colors.border }]}>
                <TouchableOpacity
                  onPress={() => setShowPicker(false)}
                  testID="picker-close-btn"
                  accessibilityRole="button"
                  accessibilityLabel={t("back")}
                  style={localStyles.pickerClose}
                >
                  <MaterialCommunityIcons name="close" size={24} color={colors.text} />
                </TouchableOpacity>
                <Text style={[localStyles.pickerTitle, { color: colors.text }]}>
                  {t("selectCountry")}
                </Text>
                <View style={localStyles.pickerClose} />
              </View>

              <TextInput
                style={[
                  localStyles.pickerSearch,
                  { borderColor: colors.border, color: colors.text },
                ]}
                placeholder={t("searchCountries")}
                accessibilityLabel={t("a11ySearchCountries")}
                placeholderTextColor={colors.textTertiary}
                value={searchQuery}
                onChangeText={setSearchQuery}
                testID="picker-search"
              />

              <FlatList
                data={availableCountries}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={[localStyles.pickerItem, { borderBottomColor: colors.border }]}
                    onPress={() => handleSelectCountry(item)}
                    accessibilityRole="button"
                    accessibilityLabel={t("a11ySelectCountry", {
                      name: getLocalizedCountryName(item, i18n.language),
                    })}
                    testID={`picker-item-${item.code}`}
                  >
                    <Text style={{ color: colors.text }}>
                      {getLocalizedCountryName(item, i18n.language)}
                    </Text>
                  </TouchableOpacity>
                )}
                keyExtractor={(item) => item.code}
                keyboardShouldPersistTaps="handled"
                ListEmptyComponent={
                  <EmptyStateCard
                    icon="map-search-outline"
                    title={t("exploreEmptyState")}
                    subtitle={t("pickerEmptyHint")}
                  />
                }
              />
            </SafeAreaView>
          </Modal>

          <ConfirmDialog
            visible={confirmClear}
            title={t("clearComparisonTitle")}
            message={t("clearComparisonMessage")}
            confirmLabel={t("clearComparisonConfirm")}
            cancelLabel={t("cancel")}
            destructive
            onConfirm={handleConfirmClear}
            onCancel={() => setConfirmClear(false)}
          />
        </ContentContainer>
      </SafeAreaView>
    </View>
  );
};

const localStyles = StyleSheet.create({
  root: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  emptyContainer: {
    padding: commonTokens.spacing.md,
  },
  chipRemove: {
    minWidth: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: commonTokens.spacing.sm,
    marginHorizontal: commonTokens.spacing.md,
    marginBottom: commonTokens.spacing.md,
  },
  pickerClose: {
    minWidth: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  selectedContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    padding: commonTokens.spacing.md,
    gap: commonTokens.spacing.sm,
  },
  chip: {
    borderRadius: commonTokens.borderRadius.full,
    // The 48dp remove target supplies the right and vertical padding.
    paddingLeft: commonTokens.spacing.md,
    flexDirection: "row",
    alignItems: "center",
  },
  chipText: {
    ...commonTokens.typography.buttonSmall,
    flexShrink: 1,
  },
  addButton: {
    flexGrow: 1,
    paddingHorizontal: commonTokens.spacing.md,
    borderRadius: commonTokens.borderRadius.md,
    paddingVertical: commonTokens.spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: commonTokens.spacing.sm,
    minHeight: 48,
  },
  addButtonText: {
    ...commonTokens.typography.button,
    textAlign: "center",
    flexShrink: 1,
  },
  scrollContent: {
    paddingBottom: commonTokens.spacing.lg,
  },
  tableContainer: {
    padding: commonTokens.spacing.md,
  },
  pickerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: commonTokens.spacing.md,
    paddingVertical: commonTokens.spacing.md,
    borderBottomWidth: 1,
  },
  pickerTitle: {
    fontSize: 16,
    fontWeight: "600",
  },
  pickerSearch: {
    marginHorizontal: commonTokens.spacing.md,
    marginVertical: commonTokens.spacing.md,
    paddingHorizontal: commonTokens.spacing.md,
    paddingVertical: commonTokens.spacing.sm,
    borderWidth: 1,
    borderRadius: commonTokens.borderRadius.sm,
  },
  pickerItem: {
    paddingHorizontal: commonTokens.spacing.md,
    paddingVertical: commonTokens.spacing.md,
    borderBottomWidth: 1,
    minHeight: 48,
    justifyContent: "center",
  },
});

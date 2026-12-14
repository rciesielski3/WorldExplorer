import React, { useEffect, useState } from "react";
import { View, TextInput, TouchableOpacity, StyleSheet, ViewStyle } from "react-native";
import { useTranslation } from "react-i18next";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import { useTheme } from "../../../context/ThemeContext";
import { commonTokens } from "../../../theme/tokens";

interface SearchBarProps {
  onSearch: (query: string) => void;
  placeholder?: string;
  style?: ViewStyle;
  /** Text to start with, so a remounted input shows the query still applied. */
  initialValue?: string;
  /**
   * Optional controlled text. When it changes the input follows it, so a parent
   * can reset the field (e.g. "clear filters") without remounting it.
   */
  value?: string;
  /** Solid outlined box, for a field that sits directly on the screen backdrop. */
  filled?: boolean;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  onSearch,
  placeholder = "Search countries...",
  style,
  initialValue = "",
  value,
  filled = false,
}) => {
  const [query, setQuery] = useState(value ?? initialValue);
  const [focused, setFocused] = useState(false);
  const { theme } = useTheme();
  const { t } = useTranslation();
  const { colors } = theme;

  useEffect(() => {
    if (value !== undefined) setQuery(value);
  }, [value]);

  const handleClear = () => {
    setQuery("");
    onSearch("");
  };

  return (
    <View
      testID="search-container"
      style={[
        styles.container,
        style,
        {
          borderWidth: commonTokens.focusRingWidth,
          borderColor: focused ? colors.primary : filled ? colors.borderStrong : "transparent",
        },
        filled && { backgroundColor: colors.surface },
      ]}
    >
      <MaterialCommunityIcons name="magnify" size={20} color={colors.text} style={styles.icon} />
      <TextInput
        style={[
          styles.input,
          { color: colors.text, backgroundColor: filled ? "transparent" : colors.surfaceVariant },
        ]}
        placeholder={placeholder}
        accessibilityLabel={placeholder}
        placeholderTextColor={colors.textSubtle}
        value={query}
        onChangeText={(text) => {
          setQuery(text);
          onSearch(text);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        testID="search-input"
      />
      {query.length > 0 && (
        <TouchableOpacity
          onPress={handleClear}
          accessibilityRole="button"
          accessibilityLabel={t("a11yClearSearch")}
          testID="clear-btn"
          style={styles.clearButton}
        >
          <MaterialCommunityIcons name="close-circle" size={20} color={colors.text} />
        </TouchableOpacity>
      )}
    </View>
  );
};

/**
 * The search field of a list screen (Explore, Favorites): the filled box with
 * one shared spacing. The screen adds only its own horizontal inset.
 */
export const ScreenSearchBar: React.FC<Omit<SearchBarProps, "filled">> = ({ style, ...props }) => (
  <SearchBar {...props} filled style={{ ...styles.screen, ...style }} />
);

const styles = StyleSheet.create({
  screen: {
    marginTop: commonTokens.spacing.xs,
    marginBottom: commonTokens.spacing.sm,
  },
  container: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: commonTokens.spacing.md,
    paddingVertical: commonTokens.spacing.sm,
    borderRadius: 8,
  },
  icon: {
    marginRight: commonTokens.spacing.sm,
  },
  input: {
    flex: 1,
    paddingHorizontal: commonTokens.spacing.sm,
    paddingVertical: commonTokens.spacing.xs,
    borderRadius: 6,
    fontSize: 14,
  },
  clearButton: {
    minWidth: commonTokens.touchTarget.minimum,
    minHeight: commonTokens.touchTarget.minimum,
    alignItems: "center",
    justifyContent: "center",
  },
});

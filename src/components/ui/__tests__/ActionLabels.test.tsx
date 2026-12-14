import React from "react";
import { StyleSheet, TextStyle, ViewStyle } from "react-native";
import { Button } from "../Button";
import { BackButton } from "../BackButton";
import { ConfirmDialog } from "../ConfirmDialog";
import { DailyChallengeCard } from "../DailyChallengeCard";
import EmptyStateCard from "../EmptyStateCard";
import ErrorCard from "../ErrorCard";
import { HeroDailyCountry } from "../HeroDailyCountry";
import { SegmentedControl } from "../SegmentedControl";
import { commonTokens, lightTheme } from "../../../../theme/tokens";
import { getStyles } from "../../../../styles";
import { getCountryByCode } from "../../../../utils/countries";
import { renderWithTheme } from "./renderWithTheme";
import "../../../../i18n";

const japan = getCountryByCode("JP")!;
const { button, buttonSmall } = commonTokens.typography;

type Token = { fontSize: number; fontFamily: string };
const expectLabel = (node: { props: { style?: unknown } }, token: Token) => {
  const style = StyleSheet.flatten(node.props.style as TextStyle);
  expect([style.fontSize, style.fontFamily]).toEqual([token.fontSize, token.fontFamily]);
  // The family already is semibold; a weight on top makes Android embolden it again.
  expect(style.fontWeight).toBeUndefined();
};

describe("action label tokens", () => {
  it("are 16sp and 14sp semibold", () => {
    expect([button.fontSize, button.fontFamily]).toEqual([16, "Inter-SemiBold"]);
    expect([buttonSmall.fontSize, buttonSmall.fontFamily]).toEqual([14, "Inter-SemiBold"]);
  });

  it("are used by the shared stylesheet, with nothing actionable under 14sp", () => {
    const styles = getStyles(lightTheme as never);
    expect(styles.buttonText.fontSize).toBe(button.fontSize);
    expect(styles.buttonText.fontFamily).toBe(button.fontFamily);
    for (const style of [styles.countryTabText, styles.regionFilterChipText]) {
      expect(style.fontSize).toBeGreaterThanOrEqual(buttonSmall.fontSize);
    }
  });
});

describe("Button label", () => {
  it.each(["filled", "outlined", "text"] as const)(
    "%s uses the button token and can grow with the font scale",
    async (variant) => {
      const screen = await renderWithTheme(
        <Button label="Play Again" variant={variant} onPress={jest.fn()} />,
      );
      const label = screen.getByText("Play Again");
      expectLabel(label, button);

      let surface = label.parent;
      let style: ViewStyle = {};
      while (surface && style.minHeight === undefined && style.height === undefined) {
        style = (StyleSheet.flatten(surface.props.style as ViewStyle) ?? {}) as ViewStyle;
        surface = surface.parent;
      }
      expect(style.minHeight).toBe(commonTokens.touchTarget.minimum);
      expect(style.height).toBeUndefined();
    },
  );
});

describe("other actions", () => {
  it("dialog buttons", async () => {
    const screen = await renderWithTheme(
      <ConfirmDialog
        visible
        title="Reset"
        confirmLabel="Reset now"
        cancelLabel="Cancel"
        onConfirm={jest.fn()}
        onCancel={jest.fn()}
      />,
    );
    expectLabel(screen.getByText("Reset now"), button);
    expectLabel(screen.getByText("Cancel"), button);
  });

  it("error card buttons", async () => {
    const screen = await renderWithTheme(
      <ErrorCard
        error={{ type: "NETWORK", message: "Offline", retryable: true } as never}
        onRetry={jest.fn()}
        onDismiss={jest.fn()}
        showDismissButton
      />,
    );
    expectLabel(screen.getByText("Retry"), button);
    expectLabel(screen.getByText("Dismiss"), button);
  });

  it("empty state call to action", async () => {
    const screen = await renderWithTheme(
      <EmptyStateCard icon="heart" title="Empty" actionLabel="Explore" onAction={jest.fn()} />,
    );
    expectLabel(screen.getByText("Explore"), button);
  });

  it("hero and daily challenge calls to action", async () => {
    const screen = await renderWithTheme(
      <>
        <HeroDailyCountry country={japan} onPress={jest.fn()} />
        <DailyChallengeCard country={japan} onPress={jest.fn()} />
      </>,
    );
    expectLabel(screen.getByText("View country"), button);
    expectLabel(screen.getByText("Learn & Quiz"), button);
  });

  it("back button", async () => {
    const screen = await renderWithTheme(<BackButton onPress={jest.fn()} />);
    expectLabel(screen.getByText("Back"), button);
  });

  it("segments use the small token on one line that shrinks to fit", async () => {
    const labels = ["System", "Systemowy", "Système"];
    const screen = await renderWithTheme(
      <SegmentedControl<string>
        options={labels.map((label) => ({ key: label, label }))}
        value="System"
        onChange={jest.fn()}
        accessibilityLabel="Theme"
      />,
    );
    for (const text of labels) {
      const label = screen.getByText(text);
      expectLabel(label, buttonSmall);
      expect(label.props.numberOfLines).toBe(1);
      expect(label.props.adjustsFontSizeToFit).toBe(true);
      expect(label.props.minimumFontScale).toBe(0.5);
      // Without a bounded width there is nothing to fit to.
      expect(StyleSheet.flatten(label.props.style).alignSelf).toBe("stretch");
    }
  });
});

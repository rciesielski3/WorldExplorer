import React from "react";
import { render } from "@testing-library/react-native";
import { StyleSheet, useWindowDimensions } from "react-native";
import AdBanner, { getAdWidthBucket, resetAdBannerWarningForTests } from "../AdBanner";
import { logger } from "../../../utils/logger";
import { commonTokens } from "../../../theme/tokens";

const mockMount = jest.fn();
const mockUsePremium = jest.fn();
const mockUnitId = jest.fn<string | undefined, []>();
const mockLastUnitId = jest.fn();
const mockUseAdsConsent = jest.fn();

jest.mock("../../../utils/adConfig", () => ({
  get ADMOB_BANNER_ID() {
    return mockUnitId();
  },
}));

jest.mock("../../../utils/logger", () => ({
  logger: { warn: jest.fn(), error: jest.fn(), info: jest.fn() },
}));

jest.mock("../../../context/AdsConsentContext", () => ({
  useAdsConsent: () => mockUseAdsConsent(),
}));

jest.mock("../../../context/PremiumContext", () => ({
  usePremium: () => mockUsePremium(),
}));

jest.mock("react-native-google-mobile-ads", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  const BannerAd = ({ unitId }: { unitId: string }) => {
    mockLastUnitId(unitId);
    React.useEffect(() => {
      mockMount();
    }, []);
    return <View testID="banner-ad" />;
  };
  return {
    BannerAd,
    BannerAdSize: { ANCHORED_ADAPTIVE_BANNER: "ANCHORED_ADAPTIVE_BANNER" },
    TestIds: { BANNER: "test-banner" },
  };
});

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.fn(),
}));

const mockUseWindowDimensions = useWindowDimensions as jest.Mock;
const setWidth = (width: number) =>
  mockUseWindowDimensions.mockReturnValue({ width, height: 800, scale: 2, fontScale: 1 });

describe("AdBanner", () => {
  const originalDev = (global as { __DEV__?: boolean }).__DEV__;
  const setDev = (v: boolean) => {
    (global as { __DEV__?: boolean }).__DEV__ = v;
  };

  afterAll(() => setDev(originalDev as boolean));

  beforeEach(() => {
    mockMount.mockClear();
    mockLastUnitId.mockClear();
    (logger.warn as jest.Mock).mockClear();
    resetAdBannerWarningForTests();
    setDev(false);
    mockUnitId.mockReturnValue("ca-app-pub-0000000000000000/0000000000");
    mockUsePremium.mockReturnValue({ isPremium: false, isLoading: false });
    mockUseAdsConsent.mockReturnValue({ canRequestAds: true });
  });

  it("renders nothing and does not request ads until canRequestAds", () => {
    setWidth(400);
    mockUseAdsConsent.mockReturnValue({ canRequestAds: false });
    const { toJSON, queryByTestId } = render(<AdBanner />);
    expect(queryByTestId("banner-ad")).toBeNull();
    expect(toJSON()).toBeNull();
    expect(mockMount).not.toHaveBeenCalled();
  });

  it("requests the ad once on mount", () => {
    setWidth(400);
    render(<AdBanner />);
    expect(mockMount).toHaveBeenCalledTimes(1);
  });

  it("does not remount when the width changes by a few px", () => {
    setWidth(400);
    const { rerender } = render(<AdBanner />);
    for (const w of [401, 403, 397, 410]) {
      setWidth(w);
      rerender(<AdBanner />);
    }
    expect(mockMount).toHaveBeenCalledTimes(1);
  });

  it("re-requests once on a real size change such as rotation", () => {
    setWidth(400);
    const { rerender } = render(<AdBanner />);
    setWidth(700);
    rerender(<AdBanner />);
    expect(mockMount).toHaveBeenCalledTimes(2);
  });

  it("caps the bucket at the content max width", () => {
    expect(getAdWidthBucket(2000)).toBe(getAdWidthBucket(commonTokens.layout.maxContentWidth));
  });

  it("renders the banner for a non-premium user", () => {
    setWidth(400);
    const { queryByTestId } = render(<AdBanner />);
    expect(queryByTestId("banner-ad")).toBeTruthy();
  });

  it("defaults to the nav bar ad spacer and allows an explicit override", () => {
    setWidth(400);
    const spacing = (el: React.ReactElement) => {
      const root = render(el).toJSON() as { props: { style: unknown } };
      return (StyleSheet.flatten(root.props.style as never) as { marginBottom?: number })
        .marginBottom;
    };
    expect(spacing(<AdBanner />)).toBe(commonTokens.navBar.adSpacer);
    expect(spacing(<AdBanner bottomSpacing={0} />)).toBe(0);
  });

  it("keeps the requested clearance below the banner (nav bar spacer)", () => {
    setWidth(400);
    const { toJSON } = render(<AdBanner bottomSpacing={commonTokens.navBar.adSpacer} />);
    const root = toJSON() as { props: { style: unknown } };
    const flat = StyleSheet.flatten(root.props.style as never) as { marginBottom?: number };
    expect(commonTokens.navBar.adSpacer).toBeGreaterThanOrEqual(16);
    expect(flat.marginBottom).toBe(commonTokens.navBar.adSpacer);
  });

  it("renders nothing for a premium user", () => {
    setWidth(400);
    mockUsePremium.mockReturnValue({ isPremium: true, isLoading: false });
    const { toJSON, queryByTestId } = render(<AdBanner />);
    expect(queryByTestId("banner-ad")).toBeNull();
    expect(toJSON()).toBeNull();
    expect(mockMount).not.toHaveBeenCalled();
  });

  it("renders nothing while premium state is loading", () => {
    setWidth(400);
    mockUsePremium.mockReturnValue({ isPremium: false, isLoading: true });
    const { toJSON, queryByTestId } = render(<AdBanner />);
    expect(queryByTestId("banner-ad")).toBeNull();
    expect(toJSON()).toBeNull();
    expect(mockMount).not.toHaveBeenCalled();
  });

  it("uses the configured unit id for a free user", () => {
    setWidth(400);
    const { queryByTestId } = render(<AdBanner />);
    expect(queryByTestId("banner-ad")).toBeTruthy();
    expect(mockLastUnitId).toHaveBeenCalledWith("ca-app-pub-0000000000000000/0000000000");
  });

  it("release build without a configured id renders nothing and never a test ad", () => {
    setWidth(400);
    mockUnitId.mockReturnValue(undefined);
    const { toJSON } = render(<AdBanner />);
    expect(toJSON()).toBeNull();
    expect(mockMount).not.toHaveBeenCalled();
    expect(mockLastUnitId).not.toHaveBeenCalledWith("test-banner");
  });

  it("treats an empty id as missing in release", () => {
    setWidth(400);
    mockUnitId.mockReturnValue("");
    expect(render(<AdBanner />).toJSON()).toBeNull();
  });

  it("warns once, not on every render, when the id is missing in release", () => {
    setWidth(400);
    mockUnitId.mockReturnValue(undefined);
    const { rerender } = render(<AdBanner />);
    rerender(<AdBanner />);
    rerender(<AdBanner />);
    expect(logger.warn).toHaveBeenCalledTimes(1);
    const [, ctx] = (logger.warn as jest.Mock).mock.calls[0];
    expect(JSON.stringify(ctx)).not.toContain("ca-app-pub");
  });

  it("does not warn when the id is configured", () => {
    setWidth(400);
    render(<AdBanner />);
    expect(logger.warn).not.toHaveBeenCalled();
  });

  it("dev build without an id falls back to the Google test id", () => {
    setWidth(400);
    setDev(true);
    mockUnitId.mockReturnValue(undefined);
    const { queryByTestId } = render(<AdBanner />);
    expect(queryByTestId("banner-ad")).toBeTruthy();
    expect(mockLastUnitId).toHaveBeenCalledWith("test-banner");
    expect(logger.warn).not.toHaveBeenCalled();
  });

  it("premium user gets nothing even when the id is missing", () => {
    setWidth(400);
    mockUnitId.mockReturnValue(undefined);
    mockUsePremium.mockReturnValue({ isPremium: true, isLoading: false });
    expect(render(<AdBanner />).toJSON()).toBeNull();
    expect(logger.warn).not.toHaveBeenCalled();
  });
});

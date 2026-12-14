import React from "react";
import { act, render } from "@testing-library/react-native";
import { StyleSheet, useWindowDimensions } from "react-native";
import AdBanner, { getAdWidthBucket, resetAdBannerWarningForTests } from "../AdBanner";
import { logger } from "../../../utils/logger";
import { commonTokens, fixedColors } from "../../../theme/tokens";

const mockMount = jest.fn();
const mockUsePremium = jest.fn();
const mockUnitId = jest.fn<string | undefined, []>();
const mockLastUnitId = jest.fn();
const mockUseAdsConsent = jest.fn();
const mockAdEvents: { onAdLoaded?: () => void; onAdFailedToLoad?: (error: Error) => void } = {};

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
  const BannerAd = ({
    unitId,
    onAdLoaded,
    onAdFailedToLoad,
  }: {
    unitId: string;
    onAdLoaded?: () => void;
    onAdFailedToLoad?: (error: Error) => void;
  }) => {
    mockLastUnitId(unitId);
    mockAdEvents.onAdLoaded = onAdLoaded;
    mockAdEvents.onAdFailedToLoad = onAdFailedToLoad;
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

const loadAd = () => act(() => mockAdEvents.onAdLoaded?.());

const noFill = Object.assign(new Error("[googleMobileAds/error-code-no-fill] No ad inventory."), {
  code: "googleMobileAds/error-code-no-fill",
});
const failAd = () => act(() => mockAdEvents.onAdFailedToLoad?.(noFill));

const wrapperStyle = (toJSON: () => unknown) => {
  const root = toJSON() as { props: { style: unknown } };
  return StyleSheet.flatten(root.props.style as never) as Record<string, unknown>;
};

/** The space a loaded banner takes; identical while pending so nothing shifts. */
const slotGeometry = {
  minHeight: 64,
  paddingVertical: 4,
  marginBottom: commonTokens.navBar.adSpacer,
};

const expectPending = (style: Record<string, unknown>) => {
  expect(style).toMatchObject(slotGeometry);
  expect(style.backgroundColor).toBeUndefined();
  expect(style.height).toBeUndefined();
};

const expectShown = (style: Record<string, unknown>) => {
  expect(style).toMatchObject({
    ...slotGeometry,
    backgroundColor: fixedColors.adBannerBackground,
  });
  expect(style.height).toBeUndefined();
};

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
      const { toJSON } = render(el);
      loadAd();
      return wrapperStyle(toJSON).marginBottom;
    };
    expect(spacing(<AdBanner />)).toBe(commonTokens.navBar.adSpacer);
    expect(spacing(<AdBanner bottomSpacing={0} />)).toBe(0);
  });

  it("keeps the requested clearance below the banner (nav bar spacer)", () => {
    setWidth(400);
    const { toJSON } = render(<AdBanner bottomSpacing={commonTokens.navBar.adSpacer} />);
    loadAd();
    expect(commonTokens.navBar.adSpacer).toBeGreaterThanOrEqual(16);
    expect(wrapperStyle(toJSON).marginBottom).toBe(commonTokens.navBar.adSpacer);
  });

  it("reserves the banner space with no background while the request is pending", () => {
    setWidth(400);
    const { toJSON, queryByTestId } = render(<AdBanner />);
    expectPending(wrapperStyle(toJSON));
    expect(queryByTestId("banner-ad")).toBeTruthy();
  });

  it("only adds the background on load, so nothing shifts", () => {
    setWidth(400);
    const { toJSON } = render(<AdBanner />);
    const pending = wrapperStyle(toJSON);
    loadAd();
    expect(wrapperStyle(toJSON)).toEqual({
      ...pending,
      backgroundColor: fixedColors.adBannerBackground,
    });
  });

  it("shows the styled container once the ad loads, without remounting it", () => {
    setWidth(400);
    const { toJSON } = render(<AdBanner />);
    loadAd();
    expectShown(wrapperStyle(toJSON));
    expect(mockMount).toHaveBeenCalledTimes(1);
  });

  it("removes the banner when the first request fails and logs the code and message", () => {
    setWidth(400);
    const { toJSON, queryByTestId } = render(<AdBanner />);
    failAd();
    expect(queryByTestId("banner-ad")).toBeNull();
    expect(toJSON()).toBeNull();
    expect(logger.warn).toHaveBeenCalledTimes(1);
    expect(logger.warn).toHaveBeenCalledWith("Banner ad failed to load", {
      context: "AdBanner",
      timestamp: expect.any(String),
      metadata: { code: noFill.code, message: noFill.message },
    });
  });

  it("does not request again after a failure while the width bucket is unchanged", () => {
    setWidth(400);
    const { toJSON, rerender } = render(<AdBanner />);
    failAd();
    setWidth(410);
    rerender(<AdBanner />);
    expect(toJSON()).toBeNull();
    expect(mockMount).toHaveBeenCalledTimes(1);
  });

  it("makes a fresh request on the next mount after a failure", () => {
    setWidth(400);
    const first = render(<AdBanner />);
    failAd();
    first.unmount();
    const { toJSON } = render(<AdBanner />);
    expectPending(wrapperStyle(toJSON));
    expect(mockMount).toHaveBeenCalledTimes(2);
  });

  it("keeps the wrapper out of Android view flattening while pending and loaded", () => {
    setWidth(400);
    const { toJSON } = render(<AdBanner />);
    const collapsable = () => (toJSON() as { props: { collapsable?: boolean } }).props.collapsable;
    expect(collapsable()).toBe(false);
    loadAd();
    expect(collapsable()).toBe(false);
  });

  it("keeps a displayed ad visible when a refresh fails, and logs it", () => {
    setWidth(400);
    const { toJSON, queryByTestId } = render(<AdBanner />);
    loadAd();
    failAd();
    expectShown(wrapperStyle(toJSON));
    expect(queryByTestId("banner-ad")).toBeTruthy();
    expect(mockMount).toHaveBeenCalledTimes(1);
    expect(logger.warn).toHaveBeenCalledTimes(1);
  });

  it("returns to pending when a new width bucket re-requests after a load", () => {
    setWidth(400);
    const { toJSON, rerender } = render(<AdBanner />);
    loadAd();
    setWidth(700);
    rerender(<AdBanner />);
    expectPending(wrapperStyle(toJSON));
  });

  it("returns to pending when a new width bucket re-requests after a failure", () => {
    setWidth(400);
    const { toJSON, rerender } = render(<AdBanner />);
    failAd();
    setWidth(700);
    rerender(<AdBanner />);
    expectPending(wrapperStyle(toJSON));
    expect(mockMount).toHaveBeenCalledTimes(2);
  });

  it("removes a displayed ad as soon as the user becomes premium", () => {
    setWidth(400);
    const { toJSON, rerender } = render(<AdBanner />);
    loadAd();
    expectShown(wrapperStyle(toJSON));
    mockUsePremium.mockReturnValue({ isPremium: true, isLoading: false });
    rerender(<AdBanner />);
    expect(toJSON()).toBeNull();
  });

  it("removes a displayed ad when consent is withdrawn", () => {
    setWidth(400);
    const { toJSON, rerender } = render(<AdBanner />);
    loadAd();
    expectShown(wrapperStyle(toJSON));
    mockUseAdsConsent.mockReturnValue({ canRequestAds: false });
    rerender(<AdBanner />);
    expect(toJSON()).toBeNull();
  });

  it.each([
    ["a load", loadAd],
    ["a failed request", failAd],
  ])("starts a fresh pending request when consent returns after %s", (_, settle) => {
    setWidth(400);
    const { toJSON, rerender } = render(<AdBanner />);
    settle();
    mockUseAdsConsent.mockReturnValue({ canRequestAds: false });
    rerender(<AdBanner />);
    mockUseAdsConsent.mockReturnValue({ canRequestAds: true });
    rerender(<AdBanner />);
    expectPending(wrapperStyle(toJSON));
    expect(mockMount).toHaveBeenCalledTimes(2);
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

import React, { useState } from "react";
import { View, StyleSheet, useWindowDimensions } from "react-native";
import { BannerAd, BannerAdSize, TestIds } from "react-native-google-mobile-ads";
import { ADMOB_BANNER_ID } from "../../utils/adConfig";
import { logger } from "../../utils/logger";
import { commonTokens, fixedColors } from "../../theme/tokens";
import { usePremium } from "../../context/PremiumContext";
import { useAdsConsent } from "../../context/AdsConsentContext";

let missingIdWarned = false;

/** Test-only: allows asserting the warn-once behavior per test. */
export const resetAdBannerWarningForTests = () => {
  missingIdWarned = false;
};

/**
 * Release builds never show Google test ads: with no configured id they render
 * nothing (and warn once). Only __DEV__ falls back to the test id.
 */
const resolveAdUnitId = (): string | null => {
  if (ADMOB_BANNER_ID) return ADMOB_BANNER_ID;
  if (__DEV__) return TestIds.BANNER;
  if (!missingIdWarned) {
    missingIdWarned = true;
    logger.warn("ADMOB_BANNER_ID is not configured in this release build; ads are disabled", {
      context: "AdBanner",
      timestamp: new Date().toISOString(),
    });
  }
  return null;
};

// Width changes smaller than this (dp) do not re-request the ad, so freeform
// window resizing cannot trigger a reload on every pixel.
export const AD_WIDTH_BUCKET = 100;

export const getAdWidthBucket = (windowWidth: number) => {
  const capped = Math.min(windowWidth, commonTokens.layout.maxContentWidth);
  return Math.max(AD_WIDTH_BUCKET, Math.round(capped / AD_WIDTH_BUCKET) * AD_WIDTH_BUCKET);
};

type AdStatus = "pending" | "loaded" | "failed";

interface AdSlotProps {
  unitId: string;
  bottomSpacing: number;
}

/**
 * One ad request. While it is pending the slot already takes the loaded size,
 * without a background, so nothing shifts under the finger when the ad arrives
 * and the ad view counts as on screen. It collapses only if no ad ever loaded:
 * after a failed refresh Android keeps showing the previous creative.
 */
const AdSlot = ({ unitId, bottomSpacing }: AdSlotProps) => {
  const [status, setStatus] = useState<AdStatus>("pending");

  const logLoadFailure = (error: Error) => {
    logger.warn("Banner ad failed to load", {
      context: "AdBanner",
      timestamp: new Date().toISOString(),
      metadata: { code: "code" in error ? error.code : undefined, message: error.message },
    });
    setStatus((current) => (current === "loaded" ? current : "failed"));
  };

  return (
    <View
      collapsable={false}
      style={
        status === "failed"
          ? styles.collapsedContainer
          : [
              styles.container,
              status === "loaded" && styles.loadedContainer,
              { marginBottom: bottomSpacing },
            ]
      }
    >
      <BannerAd
        unitId={unitId}
        size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        requestOptions={{
          requestNonPersonalizedAdsOnly: true,
        }}
        onAdLoaded={() => setStatus("loaded")}
        onAdFailedToLoad={logLoadFailure}
      />
    </View>
  );
};

interface AdBannerProps {
  /** Clearance (dp) kept below the banner (default: the nav bar ad spacer). */
  bottomSpacing?: number;
}

const AdBanner = ({ bottomSpacing = commonTokens.navBar.adSpacer }: AdBannerProps) => {
  const { isPremium, isLoading } = usePremium();
  const { canRequestAds } = useAdsConsent();
  const { width } = useWindowDimensions();
  const widthBucket = getAdWidthBucket(width);

  // Premium users never see ads. Render nothing while premium state is still
  // resolving so they don't get a flash of banner on startup. No ad request
  // is made until UMP consent allows it.
  if (isPremium || isLoading || !canRequestAds) {
    return null;
  }

  const adUnitId = resolveAdUnitId();
  if (!adUnitId) {
    return null;
  }

  // Keyed so a new width bucket starts pending with a fresh request.
  return <AdSlot key={widthBucket} unitId={adUnitId} bottomSpacing={bottomSpacing} />;
};

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    minHeight: 64,
    justifyContent: "center",
    paddingVertical: 4,
    width: "100%",
  },
  loadedContainer: {
    backgroundColor: fixedColors.adBannerBackground,
  },
  collapsedContainer: {
    alignItems: "center",
    height: 0,
    overflow: "hidden",
    width: "100%",
  },
});

export default AdBanner;

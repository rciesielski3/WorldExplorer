import React, { ReactNode } from "react";
import mobileAds, {
  AdsConsent,
  AdsConsentPrivacyOptionsRequirementStatus,
} from "react-native-google-mobile-ads";
import type { AdsConsentInfo } from "react-native-google-mobile-ads";
import { usePremium } from "./PremiumContext";
import { logger } from "../utils/logger";

interface AdsConsentContextType {
  /** True only after UMP consent allows ad requests and the SDK is initialized. */
  canRequestAds: boolean;
  /** True when the user must be able to reopen the privacy options form. */
  privacyOptionsRequired: boolean;
  showPrivacyOptions: () => Promise<void>;
}

const AdsConsentContext = React.createContext<AdsConsentContextType>({
  canRequestAds: false,
  privacyOptionsRequired: false,
  showPrivacyOptions: async () => {},
});

const warn = (message: string, error: unknown) =>
  logger.warn(message, {
    context: "AdsConsent",
    timestamp: new Date().toISOString(),
    metadata: { error: error instanceof Error ? error.message : String(error) },
  });

/**
 * Gathers UMP consent and initializes the Mobile Ads SDK only when ads may be
 * requested. Premium users, and the period while premium state is loading,
 * never trigger consent or initialization. Must sit below PremiumProvider.
 */
export const AdsConsentProvider = ({ children }: { children: ReactNode }) => {
  const { isPremium, isLoading } = usePremium();
  const [canRequestAds, setCanRequestAds] = React.useState(false);
  const [privacyOptionsRequired, setPrivacyOptionsRequired] = React.useState(false);
  const startedRef = React.useRef(false);
  const mountedRef = React.useRef(true);

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const applyInfo = React.useCallback((info: AdsConsentInfo) => {
    if (!mountedRef.current) return;
    setCanRequestAds(Boolean(info.canRequestAds));
    setPrivacyOptionsRequired(
      info.privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED,
    );
  }, []);

  React.useEffect(() => {
    if (isLoading || isPremium || startedRef.current) return;
    startedRef.current = true;

    const run = async () => {
      let info: AdsConsentInfo;
      try {
        info = await AdsConsent.gatherConsent();
      } catch (error) {
        // Fail safe: no consent information means no ads.
        warn("Ads consent request failed", error);
        return;
      }
      if (!info.canRequestAds) {
        applyInfo(info);
        return;
      }
      try {
        await mobileAds().initialize();
      } catch (error) {
        // App continues without ads if initialization fails.
        warn("AdMob initialization failed", error);
        return;
      }
      applyInfo(info);
    };
    void run();
  }, [isLoading, isPremium, applyInfo]);

  const showPrivacyOptions = React.useCallback(async () => {
    try {
      applyInfo(await AdsConsent.showPrivacyOptionsForm());
    } catch (error) {
      warn("Privacy options form failed", error);
    }
  }, [applyInfo]);

  const value = React.useMemo(
    () => ({ canRequestAds, privacyOptionsRequired, showPrivacyOptions }),
    [canRequestAds, privacyOptionsRequired, showPrivacyOptions],
  );

  return <AdsConsentContext.Provider value={value}>{children}</AdsConsentContext.Provider>;
};

export const useAdsConsent = () => React.useContext(AdsConsentContext);

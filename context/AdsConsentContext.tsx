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
 * requested. Consent is not requested for premium users or while premium state
 * is loading. Caveat: PremiumContext stops reporting "loading" after its 8 s
 * customer-info timeout, so a premium user on a slow network can still be
 * shown consent before the late customer info arrives. Must sit below
 * PremiumProvider.
 */
export const AdsConsentProvider = ({ children }: { children: ReactNode }) => {
  const { isPremium, isLoading } = usePremium();
  const [canRequestAds, setCanRequestAds] = React.useState(false);
  const [privacyOptionsRequired, setPrivacyOptionsRequired] = React.useState(false);
  const startedRef = React.useRef(false);
  const initStartedRef = React.useRef(false);
  const mountedRef = React.useRef(true);

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  /** Idempotent: initializes the SDK at most once; ads are enabled only after it resolves. */
  const ensureInitialized = React.useCallback(async () => {
    if (initStartedRef.current) return;
    initStartedRef.current = true;
    try {
      await mobileAds().initialize();
    } catch (error) {
      // App continues without ads if initialization fails.
      warn("AdMob initialization failed", error);
      return;
    }
    if (mountedRef.current) setCanRequestAds(true);
  }, []);

  const applyInfo = React.useCallback(
    async (info: AdsConsentInfo) => {
      // Independent of init success so EEA users can always reach the privacy form.
      if (mountedRef.current) {
        setPrivacyOptionsRequired(
          info.privacyOptionsRequirementStatus ===
            AdsConsentPrivacyOptionsRequirementStatus.REQUIRED,
        );
      }
      if (info.canRequestAds) {
        await ensureInitialized();
      } else if (mountedRef.current) {
        setCanRequestAds(false);
      }
    },
    [ensureInitialized],
  );

  React.useEffect(() => {
    if (isLoading || isPremium || startedRef.current) return;
    startedRef.current = true;

    const run = async () => {
      let info: AdsConsentInfo;
      try {
        info = await AdsConsent.gatherConsent();
      } catch (error) {
        warn("Ads consent request failed", error);
        try {
          // Offline: fall back to previously stored consent state.
          info = await AdsConsent.getConsentInfo();
        } catch (fallbackError) {
          // Fail safe: no consent information means no ads.
          warn("Ads consent info unavailable", fallbackError);
          return;
        }
      }
      await applyInfo(info);
    };
    void run();
  }, [isLoading, isPremium, applyInfo]);

  const showPrivacyOptions = React.useCallback(async () => {
    try {
      await applyInfo(await AdsConsent.showPrivacyOptionsForm());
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

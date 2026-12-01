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
  const initPromiseRef = React.useRef<Promise<boolean> | null>(null);
  const infoSeqRef = React.useRef(0);
  const mountedRef = React.useRef(true);

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  /**
   * Shared init promise: resolves true once the SDK is initialized, false on failure.
   * A failure clears the ref so a later attempt can retry; success keeps it so
   * initialize() runs at most once per successful init.
   */
  const ensureInitialized = React.useCallback((): Promise<boolean> => {
    if (initPromiseRef.current) return initPromiseRef.current;
    const promise = (async () => {
      try {
        await mobileAds().initialize();
        return true;
      } catch (error) {
        // App continues without ads if initialization fails.
        warn("AdMob initialization failed", error);
        return false;
      }
    })();
    initPromiseRef.current = promise;
    // Reset after assignment (the IIFE may settle before the ref is set); the
    // identity guard avoids clearing a newer attempt.
    void promise.then((ok) => {
      if (!ok && initPromiseRef.current === promise) initPromiseRef.current = null;
    });
    return promise;
  }, []);

  /** The latest info wins: stale results from earlier, slower calls are ignored. */
  const applyInfo = React.useCallback(
    async (info: AdsConsentInfo) => {
      const seq = ++infoSeqRef.current;
      // Independent of init success so EEA users can always reach the privacy form.
      if (mountedRef.current) {
        setPrivacyOptionsRequired(
          info.privacyOptionsRequirementStatus ===
            AdsConsentPrivacyOptionsRequirementStatus.REQUIRED,
        );
      }
      const allowed = info.canRequestAds ? await ensureInitialized() : false;
      if (mountedRef.current && seq === infoSeqRef.current) setCanRequestAds(allowed);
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

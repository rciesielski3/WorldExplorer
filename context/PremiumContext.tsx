import React, { ReactNode } from "react";
import { Platform } from "react-native";
import Purchases, {
  LOG_LEVEL,
  PurchasesPackage,
  CustomerInfo,
  PurchasesOfferings,
  PurchasesError,
} from "react-native-purchases";
import i18n from "../i18n";
import { logger } from "../utils/logger";

const PREMIUM_ENABLED = process.env.EXPO_PUBLIC_PREMIUM_ENABLED === "true";
const PREMIUM_ENTITLEMENT_ID = process.env.EXPO_PUBLIC_REVENUECAT_ENTITLEMENT_ID || "premium";
const PREMIUM_PRODUCT_ID =
  process.env.EXPO_PUBLIC_REVENUECAT_PREMIUM_PRODUCT_ID || "worldexplorer_premium_lifetime";

// Max wait for the first customer info before the app stops treating premium
// state as "loading" (ads wait for it). A late response still applies. Note:
// once this elapses, a premium user may still be shown ads consent before the
// late customer info arrives.
export const CUSTOMER_INFO_TIMEOUT_MS = 8000;

const CUSTOMER_INFO_TIMED_OUT = Symbol("customerInfoTimedOut");

const REVENUECAT_API_KEYS: Record<string, string | undefined> = {
  android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY,
  ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY,
};

export type RestoreResult = "restored" | "nothing" | "failed";

interface PremiumContextType {
  isPremium: boolean;
  isConfigured: boolean;
  isEnabled: boolean;
  isLoading: boolean;
  isPurchasing: boolean;
  isRestoring: boolean;
  error: string | null;
  premiumPackage: PurchasesPackage | null;
  purchasePremium: () => Promise<boolean>;
  refreshCustomerInfo: () => Promise<void>;
  refreshOfferings?: () => Promise<void>;
  restorePurchases: () => Promise<RestoreResult>;
}

const PremiumContext = React.createContext<PremiumContextType>({
  isPremium: false,
  isConfigured: false,
  isEnabled: false,
  isLoading: false,
  isPurchasing: false,
  isRestoring: false,
  error: null,
  premiumPackage: null,
  purchasePremium: async () => false,
  refreshCustomerInfo: async () => {},
  restorePurchases: async () => "failed",
});

const hasPremiumEntitlement = (customerInfo: CustomerInfo): boolean =>
  Boolean(customerInfo?.entitlements?.active?.[PREMIUM_ENTITLEMENT_ID]);

const getPremiumPackage = (
  offerings: PurchasesOfferings | null | undefined,
): PurchasesPackage | null => {
  const currentOffering = offerings?.current;
  const availablePackages = currentOffering?.availablePackages || [];

  return (
    availablePackages.find(
      (offeringPackage: PurchasesPackage) =>
        offeringPackage?.product?.identifier === PREMIUM_PRODUCT_ID,
    ) ||
    currentOffering?.lifetime ||
    availablePackages[0] ||
    null
  );
};

const isPurchasesError = (error: unknown): error is PurchasesError =>
  typeof error === "object" && error !== null && "message" in error;

const getErrorMessage = (error: unknown, fallback: string): string =>
  isPurchasesError(error) && typeof error.message === "string" && error.message
    ? error.message
    : fallback;

const isUserCancelledError = (error: unknown): boolean =>
  isPurchasesError(error) && Boolean(error.userCancelled);

const getRevenueCatApiKey = (): string | undefined => {
  if (Platform.OS !== "android" && Platform.OS !== "ios") {
    return undefined;
  }

  return REVENUECAT_API_KEYS[Platform.OS];
};

interface PremiumProviderProps {
  children: ReactNode;
}

export const PremiumProvider: React.FC<PremiumProviderProps> = ({ children }) => {
  const [isPremium, setIsPremium] = React.useState(false);
  const [isConfigured, setIsConfigured] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(PREMIUM_ENABLED);
  const [isPurchasing, setIsPurchasing] = React.useState(false);
  const [isRestoring, setIsRestoring] = React.useState(false);
  const [premiumPackage, setPremiumPackage] = React.useState<PurchasesPackage | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const applyCustomerInfo = React.useCallback((customerInfo: CustomerInfo) => {
    setIsPremium(hasPremiumEntitlement(customerInfo));
  }, []);

  const refreshCustomerInfo = React.useCallback(async () => {
    if (!isConfigured) {
      return;
    }

    try {
      const customerInfo = await Purchases.getCustomerInfo();
      applyCustomerInfo(customerInfo);
      setError(null);
    } catch (refreshError: unknown) {
      setError(getErrorMessage(refreshError, i18n.t("premiumRefreshFailed")));
    }
  }, [applyCustomerInfo, isConfigured]);

  const refreshOfferings = React.useCallback(async () => {
    if (!isConfigured) {
      return;
    }

    try {
      const offerings = await Purchases.getOfferings();
      setPremiumPackage(getPremiumPackage(offerings));
      setError(null);
    } catch (offeringsError: unknown) {
      setPremiumPackage(null);
      setError(getErrorMessage(offeringsError, i18n.t("premiumOfferingsFailed")));
    }
  }, [isConfigured]);

  const purchasePremium = React.useCallback(async () => {
    setError(null);

    if (!isConfigured) {
      setError(i18n.t("premiumNotConfigured"));
      return false;
    }

    if (!premiumPackage) {
      setError(i18n.t("premiumUnavailable"));
      return false;
    }

    setIsPurchasing(true);

    try {
      const { customerInfo } = await Purchases.purchasePackage(premiumPackage);
      applyCustomerInfo(customerInfo);
      setError(null);
      return hasPremiumEntitlement(customerInfo);
    } catch (purchaseError: unknown) {
      if (!isUserCancelledError(purchaseError)) {
        setError(getErrorMessage(purchaseError, i18n.t("premiumPurchaseFailed")));
      }

      return false;
    } finally {
      setIsPurchasing(false);
    }
  }, [applyCustomerInfo, isConfigured, premiumPackage]);

  const restorePurchases = React.useCallback(async (): Promise<RestoreResult> => {
    setError(null);

    if (!isConfigured) {
      setError(i18n.t("premiumNotConfigured"));
      return "failed";
    }

    setIsRestoring(true);

    try {
      const customerInfo = await Purchases.restorePurchases();
      applyCustomerInfo(customerInfo);
      setError(null);
      return hasPremiumEntitlement(customerInfo) ? "restored" : "nothing";
    } catch (restoreError: unknown) {
      setError(getErrorMessage(restoreError, i18n.t("premiumRestoreFailed")));
      return "failed";
    } finally {
      setIsRestoring(false);
    }
  }, [applyCustomerInfo, isConfigured]);

  React.useEffect(() => {
    let isMounted = true;

    if (!PREMIUM_ENABLED) {
      setIsLoading(false);
      return undefined;
    }

    const apiKey = getRevenueCatApiKey();

    if (!apiKey) {
      setIsLoading(false);
      setError(i18n.t("premiumKeyMissing"));
      return undefined;
    }

    const customerInfoListener = (customerInfo: CustomerInfo) => {
      if (isMounted) {
        applyCustomerInfo(customerInfo);
      }
    };

    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    const loadOfferings = async () => {
      try {
        const offerings = await Purchases.getOfferings();

        if (isMounted) {
          setPremiumPackage(getPremiumPackage(offerings));
        }
      } catch (offeringsError: unknown) {
        if (isMounted) {
          setPremiumPackage(null);
          setError(getErrorMessage(offeringsError, i18n.t("premiumOfferingsFailed")));
        }
      }
    };

    const configurePurchases = async () => {
      let shouldLoadOfferings = false;

      try {
        Purchases.setLogLevel(__DEV__ ? LOG_LEVEL.DEBUG : LOG_LEVEL.WARN);
        Purchases.configure({ apiKey });
        // configure() is synchronous and the SDK serves later calls itself,
        // so purchases/restores must not wait for the first customer info.
        setIsConfigured(true);
        Purchases.addCustomerInfoUpdateListener(customerInfoListener);

        const customerInfoRequest = Purchases.getCustomerInfo();
        const timeout = new Promise<typeof CUSTOMER_INFO_TIMED_OUT>((resolve) => {
          timeoutId = setTimeout(() => resolve(CUSTOMER_INFO_TIMED_OUT), CUSTOMER_INFO_TIMEOUT_MS);
        });
        const customerInfo = await Promise.race([customerInfoRequest, timeout]);

        if (customerInfo === CUSTOMER_INFO_TIMED_OUT) {
          logger.warn("RevenueCat customer info timed out", {
            context: "PremiumContext",
            timestamp: new Date().toISOString(),
            metadata: { timeoutMs: CUSTOMER_INFO_TIMEOUT_MS },
          });
          shouldLoadOfferings = true;

          // A late response must still update premium state.
          customerInfoRequest.then(
            (lateCustomerInfo) => {
              if (isMounted) {
                applyCustomerInfo(lateCustomerInfo);
              }
            },
            () => {},
          );
        } else if (isMounted) {
          applyCustomerInfo(customerInfo);
          setError(null);
          shouldLoadOfferings = true;
        }
      } catch (configurationError: unknown) {
        if (isMounted) {
          setError(getErrorMessage(configurationError, "RevenueCat setup failed."));
        }
      } finally {
        if (timeoutId !== undefined) {
          clearTimeout(timeoutId);
        }

        if (isMounted) {
          setIsLoading(false);
        }
      }

      // Offerings never block the premium/loading decision.
      if (shouldLoadOfferings) {
        await loadOfferings();
      }
    };

    configurePurchases();

    return () => {
      isMounted = false;
      if (timeoutId !== undefined) {
        clearTimeout(timeoutId);
      }
      Purchases.removeCustomerInfoUpdateListener(customerInfoListener);
    };
  }, [applyCustomerInfo]);

  const value = React.useMemo(
    () => ({
      isPremium,
      isConfigured,
      isEnabled: PREMIUM_ENABLED,
      isLoading,
      isPurchasing,
      isRestoring,
      error,
      premiumPackage,
      purchasePremium,
      refreshCustomerInfo,
      refreshOfferings,
      restorePurchases,
    }),
    [
      error,
      isConfigured,
      isLoading,
      isPremium,
      isPurchasing,
      isRestoring,
      premiumPackage,
      purchasePremium,
      refreshCustomerInfo,
      refreshOfferings,
      restorePurchases,
    ],
  );

  return <PremiumContext.Provider value={value}>{children}</PremiumContext.Provider>;
};

export const usePremium = () => React.useContext(PremiumContext);

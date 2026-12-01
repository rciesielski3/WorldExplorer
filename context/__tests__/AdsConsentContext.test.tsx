import React from "react";
import { Text } from "react-native";
import { render, act, fireEvent } from "@testing-library/react-native";
import { AdsConsentProvider, useAdsConsent } from "../AdsConsentContext";
import { logger } from "../../utils/logger";

const mockGatherConsent = jest.fn();
const mockShowPrivacyOptionsForm = jest.fn();
const mockGetConsentInfo = jest.fn();
const mockInitialize = jest.fn();
const mockUsePremium = jest.fn();

jest.mock("react-native-google-mobile-ads", () => ({
  __esModule: true,
  default: () => ({ initialize: (...a: unknown[]) => mockInitialize(...a) }),
  AdsConsent: {
    gatherConsent: (...a: unknown[]) => mockGatherConsent(...a),
    showPrivacyOptionsForm: (...a: unknown[]) => mockShowPrivacyOptionsForm(...a),
    getConsentInfo: (...a: unknown[]) => mockGetConsentInfo(...a),
  },
  AdsConsentPrivacyOptionsRequirementStatus: {
    UNKNOWN: "UNKNOWN",
    REQUIRED: "REQUIRED",
    NOT_REQUIRED: "NOT_REQUIRED",
  },
}));

jest.mock("../PremiumContext", () => ({
  usePremium: () => mockUsePremium(),
}));

jest.mock("../../utils/logger", () => ({
  logger: { warn: jest.fn(), error: jest.fn(), info: jest.fn() },
}));

const info = (canRequestAds: boolean, privacy = "NOT_REQUIRED") => ({
  status: canRequestAds ? "OBTAINED" : "REQUIRED",
  canRequestAds,
  privacyOptionsRequirementStatus: privacy,
  isConsentFormAvailable: true,
});

const Probe = () => {
  const { canRequestAds, privacyOptionsRequired, showPrivacyOptions } = useAdsConsent();
  return (
    <>
      <Text testID="can">{String(canRequestAds)}</Text>
      <Text testID="priv">{String(privacyOptionsRequired)}</Text>
      <Text testID="open" onPress={() => void showPrivacyOptions()}>
        open
      </Text>
    </>
  );
};

const makeTree = () => (
  <AdsConsentProvider>
    <Probe />
  </AdsConsentProvider>
);
const mount = () => render(makeTree());

describe("AdsConsentProvider", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockInitialize.mockResolvedValue([]);
    mockUsePremium.mockReturnValue({ isPremium: false, isLoading: false });
  });

  it("initializes ads exactly once when consent allows requesting ads", async () => {
    mockGatherConsent.mockResolvedValue(info(true));
    const { getByTestId, rerender } = mount();
    await act(async () => {});
    rerender(makeTree());
    await act(async () => {});
    expect(mockGatherConsent).toHaveBeenCalledTimes(1);
    expect(mockInitialize).toHaveBeenCalledTimes(1);
    expect(getByTestId("can").props.children).toBe("true");
  });

  it("gathers consent before initializing", async () => {
    const order: string[] = [];
    mockGatherConsent.mockImplementation(async () => {
      order.push("gather");
      return info(true);
    });
    mockInitialize.mockImplementation(async () => {
      order.push("init");
      return [];
    });
    mount();
    await act(async () => {});
    expect(order).toEqual(["gather", "init"]);
  });

  it("does not initialize or allow ads when consent cannot be obtained", async () => {
    mockGatherConsent.mockResolvedValue(info(false));
    const { getByTestId } = mount();
    await act(async () => {});
    expect(mockInitialize).not.toHaveBeenCalled();
    expect(getByTestId("can").props.children).toBe("false");
  });

  it("fails safe with a warning when gatherConsent and getConsentInfo both throw", async () => {
    mockGatherConsent.mockRejectedValue(new Error("network down"));
    mockGetConsentInfo.mockRejectedValue(new Error("no info"));
    const { getByTestId } = mount();
    await act(async () => {});
    expect(mockInitialize).not.toHaveBeenCalled();
    expect(getByTestId("can").props.children).toBe("false");
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining("consent"),
      expect.objectContaining({ context: "AdsConsent" }),
    );
  });

  it("falls back to getConsentInfo when gatherConsent throws (offline) and keeps the warning", async () => {
    mockGatherConsent.mockRejectedValue(new Error("offline"));
    mockGetConsentInfo.mockResolvedValue(info(true, "REQUIRED"));
    const { getByTestId } = mount();
    await act(async () => {});
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining("consent"),
      expect.objectContaining({ context: "AdsConsent" }),
    );
    expect(mockInitialize).toHaveBeenCalledTimes(1);
    expect(getByTestId("can").props.children).toBe("true");
    expect(getByTestId("priv").props.children).toBe("true");
  });

  it("does not allow ads when the getConsentInfo fallback says canRequestAds=false", async () => {
    mockGatherConsent.mockRejectedValue(new Error("offline"));
    mockGetConsentInfo.mockResolvedValue(info(false, "NOT_REQUIRED"));
    const { getByTestId } = mount();
    await act(async () => {});
    expect(mockInitialize).not.toHaveBeenCalled();
    expect(getByTestId("can").props.children).toBe("false");
  });

  it("initializes once and enables ads when consent is granted later via privacy options (false -> form -> true)", async () => {
    mockGatherConsent.mockResolvedValue(info(false, "REQUIRED"));
    mockShowPrivacyOptionsForm.mockResolvedValue(info(true, "REQUIRED"));
    const { getByTestId } = mount();
    await act(async () => {});
    expect(mockInitialize).not.toHaveBeenCalled();
    expect(getByTestId("can").props.children).toBe("false");

    await act(async () => {
      fireEvent.press(getByTestId("open"));
    });
    expect(mockInitialize).toHaveBeenCalledTimes(1);
    expect(getByTestId("can").props.children).toBe("true");

    await act(async () => {
      fireEvent.press(getByTestId("open"));
    });
    expect(mockInitialize).toHaveBeenCalledTimes(1);
  });

  it("does not enable ads from the privacy form when initialize fails", async () => {
    mockGatherConsent.mockResolvedValue(info(false, "REQUIRED"));
    mockShowPrivacyOptionsForm.mockResolvedValue(info(true, "REQUIRED"));
    mockInitialize.mockRejectedValue(new Error("init failed"));
    const { getByTestId } = mount();
    await act(async () => {});
    await act(async () => {
      fireEvent.press(getByTestId("open"));
    });
    expect(getByTestId("can").props.children).toBe("false");
  });

  it("keeps privacy options reachable when initialize fails", async () => {
    mockGatherConsent.mockResolvedValue(info(true, "REQUIRED"));
    mockInitialize.mockRejectedValue(new Error("init failed"));
    const { getByTestId } = mount();
    await act(async () => {});
    expect(getByTestId("can").props.children).toBe("false");
    expect(getByTestId("priv").props.children).toBe("true");
  });

  it("logs and does not crash when mobile ads initialization fails", async () => {
    mockGatherConsent.mockResolvedValue(info(true));
    mockInitialize.mockRejectedValue(new Error("init failed"));
    mount();
    await act(async () => {});
    expect(logger.warn).toHaveBeenCalled();
  });

  it("never gathers consent or initializes for a premium user", async () => {
    mockUsePremium.mockReturnValue({ isPremium: true, isLoading: false });
    const { getByTestId } = mount();
    await act(async () => {});
    expect(mockGatherConsent).not.toHaveBeenCalled();
    expect(mockInitialize).not.toHaveBeenCalled();
    expect(getByTestId("can").props.children).toBe("false");
  });

  it("waits while premium state is loading, then proceeds for a free user", async () => {
    mockGatherConsent.mockResolvedValue(info(true));
    mockUsePremium.mockReturnValue({ isPremium: false, isLoading: true });
    const { rerender } = mount();
    await act(async () => {});
    expect(mockGatherConsent).not.toHaveBeenCalled();
    expect(mockInitialize).not.toHaveBeenCalled();

    mockUsePremium.mockReturnValue({ isPremium: false, isLoading: false });
    rerender(makeTree());
    await act(async () => {});
    expect(mockGatherConsent).toHaveBeenCalledTimes(1);
    expect(mockInitialize).toHaveBeenCalledTimes(1);
  });

  it("stays idle when loading resolves to premium", async () => {
    mockUsePremium.mockReturnValue({ isPremium: false, isLoading: true });
    const { rerender } = mount();
    mockUsePremium.mockReturnValue({ isPremium: true, isLoading: false });
    rerender(makeTree());
    await act(async () => {});
    expect(mockGatherConsent).not.toHaveBeenCalled();
    expect(mockInitialize).not.toHaveBeenCalled();
  });

  it("reports privacy options as required only when status is REQUIRED", async () => {
    mockGatherConsent.mockResolvedValue(info(true, "REQUIRED"));
    const required = mount();
    await act(async () => {});
    expect(required.getByTestId("priv").props.children).toBe("true");
    required.unmount();

    for (const status of ["NOT_REQUIRED", "UNKNOWN"]) {
      mockGatherConsent.mockResolvedValue(info(true, status));
      const r = mount();
      await act(async () => {});
      expect(r.getByTestId("priv").props.children).toBe("false");
      r.unmount();
    }
  });

  it("showPrivacyOptions opens the form and refreshes state", async () => {
    mockGatherConsent.mockResolvedValue(info(true, "REQUIRED"));
    mockShowPrivacyOptionsForm.mockResolvedValue(info(false, "REQUIRED"));
    const { getByTestId } = mount();
    await act(async () => {});
    await act(async () => {
      fireEvent.press(getByTestId("open"));
    });
    expect(mockShowPrivacyOptionsForm).toHaveBeenCalledTimes(1);
    expect(getByTestId("can").props.children).toBe("false");
  });

  it("showPrivacyOptions failure is logged and does not throw", async () => {
    mockGatherConsent.mockResolvedValue(info(true, "REQUIRED"));
    mockShowPrivacyOptionsForm.mockRejectedValue(new Error("form failed"));
    const { getByTestId } = mount();
    await act(async () => {});
    await act(async () => {
      fireEvent.press(getByTestId("open"));
    });
    expect(logger.warn).toHaveBeenCalled();
    expect(getByTestId("can").props.children).toBe("true");
  });

  it("re-enables ads after consent is revoked and granted again (true -> false -> true) with one initialize", async () => {
    mockGatherConsent.mockResolvedValue(info(true, "REQUIRED"));
    mockShowPrivacyOptionsForm
      .mockResolvedValueOnce(info(false, "REQUIRED"))
      .mockResolvedValueOnce(info(true, "REQUIRED"));
    const { getByTestId } = mount();
    await act(async () => {});
    expect(getByTestId("can").props.children).toBe("true");

    await act(async () => {
      fireEvent.press(getByTestId("open"));
    });
    expect(getByTestId("can").props.children).toBe("false");

    await act(async () => {
      fireEvent.press(getByTestId("open"));
    });
    expect(getByTestId("can").props.children).toBe("true");
    expect(mockInitialize).toHaveBeenCalledTimes(1);
  });

  it("retries initialize after a failure when a later privacy form grants consent", async () => {
    mockGatherConsent.mockResolvedValue(info(true, "REQUIRED"));
    mockShowPrivacyOptionsForm.mockResolvedValue(info(true, "REQUIRED"));
    mockInitialize.mockRejectedValueOnce(new Error("init failed")).mockResolvedValueOnce([]);
    const { getByTestId } = mount();
    await act(async () => {});
    expect(getByTestId("can").props.children).toBe("false");
    expect(mockInitialize).toHaveBeenCalledTimes(1);

    await act(async () => {
      fireEvent.press(getByTestId("open"));
    });
    expect(mockInitialize).toHaveBeenCalledTimes(2);
    expect(getByTestId("can").props.children).toBe("true");
  });

  it("shares one initialize call between concurrent callers", async () => {
    mockGatherConsent.mockResolvedValue(info(true, "REQUIRED"));
    mockShowPrivacyOptionsForm.mockResolvedValue(info(true, "REQUIRED"));
    let resolveInit: (v: unknown[]) => void = () => {};
    mockInitialize.mockReturnValue(
      new Promise<unknown[]>((r) => {
        resolveInit = r;
      }),
    );
    const { getByTestId } = mount();
    await act(async () => {});
    await act(async () => {
      fireEvent.press(getByTestId("open"));
    });
    expect(mockInitialize).toHaveBeenCalledTimes(1);
    expect(getByTestId("can").props.children).toBe("false");

    await act(async () => {
      resolveInit([]);
    });
    expect(mockInitialize).toHaveBeenCalledTimes(1);
    expect(getByTestId("can").props.children).toBe("true");
  });

  it("does not enable ads from an in-flight init when the privacy form later returns false", async () => {
    mockGatherConsent.mockResolvedValue(info(true, "REQUIRED"));
    mockShowPrivacyOptionsForm.mockResolvedValue(info(false, "REQUIRED"));
    let resolveInit: (v: unknown[]) => void = () => {};
    mockInitialize.mockReturnValue(
      new Promise<unknown[]>((r) => {
        resolveInit = r;
      }),
    );
    const { getByTestId } = mount();
    await act(async () => {});
    await act(async () => {
      fireEvent.press(getByTestId("open"));
    });
    await act(async () => {
      resolveInit([]);
    });
    expect(getByTestId("can").props.children).toBe("false");
  });

  it("retries after a synchronous initialize throw when a later privacy form grants consent", async () => {
    mockGatherConsent.mockResolvedValue(info(true, "REQUIRED"));
    mockShowPrivacyOptionsForm.mockResolvedValue(info(true, "REQUIRED"));
    mockInitialize
      .mockImplementationOnce(() => {
        throw new Error("sync failure");
      })
      .mockResolvedValueOnce([]);
    const { getByTestId } = mount();
    await act(async () => {});
    expect(getByTestId("can").props.children).toBe("false");

    await act(async () => {
      fireEvent.press(getByTestId("open"));
    });
    expect(mockInitialize).toHaveBeenCalledTimes(2);
    expect(getByTestId("can").props.children).toBe("true");
  });
});

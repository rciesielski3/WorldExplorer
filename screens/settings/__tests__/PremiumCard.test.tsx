import React from "react";
import { AccessibilityInfo, Alert } from "react-native";
import { act, fireEvent } from "@testing-library/react-native";
import { PremiumCard } from "../PremiumCard";
import { renderSection } from "./helpers";
import en from "../../../locales/en.json";

type PremiumState = Record<string, unknown>;
let mockPremium: PremiumState = {};
const mockRestore = jest.fn();
const mockPurchase = jest.fn();
jest.mock("../../../context/PremiumContext", () => ({
  usePremium: () => ({
    error: null,
    isConfigured: true,
    isEnabled: true,
    isLoading: false,
    isPremium: false,
    isPurchasing: false,
    isRestoring: false,
    premiumPackage: { identifier: "pkg" },
    purchasePremium: mockPurchase,
    restorePurchases: mockRestore,
    ...mockPremium,
  }),
}));

const copy: Record<string, string> = en;

describe("PremiumCard", () => {
  let alertSpy: jest.SpyInstance;
  let announceSpy: jest.SpyInstance;
  beforeEach(() => {
    mockPremium = {};
    mockRestore.mockReset();
    mockPurchase.mockReset();
    alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    announceSpy = jest
      .spyOn(AccessibilityInfo, "announceForAccessibility")
      .mockImplementation(() => {});
  });
  afterEach(() => {
    alertSpy.mockRestore();
    announceSpy.mockRestore();
  });

  it("renders nothing when premium is not enabled", async () => {
    mockPremium = { isEnabled: false };
    const view = await renderSection(<PremiumCard />);
    expect(view.queryByText(en.premium)).toBeNull();
    expect(view.queryByLabelText(en.buyPremium)).toBeNull();
  });

  it("buy calls purchasePremium", async () => {
    const view = await renderSection(<PremiumCard />);
    fireEvent.press(view.getByLabelText(en.buyPremium));
    expect(mockPurchase).toHaveBeenCalledTimes(1);
  });

  it("buy is disabled and does nothing without an offering", async () => {
    mockPremium = { premiumPackage: null };
    const view = await renderSection(<PremiumCard />);
    const buy = view.getByLabelText(en.buyPremium);
    expect(buy.props.accessibilityState.disabled).toBe(true);
    fireEvent.press(buy);
    expect(mockPurchase).not.toHaveBeenCalled();
  });

  it("hides the purchase buttons once premium is active", async () => {
    mockPremium = { isPremium: true };
    const view = await renderSection(<PremiumCard />);
    expect(view.getByText(en.premiumActive)).toBeTruthy();
    expect(view.queryByLabelText(en.buyPremium)).toBeNull();
    expect(view.queryByLabelText(en.restorePurchases)).toBeNull();
  });

  it("shows the provider error text", async () => {
    mockPremium = { error: "Purchases are not available right now." };
    const view = await renderSection(<PremiumCard />);
    expect(view.getByText("Purchases are not available right now.")).toBeTruthy();
  });

  it.each([
    ["restored", "restorePurchasesSuccess"],
    ["nothing", "restorePurchasesNothing"],
    ["failed", "restorePurchasesFailed"],
  ])("restore result %s is announced and shown in a dialog, not an Alert", async (result, key) => {
    mockRestore.mockResolvedValue(result);
    const view = await renderSection(<PremiumCard />);
    await act(async () => {
      fireEvent.press(view.getByLabelText(en.restorePurchases));
    });
    expect(mockRestore).toHaveBeenCalledTimes(1);
    expect(announceSpy).toHaveBeenCalledWith(copy[key]);
    expect(view.getByText(copy[key])).toBeTruthy();
    expect(alertSpy).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.press(view.getByTestId("confirm-dialog-confirm"));
    });
    expect(view.queryByText(copy[key])).toBeNull();
  });

  it("starts one restore when the button is pressed twice before the busy state renders", async () => {
    let finish: (result: string) => void = () => {};
    mockRestore.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const view = await renderSection(<PremiumCard />);
    const restore = view.getByLabelText(en.restorePurchases);

    fireEvent.press(restore);
    fireEvent.press(restore);
    expect(mockRestore).toHaveBeenCalledTimes(1);

    // Once it has finished, restoring again is possible.
    await act(async () => finish("nothing"));
    fireEvent.press(view.getByLabelText(en.restorePurchases));
    expect(mockRestore).toHaveBeenCalledTimes(2);
    await act(async () => finish("nothing"));
  });

  it.each([["isRestoring"], ["isPurchasing"], ["isLoading"]])(
    "while %s both actions are disabled and presses do nothing",
    async (flag) => {
      mockPremium = { [flag]: true };
      const view = await renderSection(<PremiumCard />);
      const buy = view.getByLabelText(flag === "isPurchasing" ? en.loading : en.buyPremium);
      const restore = view.getByLabelText(
        flag === "isRestoring" ? en.loading : en.restorePurchases,
      );
      expect(buy.props.accessibilityState).toMatchObject({ disabled: true });
      expect(restore.props.accessibilityState).toMatchObject({ disabled: true });
      await act(async () => {
        fireEvent.press(buy);
        fireEvent.press(restore);
        fireEvent.press(restore);
      });
      expect(mockPurchase).not.toHaveBeenCalled();
      expect(mockRestore).not.toHaveBeenCalled();
    },
  );

  it("does not log or render any purchase identifiers or keys", async () => {
    mockRestore.mockResolvedValue("restored");
    const spies = (["log", "info", "warn", "error"] as const).map((m) =>
      jest.spyOn(console, m).mockImplementation(() => {}),
    );
    const view = await renderSection(<PremiumCard />);
    await act(async () => {
      fireEvent.press(view.getByLabelText(en.restorePurchases));
    });
    expect(spies.every((s) => s.mock.calls.length === 0)).toBe(true);
    spies.forEach((s) => s.mockRestore());
  });
});

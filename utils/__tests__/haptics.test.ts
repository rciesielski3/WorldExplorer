import * as Haptics from "expo-haptics";
import {
  setHapticsEnabledFlag,
  triggerErrorHaptic,
  triggerLightHaptic,
  triggerMediumHaptic,
  triggerSuccessHaptic,
  triggerWarningHaptic,
} from "../haptics";

describe("haptics", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setHapticsEnabledFlag(true);
  });

  it("fires impact and notification haptics when enabled", async () => {
    await triggerLightHaptic();
    await triggerMediumHaptic();
    await triggerSuccessHaptic();
    await triggerWarningHaptic();
    await triggerErrorHaptic();
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(2);
    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(3);
  });

  it("is a no-op for every helper when hapticsEnabled is false", async () => {
    setHapticsEnabledFlag(false);
    await triggerLightHaptic();
    await triggerMediumHaptic();
    await triggerSuccessHaptic();
    await triggerWarningHaptic();
    await triggerErrorHaptic();
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
  });

  it("fires the correct native call and style/type per helper", async () => {
    await triggerLightHaptic();
    expect(Haptics.impactAsync).toHaveBeenLastCalledWith(Haptics.ImpactFeedbackStyle.Light);
    await triggerMediumHaptic();
    expect(Haptics.impactAsync).toHaveBeenLastCalledWith(Haptics.ImpactFeedbackStyle.Medium);
    await triggerSuccessHaptic();
    expect(Haptics.notificationAsync).toHaveBeenLastCalledWith(
      Haptics.NotificationFeedbackType.Success,
    );
    await triggerWarningHaptic();
    expect(Haptics.notificationAsync).toHaveBeenLastCalledWith(
      Haptics.NotificationFeedbackType.Warning,
    );
    await triggerErrorHaptic();
    expect(Haptics.notificationAsync).toHaveBeenLastCalledWith(
      Haptics.NotificationFeedbackType.Error,
    );
  });

  it("fires again after the gate is turned off and back on", async () => {
    setHapticsEnabledFlag(false);
    await triggerLightHaptic();
    await triggerSuccessHaptic();
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
    setHapticsEnabledFlag(true);
    await triggerLightHaptic();
    await triggerMediumHaptic();
    await triggerSuccessHaptic();
    await triggerWarningHaptic();
    await triggerErrorHaptic();
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(2);
    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(3);
  });

  it.each([
    ["triggerMediumHaptic", triggerMediumHaptic, "impactAsync"],
    ["triggerSuccessHaptic", triggerSuccessHaptic, "notificationAsync"],
    ["triggerWarningHaptic", triggerWarningHaptic, "notificationAsync"],
    ["triggerErrorHaptic", triggerErrorHaptic, "notificationAsync"],
  ] as const)("%s swallows native errors", async (_n, fn, method) => {
    (Haptics[method] as jest.Mock).mockRejectedValueOnce(new Error("no haptics"));
    await expect(fn()).resolves.toBeUndefined();
  });

  it("swallows native errors", async () => {
    (Haptics.impactAsync as jest.Mock).mockRejectedValueOnce(new Error("no haptics"));
    await expect(triggerLightHaptic()).resolves.toBeUndefined();
  });
});

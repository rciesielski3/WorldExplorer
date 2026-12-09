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

  it("swallows native errors", async () => {
    (Haptics.impactAsync as jest.Mock).mockRejectedValueOnce(new Error("no haptics"));
    await expect(triggerLightHaptic()).resolves.toBeUndefined();
  });
});

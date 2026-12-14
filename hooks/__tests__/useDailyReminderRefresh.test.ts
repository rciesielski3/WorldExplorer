import { act, renderHook } from "@testing-library/react-native";
import { useDailyReminderRefresh } from "../useDailyReminderRefresh";
import { refreshDailyReminder } from "../../src/components/NotificationService";
import i18n from "../../i18n";

jest.mock("../../src/components/NotificationService", () => ({
  refreshDailyReminder: jest.fn(async () => undefined),
}));

const refresh = refreshDailyReminder as jest.Mock;

describe("useDailyReminderRefresh", () => {
  beforeEach(() => refresh.mockClear());
  afterAll(() => i18n.changeLanguage("en"));

  it("replaces the reminder on app start and again when the language changes", async () => {
    const { unmount } = renderHook(() => useDailyReminderRefresh());
    expect(refresh).toHaveBeenCalledTimes(1);

    await act(async () => {
      await i18n.changeLanguage("pl");
    });
    expect(refresh).toHaveBeenCalledTimes(2);

    unmount();
    await i18n.changeLanguage("de");
    expect(refresh).toHaveBeenCalledTimes(2);
  });
});

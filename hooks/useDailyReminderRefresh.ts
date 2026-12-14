import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { refreshDailyReminder } from "../src/components/NotificationService";

/**
 * Replaces an enabled daily reminder on app start, so one scheduled by an older
 * version is corrected by the update, and on a language change, because its
 * text is fixed when it is scheduled.
 */
export function useDailyReminderRefresh() {
  const { i18n } = useTranslation();

  useEffect(() => {
    const refresh = () => void refreshDailyReminder();
    refresh();
    i18n.on("languageChanged", refresh);
    return () => i18n.off("languageChanged", refresh);
  }, [i18n]);
}

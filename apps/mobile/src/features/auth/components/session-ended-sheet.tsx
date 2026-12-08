import LogOut from "lucide-react-native/icons/log-out";
import { dismissSessionNotice, useSessionNotice } from "@/features/auth/model/session-notice";
import { BlockingOverlay, BlockingSheet } from "@/shared/components/states/blocking-sheet";
import { useText } from "@/shared/lib/text";

export function SessionEndedSheet() {
  const { t } = useText();
  const notice = useSessionNotice((state) => state.notice);
  if (!notice) return null;
  return (
    <BlockingOverlay onAndroidBack={dismissSessionNotice}>
      <BlockingSheet
        icon={LogOut}
        title={t("mobile.auth.sessionEnded.title")}
        message={notice === "tooManyPins" ? t("mobile.appLock.lock.signedOut") : t("mobile.auth.error.sessionEnded")}
        actionLabel={t("mobile.auth.sessionEnded.signIn")}
        onAction={dismissSessionNotice}
      />
    </BlockingOverlay>
  );
}

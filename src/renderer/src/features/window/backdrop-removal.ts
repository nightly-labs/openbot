import { useText } from "@openbot/ui/text";
import { createSignal } from "solid-js";
import { actionToast } from "../../action-toast";
import { setChatBackdrop, useChatBackdrop } from "../../chat-backdrop-preference";

const [backdropShown, setBackdropShown] = createSignal(false);

export function setWindowBackdropShown(shown: boolean): void {
  setBackdropShown(shown);
}

export function useBackdropRemoval(): () => (() => void) | undefined {
  const { t } = useText();
  const choice = useChatBackdrop();
  const remove = () => {
    const previous = choice();
    if (previous === null) return;
    setChatBackdrop(null);
    actionToast.success(t("app.rail.backdropRemoved"), {
      action: {
        label: t("chat.backdrop.undo"),
        onClick: () => {
          if (choice() === null) setChatBackdrop(previous);
        },
      },
    });
  };
  return () => (backdropShown() ? remove : undefined);
}

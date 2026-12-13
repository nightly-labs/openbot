import type { BrowserLiveViewDialog } from "@openbot/contracts/ipc";
import { AlertDialog, Button, Globe2 } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { Show } from "solid-js";

interface BrowserPageDialogProps {
  dialog: BrowserLiveViewDialog | null;
  site: string | undefined;
  page: () => Element | undefined;
  onAnswer: (accept: boolean) => void;
  onClosed?: () => void;
}

export function BrowserPageDialog(props: BrowserPageDialogProps) {
  const { t } = useText();
  return (
    <AlertDialog.Root
      open={props.dialog !== null}
      modal={false}
      onOpenChange={(open) => {
        if (!open) props.onAnswer(false);
      }}
    >
      <Show when={props.dialog}>
        {(open) => (
          <div class="browser-live-view-dialog-scrim">
            <AlertDialog.Content
              class="browser-live-view-dialog"
              onOpenAutoFocus={(event) => event.preventDefault()}
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                props.onClosed?.();
              }}
              onInteractOutside={(event) => event.preventDefault()}
              onEscapeKeyDown={(event) => {
                const page = props.page();
                if (!(event.target instanceof Node && page?.contains(event.target))) event.preventDefault();
              }}
            >
              <AlertDialog.Title class="browser-live-view-dialog-site">
                <Globe2 aria-hidden="true" />
                {props.site
                  ? t("browser.liveView.dialog.site", { site: props.site })
                  : t("browser.liveView.dialog.page")}
              </AlertDialog.Title>
              <AlertDialog.Description class="browser-live-view-dialog-message">
                {open().message}
              </AlertDialog.Description>
              <div class="browser-live-view-dialog-actions">
                <Show when={open().type === "confirm"}>
                  <Button variant="ghost" size="sm" onClick={() => props.onAnswer(false)}>
                    {t("common.cancel")}
                  </Button>
                </Show>
                <Button
                  size="sm"
                  ref={(element: HTMLButtonElement) => {
                    requestAnimationFrame(() => {
                      if (element.isConnected) element.focus({ preventScroll: true });
                    });
                  }}
                  onClick={() => props.onAnswer(true)}
                >
                  {t("browser.liveView.dialog.ok")}
                </Button>
              </div>
            </AlertDialog.Content>
          </div>
        )}
      </Show>
    </AlertDialog.Root>
  );
}

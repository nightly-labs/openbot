import {
  Alert,
  AlertActions,
  AlertContent,
  AlertIcon,
  AlertTitle,
  Button,
  ChevronDown,
  CircleCheck,
  Lock,
  Spinner,
  WifiOff,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createSignal, For, Show } from "solid-js";
import type { ConnectionBlock } from "./account";

const DETAILS_ID = "extension-connection-details";

export function ConnectionNotice(props: { block: ConnectionBlock; host: string; busy: boolean; onFix: () => void }) {
  const { t } = useText();
  const [open, setOpen] = createSignal(false);
  const access = () => props.block === "access";
  const tips = () => [
    t("extension.signIn.tipVpn"),
    t("extension.signIn.tipIt", { host: props.host }),
    t("extension.signIn.tipFirewall"),
  ];
  return (
    <Alert tone="warning" role="alert" report={false} class="ext-connection-notice">
      <AlertIcon>
        <Show when={!props.busy} fallback={<Spinner size="sm" />}>
          {access() ? <Lock /> : <WifiOff />}
        </Show>
      </AlertIcon>
      <AlertContent>
        <AlertTitle>
          <Button
            variant="link"
            type="button"
            class="ext-connection-toggle"
            aria-expanded={open() ? "true" : "false"}
            aria-controls={DETAILS_ID}
            onClick={() => setOpen(!open())}
          >
            {access() ? t("extension.signIn.accessOff") : t("extension.signIn.cannotReach")}
            <ChevronDown class="ext-connection-chevron" data-open={open() ? "true" : "false"} aria-hidden="true" />
          </Button>
        </AlertTitle>
      </AlertContent>
      <AlertActions>
        <Button variant="secondary" size="xs" type="button" disabled={props.busy} onClick={() => props.onFix()}>
          {access() ? t("extension.signIn.allow") : t("common.tryAgain")}
        </Button>
      </AlertActions>
      <Show when={open()}>
        <div id={DETAILS_ID} class="ext-connection-details">
          <Show
            when={access()}
            fallback={
              <ul class="ext-connection-tips">
                <For each={tips()}>{(tip) => <li>{tip}</li>}</For>
              </ul>
            }
          >
            <p>{t("extension.signIn.accessOffDetail", { host: props.host })}</p>
          </Show>
        </div>
      </Show>
    </Alert>
  );
}

export function ConnectedNotice() {
  const { t } = useText();
  return (
    <Alert tone="success" role="status" report={false} class="ext-connection-notice">
      <AlertIcon>
        <CircleCheck />
      </AlertIcon>
      <AlertContent>
        <AlertTitle>{t("extension.signIn.connected")}</AlertTitle>
      </AlertContent>
    </Alert>
  );
}

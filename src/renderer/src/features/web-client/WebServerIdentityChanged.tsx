import { AppLogo } from "@openbot/brand";
import { remoteHostFingerprint } from "@openbot/team-client/host-key-handover";
import { Button, Heading, Text } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { Show } from "solid-js";

function identityCode(publicKey: string): string {
  return (
    remoteHostFingerprint(publicKey)
      .slice(0, 16)
      .match(/.{1,4}/gu)
      ?.join(" ") ?? ""
  );
}

export function WebServerIdentityChanged(props: {
  name: string;
  publicKey: string;
  busy: boolean;
  canTrust: boolean;
  onTrust: () => void;
  onCancel: () => void;
}) {
  const { t } = useText();
  return (
    <main class="conversation-panel web-connect web-identity-change" aria-labelledby="web-identity-change-title">
      <div class="web-connect-card">
        <header class="web-connect-header">
          <AppLogo variant="production" class="web-connect-logo" />
          <Heading as="h1" size="lg" id="web-identity-change-title">
            {t("webClient.identityChanged.title", { name: props.name })}
          </Heading>
          <Text tone="muted">{t("webClient.identityChanged.description", { name: props.name })}</Text>
          <Text tone="muted">{t("webClient.identityChanged.code", { code: identityCode(props.publicKey) })}</Text>
        </header>
        <footer class="web-connect-actions">
          <Show when={props.canTrust}>
            <Button
              class="web-other-tab-use"
              loading={props.busy}
              loadingLabel={t("webClient.notice.connecting")}
              onClick={() => props.onTrust()}
            >
              {t("webClient.identityChanged.trust")}
            </Button>
          </Show>
          <Button variant="ghost" disabled={props.busy} onClick={() => props.onCancel()}>
            {t("common.cancel")}
          </Button>
        </footer>
      </div>
    </main>
  );
}

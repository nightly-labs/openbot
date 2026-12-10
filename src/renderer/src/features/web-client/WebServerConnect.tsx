import { parseInviteUrl } from "@openbot/contracts/invite-links";
import { Button, Heading, Input, Text } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createSignal, Show } from "solid-js";
import {
  type DirectServerSession,
  joinDirectServer,
  normalizeServerAddress,
  readDirectIdentity,
  signInDirectServer,
} from "./web-direct-server";

function inviteToken(value: string): string {
  const text = value.trim();
  if (!text) return "";
  try {
    return parseInviteUrl(text, { allowLocalDevelopmentApiUrl: true }).token;
  } catch {
    try {
      return new URL(text).searchParams.get("invite") ?? text;
    } catch {
      return text;
    }
  }
}

function inviteServer(value: string): string | null {
  const text = value.trim();
  if (!text) return null;
  try {
    return normalizeServerAddress(parseInviteUrl(text, { allowLocalDevelopmentApiUrl: true }).apiUrl);
  } catch {
    try {
      const apiUrl = new URL(text).searchParams.get("api");
      return apiUrl ? normalizeServerAddress(apiUrl) : null;
    } catch {
      return null;
    }
  }
}

export function WebServerConnect(props: {
  address: string | null;
  session: DirectServerSession | null;
  initialInvite?: string | null;
  onAddress: (address: string | null) => void;
  onSession: (session: DirectServerSession | null) => void;
  onClose?: () => void;
}) {
  const { t } = useText();
  const [addressInput, setAddressInput] = createSignal(props.address ?? inviteServer(props.initialInvite ?? "") ?? "");
  const [invite, setInvite] = createSignal(props.initialInvite ?? "");
  const [username, setUsername] = createSignal(props.session?.username ?? "");
  const [password, setPassword] = createSignal("");
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);

  function saveAddress() {
    const address = normalizeServerAddress(addressInput());
    if (!address) {
      setError(t("webClient.login.failed"));
      return;
    }
    if (address !== props.address) props.onSession(null);
    setAddressInput(address);
    props.onAddress(address);
    setError(null);
  }

  function removeAddress() {
    setAddressInput("");
    setInvite("");
    setPassword("");
    props.onSession(null);
    props.onAddress(null);
    setError(null);
  }

  function changeInvite(value: string) {
    setInvite(value);
    if (props.address || addressInput().trim()) return;
    const server = inviteServer(value);
    if (server) setAddressInput(server);
  }

  async function useSession(
    start: (address: string) => Promise<{
      sessionToken: string;
      memberId: string;
      role: "owner" | "admin" | "member";
      username: string;
    }>,
  ) {
    const address = props.address;
    if (!address || !username().trim() || !password()) {
      setError(t("webClient.login.failed"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const identity = await readDirectIdentity(address);
      const auth = await start(address);
      const session: DirectServerSession = {
        address,
        token: auth.sessionToken,
        username: auth.username,
        memberId: auth.memberId,
        role: auth.role,
        serverId: identity.serverId,
        serverName: identity.serverName,
      };
      setPassword("");
      props.onSession(session);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("webClient.login.failed"));
    } finally {
      setBusy(false);
    }
  }

  function join() {
    const server = inviteServer(invite());
    if (props.address && server && server !== props.address) {
      setError(t("error.remote.inviteOtherService"));
      return;
    }
    void useSession((address) => joinDirectServer(address, inviteToken(invite()), username().trim(), password()));
  }

  return (
    <section class="web-server-connect" aria-label={t("server.join.title")}>
      <Heading as="h3" size="sm">
        {t("server.join.title")}
      </Heading>
      <div class="web-server-connect-field">
        <label for="web-server-address">{t("connector.bitwarden.serverUrl")}</label>
        <Input
          id="web-server-address"
          type="url"
          autocomplete="url"
          autocapitalize="none"
          spellcheck={false}
          value={addressInput()}
          disabled={busy()}
          onValueChange={setAddressInput}
        />
      </div>
      <div class="web-server-connect-actions">
        <Button variant="outline" size="sm" type="button" disabled={busy()} onClick={saveAddress}>
          {t("common.save")}
        </Button>
        <Show when={props.address}>
          <Button variant="ghost" size="sm" type="button" disabled={busy()} onClick={removeAddress}>
            {t("common.remove")}
          </Button>
        </Show>
        <Show when={props.onClose}>
          {(close) => (
            <Button variant="ghost" size="sm" type="button" disabled={busy()} onClick={() => close()()}>
              {t("common.cancel")}
            </Button>
          )}
        </Show>
      </div>
      <Show when={props.address}>
        <div class="web-server-connect-join">
          <Text tone="muted">{t("server.join.description")}</Text>
          <div class="web-server-connect-field">
            <label for="web-server-invite">{t("server.join.inviteLink")}</label>
            <Input
              id="web-server-invite"
              type="text"
              autocapitalize="none"
              spellcheck={false}
              value={invite()}
              disabled={busy()}
              onValueChange={changeInvite}
            />
          </div>
          <div class="web-server-connect-field">
            <label for="web-server-username">{t("vault.field.username")}</label>
            <Input
              id="web-server-username"
              type="text"
              autocomplete="username"
              autocapitalize="none"
              spellcheck={false}
              value={username()}
              disabled={busy()}
              onValueChange={setUsername}
            />
          </div>
          <div class="web-server-connect-field">
            <label for="web-server-password">{t("vault.field.password")}</label>
            <Input
              id="web-server-password"
              type="password"
              autocomplete="current-password"
              value={password()}
              disabled={busy()}
              onValueChange={setPassword}
            />
          </div>
          <div class="web-server-connect-actions">
            <Button type="button" size="sm" disabled={busy() || !inviteToken(invite())} onClick={join}>
              {busy() ? t("common.connecting") : t("server.join.connect")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              type="button"
              disabled={busy()}
              onClick={() => void useSession((server) => signInDirectServer(server, username().trim(), password()))}
            >
              {t("mcp.panel.signIn")}
            </Button>
          </div>
        </div>
      </Show>
      <Show when={error()}>
        {(message) => (
          <Text tone="danger" role="alert">
            {message()}
          </Text>
        )}
      </Show>
    </section>
  );
}

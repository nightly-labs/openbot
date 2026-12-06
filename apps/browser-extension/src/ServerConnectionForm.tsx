import { parseInviteUrl } from "@openbot/contracts/invite-links";
import { Button, Input } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createSignal, Show } from "solid-js";
import {
  joinDirectServer,
  normalizeServerAddress,
  readDirectIdentity,
  releaseServerPermission,
  requestServerPermission,
  signInDirectServer,
} from "./direct-server";
import {
  clearDirectSession,
  clearServerAddress,
  type DirectServerSession,
  saveDirectSession,
  saveServerAddress,
} from "./extension-storage";

interface ServerConnectionFormProps {
  address: string | null;
  session: DirectServerSession | null;
  onAddress: (address: string | null) => void;
  onSession: (session: DirectServerSession | null) => void;
  onConnected?: () => void;
}

function inviteToken(value: string): string {
  const text = value.trim();
  if (!text) return "";
  try {
    return parseInviteUrl(text, { allowLocalDevelopmentApiUrl: true }).token;
  } catch {
    return text;
  }
}

function inviteServer(value: string): string | null {
  try {
    return normalizeServerAddress(parseInviteUrl(value.trim(), { allowLocalDevelopmentApiUrl: true }).apiUrl);
  } catch {
    return null;
  }
}

export function ServerConnectionForm(props: ServerConnectionFormProps) {
  const { t } = useText();
  const [addressInput, setAddressInput] = createSignal(props.address ?? "");
  const [invite, setInvite] = createSignal("");
  const [username, setUsername] = createSignal(props.session?.username ?? "");
  const [password, setPassword] = createSignal("");
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);

  async function saveAddress() {
    const address = normalizeServerAddress(addressInput());
    if (!address) {
      setError(t("customProvider.error.baseUrlInvalid", { example: "http://127.0.0.1:3000" }));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (!(await requestServerPermission(address))) {
        setError(t("extension.connection.requestFailed"));
        return;
      }
      if (address !== props.address) {
        await clearDirectSession();
        props.onSession(null);
      }
      await saveServerAddress(address);
      setAddressInput(address);
      props.onAddress(address);
    } finally {
      setBusy(false);
    }
  }

  async function removeAddress() {
    const address = props.address;
    setBusy(true);
    try {
      await clearServerAddress();
      await clearDirectSession();
      if (address) await releaseServerPermission(address);
      setAddressInput("");
      setInvite("");
      setPassword("");
      props.onSession(null);
      props.onAddress(null);
    } finally {
      setBusy(false);
    }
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
    if (!address) return;
    if (!username().trim() || !password()) {
      setError(t("extension.signIn.failed"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const identity = await readDirectIdentity(address);
      const auth = await start(address);
      const next: DirectServerSession = {
        address,
        token: auth.sessionToken,
        username: auth.username,
        memberId: auth.memberId,
        role: auth.role,
        serverId: identity.serverId,
        serverName: identity.serverName,
      };
      await saveDirectSession(next);
      setPassword("");
      props.onSession(next);
      props.onConnected?.();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("extension.connection.requestFailed"));
    } finally {
      setBusy(false);
    }
  }

  function changeInvite(value: string) {
    setInvite(value);
    if (props.address || addressInput().trim()) return;
    try {
      const parsed = parseInviteUrl(value.trim(), { allowLocalDevelopmentApiUrl: true });
      setAddressInput(parsed.apiUrl);
    } catch {}
  }

  function join() {
    const server = inviteServer(invite());
    if (server && server !== props.address) {
      setError(t("error.remote.inviteOtherService"));
      return;
    }
    void useSession((address) => joinDirectServer(address, inviteToken(invite()), username().trim(), password()));
  }

  function disconnect() {
    void clearDirectSession().then(() => props.onSession(null));
  }

  return (
    <div class="ext-server-form">
      <div class="ext-server-field">
        <label class="ext-settings-label" for="ext-server-address">
          {t("connector.bitwarden.serverUrl")}
        </label>
        <Input
          id="ext-server-address"
          type="url"
          autocomplete="url"
          autocapitalize="none"
          spellcheck={false}
          value={addressInput()}
          disabled={busy()}
          onValueChange={setAddressInput}
        />
      </div>
      <div class="ext-server-actions">
        <Button variant="default" type="button" disabled={busy()} onClick={() => void saveAddress()}>
          {t("common.save")}
        </Button>
        <Show when={props.address}>
          <Button variant="ghost" type="button" disabled={busy()} onClick={() => void removeAddress()}>
            {t("common.remove")}
          </Button>
        </Show>
      </div>
      <Show when={props.address}>
        {(address) => (
          <Show
            when={props.session}
            fallback={
              <div class="ext-server-join">
                <p class="ext-connect-caption">{t("server.join.description")}</p>
                <div class="ext-server-field">
                  <label class="ext-settings-label" for="ext-server-invite">
                    {t("server.join.inviteLink")}
                  </label>
                  <Input
                    id="ext-server-invite"
                    type="text"
                    autocapitalize="none"
                    spellcheck={false}
                    value={invite()}
                    disabled={busy()}
                    onValueChange={changeInvite}
                  />
                </div>
                <div class="ext-server-field">
                  <label class="ext-settings-label" for="ext-server-username">
                    {t("vault.field.username")}
                  </label>
                  <Input
                    id="ext-server-username"
                    type="text"
                    autocomplete="username"
                    autocapitalize="none"
                    spellcheck={false}
                    value={username()}
                    disabled={busy()}
                    onValueChange={setUsername}
                  />
                </div>
                <div class="ext-server-field">
                  <label class="ext-settings-label" for="ext-server-password">
                    {t("vault.field.password")}
                  </label>
                  <Input
                    id="ext-server-password"
                    type="password"
                    autocomplete="current-password"
                    value={password()}
                    disabled={busy()}
                    onValueChange={setPassword}
                  />
                </div>
                <div class="ext-server-actions">
                  <Button variant="default" type="button" disabled={busy() || !inviteToken(invite())} onClick={join}>
                    {busy() ? t("common.connecting") : t("server.join.connect")}
                  </Button>
                  <Button
                    variant="outline"
                    type="button"
                    disabled={busy()}
                    onClick={() =>
                      void useSession((server) => signInDirectServer(server, username().trim(), password()))
                    }
                  >
                    {t("mcp.panel.signIn")}
                  </Button>
                </div>
              </div>
            }
          >
            {(session) => (
              <div class="ext-server-connected">
                <p class="ext-connect-caption">{session().serverName}</p>
                <p class="ext-connect-caption" dir="ltr">
                  {address()} · {session().username}
                </p>
                <Button variant="ghost" type="button" onClick={disconnect}>
                  {t("extension.home.signOut")}
                </Button>
              </div>
            )}
          </Show>
        )}
      </Show>
      <Show when={error()}>
        {(message) => (
          <p class="ext-connect-caption" data-failed="" role="alert">
            {message()}
          </p>
        )}
      </Show>
    </div>
  );
}

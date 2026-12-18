import {
  type McpRedirectHost,
  type McpSignInAppState,
  mcpRedirectUrlForHost,
  type SaveMcpSignInAppInput,
} from "@openbot/contracts/ipc";
import { Button, Checkbox, CopyButton, Field, Input, SettingsSection, Text, Trash2 } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createEffect, createStore, createUniqueId, onCleanup, Show, untrack } from "solid-js";

export interface McpPanelSignInApp {
  load: (mcpServerId: string) => Promise<McpSignInAppState>;
  save: (input: SaveMcpSignInAppInput) => Promise<McpSignInAppState>;
  remove: (mcpServerId: string) => Promise<McpSignInAppState>;
}

export type SaveMcpSignInAppDraft = () => Promise<boolean>;

interface AppFormState {
  stored: McpSignInAppState | null;
  loadError: string;
  clientId: string;
  clientSecret: string;
  clearSecret: boolean;
  scope: string;
  redirectHost: McpRedirectHost;
  busy: "save" | "remove" | null;
  status: string;
  error: string;
}

export function McpSignInAppSection(props: {
  api: McpPanelSignInApp;
  mcpServerId: string | null;
  urlChanged: boolean;
  hostName?: string | undefined;
  relayed?: boolean | undefined;
  disabled: boolean;
  onStored?: ((stored: McpSignInAppState) => void) | undefined;
  bindSaveDraft?: (save: SaveMcpSignInAppDraft | undefined) => void;
}) {
  const { t, errorMessage } = useText();
  const [state, setState] = createStore<AppFormState>({
    stored: null,
    loadError: "",
    clientId: "",
    clientSecret: "",
    clearSecret: false,
    scope: "",
    redirectHost: "127.0.0.1",
    busy: null,
    status: "",
    error: "",
  });
  let loadRun = 0;
  const localhostId = `mcp-callback-localhost-${createUniqueId()}`;

  function show(stored: McpSignInAppState): void {
    setState((current) => {
      current.stored = stored;
      current.loadError = "";
      current.clientId = stored.app?.clientId ?? "";
      current.clientSecret = "";
      current.clearSecret = false;
      current.scope = stored.app?.scope ?? "";
      current.redirectHost = stored.redirectHost ?? "127.0.0.1";
    });
    props.onStored?.(stored);
  }

  createEffect(
    () => ({ mcpServerId: props.mcpServerId, load: props.api.load }),
    ({ mcpServerId, load }) => {
      const run = ++loadRun;
      if (!mcpServerId) return;
      load(mcpServerId).then(
        (stored) => {
          if (run === loadRun) show(stored);
        },
        (error: unknown) => {
          if (run !== loadRun) return;
          setState((current) => {
            current.loadError = errorMessage(error, t("mcp.panel.appLoadFailed"));
          });
        },
      );
    },
  );

  const app = () => state.stored?.app ?? null;
  const storedHost = () => state.stored?.redirectHost;
  const hostChanged = () =>
    storedHost() !== undefined &&
    state.redirectHost !== storedHost() &&
    (app() !== null || state.clientId.trim() !== "");
  const shownRedirectUrl = () => {
    const url = state.stored?.redirectUrl;
    return url && storedHost() ? mcpRedirectUrlForHost(url, state.redirectHost) : url;
  };
  const changed = () =>
    state.clientId.trim() !== (app()?.clientId ?? "") ||
    state.scope.trim() !== (app()?.scope ?? "") ||
    hostChanged() ||
    state.clientSecret !== "" ||
    state.clearSecret;
  const locked = () => props.disabled || state.busy !== null || state.stored === null;

  let running: Promise<boolean> = Promise.resolve(true);

  function run(
    busy: "save" | "remove",
    action: (mcpServerId: string) => Promise<McpSignInAppState>,
    done: string,
  ): Promise<boolean> {
    const mcpServerId = props.mcpServerId;
    if (!mcpServerId || state.busy !== null) return Promise.resolve(false);
    running = settle(busy, mcpServerId, action, done);
    return running;
  }

  async function settle(
    busy: "save" | "remove",
    mcpServerId: string,
    action: (mcpServerId: string) => Promise<McpSignInAppState>,
    done: string,
  ): Promise<boolean> {
    setState((current) => {
      current.busy = busy;
      current.status = "";
      current.error = "";
    });
    try {
      show(await action(mcpServerId));
      setState((current) => {
        current.status = done;
      });
      return true;
    } catch (error) {
      setState((current) => {
        current.error = errorMessage(error, t("mcp.panel.saveFailed"));
      });
      return false;
    } finally {
      setState((current) => {
        current.busy = null;
      });
    }
  }

  const save = () =>
    run(
      "save",
      (mcpServerId) =>
        props.api.save({
          mcpServerId,
          clientId: state.clientId.trim(),
          clientSecret: state.clearSecret ? "" : state.clientSecret || null,
          scope: state.scope.trim(),
          ...(storedHost() ? { redirectHost: state.redirectHost } : {}),
        }),
      t("mcp.panel.appSaved"),
    );
  const remove = () => run("remove", props.api.remove, t("mcp.panel.appRemoved"));

  async function saveDraft(): Promise<boolean> {
    await running;
    if (!props.mcpServerId || props.urlChanged || state.stored === null || !changed()) return true;
    if (state.clientId.trim() === "") {
      setState((current) => {
        current.status = "";
        current.error = t("error.backend.mcpSignInAppClientId");
      });
      return false;
    }
    return save();
  }

  const bindSaveDraft = untrack(() => props.bindSaveDraft);
  bindSaveDraft?.(saveDraft);
  onCleanup(() => bindSaveDraft?.(undefined));

  return (
    <SettingsSection
      class="server-mcp-section"
      title={t("mcp.panel.appTitle")}
      description={t("mcp.panel.appDescription")}
      actions={
        <Show when={props.mcpServerId && !props.urlChanged}>
          <Show when={app()}>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={locked()}
              loading={state.busy === "remove"}
              loadingLabel={t("common.removing")}
              onClick={() => void remove()}
            >
              {t("mcp.panel.removeApp")}
            </Button>
          </Show>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={locked() || !changed() || state.clientId.trim() === ""}
            loading={state.busy === "save"}
            loadingLabel={t("common.saving")}
            onClick={() => void save()}
          >
            {t("mcp.panel.saveApp")}
          </Button>
        </Show>
      }
    >
      <Show
        when={props.mcpServerId && !props.urlChanged}
        fallback={
          <Text variant="caption" tone="muted">
            {t(props.mcpServerId ? "mcp.panel.appUrlChanged" : "mcp.panel.appSaveFirst")}
          </Text>
        }
      >
        <Show when={state.loadError}>
          <Text class="server-mcp-error" variant="caption" tone="danger" role="alert">
            {state.loadError}
          </Text>
        </Show>
        <Field
          label={t("mcp.panel.callbackUrl")}
          description={
            props.hostName
              ? t(props.relayed ? "mcp.panel.callbackUrlRelayed" : "mcp.panel.callbackUrlOnHost", {
                  host: props.hostName,
                })
              : t("mcp.panel.callbackUrlDescription")
          }
        >
          <div class="server-mcp-callback">
            <Show
              when={shownRedirectUrl()}
              fallback={
                <Text variant="caption" tone="muted">
                  {t(state.stored ? "mcp.panel.callbackUrlUnavailable" : "common.loading")}
                </Text>
              }
            >
              {(url) => (
                <>
                  <code class="server-mcp-callback-url">{url()}</code>
                  <CopyButton value={url()} label={t("mcp.panel.copyCallbackUrl")} iconOnly />
                </>
              )}
            </Show>
          </div>
          <Show when={storedHost()}>
            <label class="server-mcp-callback-host" for={localhostId}>
              <Checkbox
                id={localhostId}
                checked={state.redirectHost === "localhost"}
                disabled={locked()}
                onChange={(event) => {
                  const localhost = event.currentTarget.checked;
                  setState((current) => {
                    current.redirectHost = localhost ? "localhost" : "127.0.0.1";
                  });
                }}
              />
              {t("mcp.panel.callbackLocalhost")}
            </label>
          </Show>
        </Field>
        <Field label={t("mcp.panel.clientId")}>
          <Input
            size="md"
            autocomplete="off"
            spellcheck={false}
            value={state.clientId}
            disabled={locked()}
            onValueChange={(value) =>
              setState((current) => {
                current.clientId = value;
              })
            }
          />
        </Field>
        <Field
          label={t("mcp.panel.clientSecret")}
          description={
            state.clearSecret
              ? t("mcp.panel.clientSecretRemoved")
              : app()?.secretSaved
                ? t("mcp.panel.clientSecretSaved")
                : t("mcp.panel.clientSecretDescription")
          }
        >
          <div class="server-mcp-repeat-row">
            <Input
              size="md"
              type="password"
              autocomplete="off"
              spellcheck={false}
              value={state.clientSecret}
              disabled={locked() || state.clearSecret}
              onValueChange={(value) =>
                setState((current) => {
                  current.clientSecret = value;
                })
              }
            />
            <Show when={app()?.secretSaved && !state.clearSecret}>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={locked()}
                onClick={() =>
                  setState((current) => {
                    current.clearSecret = true;
                    current.clientSecret = "";
                  })
                }
              >
                <Trash2 aria-hidden="true" />
                {t("mcp.panel.removeClientSecret")}
              </Button>
            </Show>
          </div>
        </Field>
        <Field label={t("mcp.panel.scopes")} description={t("mcp.panel.scopesDescription")}>
          <Input
            size="md"
            autocomplete="off"
            spellcheck={false}
            value={state.scope}
            disabled={locked()}
            onValueChange={(value) =>
              setState((current) => {
                current.scope = value;
              })
            }
          />
        </Field>
        <Show when={state.error || state.status}>
          <Text
            class="server-mcp-test-result"
            variant="caption"
            tone={state.error ? "danger" : "success"}
            role={state.error ? "alert" : "status"}
          >
            {state.error || state.status}
          </Text>
        </Show>
      </Show>
    </SettingsSection>
  );
}

import {
  AGENT_MEMORY_APP_NAMES,
  AGENT_MEMORY_CHOICES,
  type AgentMemoryApp,
  type AgentMemoryChoice,
  type AgentMemorySourceSettings,
  isAgentMemoryApp,
  type UpdateAgentMemorySourceInput,
} from "@openbot/contracts/ipc";
import {
  Brain,
  Button,
  ConfirmDialog,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Text,
  UserRound,
} from "@openbot/ui";
import { SettingsLinkRow } from "@openbot/ui/components/SettingsPanel";
import { createEffect, createSignal, createStore, Show } from "solid-js";
import { useText } from "../../text";
import {
  McpSignInPageNote,
  McpSignInRelayControls,
  type McpSignInRelaySource,
  relayDescriptionKey,
} from "../settings/McpSignInPage";

export interface AgentMemorySourceRelay {
  page: McpSignInRelaySource;
  open(): void | Promise<void>;
  paste(address: string): Promise<void>;
  cancel(): void;
}

export interface AgentMemorySourceApi {
  read(agentId: string): Promise<AgentMemorySourceSettings>;
  update(input: UpdateAgentMemorySourceInput): Promise<AgentMemorySourceSettings>;
  signIn(
    app: AgentMemoryApp,
    agentId: string,
    onRelay?: (relay: AgentMemorySourceRelay | null) => void,
  ): Promise<string>;
  cancelSignIn?(app: AgentMemoryApp, agentId: string): void;
  subscribe?(agentId: string, listener: () => void): () => void;
}

class SignInAbandoned extends Error {}

interface MemorySourceState {
  data: AgentMemorySourceSettings | null;
  busy: boolean;
  error: string | null;
  signingIn: AgentMemoryApp | null;
}

export function AgentMemorySourceRows(props: {
  agentId: string;
  agentName: string;
  hostName?: string | undefined;
  api: AgentMemorySourceApi;
}) {
  const { t, errorMessage } = useText();
  const [state, setState] = createStore<MemorySourceState>({ data: null, busy: false, error: null, signingIn: null });
  const [relay, setRelay] = createSignal<AgentMemorySourceRelay | null>(null);
  let generation = 0;
  let request = 0;
  let signInAttempt = 0;
  let waiting: AgentMemorySourceRelay | null = null;
  function showRelay(next: AgentMemorySourceRelay | null) {
    waiting = next;
    setRelay(next);
  }
  function stopRelay() {
    const current = waiting;
    if (!current) return;
    signInAttempt++;
    showRelay(null);
    current.cancel();
  }
  createEffect(
    () => [props.agentId, props.api] as const,
    ([agentId, api]) => {
      const current = ++generation;
      stopRelay();
      setState(() => ({ data: null, busy: false, error: null, signingIn: null }));
      const read = async () => {
        const latest = ++request;
        try {
          const data = await api.read(agentId);
          if (generation === current && request === latest)
            setState((s) => {
              s.data = data;
            });
        } catch (error) {
          if (generation === current && request === latest)
            setState((s) => {
              s.error = errorMessage(error, t("agentSettings.memorySource.readFailed"));
            });
        }
      };
      void read();
      const stop = api.subscribe?.(agentId, () => void read());
      return () => {
        generation++;
        stopRelay();
        stop?.();
      };
    },
  );
  const choiceName = (choice: AgentMemoryChoice) =>
    isAgentMemoryApp(choice)
      ? AGENT_MEMORY_APP_NAMES[choice]
      : choice === "off"
        ? t("agentSettings.memorySource.off")
        : t("agentSettings.memorySource.openbot");
  async function save(
    run: (api: AgentMemorySourceApi, agentId: string) => Promise<AgentMemorySourceSettings>,
    abandoned?: () => boolean,
  ): Promise<boolean> {
    const current = generation;
    const latest = ++request;
    setState((s) => {
      s.busy = true;
      s.error = null;
    });
    try {
      const data = await run(props.api, props.agentId);
      if (generation === current && request === latest)
        setState((s) => {
          s.data = data;
        });
      return true;
    } catch (error) {
      if (generation === current && !abandoned?.())
        setState((s) => {
          s.error = errorMessage(error, t("agentSettings.saveFailed"));
        });
      return false;
    } finally {
      if (generation === current)
        setState((s) => {
          s.busy = false;
        });
    }
  }
  function choose(next: AgentMemoryChoice) {
    if (state.busy || next === state.data?.memory) return;
    if (isAgentMemoryApp(next)) {
      setState((s) => {
        s.signingIn = next;
        s.error = null;
      });
      return;
    }
    void save((api, agentId) => api.update({ agentId, memory: next }));
  }
  async function signIn() {
    const app = state.signingIn;
    if (!app) return;
    const attempt = ++signInAttempt;
    const current = () => attempt === signInAttempt;
    const onRelay = (next: AgentMemorySourceRelay | null) => {
      if (current()) showRelay(next);
    };
    const saved = await save(
      async (api, agentId) => {
        const mcpServerId = await api.signIn(app, agentId, onRelay);
        if (!current()) throw new SignInAbandoned();
        return api.update({ agentId, memory: app, mcpServerId });
      },
      () => !current(),
    );
    if (saved && current())
      setState((s) => {
        s.signingIn = null;
      });
  }
  function cancelSignIn() {
    const app = state.signingIn;
    const relayed = waiting !== null;
    stopRelay();
    signInAttempt++;
    if (app && state.busy && !relayed) props.api.cancelSignIn?.(app, props.agentId);
    setState((s) => {
      s.signingIn = null;
      s.error = null;
    });
  }
  const signInName = () => AGENT_MEMORY_APP_NAMES[state.signingIn ?? "hindsight"];
  const signInDescription = () => {
    const waitingPage = relay()?.page;
    return waitingPage
      ? t(relayDescriptionKey(waitingPage), { page: waitingPage.authorizeHost, host: props.hostName ?? "" })
      : t("agentSettings.memorySource.signInDescription", { name: signInName(), agent: props.agentName });
  };
  const account = () => state.data?.account ?? null;
  const app = () => {
    const memory = state.data?.memory;
    return memory && isAgentMemoryApp(memory) ? memory : null;
  };
  return (
    <>
      <Select<AgentMemoryChoice>
        options={[...AGENT_MEMORY_CHOICES]}
        value={state.data?.memory ?? null}
        disabled={state.busy || !state.data}
        onChange={(next) => {
          if (next !== null) choose(next);
        }}
        itemComponent={(item) => <SelectItem item={item.item}>{choiceName(item.item.rawValue)}</SelectItem>}
      >
        <SelectTrigger class="agent-settings-runtime-row" aria-label={t("agentSettings.memorySource.title")}>
          <span class="settings-link-icon">
            <Brain aria-hidden="true" />
          </span>
          <span class="agent-settings-runtime-label">{t("agentSettings.memorySource.title")}</span>
          <SelectValue<AgentMemoryChoice>>
            {(select) => {
              const value = select.selectedOption() ?? state.data?.memory;
              return value ? choiceName(value) : "";
            }}
          </SelectValue>
        </SelectTrigger>
        <SelectContent />
      </Select>
      <Show when={app()}>
        {(current) => (
          <SettingsLinkRow
            icon={<UserRound aria-hidden="true" />}
            label={t("agentSettings.memorySource.account", { name: AGENT_MEMORY_APP_NAMES[current()] })}
            value={
              account()?.signedIn ? t("agentSettings.memorySource.signedIn") : t("agentSettings.memorySource.signIn")
            }
            onClick={() =>
              setState((s) => {
                s.signingIn = current();
                s.error = null;
              })
            }
          />
        )}
      </Show>
      <Show when={state.signingIn === null && state.error}>
        {(message) => (
          <div class="agent-session-setting-notes">
            <Text role="alert">{message()}</Text>
            <Show when={!state.data}>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const agentId = props.agentId;
                  void save((api) => api.read(agentId));
                }}
              >
                {t("common.retry")}
              </Button>
            </Show>
          </div>
        )}
      </Show>
      <ConfirmDialog
        open={state.signingIn !== null}
        tone="default"
        title={t("agentSettings.memorySource.signInTitle", { name: signInName(), agent: props.agentName })}
        description={signInDescription()}
        confirmLabel={t("agentSettings.memorySource.signIn")}
        pendingLabel={t("agentSettings.memorySource.signingIn")}
        dismissWhilePending
        error={state.signingIn !== null ? (state.error ?? undefined) : undefined}
        onCancel={cancelSignIn}
        onConfirm={signIn}
      >
        <Show when={relay()} keyed>
          {(waitingRelay) => (
            <>
              <McpSignInRelayControls
                page={waitingRelay.page}
                onOpen={waitingRelay.open}
                onPaste={waitingRelay.paste}
              />
              <Show when={props.hostName}>{(hostName) => <McpSignInPageNote hostName={hostName()} />}</Show>
            </>
          )}
        </Show>
      </ConfirmDialog>
    </>
  );
}

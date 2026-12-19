import { Badge, Button, Field, Input, RadioGroup } from "@openbot/ui";
import { createSignal, createStore, Show } from "solid-js";
import { useText } from "../../text";
import { Stepper, WizardDialog } from "../settings/IntegrationLayout";
import { AgentSearchList } from "./MarketplaceAgentsDialog";
import type { MarketplaceAgent } from "./marketplace-model";
import { PluginIcon } from "./PluginIcon";

export interface T3CodeFound {
  mcpUrl: string;
  version: string | null;
}

export type T3CodeAddress = { url: string } | { problem: "invalid" | "notSecure" };

const LOOPBACK_HOSTS: ReadonlySet<string> = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function t3CodeAddress(value: string): T3CodeAddress {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return { problem: "invalid" };
  }
  if ((url.protocol !== "https:" && url.protocol !== "http:") || url.username || url.password)
    return { problem: "invalid" };
  if (url.protocol === "http:" && !LOOPBACK_HOSTS.has(url.hostname)) return { problem: "notSecure" };
  url.hash = "";
  if (url.pathname === "/") url.pathname = "/mcp";
  return { url: url.href };
}

function displayAddress(url: string): string {
  return url.replace(/^https?:\/\//u, "");
}

interface WhereState {
  choice: "here" | "other";
  address: string;
  problem: string;
}

interface StepProps {
  open: boolean;
  name: string;
  iconUrl: string;
  steps: readonly string[];
}

function T3CodeStepper(props: { steps: readonly string[]; current: number }) {
  const { t } = useText();
  return <Stepper steps={props.steps} current={props.current} label={t("marketplace.t3Code.steps")} />;
}

export function T3CodeWhereDialog(
  props: StepProps & {
    found: T3CodeFound | null;
    finding: boolean;
    hostName?: string | undefined;
    onContinue: (mcpUrl: string) => void;
    onError?: ((message: string) => void) | undefined;
    onCancel: () => void;
  },
) {
  const { t } = useText();
  const [state, setState] = createStore<WhereState>({ choice: "here", address: "", problem: "" });
  const choice = () => (state.choice === "here" && !props.found && !props.finding ? "other" : state.choice);
  const hereLabel = () =>
    props.hostName
      ? t("marketplace.t3Code.where.server", { name: props.hostName })
      : t("marketplace.t3Code.where.here");
  const missingHint = () =>
    props.hostName
      ? t("marketplace.t3Code.where.notRunningServerHint", { name: props.hostName })
      : t("marketplace.t3Code.where.notRunningHint");
  const hereHint = () => (props.found ? foundHint(props.found) : missingHint());
  const foundHint = (found: T3CodeFound) =>
    found.version
      ? t("marketplace.t3Code.where.foundHint", { address: displayAddress(found.mcpUrl), version: found.version })
      : displayAddress(found.mcpUrl);
  const submit = () => {
    if (choice() === "here") {
      if (props.found) props.onContinue(props.found.mcpUrl);
      return;
    }
    const read = t3CodeAddress(state.address);
    if ("url" in read) return props.onContinue(read.url);
    const message =
      read.problem === "notSecure" ? t("marketplace.t3Code.where.notSecure") : t("marketplace.t3Code.where.invalid");
    if (props.onError) return props.onError(message);
    setState((draft) => {
      draft.problem = message;
    });
  };
  return (
    <WizardDialog
      open={props.open}
      closeLabel={t("mcp.connect.close", { name: props.name })}
      onClose={props.onCancel}
      logo={<PluginIcon iconUrl={props.iconUrl} />}
      link="connecting"
      stepper={<T3CodeStepper steps={props.steps} current={0} />}
      title={t("marketplace.t3Code.where.title")}
      description={t("marketplace.t3Code.where.description")}
      onSubmit={submit}
      footer={
        <>
          <Button type="button" variant="outline" onClick={props.onCancel}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" disabled={choice() === "here" && !props.found}>
            {t("common.continue")}
          </Button>
        </>
      }
    >
      <RadioGroup.Root
        class="settings-mobile-route-choice"
        aria-label={t("marketplace.t3Code.where.choice")}
        value={choice()}
        onChange={(value) =>
          setState((draft) => {
            draft.choice = value === "here" ? "here" : "other";
            draft.problem = "";
          })
        }
      >
        <RadioGroup.Item class="settings-mobile-route-option" value="here" disabled={!props.found}>
          <RadioGroup.ItemInput />
          <RadioGroup.ItemControl class="settings-mobile-route-card">
            <span class="settings-mobile-route-dot" aria-hidden="true" />
            <span class="settings-mobile-route-text">
              <RadioGroup.ItemLabel class="settings-mobile-route-name">
                {hereLabel()}
                <Show
                  when={props.found}
                  fallback={
                    <Badge variant="secondary">
                      {props.finding ? t("marketplace.t3Code.where.looking") : t("marketplace.t3Code.where.notRunning")}
                    </Badge>
                  }
                >
                  <Badge variant="success-light">{t("marketplace.t3Code.where.found")}</Badge>
                </Show>
              </RadioGroup.ItemLabel>
              <RadioGroup.ItemDescription class="settings-mobile-route-hint">{hereHint()}</RadioGroup.ItemDescription>
            </span>
          </RadioGroup.ItemControl>
        </RadioGroup.Item>
        <RadioGroup.Item class="settings-mobile-route-option" value="other">
          <RadioGroup.ItemInput />
          <RadioGroup.ItemControl class="settings-mobile-route-card">
            <span class="settings-mobile-route-dot" aria-hidden="true" />
            <span class="settings-mobile-route-text">
              <RadioGroup.ItemLabel class="settings-mobile-route-name">
                {t("marketplace.t3Code.where.other")}
              </RadioGroup.ItemLabel>
              <RadioGroup.ItemDescription class="settings-mobile-route-hint">
                {t("marketplace.t3Code.where.otherHint")}
              </RadioGroup.ItemDescription>
            </span>
          </RadioGroup.ItemControl>
        </RadioGroup.Item>
      </RadioGroup.Root>
      <Show when={choice() === "other"}>
        <Field label={t("marketplace.t3Code.where.address")} error={state.problem || undefined}>
          <Input
            type="url"
            value={state.address}
            onInput={(event) =>
              setState((draft) => {
                draft.address = event.currentTarget.value;
                draft.problem = "";
              })
            }
          />
        </Field>
      </Show>
    </WizardDialog>
  );
}

export function T3CodeAgentsDialog(
  props: StepProps & {
    agents: readonly MarketplaceAgent[];
    busy: boolean;
    onDone: (agentIds: readonly string[] | null) => void;
    onClose: () => void;
  },
) {
  const { t } = useText();
  const [off, setOff] = createSignal<ReadonlySet<string>>(new Set());
  const done = () => {
    const chosen = props.agents.filter((agent) => !off().has(agent.id)).map((agent) => agent.id);
    props.onDone(chosen.length === props.agents.length ? null : chosen);
  };
  return (
    <WizardDialog
      open={props.open}
      wide
      closeLabel={t("mcp.connect.close", { name: props.name })}
      closeDisabled={props.busy}
      dismissible={!props.busy}
      onClose={props.onClose}
      logo={<PluginIcon iconUrl={props.iconUrl} />}
      link="connected"
      stepper={<T3CodeStepper steps={props.steps} current={2} />}
      title={t("marketplace.t3Code.agents.title")}
      description={t("marketplace.t3Code.agents.description")}
      footer={
        <Button type="button" disabled={props.busy} onClick={done}>
          {t("common.done")}
        </Button>
      }
    >
      <AgentSearchList
        agents={props.agents}
        label={t("marketplace.t3Code.agents.label")}
        checked={(agentId) => !off().has(agentId)}
        set={(agents, on) => {
          const next = new Set(off());
          for (const agent of agents) {
            if (on) next.delete(agent.id);
            else next.add(agent.id);
          }
          setOff(next);
        }}
        blocked={() => false}
        note={() => undefined}
      />
    </WizardDialog>
  );
}

export function T3CodeSignInStepper(props: { steps: readonly string[] }) {
  return <T3CodeStepper steps={props.steps} current={1} />;
}

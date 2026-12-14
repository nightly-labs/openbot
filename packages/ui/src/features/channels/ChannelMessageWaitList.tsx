import { Button, buttonVariants, ChevronDown, DropdownMenu, Hourglass } from "@openbot/ui";
import { createMemo, createSignal, createUniqueId, For, Show } from "solid-js";
import type { ComposerAgent } from "../../data";
import { useText } from "../../text";
import { AgentAvatar } from "../agents/AgentAvatar";

const SUMMARY_FACES = 3;

const waitKey = (wait: ChannelMessageWait) => wait.taskId;

export interface ChannelMessageWait {
  taskId: string;
  agentId: string;
  name: string;
  sentence: string;
  reason: string;
  reassignTo: readonly Pick<ComposerAgent, "id" | "name">[];
}

interface ChannelMessageWaitListProps {
  waits: readonly ChannelMessageWait[];
  agents: readonly ComposerAgent[];
  working: readonly string[];
  onReassign: (taskId: string, agentId: string) => void;
}

export function ChannelMessageWaitList(props: ChannelMessageWaitListProps) {
  return (
    <Show
      when={props.waits.length > 1}
      fallback={
        <For each={props.waits} keyed={waitKey}>
          {(wait) => <WaitLine wait={wait()} onReassign={props.onReassign} />}
        </For>
      }
    >
      <WaitSummary {...props} />
    </Show>
  );
}

function WaitLine(props: { wait: ChannelMessageWait; onReassign: ChannelMessageWaitListProps["onReassign"] }) {
  return (
    <div class="pending-send-status channel-message-wait" data-state="waiting">
      <span role="status" class="pending-send-label">
        <Hourglass aria-hidden="true" />
        {props.wait.sentence}
      </span>
      <AskSomeoneElse wait={props.wait} onReassign={props.onReassign} />
    </div>
  );
}

function WaitSummary(props: ChannelMessageWaitListProps) {
  const { t, format } = useText();
  const [open, setOpen] = createSignal(false);
  const expanded = () => (open() ? "true" : "false");
  const panelId = createUniqueId();
  const controls = () => (open() ? panelId : undefined);
  const agent = (agentId: string) => props.agents.find((candidate) => candidate.id === agentId);
  const agentIds = createMemo(() => [...new Set(props.waits.map((wait) => wait.agentId))]);
  const faces = () => agentIds().slice(0, SUMMARY_FACES);
  const hiddenFaces = () => agentIds().length - faces().length;
  const rows = createMemo(() => [
    ...props.waits.filter((wait) => wait.reassignTo.length),
    ...props.waits.filter((wait) => !wait.reassignTo.length),
  ]);
  return (
    <>
      <span class="sr-only" role="status">
        {t("channel.conversation.waitingCount", { count: props.waits.length })}
      </span>
      <Button
        variant="ghost"
        size="xs"
        class="channel-message-wait channel-wait-summary"
        aria-expanded={expanded()}
        aria-controls={controls()}
        onClick={() => {
          setOpen((current) => !current);
        }}
      >
        <Hourglass aria-hidden="true" />
        <span>{t("channel.conversation.waitingCount", { count: props.waits.length })}</span>
        <span class="channel-wait-faces" aria-hidden="true">
          <For each={faces()}>
            {(agentId) => <AgentAvatar agent={agent(agentId)} seed={agent(agentId)?.avatarSeed ?? agentId} />}
          </For>
          <Show when={hiddenFaces() > 0}>
            <span class="channel-wait-faces-count">
              {t("channel.conversation.moreWaiting", { count: hiddenFaces() })}
            </span>
          </Show>
        </span>
        <ChevronDown class="channel-wait-chevron" aria-hidden="true" />
      </Button>
      <Show when={open()}>
        <div class="channel-wait-panel" id={panelId}>
          <div class="channel-wait-card">
            <ul class="channel-wait-list">
              <For each={rows()} keyed={waitKey}>
                {(wait) => (
                  <li class="channel-wait-row">
                    <AgentAvatar
                      agent={agent(wait().agentId)}
                      seed={agent(wait().agentId)?.avatarSeed ?? wait().agentId}
                    />
                    <span class="channel-wait-copy">
                      <span class="channel-wait-name">{wait().name}</span>
                      <span class="channel-wait-reason">{wait().reason}</span>
                    </span>
                    <AskSomeoneElse wait={wait()} onReassign={props.onReassign} />
                  </li>
                )}
              </For>
            </ul>
            <Show when={props.working.length}>
              <p class="channel-wait-working">
                <span class="channel-wait-live" aria-hidden="true" />
                {t("channel.conversation.workingNow", { names: format.list([...props.working]) })}
              </p>
            </Show>
          </div>
        </div>
      </Show>
    </>
  );
}

function AskSomeoneElse(props: { wait: ChannelMessageWait; onReassign: ChannelMessageWaitListProps["onReassign"] }) {
  const { t } = useText();
  return (
    <Show when={props.wait.reassignTo.length}>
      <DropdownMenu.Root placement="top-end">
        <DropdownMenu.Trigger class={buttonVariants({ variant: "ghost", size: "xs" })}>
          {t("channel.conversation.askSomeoneElse")}
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <For each={props.wait.reassignTo}>
              {(agent) => (
                <DropdownMenu.Item onSelect={() => props.onReassign(props.wait.taskId, agent.id)}>
                  {agent.name}
                </DropdownMenu.Item>
              )}
            </For>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </Show>
  );
}

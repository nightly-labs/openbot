import type { ChannelPage, ChannelTaskWait } from "@openbot/contracts/ipc";
import type { ChannelLimitWait } from "@openbot/team-client/channel-limit-waits";
import { Button, ErrorReference } from "@openbot/ui";
import { SettingsPanel, SettingsPanelContent, SettingsPanelHeader } from "@openbot/ui/components/SettingsPanel";
import { ChannelAvatar } from "@openbot/ui/features/channels/ChannelAvatar";
import {
  type ChannelFolderCalls,
  ChannelFoldersPage,
  createChannelFolders,
} from "@openbot/ui/features/channels/ChannelFolders";
import { type ChannelMessageWait, ChannelMessageWaitList } from "@openbot/ui/features/channels/ChannelMessageWaitList";
import { ChannelStoppedTasks } from "@openbot/ui/features/channels/ChannelStoppedTasks";
import { type HostFolderPick, HostFolderPicker } from "@openbot/ui/features/conversation/HostFolderPicker";
import { sidebarUsageResetTime } from "@openbot/ui/features/sidebar/sidebar-filtering";
import { useText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, createStore, For, Show, untrack } from "solid-js";
import { createSidePanelWidth, readSidePanelWidth, saveSidePanelWidth } from "../../components/side-panel-width";
import { AgentMemoriesSettings } from "../conversation/AgentMemoriesSettings";
import { AgentRoutinesSettings } from "../conversation/AgentRoutinesSettings";
import type { ConversationChannelSettingsPaneProps } from "../conversation/conversation-types";
import { channelMemoriesPort } from "../conversation/memories-port";
import { desktopEventRoutinesApi } from "../conversation/routine-webhooks-api";
import { channelRoutinesPort, eventRoutinesPort } from "../conversation/routines-port";
import { ChannelEditor } from "./ChannelEditor";
import { channelWaitMessageId, stoppedChannelTasks } from "./channel-conversation-rows";
import { localChannelFolderCalls, remoteChannelFolderCalls } from "./channel-folders-port";
import { useChannels } from "./channels-context";

export interface ChannelRoutineHost {
  localHost: () => boolean;
  onceSchedule: () => boolean;
  eventsServerId: () => string | undefined;
  routineRecovery: () => boolean;
  webhookTests: () => boolean;
  webhookSenderSecret: () => boolean;
  webhookDomain: () => boolean;
}

function useOpenChannel(channelId: string) {
  const channels = useChannels();
  return () => {
    const page = channels.state.page;
    return page?.channel.id === channelId ? page : null;
  };
}

interface WaitText {
  name: string;
  sentence: string;
  reason: string;
}

function useWaitText(channelId: string) {
  const channels = useChannels();
  const { t, format } = useText();
  const agentName = (id: string | undefined) =>
    id === undefined ? undefined : channels.agents().find((agent) => agent.id === id)?.name;
  return (wait: ChannelTaskWait): WaitText | null => {
    const name = agentName(wait.agentId);
    if (!name) return null;
    if (wait.reason === "resource") {
      const holder = agentName(wait.holderAgentId);
      if (holder && wait.resource === "browser")
        return {
          name,
          sentence: t("channel.conversation.waitBrowser", { name, holder }),
          reason: t("channel.conversation.waitReasonBrowser", { holder }),
        };
      if (holder && wait.folderName)
        return {
          name,
          sentence: t("channel.conversation.waitFolder", { name, folder: wait.folderName, holder }),
          reason: t("channel.conversation.waitReasonFolder", { folder: wait.folderName, holder }),
        };
      return {
        name,
        sentence: t("channel.conversation.waitFull", { name }),
        reason: t("channel.conversation.waitReasonFull"),
      };
    }
    if (wait.reason === "channel-full") {
      const working = (wait.workingAgentIds ?? []).flatMap((id) => agentName(id) ?? []);
      return working.length
        ? {
            name,
            sentence: t("channel.conversation.waitPlace", { name, working: format.list(working) }),
            reason: t("channel.conversation.waitReasonPlace"),
          }
        : {
            name,
            sentence: t("channel.conversation.waitFull", { name }),
            reason: t("channel.conversation.waitReasonFull"),
          };
    }
    if (wait.reason === "agent-working")
      return {
        name,
        sentence: t("channel.conversation.waitWork", { name }),
        reason: t("channel.conversation.waitReasonWork"),
      };
    return wait.channelId === channelId
      ? {
          name,
          sentence: t("channel.conversation.waitHere", { name }),
          reason: t("channel.conversation.waitReasonHere"),
        }
      : {
          name,
          sentence: t("queue.hold.named", { name, channel: wait.channelName }),
          reason: t("channel.conversation.waitReasonElsewhere", { channel: wait.channelName }),
        };
  };
}

function useLimitWaitText() {
  const channels = useChannels();
  const { t, format } = useText();
  return (wait: ChannelLimitWait): WaitText | null => {
    const name = channels.agents().find((agent) => agent.id === wait.agentId)?.name;
    if (!name) return null;
    const reset =
      wait.resetsAt !== null && wait.resetsAt * 1_000 > Date.now()
        ? sidebarUsageResetTime(wait.resetsAt, format)
        : null;
    return reset
      ? {
          name,
          sentence: t("channel.conversation.waitLimitReset", { name, reset }),
          reason: t("channel.conversation.waitReasonLimitReset", { reset }),
        }
      : {
          name,
          sentence: t("channel.conversation.waitLimit", { name }),
          reason: t("channel.conversation.waitReasonLimit"),
        };
  };
}

type LimitWaits = () => readonly ChannelLimitWait[];

export function ChannelErrorNotice() {
  const channels = useChannels();
  const { t, sourceText } = useText();
  return (
    <Show when={channels.state.error}>
      {(error) => (
        <p role="alert">
          {sourceText(error())}
          <ErrorReference reference={channels.state.errorReference} />
          <Button variant="ghost" onClick={() => void channels.retry()}>
            {t("common.retry")}
          </Button>
        </p>
      )}
    </Show>
  );
}

export function ChannelHeaderTitle(props: { channelId: string; onOpenSettings: () => void }) {
  const channels = useChannels();
  const { t } = useText();
  const page = useOpenChannel(props.channelId);
  return (
    <Show when={page()}>
      {(current) => (
        <Button
          variant="ghost"
          size="sm"
          class="conversation-title channel-title no-drag"
          aria-label={t("channel.settings.title")}
          onClick={props.onOpenSettings}
          disabled={current().channel.archived}
        >
          <ChannelAvatar
            members={current().channel.members}
            agents={channels.agents()}
            icon={current().channel.icon}
            imageUrl={current().channel.imageUrl}
          />
          <span class="channel-header-copy">
            <h1 class="conversation-title-heading">{current().channel.name}</h1>
            <Show when={current().channel.title.trim()}>
              {(title) => <span class="channel-header-title">{title()}</span>}
            </Show>
          </span>
        </Button>
      )}
    </Show>
  );
}

export function ChannelEmptyState(props: { channelId: string }) {
  const channels = useChannels();
  const page = useOpenChannel(props.channelId);
  return (
    <Show when={page()}>
      {(current) => (
        <div class="channel-empty">
          <ChannelAvatar
            members={current().channel.members}
            agents={channels.agents()}
            icon={current().channel.icon}
            imageUrl={current().channel.imageUrl}
          />
          <h2>{current().channel.name}</h2>
          <Show when={current().channel.title}>
            <p class="channel-empty-title">{current().channel.title}</p>
          </Show>
          <Show when={current().channel.instructions}>
            <p>{current().channel.instructions}</p>
          </Show>
        </div>
      )}
    </Show>
  );
}

export function ChannelAboveComposer(props: { channelId: string; limitWaits: LimitWaits }) {
  const channels = useChannels();
  const { t } = useText();
  const page = useOpenChannel(props.channelId);
  const name = (id: string | null) =>
    channels.agents().find((agent) => agent.id === id)?.name ?? t("sidebar.section.unassigned");
  const resumeTask = (taskId: string, recipientAgentId: string | null) =>
    channels.command({
      type: recipientAgentId ? "reassign" : "resume",
      operationId: crypto.randomUUID(),
      channelId: props.channelId,
      taskId,
      recipientAgentId,
    });
  const cancelTask = (taskId: string) =>
    channels.command({
      type: "cancel",
      operationId: crypto.randomUUID(),
      channelId: props.channelId,
      taskId,
      recipientAgentId: null,
    });
  const scheduled = (current: ChannelPage) =>
    channels.taskRetrySupported() && !current.channel.archived
      ? current.tasks.filter((task) => task.state === "waiting" && task.retry?.at != null)
      : [];
  const onCancel = () => (channels.taskCancelSupported() ? cancelTask : undefined);
  const waitText = useWaitText(props.channelId);
  const limitWaitText = useLimitWaitText();
  const waitNotes = (current: ChannelPage) => [
    ...new Set([
      ...(current.waits ?? []).flatMap((wait) => {
        const text = channelWaitMessageId(current, wait) ? null : waitText(wait)?.sentence;
        return text ? [text] : [];
      }),
      ...props.limitWaits().flatMap((wait) => {
        const shown = current.messages.some((entry) => entry.id === wait.messageId);
        const text = shown ? null : limitWaitText(wait)?.sentence;
        return text ? [text] : [];
      }),
    ]),
  ];
  return (
    <Show when={page()}>
      {(current) => (
        <>
          <Show when={!current().channel.archived && !current().channel.members.length}>
            <p class="channel-wait-note">{t("channel.conversation.noMembers")}</p>
          </Show>
          <For each={waitNotes(current())}>
            {(text) => (
              <p class="channel-wait-note" role="status">
                {text}
              </p>
            )}
          </For>
          <ChannelStoppedTasks
            tasks={stoppedChannelTasks(current())}
            pending={channels.state.pending}
            agents={channels.agents()}
            settings={channels.retrySettings(current().channel)}
            scheduled={scheduled(current())}
            activity={current()
              .tasks.filter((task) => task.retry || task.error)
              .reverse()}
            onRetry={(taskId, revision, type) =>
              channels.command({ type, taskId, revision, channelId: props.channelId, operationId: crypto.randomUUID() })
            }
            members={current().channel.members}
            name={name}
            onResume={resumeTask}
            onCancel={onCancel()}
          />
        </>
      )}
    </Show>
  );
}

export function ChannelMessageWaits(props: {
  channelId: string;
  messageId: string;
  readOnly: () => boolean;
  limitWaits: LimitWaits;
}) {
  const channels = useChannels();
  const page = useOpenChannel(props.channelId);
  const waitText = useWaitText(props.channelId);
  const limitWaitText = useLimitWaitText();
  const messageWaits = createMemo(() => {
    const current = page();
    if (!current || current.channel.archived) return [];
    return (current.waits ?? []).filter((wait) => channelWaitMessageId(current, wait) === props.messageId);
  });
  const otherMembers = (wait: ChannelTaskWait) =>
    wait.reason === "agent-busy" && !props.readOnly()
      ? channels
          .agents()
          .filter(
            (agent) =>
              agent.id !== wait.agentId && page()?.channel.members.some((member) => member.agentId === agent.id),
          )
      : [];
  const waits = (): ChannelMessageWait[] => [
    ...messageWaits().flatMap((wait) => {
      const text = waitText(wait);
      return text ? [{ taskId: wait.taskId, agentId: wait.agentId, ...text, reassignTo: otherMembers(wait) }] : [];
    }),
    ...props.limitWaits().flatMap((wait) => {
      const text = wait.messageId === props.messageId ? limitWaitText(wait) : null;
      return text ? [{ taskId: wait.taskId, agentId: wait.agentId, ...text, reassignTo: [] }] : [];
    }),
  ];
  const working = () => {
    const ids = new Set(
      messageWaits().flatMap((wait) => (wait.reason === "channel-full" ? (wait.workingAgentIds ?? []) : [])),
    );
    return channels
      .agents()
      .filter((agent) => ids.has(agent.id))
      .map((agent) => agent.name);
  };
  const reassign = (taskId: string, recipientAgentId: string) =>
    void channels.command({
      type: "reassign",
      operationId: crypto.randomUUID(),
      channelId: props.channelId,
      taskId,
      recipientAgentId,
    });
  return (
    <ChannelMessageWaitList waits={waits()} agents={channels.agents()} working={working()} onReassign={reassign} />
  );
}

export function ChannelSettingsPane(
  props: ConversationChannelSettingsPaneProps & { channelId: string; routines: ChannelRoutineHost },
) {
  const channels = useChannels();
  const { t } = useText();
  const runtime = () => channels.port();
  const [panelWidth, setPanelWidth] = createSidePanelWidth();
  createEffect(panelWidth, (width) => {
    props.onWidthChange(width);
  });
  const page = useOpenChannel(props.channelId);
  createEffect(
    () => page()?.channel.archived === true,
    (archived) => {
      if (archived) props.onClose();
    },
  );
  const [panel, setPanel] = createStore({
    memories: { open: false, count: 0 },
    routines: { open: false, count: 0 },
    folders: { open: false },
  });
  const channelName = createMemo(() => page()?.channel.name ?? "");
  const [folderPick, setFolderPick] = createSignal<(HostFolderPick & { done: (path: string | null) => void }) | null>(
    null,
  );
  const finishFolderPick = (path: string | null) => {
    const pick = folderPick();
    setFolderPick(null);
    pick?.done(path);
  };
  const folderCalls = createMemo((): ChannelFolderCalls | undefined => {
    const mode = channels.foldersMode();
    const api = runtime().agent;
    const { listChannelFolders, addChannelFolder, removeChannelFolder, browseChannelFolders, chooseChannelFolder } =
      api;
    if (!mode || !listChannelFolders || !addChannelFolder || !removeChannelFolder || !browseChannelFolders)
      return undefined;
    const folders = { listChannelFolders, addChannelFolder, removeChannelFolder, browseChannelFolders };
    if (mode === "local")
      return chooseChannelFolder ? localChannelFolderCalls({ ...folders, chooseChannelFolder }) : undefined;
    return remoteChannelFolderCalls(
      folders,
      () =>
        new Promise((done) => {
          folderPick()?.done(null);
          const name = channelName();
          setFolderPick({
            mode: "add",
            agentName: name,
            title: t("dialog.chooseChannelFolder", { channel: name }),
            start: null,
            done,
          });
        }),
    );
  });
  const browsePickFolders = (path: string | null) => {
    const browse = runtime().agent.browseChannelFolders;
    if (!browse) return Promise.reject(new Error(t("agentSettings.folders.browse.failed")));
    return browse({ channelId: props.channelId, path });
  };
  const channelFolders = createChannelFolders(() => {
    const calls = folderCalls();
    return calls ? { channelId: props.channelId, channelName: channelName(), calls } : undefined;
  });
  createEffect(
    () => {
      const calls = folderCalls();
      const opened = panel.folders.open;
      return calls && { source: { channelId: props.channelId, channelName: untrack(channelName), calls }, opened };
    },
    (current) => channelFolders.load(current ? current.source : undefined),
  );
  const memoriesPort = createMemo(() => channelMemoriesPort(props.channelId, channelName(), runtime().agent));
  const routinesPort = createMemo(() => {
    const legacy = channelRoutinesPort(
      props.channelId,
      runtime().agent,
      props.routines.localHost(),
      props.routines.onceSchedule(),
    );
    const serverId = props.routines.eventsServerId();
    const eventApi =
      runtime().eventRoutines ??
      (serverId
        ? desktopEventRoutinesApi(
            serverId,
            props.routines.routineRecovery(),
            props.routines.webhookTests(),
            props.routines.webhookSenderSecret(),
            false,
            props.routines.webhookDomain(),
          )
        : undefined);
    return eventApi ? eventRoutinesPort({ kind: "channel", id: props.channelId }, eventApi, legacy) : legacy;
  });
  createEffect(memoriesPort, (port) => {
    const load = () => {
      void port.list().then((entries) => {
        setPanel((state) => {
          state.memories.count = entries.length;
        });
      });
    };
    load();
    return port.subscribe(load);
  });
  createEffect(routinesPort, (port) => {
    const load = () => {
      void port.list().then((entries) => {
        setPanel((state) => {
          state.routines.count = entries.length;
        });
      });
    };
    load();
    return port.subscribe(load);
  });
  return (
    <SettingsPanel
      onResizeEnd={saveSidePanelWidth}
      preferredWidth={readSidePanelWidth}
      id="channel-side-panel"
      label={t("channel.panel.label")}
      width={panelWidth()}
      maxWidth={props.maxWidth}
      onResize={setPanelWidth}
    >
      <Show when={!panel.routines.open && !panel.memories.open && !panel.folders.open}>
        <SettingsPanelHeader
          title={t("channel.settings.title")}
          onClose={props.onClose}
          closeLabel={t("channel.panel.close")}
        />
        <SettingsPanelContent>
          <ChannelEditor
            memoryCount={panel.memories.count}
            routineCount={panel.routines.count}
            onOpenMemories={() =>
              setPanel((state) => {
                state.memories.open = true;
              })
            }
            onOpenRoutines={() =>
              setPanel((state) => {
                state.routines.open = true;
              })
            }
            folders={folderCalls() ? channelFolders : undefined}
            onOpenFolders={() =>
              setPanel((state) => {
                state.folders.open = true;
              })
            }
          />
        </SettingsPanelContent>
      </Show>
      <Show when={panel.folders.open && folderCalls()}>
        <SettingsPanelHeader
          title={t("channel.settings.folders.title")}
          onBack={() =>
            setPanel((state) => {
              state.folders.open = false;
            })
          }
          onClose={props.onClose}
          closeLabel={t("channel.panel.close")}
        />
        <SettingsPanelContent>
          <ChannelFoldersPage folders={channelFolders} channelName={channelName()} />
        </SettingsPanelContent>
      </Show>
      <HostFolderPicker request={folderPick()} browse={browsePickFolders} onDone={finishFolderPick} />
      <AgentMemoriesSettings
        port={memoriesPort()}
        open={panel.memories.open}
        onBack={() =>
          setPanel((state) => {
            state.memories.open = false;
          })
        }
        onClose={props.onClose}
        onCountChange={(count) =>
          setPanel((state) => {
            state.memories.count = count;
          })
        }
      />
      <Show when={panel.routines.open}>
        <AgentRoutinesSettings
          port={routinesPort()}
          onCountChange={(count) =>
            setPanel((state) => {
              state.routines.count = count;
            })
          }
          onBack={() =>
            setPanel((state) => {
              state.routines.open = false;
            })
          }
          onClose={props.onClose}
        />
      </Show>
    </SettingsPanel>
  );
}

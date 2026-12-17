import { isKnownAgentProvider } from "@openbot/contracts/agent-providers";
import type { ClientAgentModelOption, WorkflowGraph, WorkflowNodeKind } from "@openbot/contracts/ipc";
import { Bubble, BubbleContent, Button, ChevronDown, ChevronUp, IconButton, Input, Redo2, Undo2, X } from "@openbot/ui";
import { createScrollFades } from "@openbot/ui/components/createScrollFades";
import { ProviderModelPicker } from "@openbot/ui/components/ProviderModelPicker";
import { TypingDots } from "@openbot/ui/components/TypingDots";
import { ComposerAddMenu } from "@openbot/ui/features/conversation/ComposerAddMenu";
import { ComposerAttachmentRow } from "@openbot/ui/features/conversation/ComposerAttachmentRow";
import { ComposerEditor } from "@openbot/ui/features/conversation/ComposerEditor";
import { ComposerSendControl } from "@openbot/ui/features/conversation/ComposerSendControl";
import { MessageBody } from "@openbot/ui/features/conversation/MessageRendering";
import { addItem } from "@openbot/ui/features/workflows/WorkflowAddMenu";
import type { WorkflowCatalogs } from "@openbot/ui/features/workflows/workflow-model";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { createEffect, createMemo, createSignal, For, flush, onCleanup, onSettled, Show, untrack } from "solid-js";
import { rowAttachments } from "../conversation/composer-draft";
import { PebbleMark, WorkflowBuilderOverlay } from "./WorkflowBuilderCursor";
import type { BuilderChangeItem } from "./workflow-builder-changes";
import { createPanelMorph, type MorphGoal } from "./workflow-builder-morph";
import {
  type BuilderCard,
  type BuilderEntry,
  type BuilderStep,
  builderItemName,
  createWorkflowBuilderSession,
  type WorkflowBuilderSessionApi,
} from "./workflow-builder-session";
import type { OwnSaveListener } from "./workflows-controller";
import type { WorkflowHost } from "./workflows-port";

const ONE_ROW_MAX_PX = 40;
const STICK_TO_END_PX = 48;

const CHANGE_TEXT = {
  added: "workflow.builder.change.added",
  changed: "workflow.builder.change.changed",
  removed: "workflow.builder.change.removed",
  linked: "workflow.builder.change.linked",
} as const;

function KindIcon(props: { kind: WorkflowNodeKind }) {
  return (
    <span class="wfn-menu-icon wfb-kind" data-kind={props.kind} aria-hidden="true">
      {addItem(props.kind).icon()}
    </span>
  );
}

function readSelection(
  stage: HTMLElement,
  graph: WorkflowGraph | undefined,
  fallback: (kind: WorkflowNodeKind) => string,
) {
  return [...stage.querySelectorAll<HTMLElement>(".wfn-node[data-node-id][data-selected]")].flatMap(
    (element): BuilderStep[] => {
      const id = element.dataset.nodeId ?? "";
      const node = graph?.nodes.find((entry) => entry.id === id);
      if (!node) return [];
      return [{ id, kind: node.kind, name: element.getAttribute("aria-label") ?? fallback(node.kind) }];
    },
  );
}

function createSelectedSteps(session: WorkflowBuilderSessionApi, graph: () => WorkflowGraph | undefined) {
  const { t } = useText();
  const [selected, setSelected] = createSignal<BuilderStep[]>([]);
  const fallback = (kind: WorkflowNodeKind) => t(addItem(kind).label);
  createEffect(
    () => session.stage(),
    (stage) => {
      if (!stage) return;
      const read = () => setSelected(readSelection(stage, untrack(graph), fallback));
      const observer = new MutationObserver(read);
      observer.observe(stage, { subtree: true, attributes: true, attributeFilter: ["data-selected"] });
      read();
      return () => observer.disconnect();
    },
  );
  return selected;
}

function StepChips(props: { steps: readonly BuilderStep[]; onRemove?: (id: string) => void }) {
  const { t } = useText();
  return (
    <Show when={props.steps.length > 0}>
      <ul class="wfb-chips" aria-label={t("workflow.builder.steps")}>
        <For each={props.steps}>
          {(step) => (
            <li class="wfb-chip">
              <KindIcon kind={step.kind} />
              <span class="wfb-chip-name">{step.name}</span>
              <Show when={props.onRemove}>
                {(remove) => (
                  <IconButton
                    label={t("workflow.builder.removeStep", { name: step.name })}
                    variant="ghost"
                    size="icon-xs"
                    class="wfb-chip-remove"
                    onClick={() => remove()(step.id)}
                  >
                    <X aria-hidden="true" />
                  </IconButton>
                )}
              </Show>
            </li>
          )}
        </For>
      </ul>
    </Show>
  );
}

function UndoToggle(props: { session: WorkflowBuilderSessionApi; card: BuilderCard }) {
  const { t } = useText();
  const locked = () =>
    props.session.working() || props.session.undoBusy(props.card.id) || props.session.undoBlocked(props.card.id);
  const label = () => (props.card.undone ? t("workflow.canvas.action.redo") : t("workflow.canvas.action.undo"));
  return (
    <Button
      variant="ghost"
      size="xs"
      class="wfb-change-toggle"
      disabled={locked()}
      onClick={(event: MouseEvent) => {
        if (event.detail > 1) return;
        void props.session.toggleUndo(props.card.id);
      }}
    >
      <Show when={props.card.undone} fallback={<Undo2 aria-hidden="true" />}>
        <Redo2 aria-hidden="true" />
      </Show>
      {label()}
    </Button>
  );
}

function ChangeItem(props: { session: WorkflowBuilderSessionApi; card: BuilderCard; item: BuilderChangeItem }) {
  const { t } = useText();
  const name = () => builderItemName(props.item);
  const gone = () => (props.card.undone ? props.item.change === "added" : props.item.change === "removed");
  return (
    <li>
      <Button
        variant="ghost"
        class="wfb-change-item"
        aria-label={t("workflow.builder.show", { name: name() })}
        disabled={gone()}
        onClick={() => props.session.show(props.item.id)}
      >
        <KindIcon kind={props.item.kind} />
        <span class="wfb-change-text">
          <span class="wfb-change-name">{name()}</span>
          <span class="wfb-change-detail">{t(CHANGE_TEXT[props.item.change])}</span>
        </span>
      </Button>
    </li>
  );
}

function ChangeList(props: { session: WorkflowBuilderSessionApi; card: BuilderCard }) {
  const { t } = useText();
  return (
    <div class="wfb-change" data-undone={props.card.undone ? "" : undefined}>
      <ul class="wfb-change-items" aria-label={t("workflow.builder.changes")}>
        <For each={props.card.items}>
          {(item) => <ChangeItem session={props.session} card={props.card} item={item} />}
        </For>
      </ul>
      <UndoToggle session={props.session} card={props.card} />
    </div>
  );
}

function BuilderMessage(props: {
  session: WorkflowBuilderSessionApi;
  entry: BuilderEntry & { message: NonNullable<BuilderEntry["message"]> };
}) {
  const own = () => props.entry.message.author === "you";
  const variant = () => (own() ? "secondary" : "muted");
  const align = () => (own() ? "end" : "start");
  const frame = (content: JSX.Element, imagesOnly: () => boolean) => (
    <Show when={!imagesOnly() || props.entry.steps.length > 0}>
      <Bubble align={align()} variant={variant()} class="agent-dock-bubble">
        <BubbleContent>
          <StepChips steps={props.entry.steps} />
          <div class="agent-dock-markdown wfb-body">{content}</div>
        </BubbleContent>
      </Bubble>
    </Show>
  );
  return (
    <div class="wfb-entry" data-own={own() ? "" : undefined}>
      <MessageBody
        message={props.entry.message}
        agents={[]}
        frame={frame}
        onSelectAgent={() => undefined}
        onOpenLink={props.session.openUrl}
        onPreview={(attachment) => props.session.openAttachment(attachment.id)}
        onAttachmentAction={(attachment) => props.session.openAttachment(attachment.id)}
      />
    </div>
  );
}

function BuilderEntryView(props: { session: WorkflowBuilderSessionApi; entry: BuilderEntry }) {
  const { t } = useText();
  const message = () => {
    const entry = props.entry;
    return entry.message ? { ...entry, message: entry.message } : undefined;
  };
  return (
    <>
      <Show when={message()}>{(entry) => <BuilderMessage session={props.session} entry={entry()} />}</Show>
      <Show when={props.entry.card}>
        {(card) => (
          <div class="wfb-detached">
            <ChangeList session={props.session} card={card()} />
          </div>
        )}
      </Show>
      <Show when={props.entry.note}>
        {(note) => (
          <p class="wfb-event" role="note">
            {t("workflow.builder.switched", { model: note().model })}
          </p>
        )}
      </Show>
    </>
  );
}

function BuilderModel(props: {
  session: WorkflowBuilderSessionApi;
  models: readonly ClientAgentModelOption[];
  status: WorkflowCatalogs["status"];
}) {
  const { t } = useText();
  const options = createMemo(() => [...props.models]);
  const knownRuntime = () => {
    const runtime = props.session.runtime();
    return runtime && isKnownAgentProvider(runtime.provider) ? { ...runtime, provider: runtime.provider } : undefined;
  };
  return (
    <Show when={knownRuntime()}>
      {(current) => (
        <div class="wfb-model">
          <ProviderModelPicker
            ariaLabel={t("workflow.builder.model")}
            provider={current().provider}
            value={current().model}
            reasoningEffort={current().reasoningEffort}
            modelOptions={options()}
            agentStatus={props.status}
            disabled={props.session.working()}
            onReasoningEffortChange={(reasoningEffort) => props.session.setRuntime({ ...current(), reasoningEffort })}
            onChange={(model, provider, _account, reasoningEffort) =>
              props.session.setRuntime({
                provider,
                model,
                reasoningEffort: reasoningEffort ?? current().reasoningEffort,
              })
            }
          />
        </div>
      )}
    </Show>
  );
}

function BuilderComposer(props: { session: WorkflowBuilderSessionApi; selected: readonly BuilderStep[] }) {
  const { t } = useText();
  const placeholder = () => t("workflow.builder.placeholder");
  const [removed, setRemoved] = createSignal<ReadonlySet<string>>(new Set());
  const [menuOpen, setMenuOpen] = createSignal(false);
  let picker: HTMLInputElement | undefined;
  createEffect(
    () => props.selected.map((step) => step.id).join(" "),
    () => {
      setRemoved(new Set<string>());
    },
  );
  const context = () => props.selected.filter((step) => !removed().has(step.id));
  const rowFiles = () => rowAttachments(props.session.draft(), props.session.attachments());
  const hasRow = () => rowFiles().length > 0 || props.session.pendingImages().length > 0;
  let form: HTMLFormElement | undefined;
  let label: HTMLDivElement | undefined;
  let compactWidth = 0;
  const textWidth = (target: HTMLElement) => {
    const surface = target.querySelector(".composer-editor-surface");
    if (!surface) return 0;
    const range = document.createRange();
    range.selectNodeContents(surface);
    return range.getBoundingClientRect().width;
  };
  const relayout = () => {
    const element = form;
    const target = label;
    if (!element || !target) return;
    const tall = target.getBoundingClientRect().height > ONE_ROW_MAX_PX;
    if (!element.hasAttribute("data-stacked")) {
      if (!tall) return;
      compactWidth = target.clientWidth;
      element.setAttribute("data-stacked", "");
      return;
    }
    if (!tall && textWidth(target) < compactWidth) element.removeAttribute("data-stacked");
  };
  const rows = new ResizeObserver(relayout);
  onCleanup(() => rows.disconnect());
  createEffect(
    () => props.session.draft(),
    () => {
      requestAnimationFrame(relayout);
    },
  );
  const watchRows = (element: HTMLDivElement) => {
    label = element;
    rows.disconnect();
    rows.observe(element);
  };
  const submit = () => {
    void props.session.send(context());
    setRemoved(new Set<string>());
  };
  const sendLabel = () => t("workflow.builder.send");
  return (
    <div class="composer-wrap agent-dock-composer-wrap wfb-composer">
      <StepChips steps={context()} onRemove={(id) => setRemoved((current) => new Set(current).add(id))} />
      <form
        ref={(element) => {
          form = element;
        }}
        class="composer agent-dock-composer"
        data-compact=""
        data-small=""
        data-has-attachments={hasRow() ? "" : undefined}
        onSubmit={(event: SubmitEvent) => {
          event.preventDefault();
          submit();
        }}
      >
        <ComposerAttachmentRow
          attachments={rowFiles()}
          pending={props.session.pendingImages()}
          removeDisabled={false}
          onRemove={(attachment) => props.session.removeAttachment(attachment.id)}
        />
        <div class="composer-input-label" ref={watchRows}>
          <ComposerEditor
            agentId={undefined}
            agents={[]}
            value={props.session.draft()}
            attachments={props.session.attachments()}
            placeholder={placeholder()}
            ariaLabel={placeholder()}
            disabled={false}
            onValueChange={(value) => props.session.setDraft(value)}
            onSubmit={submit}
            onPasteFiles={(files, selection) => props.session.addFiles(files, selection)}
            onOpenAttachment={(attachment) => props.session.openAttachment(attachment.id)}
          />
        </div>
        <div class="composer-toolbar">
          <ComposerAddMenu
            open={menuOpen()}
            onOpenChange={setMenuOpen}
            disabled={false}
            onAttach={() => picker?.click()}
          />
          <div class="composer-primary-actions">
            <ComposerSendControl
              stop={props.session.working()}
              onStop={() => props.session.stop()}
              label={sendLabel()}
              title={sendLabel()}
              disabled={!props.session.canSend()}
              busy={false}
            />
          </div>
        </div>
        <Input
          ref={(element) => {
            picker = element;
          }}
          class="sr-only"
          type="file"
          multiple
          tabindex={-1}
          aria-label={t("composer.add.files")}
          onChange={(event) => {
            const chosen = [...(event.currentTarget.files ?? [])];
            event.currentTarget.value = "";
            if (chosen.length > 0) void props.session.addFiles(chosen);
          }}
        />
      </form>
    </div>
  );
}

const draggedFiles = (event: DragEvent) => event.dataTransfer?.types.includes("Files") === true;

function createFileDrop(session: WorkflowBuilderSessionApi, target: () => HTMLElement | undefined) {
  const [over, setOver] = createSignal(false);
  onSettled(() => {
    const element = target();
    if (!element) return;
    let depth = 0;
    const enter = (event: DragEvent) => {
      if (!draggedFiles(event)) return;
      event.preventDefault();
      event.stopPropagation();
      depth += 1;
      setOver(true);
    };
    const move = (event: DragEvent) => {
      if (!draggedFiles(event)) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
    };
    const leave = (event: DragEvent) => {
      if (!draggedFiles(event)) return;
      event.stopPropagation();
      depth = Math.max(0, depth - 1);
      if (depth === 0) setOver(false);
    };
    const drop = (event: DragEvent) => {
      if (!draggedFiles(event)) return;
      event.preventDefault();
      event.stopPropagation();
      depth = 0;
      setOver(false);
      const files = [...(event.dataTransfer?.files ?? [])];
      if (files.length > 0) void session.addFiles(files);
    };
    element.addEventListener("dragenter", enter);
    element.addEventListener("dragover", move);
    element.addEventListener("dragleave", leave);
    element.addEventListener("drop", drop);
    return () => {
      element.removeEventListener("dragenter", enter);
      element.removeEventListener("dragover", move);
      element.removeEventListener("dragleave", leave);
      element.removeEventListener("drop", drop);
    };
  });
  return over;
}

function ChatLog(props: { session: WorkflowBuilderSessionApi }) {
  const { t } = useText();
  const fades = createScrollFades();
  onCleanup(() => fades.stop());
  let log: HTMLDivElement | undefined;
  let atEnd = true;
  createEffect(
    () => props.session.entries().at(-1)?.message?.author,
    (author) => {
      if (author === "you") atEnd = true;
    },
  );
  onSettled(() => {
    if (!log) return;
    const element = log;
    const toEnd = () => {
      if (atEnd) element.scrollTop = element.scrollHeight;
    };
    const onScroll = () => {
      atEnd = element.scrollHeight - element.scrollTop - element.clientHeight < STICK_TO_END_PX;
      fades.measure();
    };
    const observer = new MutationObserver(() => requestAnimationFrame(toEnd));
    observer.observe(element, { childList: true, subtree: true, characterData: true });
    const content = element.firstElementChild;
    const sizes = new ResizeObserver(() => {
      toEnd();
      fades.measure();
    });
    if (content) sizes.observe(content);
    element.addEventListener("scroll", onScroll, { passive: true });
    fades.bind(element);
    toEnd();
    return () => {
      observer.disconnect();
      sizes.disconnect();
      element.removeEventListener("scroll", onScroll);
    };
  });
  return (
    <div class="agent-dock-log">
      <div class={["agent-dock-messages wfb-messages", fades.classes()]} role="log" aria-live="polite" ref={log}>
        <div class="agent-dock-messages-content">
          <Show
            when={props.session.hasMessages() || props.session.working()}
            fallback={<p class="agent-dock-empty">{t("workflow.builder.empty", { name: props.session.name() })}</p>}
          >
            <For each={props.session.entries()} keyed={(entry) => entry.key}>
              {(entry) => <BuilderEntryView session={props.session} entry={entry()} />}
            </For>
          </Show>
        </div>
      </div>
    </div>
  );
}

interface PanelEdges {
  left: number;
  right: number;
  covers: boolean;
}

function panelEdges(box: HTMLElement, goal: MorphGoal | undefined, minimized: boolean): PanelEdges {
  const card = box.getBoundingClientRect();
  return {
    left: card.right - (goal?.width ?? card.width),
    right: card.right,
    covers: goal ? goal.covers : !minimized,
  };
}

function createPanelClearance(
  session: WorkflowBuilderSessionApi,
  panel: () => HTMLElement | undefined,
  minimized: () => boolean,
  goal: () => MorphGoal | undefined,
  onCover: (pixels: number) => void,
) {
  const [lifted, setLifted] = createSignal(false);
  let measure = () => {};
  createEffect(minimized, () => {
    measure();
  });
  onSettled(() => {
    const stage = session.stage();
    const tools = stage?.querySelector<HTMLElement>(".wfn-hud-tools");
    const zoom = stage?.querySelector<HTMLElement>(".wfn-hud-zoom");
    const box = panel();
    if (!stage || !box) return;
    measure = () => {
      const edges = panelEdges(box, goal(), untrack(minimized));
      onCover(edges.covers ? Math.max(0, stage.getBoundingClientRect().right - edges.left) : 0);
      stage.toggleAttribute(TOOLS_COMPACT, edges.covers);
      const next = tools ? toolsPlacement(stage, tools, zoom, edges) : { shift: 0, lifted: false };
      stage.style.setProperty(TOOLS_SHIFT, `${next.shift}px`);
      setLifted(next.lifted);
    };
    const observer = new ResizeObserver(() => measure());
    observer.observe(stage);
    observer.observe(box);
    if (tools) observer.observe(tools);
    measure();
    return () => {
      measure = () => {};
      observer.disconnect();
      stage.style.removeProperty(TOOLS_SHIFT);
      stage.removeAttribute(TOOLS_COMPACT);
      onCover(0);
    };
  });
  return { lifted, measure: () => measure() };
}

const TOOLS_SHIFT = "--wfb-tools-shift";
const TOOLS_COMPACT = "data-wfb-compact";

function toolsPlacement(
  stage: HTMLElement,
  tools: HTMLElement,
  zoom: HTMLElement | undefined | null,
  card: PanelEdges,
) {
  const area = stage.getBoundingClientRect();
  const width = tools.offsetWidth;
  const center = (tools.offsetParent?.getBoundingClientRect().left ?? area.left) + tools.offsetLeft;
  const gap = Math.max(0, area.right - card.right);
  if (center + width / 2 + gap <= card.left) return { shift: 0, lifted: false };
  const start = (zoom?.getBoundingClientRect().right ?? area.left) + gap;
  const end = card.left - gap;
  if (end - start < width) return { shift: 0, lifted: center + width / 2 > card.left };
  return { shift: Math.round((start + end) / 2 - center), lifted: false };
}

function BuilderPanel(props: {
  session: WorkflowBuilderSessionApi;
  graph: () => WorkflowGraph | undefined;
  models: readonly ClientAgentModelOption[];
  status: WorkflowCatalogs["status"];
  minimized: boolean;
  onMinimize: (minimized: boolean) => void;
  onCover: (pixels: number) => void;
}) {
  const { t } = useText();
  const selected = createSelectedSteps(props.session, props.graph);
  let panel: HTMLElement | undefined;
  let remeasure = () => {};
  const morph = createPanelMorph(() => remeasure());
  const dropping = createFileDrop(props.session, () => panel);
  const clearance = createPanelClearance(
    props.session,
    () => panel,
    () => props.minimized,
    morph.goal,
    props.onCover,
  );
  remeasure = clearance.measure;
  const toggleMinimized = () => {
    const box = panel;
    const next = !props.minimized;
    if (!box) return props.onMinimize(next);
    morph.resize(box, () => {
      props.onMinimize(next);
      flush();
    });
  };
  const minimizeFromKeyboard = () => {
    toggleMinimized();
    panel?.querySelector<HTMLElement>(".wfb-header .agent-dock-icon[aria-expanded]")?.focus();
  };
  props.session.setFit(() =>
    props.session
      .stage()
      ?.parentElement?.querySelector<HTMLButtonElement>(
        `button[aria-label="${CSS.escape(t("workflow.canvas.zoom.fit"))}"]`,
      )
      ?.click(),
  );
  const focusComposer = () =>
    panel
      ?.querySelector<HTMLElement>(".composer-input-label [contenteditable], .composer-input-label textarea")
      ?.focus();
  createEffect(
    () => props.minimized,
    (small, before) => {
      props.session.setPanelOpen(!small);
      if (before === true && !small) focusComposer();
    },
  );
  onSettled(() => {
    const box = panel;
    if (box) morph.enter(box);
    if (!untrack(() => props.minimized)) focusComposer();
    return () => {
      morph.dispose(box);
      props.session.setPanelOpen(false);
    };
  });
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || event.defaultPrevented || props.minimized) return;
    if (panel?.querySelector(".provider-model-trigger[aria-expanded='true']")) return;
    event.preventDefault();
    minimizeFromKeyboard();
  };
  return (
    <section
      ref={panel}
      class="wfb-panel"
      data-wfn-portal=""
      data-lifted={clearance.lifted() ? "" : undefined}
      data-minimized={props.minimized ? "" : undefined}
      aria-label={t("workflow.builder.title")}
      onKeyDown={onKeyDown}
    >
      <div class="agent-dock-chat">
        <header class="agent-dock-chat-header wfb-header">
          <PebbleMark />
          <div class="wfb-title">
            <strong>{props.session.name()}</strong>
            <Show
              when={props.session.working()}
              fallback={<BuilderModel session={props.session} models={props.models} status={props.status} />}
            >
              <span class="wfb-header-status" role="status">
                <TypingDots class="wfb-dots" />
                <span class="wfb-header-status-text">{props.session.status()}</span>
              </span>
            </Show>
          </div>
          <Show when={props.minimized && props.session.unread() > 0 && !props.session.working()}>
            <span class="wfb-badge">{props.session.unread()}</span>
          </Show>
          <IconButton
            label={t(props.minimized ? "workflow.builder.expand" : "workflow.builder.minimize")}
            variant="ghost"
            class="agent-dock-icon"
            aria-expanded={props.minimized ? "false" : "true"}
            onClick={toggleMinimized}
          >
            <Show when={props.minimized} fallback={<ChevronDown aria-hidden="true" />}>
              <ChevronUp aria-hidden="true" />
            </Show>
          </IconButton>
        </header>
        <ChatLog session={props.session} />
        <BuilderComposer session={props.session} selected={selected()} />
      </div>
      <Show when={dropping()}>
        <div class="attachment-drop-overlay wfb-drop">{t("conversation.view.drop")}</div>
      </Show>
    </section>
  );
}

export function WorkflowBuilder(props: {
  host: WorkflowHost;
  onOwnSave: (listener: OwnSaveListener) => () => void;
  workflowId: string;
  name: string;
  graph: WorkflowGraph | undefined;
  models: readonly ClientAgentModelOption[];
  status: WorkflowCatalogs["status"];
  runsOpen?: boolean | undefined;
  onCover: (pixels: number) => void;
}) {
  const session = createWorkflowBuilderSession({
    host: untrack(() => props.host),
    onOwnSave: untrack(() => props.onOwnSave),
    workflowId: untrack(() => props.workflowId),
    name: () => props.name,
    graph: () => props.graph,
    models: () => props.models,
  });
  const [minimized, setMinimized] = createSignal(true);
  createEffect(
    () => props.runsOpen === true,
    (open) => {
      if (open) setMinimized(true);
    },
  );
  return (
    <WorkflowBuilderOverlay session={session}>
      <BuilderPanel
        session={session}
        graph={() => props.graph}
        models={props.models}
        status={props.status}
        minimized={minimized()}
        onMinimize={setMinimized}
        onCover={props.onCover}
      />
    </WorkflowBuilderOverlay>
  );
}

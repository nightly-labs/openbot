import {
  WORKFLOW_CONCURRENCY_DEFAULT_LIMIT,
  WORKFLOW_CONCURRENCY_LIMIT_CHOICES,
  type WorkflowConcurrency,
  type WorkflowConcurrencyMode,
  type WorkflowQueuedEvent,
  type WorkflowQueuePage,
  type WorkflowRun,
  type WorkflowRunDetail,
  type WorkflowRunSource,
} from "@openbot/contracts/ipc";
import type { AppFormat, AppTextKey, AppTranslate } from "@openbot/i18n";
import {
  ArrowLeft,
  Button,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  CirclePause,
  History,
  Hourglass,
  IconButton,
  Input,
  LoaderCircle,
  Play,
  RadioGroup,
  RotateCcw,
  Search,
  Settings,
  SlidingTabs,
  Square,
  UserCheck,
  X,
} from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createEffect, createMemo, createSignal, For, Show } from "solid-js";
import { useText } from "../../text";
import { timeLabel } from "./WorkflowCanvasHud";

const QUEUED_SOURCE_LABEL: Record<WorkflowRunSource, AppTextKey> = {
  manual: "workflow.trigger.type.manual",
  schedule: "workflow.trigger.type.schedule",
  webhook: "workflow.trigger.type.webhook",
  github: "workflow.trigger.type.github",
  discord: "workflow.trigger.type.discord",
  telegram: "workflow.trigger.type.telegram",
  slack: "workflow.trigger.type.slack",
  email: "workflow.trigger.type.email",
};

function queuedItemLabel(t: AppTranslate, entry: WorkflowQueuedEvent): string {
  return entry.item || t(QUEUED_SOURCE_LABEL[entry.source]);
}

type DrawerView = "runs" | "options";
type StatusFilter = "all" | "approval" | "failed";

const SEARCH_THRESHOLD = 12;
const WAIT_INITIAL_LIMIT = 5;
const HISTORY_INITIAL_LIMIT = 6;
const PAGE_STEP = 20;
const SEARCH_DEBOUNCE_MS = 180;

export interface WorkflowRunsDrawerProps {
  open: boolean;
  onClose: () => void;
  workflowId: string;
  runs: readonly WorkflowRunDetail[];
  olderRuns: boolean;
  onLoadOlderRuns: () => void;
  queued: readonly WorkflowQueuedEvent[];
  queuedTotal: number;
  concurrency: WorkflowConcurrency;
  concurrencySupported: boolean;
  canRun: boolean;
  paused: boolean;
  viewing: number | null;
  runItem: (run: WorkflowRun) => string | undefined;
  onView: (runNumber: number | null) => void;
  onRun: () => void;
  onResume?: (() => void) | undefined;
  onStopRun: (runId: string) => void;
  onStopAllRuns?: (() => void) | undefined;
  onRetryStep: (stepId: string) => void;
  onRunQueued?: ((queueId: string) => void) | undefined;
  onRemoveQueued?: ((queueId: string) => void) | undefined;
  onClearQueue?: (() => void) | undefined;
  onQueryQueue?:
    | ((input: { limit: number; offset?: number; query?: string }) => Promise<WorkflowQueuePage>)
    | undefined;
  onSetConcurrency?: ((concurrency: WorkflowConcurrency) => Promise<boolean>) | undefined;
}

function formatElapsed(startedAt: string, nowMs: number): string {
  const startMs = Date.parse(startedAt);
  const seconds = Number.isFinite(startMs) ? Math.max(0, Math.floor((nowMs - startMs) / 1000)) : 0;
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${minutes}:${remainder < 10 ? "0" : ""}${remainder}`;
}

function retryableStepId(entry: WorkflowRunDetail): string | undefined {
  for (let index = entry.steps.length - 1; index >= 0; index -= 1) {
    const step = entry.steps[index];
    if (step && (step.status === "failed" || step.status === "stopped")) return step.id;
  }
  return undefined;
}

function ruleLabel(t: AppTranslate, format: AppFormat, concurrency: WorkflowConcurrency): string {
  if (concurrency.mode === "skip") return t("workflow.runs.rule.skip");
  if (concurrency.mode === "queue") return t("workflow.runs.rule.queue");
  return t("workflow.runs.rule.parallel", {
    limit: format.number(concurrency.limit ?? WORKFLOW_CONCURRENCY_DEFAULT_LIMIT),
  });
}

function SectionToggle(props: {
  title: string;
  count: number;
  collapsed: boolean;
  onToggle: () => void;
  trailing?: JSX.Element;
}) {
  const { format } = useText();
  return (
    <div class="wfn-runs-section-head">
      <Button
        variant="ghost"
        class="wfn-runs-section-toggle"
        aria-expanded={props.collapsed ? "false" : "true"}
        onClick={props.onToggle}
      >
        <span class="wfn-runs-section-chevron" aria-hidden="true">
          <Show when={props.collapsed} fallback={<ChevronDown />}>
            <ChevronRight />
          </Show>
        </span>
        <span class="wfn-runs-section-title">{props.title}</span>
        <span class="wfn-runs-section-badge">{format.number(props.count)}</span>
      </Button>
      {props.trailing}
    </div>
  );
}

function ConfirmBatchAction(props: {
  label: string;
  confirmLabel: string;
  confirming: boolean;
  onStart: () => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useText();
  return (
    <Show
      when={props.confirming}
      fallback={
        <Button variant="ghost" class="wfn-runs-section-action" onClick={props.onStart}>
          {props.label}
        </Button>
      }
    >
      <div class="wfn-runs-confirm-pair">
        <Button
          variant="ghost"
          class="wfn-runs-section-action wfn-runs-section-action-danger"
          onClick={props.onConfirm}
        >
          {props.confirmLabel}
        </Button>
        <IconButton label={t("workflow.runs.cancelConfirm")} variant="ghost" size="icon-xs" onClick={props.onCancel}>
          <X aria-hidden="true" />
        </IconButton>
      </div>
    </Show>
  );
}

function ConcurrencyOption(props: { value: WorkflowConcurrencyMode; title: string; description: string }) {
  return (
    <RadioGroup.Item class="wfn-runs-option" value={props.value}>
      <RadioGroup.ItemInput />
      <RadioGroup.ItemControl class="wfn-runs-option-card">
        <span class="wfn-runs-radio-ring" aria-hidden="true" />
        <span class="wfn-runs-option-copy">
          <RadioGroup.ItemLabel class="wfn-runs-option-title">{props.title}</RadioGroup.ItemLabel>
          <RadioGroup.ItemDescription class="wfn-runs-option-desc">{props.description}</RadioGroup.ItemDescription>
        </span>
      </RadioGroup.ItemControl>
    </RadioGroup.Item>
  );
}

export function WorkflowRunsDrawer(props: WorkflowRunsDrawerProps) {
  const { t, format } = useText();
  const [view, setView] = createSignal<DrawerView>("runs");
  const [query, setQuery] = createSignal("");
  const [statusFilter, setStatusFilter] = createSignal<StatusFilter>("all");
  const [collapsed, setCollapsed] = createSignal<Readonly<Record<"running" | "waiting" | "history", boolean>>>({
    running: false,
    waiting: false,
    history: false,
  });
  const [waitVisible, setWaitVisible] = createSignal(WAIT_INITIAL_LIMIT);
  const [historyVisible, setHistoryVisible] = createSignal(HISTORY_INITIAL_LIMIT);
  const [confirmStopAll, setConfirmStopAll] = createSignal(false);
  const [confirmClear, setConfirmClear] = createSignal(false);
  const [nowMs, setNowMs] = createSignal(Date.now());
  const [pendingRule, setPendingRule] = createSignal<WorkflowConcurrency | undefined>(undefined);
  const [extraQueue, setExtraQueue] = createSignal<readonly WorkflowQueuedEvent[]>([]);
  const [searchedQueue, setSearchedQueue] = createSignal<WorkflowQueuePage | undefined>(undefined);
  const [loadingQueue, setLoadingQueue] = createSignal(false);

  const activeConcurrency = createMemo<WorkflowConcurrency>(() => pendingRule() ?? props.concurrency);

  createEffect(
    () => props.workflowId,
    (id, previous) => {
      if (previous === undefined || id === previous) return;
      setView("runs");
      setQuery("");
      setStatusFilter("all");
      setWaitVisible(WAIT_INITIAL_LIMIT);
      setHistoryVisible(HISTORY_INITIAL_LIMIT);
      setConfirmStopAll(false);
      setConfirmClear(false);
      setPendingRule(undefined);
      setExtraQueue([]);
      setSearchedQueue(undefined);
    },
  );

  createEffect(
    () => props.open,
    (isOpen, previous) => {
      if (isOpen === previous) return;
      if (!isOpen) {
        setView("runs");
        setConfirmStopAll(false);
        setConfirmClear(false);
      }
    },
  );

  createEffect(
    () => props.queued,
    (next, previous) => {
      if (next === previous) return;
      setExtraQueue([]);
    },
  );

  const openRuns = createMemo(() =>
    props.runs
      .filter((entry) => entry.run.endedAt === null)
      .sort((left, right) => {
        const leftApproval = left.run.status === "approval" ? 0 : 1;
        const rightApproval = right.run.status === "approval" ? 0 : 1;
        if (leftApproval !== rightApproval) return leftApproval - rightApproval;
        return right.run.startedAt.localeCompare(left.run.startedAt);
      }),
  );

  const pastRuns = createMemo(() => props.runs.filter((entry) => entry.run.endedAt !== null));

  createEffect(
    () => props.open && openRuns().length > 0,
    (ticking) => {
      if (!ticking) return;
      setNowMs(Date.now());
      const interval = setInterval(() => setNowMs(Date.now()), 1_000);
      return () => clearInterval(interval);
    },
  );

  let searchSeq = 0;
  createEffect(
    () => ({
      open: props.open,
      text: query().trim(),
      hasRemoteMore: props.queuedTotal > props.queued.length,
      fetcher: props.onQueryQueue,
    }),
    ({ open, text, hasRemoteMore, fetcher }) => {
      searchSeq += 1;
      const ticket = searchSeq;
      if (!open || !text || !hasRemoteMore || !fetcher) {
        setSearchedQueue(undefined);
        return;
      }
      const timer = setTimeout(() => {
        setLoadingQueue(true);
        void fetcher({ limit: 25, offset: 0, query: text })
          .then((page) => {
            if (ticket === searchSeq) setSearchedQueue(page);
          })
          .catch(() => undefined)
          .finally(() => {
            if (ticket === searchSeq) setLoadingQueue(false);
          });
      }, SEARCH_DEBOUNCE_MS);
      return () => clearTimeout(timer);
    },
  );

  const combinedQueue = createMemo<readonly WorkflowQueuedEvent[]>(() => {
    const extras = extraQueue();
    if (extras.length === 0) return props.queued;
    const seen = new Set(props.queued.map((entry) => entry.id));
    return [...props.queued, ...extras.filter((entry) => !seen.has(entry.id))];
  });

  const labelForRun = (run: WorkflowRun) =>
    props.runItem(run) ?? t("workflow.canvas.run.number", { number: format.number(run.number) });

  const normalizedQuery = createMemo(() => query().trim().toLowerCase());

  const matchesRun = (entry: WorkflowRunDetail) => {
    const q = normalizedQuery();
    if (!q) return true;
    const item = labelForRun(entry.run).toLowerCase();
    const num = `#${entry.run.number}`;
    return item.includes(q) || num.includes(q) || entry.run.source.toLowerCase().includes(q);
  };

  const approvalCount = createMemo(() => openRuns().filter((entry) => entry.run.status === "approval").length);
  const failedCount = createMemo(() => pastRuns().filter((entry) => entry.run.status === "failed").length);
  const totalCount = createMemo(() => props.runs.length + props.queuedTotal);
  const showSearch = createMemo(() => totalCount() > SEARCH_THRESHOLD || normalizedQuery().length > 0);

  const showsEverything = createMemo(() => statusFilter() === "all" && normalizedQuery().length === 0);

  const filteredOpen = createMemo(() => {
    const filter = statusFilter();
    if (filter === "failed") return [];
    return openRuns().filter((entry) => {
      if (filter === "approval" && entry.run.status !== "approval") return false;
      return matchesRun(entry);
    });
  });

  const filteredQueued = createMemo<readonly WorkflowQueuedEvent[]>(() => {
    if (statusFilter() !== "all") return [];
    const q = normalizedQuery();
    if (q) {
      const remote = searchedQueue();
      if (remote) return remote.items;
      return combinedQueue().filter(
        (entry) => queuedItemLabel(t, entry).toLowerCase().includes(q) || entry.source.toLowerCase().includes(q),
      );
    }
    return combinedQueue();
  });

  const filteredQueuedTotal = createMemo(() => {
    if (statusFilter() !== "all") return 0;
    const q = normalizedQuery();
    if (q) {
      const remote = searchedQueue();
      if (remote) return remote.total;
      return filteredQueued().length;
    }
    return Math.max(props.queuedTotal, combinedQueue().length);
  });

  const filteredHistory = createMemo(() => {
    const filter = statusFilter();
    if (filter === "approval") return [];
    return pastRuns().filter((entry) => {
      if (filter === "failed" && entry.run.status !== "failed") return false;
      return matchesRun(entry);
    });
  });

  const viewedRun = createMemo(() => {
    if (props.viewing === null) return undefined;
    return props.runs.find((entry) => entry.run.number === props.viewing);
  });

  const isEmpty = createMemo(() => props.runs.length === 0 && props.queuedTotal === 0);
  const hasAnyMatches = createMemo(
    () => filteredOpen().length > 0 || filteredQueued().length > 0 || filteredHistory().length > 0,
  );

  const toggleSection = (section: "running" | "waiting" | "history") => {
    setCollapsed((current) => ({ ...current, [section]: !current[section] }));
  };

  const canConfigure = () => props.concurrencySupported && props.onSetConcurrency !== undefined;

  createEffect(
    () => `${props.concurrency.mode}:${props.concurrency.limit ?? ""}`,
    (next, previous) => {
      if (previous === undefined || next === previous) return;
      setPendingRule(undefined);
    },
  );

  const applyConcurrency = async (next: WorkflowConcurrency) => {
    const save = props.onSetConcurrency;
    if (!save) return;
    setPendingRule(next);
    const ok = await save(next);
    if (!ok) setPendingRule(undefined);
  };

  const pickMode = (mode: WorkflowConcurrencyMode) => {
    const current = activeConcurrency();
    const next: WorkflowConcurrency =
      mode === "parallel" ? { mode: "parallel", limit: current.limit ?? WORKFLOW_CONCURRENCY_DEFAULT_LIMIT } : { mode };
    void applyConcurrency(next);
  };

  const pickLimit = (limit: number) => {
    void applyConcurrency({ mode: "parallel", limit });
  };

  const loadMoreQueue = () => {
    const nextLimit = waitVisible() + PAGE_STEP;
    setWaitVisible(nextLimit);
    const loaded = filteredQueued().length;
    const total = filteredQueuedTotal();
    const fetcher = props.onQueryQueue;
    if (nextLimit <= loaded || loaded >= total || !fetcher || loadingQueue()) return;
    setLoadingQueue(true);
    const q = normalizedQuery();
    void fetcher({ limit: Math.min(100, nextLimit - loaded), offset: loaded, ...(q ? { query: q } : {}) })
      .then((page) => {
        if (q) {
          setSearchedQueue((previous) =>
            previous ? { items: [...previous.items, ...page.items], total: page.total } : page,
          );
        } else {
          setExtraQueue((previous) => [...previous, ...page.items]);
        }
      })
      .catch(() => undefined)
      .finally(() => setLoadingQueue(false));
  };

  const loadMoreHistory = () => {
    const nextLimit = historyVisible() + PAGE_STEP;
    setHistoryVisible(nextLimit);
    if (nextLimit > pastRuns().length && props.olderRuns) {
      props.onLoadOlderRuns();
    }
  };

  let drawer: HTMLElement | undefined;

  const escapeTargetsDrawer = (target: EventTarget | null) =>
    target === document.body ||
    target === document.documentElement ||
    (target instanceof Node && drawer?.contains(target) === true);

  createEffect(
    () => props.open,
    (isOpen) => {
      if (!isOpen) return;
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key !== "Escape" || event.defaultPrevented || !escapeTargetsDrawer(event.target)) return;
        if (document.querySelector("[role=dialog], [role=alertdialog], [role=menu]")) return;
        event.preventDefault();
        if (view() === "options") setView("runs");
        else props.onClose();
      };
      window.addEventListener("keydown", onKeyDown);
      return () => window.removeEventListener("keydown", onKeyDown);
    },
  );

  const impactNote = () => {
    const rule = activeConcurrency();
    const running = openRuns().length;
    const waiting = props.queuedTotal;
    if (running === 0 && waiting === 0) return t("workflow.runs.options.impact.idle");
    if (rule.mode === "skip") {
      return t("workflow.runs.options.impact.skip", { running: format.number(running) });
    }
    if (rule.mode === "queue") {
      return t("workflow.runs.options.impact.queue", {
        running: format.number(running),
        waiting: format.number(waiting),
      });
    }
    return t("workflow.runs.options.impact.parallel", {
      running: format.number(running),
      waiting: format.number(waiting),
      limit: format.number(rule.limit ?? WORKFLOW_CONCURRENCY_DEFAULT_LIMIT),
    });
  };

  const visibleWaiting = createMemo(() => filteredQueued().slice(0, waitVisible()));
  const waitingLeft = createMemo(() => Math.max(0, filteredQueuedTotal() - visibleWaiting().length));

  const visibleHistory = createMemo(() => filteredHistory().slice(0, historyVisible()));
  const historyLeftLocal = createMemo(() => Math.max(0, filteredHistory().length - visibleHistory().length));

  const currentRuleText = () => ruleLabel(t, format, activeConcurrency());

  const onTabChange = (value: string) => {
    if (value === "all" || value === "approval" || value === "failed") setStatusFilter(value);
  };

  return (
    <Show when={props.open}>
      <aside
        ref={(element) => {
          drawer = element;
        }}
        class="wfn-runs-drawer"
        aria-label={t("workflow.canvas.run.list")}
        onPointerDown={(event) => event.stopPropagation()}
        onWheel={(event) => event.stopPropagation()}
      >
        <Show
          when={view() === "runs"}
          fallback={
            <>
              <header class="wfn-runs-head wfn-runs-head-bordered">
                <div class="wfn-runs-head-back">
                  <IconButton
                    label={t("workflow.runs.back")}
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setView("runs")}
                  >
                    <ArrowLeft aria-hidden="true" />
                  </IconButton>
                  <h2 class="wfn-runs-title">{t("workflow.runs.options.title")}</h2>
                </div>
                <IconButton label={t("workflow.runs.close")} variant="ghost" size="icon-sm" onClick={props.onClose}>
                  <X aria-hidden="true" />
                </IconButton>
              </header>
              <div class="wfn-runs-scroll">
                <div class="wfn-runs-options-root">
                  <p class="wfn-runs-options-sub">{t("workflow.runs.options.subtitle")}</p>
                  <RadioGroup.Root
                    class="wfn-runs-options-cards"
                    aria-label={t("workflow.runs.options.title")}
                    value={activeConcurrency().mode}
                    onChange={(value) => {
                      if (value === "skip" || value === "queue" || value === "parallel") pickMode(value);
                    }}
                  >
                    <ConcurrencyOption
                      value="skip"
                      title={t("workflow.runs.options.skip.title")}
                      description={t("workflow.runs.options.skip.description")}
                    />
                    <ConcurrencyOption
                      value="queue"
                      title={t("workflow.runs.options.queue.title")}
                      description={t("workflow.runs.options.queue.description")}
                    />
                    <ConcurrencyOption
                      value="parallel"
                      title={t("workflow.runs.options.parallel.title")}
                      description={t("workflow.runs.options.parallel.description")}
                    />
                  </RadioGroup.Root>
                  <Show when={activeConcurrency().mode === "parallel"}>
                    <fieldset class="wfn-runs-at-most">
                      <legend class="wfn-runs-at-most-label">{t("workflow.runs.options.atMost")}</legend>
                      <div class="wfn-runs-at-most-row">
                        <For each={WORKFLOW_CONCURRENCY_LIMIT_CHOICES}>
                          {(choice) => {
                            const selected = () =>
                              (activeConcurrency().limit ?? WORKFLOW_CONCURRENCY_DEFAULT_LIMIT) === choice;
                            return (
                              <Button
                                variant="ghost"
                                class="wfn-runs-limit-btn"
                                aria-pressed={selected() ? "true" : "false"}
                                onClick={() => pickLimit(choice)}
                              >
                                {format.number(choice)}
                              </Button>
                            );
                          }}
                        </For>
                      </div>
                    </fieldset>
                  </Show>
                  <p class="wfn-runs-impact-note">{impactNote()}</p>
                </div>
              </div>
            </>
          }
        >
          <header class="wfn-runs-head wfn-runs-head-bordered">
            <div class="wfn-runs-head-title-group">
              <h2 class="wfn-runs-title">{t("workflow.canvas.run.list")}</h2>
              <Show when={canConfigure()}>
                <Button
                  variant="ghost"
                  class="wfn-runs-rule-chip"
                  aria-label={t("workflow.runs.rule.change", { rule: currentRuleText() })}
                  onClick={() => setView("options")}
                >
                  {currentRuleText()}
                </Button>
              </Show>
            </div>
            <div class="wfn-runs-head-actions">
              <Show when={canConfigure()}>
                <IconButton
                  label={t("workflow.runs.settings.open")}
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setView("options")}
                >
                  <Settings aria-hidden="true" />
                </IconButton>
              </Show>
              <IconButton label={t("workflow.runs.close")} variant="ghost" size="icon-sm" onClick={props.onClose}>
                <X aria-hidden="true" />
              </IconButton>
            </div>
          </header>

          <Show when={props.paused}>
            <div class="wfn-runs-paused-banner">
              <CirclePause class="wfn-runs-paused-icon" aria-hidden="true" />
              <span class="wfn-runs-paused-text">{t("workflow.runs.paused")}</span>
              <Show when={props.onResume}>
                {(resume) => (
                  <Button variant="ghost" size="xs" onClick={() => resume()()}>
                    {t("workflow.canvas.resume")}
                  </Button>
                )}
              </Show>
            </div>
          </Show>

          <Show when={showSearch()}>
            <div class="wfn-runs-filter-bar">
              <div class="wfn-runs-search-wrap">
                <Search class="wfn-runs-search-icon" aria-hidden="true" />
                <Input
                  type="search"
                  size="sm"
                  class="wfn-runs-search-input"
                  value={query()}
                  placeholder={t("workflow.runs.search")}
                  aria-label={t("workflow.runs.search")}
                  onInput={(event) => setQuery(event.currentTarget.value)}
                />
                <Show when={query().length > 0}>
                  <IconButton
                    label={t("workflow.runs.searchClear")}
                    variant="ghost"
                    size="icon-xs"
                    class="wfn-runs-search-clear"
                    onClick={() => setQuery("")}
                  >
                    <X aria-hidden="true" />
                  </IconButton>
                </Show>
              </div>
              <Show when={approvalCount() > 0 || failedCount() > 0}>
                <SlidingTabs.Root value={statusFilter()} onChange={onTabChange}>
                  <SlidingTabs.List class="wfn-runs-status-tabs" aria-label={t("workflow.runs.filter.label")}>
                    <SlidingTabs.Trigger value="all">{t("workflow.runs.filter.all")}</SlidingTabs.Trigger>
                    <Show when={approvalCount() > 0}>
                      <SlidingTabs.Trigger value="approval">
                        {t("workflow.runs.filter.approval")}
                        <span class="wfn-runs-tab-count">{format.number(approvalCount())}</span>
                      </SlidingTabs.Trigger>
                    </Show>
                    <Show when={failedCount() > 0}>
                      <SlidingTabs.Trigger value="failed">
                        {t("workflow.runs.filter.failed")}
                        <span class="wfn-runs-tab-count">{format.number(failedCount())}</span>
                      </SlidingTabs.Trigger>
                    </Show>
                  </SlidingTabs.List>
                </SlidingTabs.Root>
              </Show>
            </div>
          </Show>

          <Show when={viewedRun()}>
            {(entry) => (
              <div class="wfn-runs-viewing-banner">
                <span class="wfn-runs-viewing-text">
                  {t("workflow.runs.viewing", { item: labelForRun(entry().run) })}
                </span>
                <Button variant="ghost" size="xs" onClick={() => props.onView(null)}>
                  {t("workflow.runs.backToLatest")}
                </Button>
              </div>
            )}
          </Show>

          <div class="wfn-runs-scroll">
            <Show
              when={!isEmpty()}
              fallback={
                <div class="wfn-runs-empty-state">
                  <History class="wfn-runs-empty-icon" aria-hidden="true" />
                  <p class="wfn-runs-empty-title">{t("workflow.runs.empty")}</p>
                  <Show when={props.canRun}>
                    <Button size="sm" onClick={props.onRun}>
                      <Play aria-hidden="true" />
                      {t("workflow.trigger.runWorkflow")}
                    </Button>
                  </Show>
                </div>
              }
            >
              <Show
                when={hasAnyMatches()}
                fallback={
                  <p class="wfn-runs-empty-filter">
                    {normalizedQuery()
                      ? t("workflow.runs.noMatches", { query: query().trim() })
                      : t("workflow.runs.noFilterMatches")}
                  </p>
                }
              >
                <Show when={filteredOpen().length > 0}>
                  <section class="wfn-runs-section">
                    <SectionToggle
                      title={t("workflow.node.running")}
                      count={filteredOpen().length}
                      collapsed={collapsed().running}
                      onToggle={() => toggleSection("running")}
                      trailing={
                        <Show when={showsEverything() && openRuns().length >= 2 && props.onStopAllRuns}>
                          {(stopAll) => (
                            <ConfirmBatchAction
                              label={t("workflow.runs.stopAll")}
                              confirmLabel={t("workflow.runs.stopAllConfirm", {
                                count: format.number(openRuns().length),
                              })}
                              confirming={confirmStopAll()}
                              onStart={() => setConfirmStopAll(true)}
                              onCancel={() => setConfirmStopAll(false)}
                              onConfirm={() => {
                                setConfirmStopAll(false);
                                stopAll()();
                              }}
                            />
                          )}
                        </Show>
                      }
                    />
                    <Show when={!collapsed().running}>
                      <ul class="wfn-runs-group-card">
                        <For each={filteredOpen()}>
                          {(entry) => {
                            const approval = () => entry.run.status === "approval";
                            const itemText = () => labelForRun(entry.run);
                            const active = () => props.viewing === entry.run.number;
                            return (
                              <li class="wfn-runs-group-item">
                                <div class="wfn-runs-row-wrap" data-active={active() ? "" : undefined}>
                                  <Button
                                    variant="ghost"
                                    class="wfn-runs-row wfn-runs-row-interactive"
                                    onClick={() => props.onView(active() ? null : entry.run.number)}
                                  >
                                    <span
                                      class="wfn-runs-row-icon"
                                      data-state={approval() ? "approval" : "running"}
                                      aria-hidden="true"
                                    >
                                      <Show when={approval()} fallback={<LoaderCircle class="wfn-hud-spin" />}>
                                        <UserCheck />
                                      </Show>
                                    </span>
                                    <span class="wfn-runs-row-item">{itemText()}</span>
                                    <Show when={approval()}>
                                      <span class="wfn-runs-pill-next">{t("workflow.runs.filter.approval")}</span>
                                    </Show>
                                    <span class="wfn-runs-row-time" data-state={approval() ? "approval" : "running"}>
                                      {formatElapsed(entry.run.startedAt, nowMs())}
                                    </span>
                                  </Button>
                                  <IconButton
                                    label={t("workflow.runs.stopRun", { item: itemText() })}
                                    variant="ghost"
                                    size="icon-xs"
                                    class="wfn-runs-row-action"
                                    onClick={() => props.onStopRun(entry.run.id)}
                                  >
                                    <Square aria-hidden="true" />
                                  </IconButton>
                                </div>
                              </li>
                            );
                          }}
                        </For>
                      </ul>
                    </Show>
                  </section>
                </Show>

                <Show when={filteredQueued().length > 0}>
                  <section class="wfn-runs-section">
                    <SectionToggle
                      title={t("workflow.runs.section.waiting")}
                      count={filteredQueuedTotal()}
                      collapsed={collapsed().waiting}
                      onToggle={() => toggleSection("waiting")}
                      trailing={
                        <Show when={showsEverything() && filteredQueuedTotal() > 0 && props.onClearQueue}>
                          {(clearAll) => (
                            <ConfirmBatchAction
                              label={t("workflow.runs.clear")}
                              confirmLabel={t("workflow.runs.clearConfirm", {
                                count: format.number(filteredQueuedTotal()),
                              })}
                              confirming={confirmClear()}
                              onStart={() => setConfirmClear(true)}
                              onCancel={() => setConfirmClear(false)}
                              onConfirm={() => {
                                setConfirmClear(false);
                                clearAll()();
                              }}
                            />
                          )}
                        </Show>
                      }
                    />
                    <Show when={!collapsed().waiting}>
                      <ul class="wfn-runs-group-card">
                        <For each={visibleWaiting()}>
                          {(item, index) => {
                            const canTrigger = () => props.onRunQueued !== undefined;
                            const first = () => index() === 0 && !normalizedQuery();
                            return (
                              <li class="wfn-runs-group-item">
                                <div class="wfn-runs-row-wrap" data-queue-trigger={canTrigger() ? "" : undefined}>
                                  <Button
                                    variant="ghost"
                                    class={canTrigger() ? "wfn-runs-row wfn-runs-row-interactive" : "wfn-runs-row"}
                                    disabled={!canTrigger()}
                                    onClick={() => props.onRunQueued?.(item.id)}
                                  >
                                    <span
                                      class="wfn-runs-row-icon wfn-runs-wait-icon"
                                      data-state="waiting"
                                      aria-hidden="true"
                                    >
                                      <Hourglass class="wfn-runs-icon-idle" />
                                      <Play class="wfn-runs-icon-hover" />
                                    </span>
                                    <span class="wfn-runs-row-item">{queuedItemLabel(t, item)}</span>
                                    <Show when={first()}>
                                      <span class="wfn-runs-pill-next">{t("workflow.runs.next")}</span>
                                    </Show>
                                    <Show when={canTrigger()}>
                                      <span class="wfn-runs-wait-hint">{t("workflow.trigger.runNow")}</span>
                                    </Show>
                                    <span class="wfn-runs-row-time wfn-runs-wait-time">
                                      {timeLabel(t, format, item.receivedAt)}
                                    </span>
                                  </Button>
                                  <Show when={props.onRemoveQueued}>
                                    {(removeQueued) => (
                                      <IconButton
                                        label={t("workflow.runs.removeQueued", { item: queuedItemLabel(t, item) })}
                                        variant="ghost"
                                        size="icon-xs"
                                        class="wfn-runs-row-action"
                                        onClick={() => removeQueued()(item.id)}
                                      >
                                        <X aria-hidden="true" />
                                      </IconButton>
                                    )}
                                  </Show>
                                </div>
                              </li>
                            );
                          }}
                        </For>
                        <Show when={waitingLeft() > 0}>
                          <li class="wfn-runs-group-item">
                            <Button
                              variant="ghost"
                              class="wfn-runs-more-row"
                              disabled={loadingQueue()}
                              onClick={loadMoreQueue}
                            >
                              {t("workflow.runs.showMore", {
                                count: format.number(Math.min(PAGE_STEP, waitingLeft())),
                                left: format.number(waitingLeft()),
                              })}
                            </Button>
                          </li>
                        </Show>
                      </ul>
                    </Show>
                  </section>
                </Show>

                <Show when={filteredHistory().length > 0}>
                  <section class="wfn-runs-section">
                    <SectionToggle
                      title={t("workflow.canvas.run.history")}
                      count={filteredHistory().length}
                      collapsed={collapsed().history}
                      onToggle={() => toggleSection("history")}
                    />
                    <Show when={!collapsed().history}>
                      <ul class="wfn-runs-group-card">
                        <For each={visibleHistory()}>
                          {(entry) => {
                            const itemText = () => labelForRun(entry.run);
                            const active = () => props.viewing === entry.run.number;
                            const failed = () => entry.run.status === "failed";
                            const stopped = () => entry.run.status === "stopped";
                            const retryId = () => (failed() ? retryableStepId(entry) : undefined);
                            return (
                              <li class="wfn-runs-group-item">
                                <div class="wfn-runs-row-wrap" data-active={active() ? "" : undefined}>
                                  <Button
                                    variant="ghost"
                                    class="wfn-runs-row wfn-runs-row-interactive"
                                    onClick={() => props.onView(active() ? null : entry.run.number)}
                                  >
                                    <span
                                      class="wfn-runs-row-icon"
                                      data-state={failed() ? "failed" : undefined}
                                      aria-hidden="true"
                                    >
                                      <Show
                                        when={failed()}
                                        fallback={
                                          <Show when={stopped()} fallback={<CircleCheck />}>
                                            <Square />
                                          </Show>
                                        }
                                      >
                                        <CircleAlert />
                                      </Show>
                                    </span>
                                    <span class="wfn-runs-row-item">{itemText()}</span>
                                    <Show when={failed()}>
                                      <span class="wfn-runs-pill-failed">{t("workflow.node.failed")}</span>
                                    </Show>
                                    <Show when={stopped()}>
                                      <span class="wfn-runs-pill-muted">{t("workflow.runs.stopped")}</span>
                                    </Show>
                                    <span class="wfn-runs-row-time">{timeLabel(t, format, entry.run.startedAt)}</span>
                                  </Button>
                                  <Show when={retryId()}>
                                    {(stepId) => (
                                      <IconButton
                                        label={t("workflow.runs.retryRun", { item: itemText() })}
                                        variant="ghost"
                                        size="icon-xs"
                                        class="wfn-runs-row-action"
                                        onClick={() => props.onRetryStep(stepId())}
                                      >
                                        <RotateCcw aria-hidden="true" />
                                      </IconButton>
                                    )}
                                  </Show>
                                </div>
                              </li>
                            );
                          }}
                        </For>
                        <Show when={historyLeftLocal() > 0 || props.olderRuns}>
                          <li class="wfn-runs-group-item">
                            <Button variant="ghost" class="wfn-runs-more-row" onClick={loadMoreHistory}>
                              {historyLeftLocal() > 0 && !props.olderRuns
                                ? t("workflow.runs.showMore", {
                                    count: format.number(Math.min(PAGE_STEP, historyLeftLocal())),
                                    left: format.number(historyLeftLocal()),
                                  })
                                : t("workflow.canvas.run.older")}
                            </Button>
                          </li>
                        </Show>
                      </ul>
                    </Show>
                  </section>
                </Show>
              </Show>
            </Show>
          </div>
        </Show>
      </aside>
    </Show>
  );
}

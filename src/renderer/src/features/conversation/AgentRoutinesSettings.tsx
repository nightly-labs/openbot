import {
  type EventFilterDraft,
  eventFilterDraft,
  eventFilterDraftsValid,
  eventFiltersFromDrafts,
} from "@openbot/contracts/event-filter-value";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  ROUTINE_LIMIT_POLICIES,
  ROUTINE_MISSED_POLICIES,
  type RoutineLimitPolicy,
  type RoutineMissedPolicy,
  type RoutineResultConnectionOption,
  type RoutineResultDelivery,
  type RoutineResultDestination,
  type RoutineRunFields,
  type RoutineRunPlace,
  type RoutineSchedule,
} from "@openbot/contracts/ipc";
import type {
  EventStatus,
  RoutineWebhookTriggerInput,
  WebhookSecret,
  WebhookTestResult,
} from "@openbot/contracts/ipc-events";
import type { AppTextKey } from "@openbot/i18n";
import {
  Button,
  CircleCheck,
  Clock3,
  ConfirmDialog,
  Input,
  ItemGroup,
  Link,
  Plus,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  SwitchField,
  Text,
  Textarea,
  toast,
  Webhook,
} from "@openbot/ui";
import { createScrollFades } from "@openbot/ui/components/createScrollFades";
import { SettingsBackIcon, SettingsForwardIcon } from "@openbot/ui/components/SettingsPanel";
import { RoutineDateField } from "@openbot/ui/features/conversation/RoutineDateField";
import {
  type RoutineResultChoice,
  RoutineResultDestinationField,
} from "@openbot/ui/features/conversation/RoutineResultDestinationField";
import { RoutineRunHistory } from "@openbot/ui/features/conversation/RoutineRunHistory";
import { RoutineSchedulePicker } from "@openbot/ui/features/conversation/RoutineSchedulePicker";
import { RoutineTimeField } from "@openbot/ui/features/conversation/RoutineTimeField";
import { RoutineTriggerMenu } from "@openbot/ui/features/conversation/RoutineTriggerMenu";
import {
  RoutineWebhookTrigger,
  type RoutineWebhookTriggerProps,
} from "@openbot/ui/features/conversation/RoutineWebhookTrigger";
import {
  parseRoutineDateKey,
  ROUTINE_EVERY_DAY,
  type RoutineScheduleDraft,
  routineDateKey,
  switchDraftKind,
} from "@openbot/ui/features/conversation/routine-schedule-draft";
import {
  ROUTINE_LOCAL_DRAFT_KINDS,
  ROUTINE_SAVED_DRAFT_KINDS,
  routineDraftProblem,
  routineOnceCompleted,
  routineOncePassed,
  routineScheduleFromDraft,
  routineScheduleToDraft,
} from "@openbot/ui/features/conversation/routine-schedule-saved";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { createEffect, createMemo, createSignal, createStore, For, onCleanup, Show, untrack } from "solid-js";
import { actionToast } from "../../action-toast";
import { desktopAnalytics } from "../../analytics";
import { writeClipboardText } from "../../clipboard";
import { HostedUpsellRoutinesNotice, hostedUpsellRoutineCreated } from "../servers/hosted-server-upsell-controller";
import { trackRoutineAction } from "./routine-analytics";
import {
  isEventRoutine,
  routineActiveSaveInput,
  routineEndLabel,
  routineEndTimePassed,
  routineListSummary,
  routinePausedByRunLabel,
  routineScheduleOf,
  routineTimeZoneLabel,
} from "./routine-summary";
import type { RoutineEditorRecord, RoutinesPort } from "./routines-port";
import { createWebhookStatusRetry } from "./webhook-status-retry";

export interface RoutineSelectionRequest {
  routineId: string | null;
  routineName: string;
  nonce: number;
}

type PendingRoutineExit =
  | "list"
  | "close"
  | "new"
  | { kind: "routine-selection"; routine: RoutineEditorRecord | null; routineName: string }
  | { kind: "conversation-message"; messageId: string; routineId: string | null }
  | { kind: "routine-thread"; routineId: string }
  | { kind: "leave"; leave: () => void };

export type DetailLeaveGuard = (leave: () => void) => void;

interface RoutineDraft {
  id: string | null;
  name: string;
  instruction: string;
  active: boolean;
  schedule: RoutineSchedule;
  scheduleDraft: RoutineScheduleDraft;
  limitPolicy: RoutineLimitPolicy;
  missedPolicy: RoutineMissedPolicy;
  runIn: RoutineRunPlace;
  triggerKind: "schedule" | "webhook";
  eventType: string;
  eventFilters: EventFilterDraft[];
  destination: RoutineResultChoice | null | undefined;
  endsAt: string | null;
}

interface WebhookEditorState {
  secret: WebhookSecret | null;
  connected: boolean | null;
  removed: boolean;
}

const LIMIT_POLICY_LABELS = {
  wait: "routine.settings.limitPolicy.wait",
  skip: "routine.settings.limitPolicy.skip",
} as const satisfies Record<RoutineLimitPolicy, AppTextKey>;

const MISSED_POLICY_LABELS = {
  skip: "routine.settings.missedPolicy.skip",
  "run-once": "routine.settings.missedPolicy.runOnce",
} as const satisfies Record<RoutineMissedPolicy, AppTextKey>;

const NEW_ROUTINE_SCHEDULE: RoutineScheduleDraft = { kind: "daily", days: ROUTINE_EVERY_DAY, time: "09:00" };

interface AgentRoutinesSettingsProps {
  port: RoutinesPort;
  onCountChange: (count: number) => void;
  onBack?: (() => void) | undefined;
  onClose?: (() => void) | undefined;
  registerLeaveGuard?: ((guard: DetailLeaveGuard | null) => void) | undefined;
  selectionRequest?: RoutineSelectionRequest | null | undefined;
  onSelectionRequestHandled?: ((nonce: number) => void) | undefined;
  onOpenRun?: ((messageId: string, routineId?: string) => void) | undefined;
  onOpenThread?: ((routineId: string) => Promise<boolean>) | undefined;
  agentName?: string | undefined;
}

function codeUnitOrder(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

export function AgentRoutinesSettings(props: AgentRoutinesSettingsProps) {
  const text = useText();
  const { t, errorMessage } = text;
  const [routines, setRoutines] = createSignal<RoutineEditorRecord[]>([]);
  const listedRoutines = createMemo(() =>
    [...routines()].sort((a, b) => codeUnitOrder(b.createdAt, a.createdAt) || codeUnitOrder(a.id, b.id)),
  );
  const [draft, setDraft] = createSignal<RoutineDraft | null>(null);
  const [runs, setRuns] = createSignal<RoutineRunFields[]>([]);
  const [resultOptions, setResultOptions] = createSignal<RoutineResultConnectionOption[]>([]);
  const [savedDestination, setSavedDestination] = createSignal<RoutineResultDestination | null>(null);
  const [deliveries, setDeliveries] = createSignal<RoutineResultDelivery[]>([]);
  const [webhook, setWebhook] = createStore<WebhookEditorState>({
    secret: null,
    connected: null,
    removed: false,
  });
  const [loading, setLoading] = createSignal(true);
  const [routinesLoaded, setRoutinesLoaded] = createSignal(false);
  const [saving, setSaving] = createSignal(false);
  const [dirty, setDirty] = createSignal(false);
  const [testing, setTesting] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const [showErrors, setShowErrors] = createSignal(false);
  const [confirmDelete, setConfirmDelete] = createSignal(false);
  const [deleting, setDeleting] = createSignal(false);
  const [removingCheckScript, setRemovingCheckScript] = createSignal(false);
  const [pendingExit, setPendingExit] = createSignal<PendingRoutineExit | null>(null);
  const scrollFades = createScrollFades();
  let draftRevision = 0;
  let draftBase: RoutineEditorRecord | null = null;

  onCleanup(scrollFades.stop);

  let listRequest = 0;
  const wantedActive = new Map<string, boolean>();
  const savingActive = new Set<string>();
  const savedDuringList = new Map<string, number>();
  let togglesRunning = 0;
  let togglesSaved = 0;
  let heldReloads = 0;

  function withLocalToggles(listed: RoutineEditorRecord[], request: number): RoutineEditorRecord[] {
    if (wantedActive.size === 0 && savedDuringList.size === 0) return listed;
    const shown = new Map(routines().map((routine) => [routine.id, routine]));
    const next = listed.map((routine) => {
      const kept = (savedDuringList.get(routine.id) ?? 0) >= request ? (shown.get(routine.id) ?? routine) : routine;
      const wanted = wantedActive.get(routine.id);
      return wanted === undefined || wanted === kept.active ? kept : { ...kept, active: wanted };
    });
    for (const [id, savedAt] of savedDuringList) if (savedAt < request) savedDuringList.delete(id);
    return next;
  }

  async function loadRoutines(): Promise<void> {
    const request = ++listRequest;
    try {
      const listed = await props.port.list();
      if (request !== listRequest) return;
      const next = withLocalToggles(listed, request);
      setRoutines(next);
      setRoutinesLoaded(true);
      props.onCountChange(next.length);
      const selectedId = draft()?.id;
      const selected = selectedId ? next.find((routine) => routine.id === selectedId) : undefined;
      if (selectedId && !selected) closeEditor();
      if (selected) refreshDraft(selected);
    } catch (caught) {
      if (request !== listRequest) return;
      setRoutinesLoaded(false);
      setError(errorMessage(caught, t("routine.settings.loadFailed")));
    } finally {
      if (request === listRequest) setLoading(false);
    }
  }

  async function loadRuns(routineId: string): Promise<void> {
    try {
      setRuns(await props.port.listRuns(routineId, 10));
    } catch (caught) {
      setError(errorMessage(caught, t("routine.settings.loadRunsFailed")));
    }
  }

  async function loadResults(routineId: string): Promise<void> {
    const results = props.port.results;
    if (!results) return;
    try {
      const [destination, items] = await Promise.all([
        results.destination(routineId),
        results.deliveries?.(routineId) ?? Promise.resolve([]),
      ]);
      if (draft()?.id !== routineId) return;
      setSavedDestination(destination);
      setDeliveries(items);
    } catch (caught) {
      if (draft()?.id === routineId) setError(errorMessage(caught, t("routine.settings.resultDestination.loadFailed")));
    }
  }

  async function loadResultOptions(): Promise<void> {
    const results = props.port.results;
    if (!results) return;
    try {
      setResultOptions(await results.options());
    } catch (caught) {
      setError(errorMessage(caught, t("routine.settings.resultDestination.loadFailed")));
    }
  }

  function resetResults(): void {
    setSavedDestination(null);
    setDeliveries([]);
  }

  function reloadRoutines(): void {
    void loadRoutines();
    const routineId = draft()?.id;
    if (routineId) {
      void loadRuns(routineId);
      void loadResults(routineId);
    }
  }

  function routinesChanged(): void {
    if (togglesRunning > 0) heldReloads += 1;
    else reloadRoutines();
  }

  function togglesSettled(): void {
    const reload = heldReloads > togglesSaved;
    heldReloads = 0;
    togglesSaved = 0;
    if (reload) reloadRoutines();
  }

  createEffect(
    () => props.port,
    (port) => port.subscribe(routinesChanged),
  );

  const ownerId = createMemo(() => props.port.ownerId);
  createEffect(ownerId, () => {
    closeEditor();
    setLoading(true);
    setRoutinesLoaded(false);
    void untrack(loadRoutines);
  });

  createEffect(
    () => (draft()?.triggerKind === "webhook" ? props.port.events?.api : undefined),
    (api) => {
      if (!api) return;
      void api.getStatus().then(showWebhookStatus, () =>
        setWebhook((state) => {
          state.connected = null;
          state.removed = false;
        }),
      );
    },
  );

  let lastSelectionRequestNonce: number | undefined;
  createEffect(
    () => ({
      request: props.selectionRequest,
      loading: loading(),
      loaded: routinesLoaded(),
      routines: routines(),
    }),
    ({ request, loading: isLoading, loaded, routines: currentRoutines }) => {
      if (!request || isLoading || request.nonce === lastSelectionRequestNonce) return;
      lastSelectionRequestNonce = request.nonce;
      props.onSelectionRequestHandled?.(request.nonce);
      if (!loaded) return;
      untrack(() => {
        if (request.routineId === null) {
          requestExit("new");
          return;
        }
        requestRoutineSelection(request, currentRoutines.find((routine) => routine.id === request.routineId) ?? null);
      });
    },
  );

  const [waitingLeave, setWaitingLeave] = createSignal<(() => void) | null>(null);
  function requestLeave(leave: () => void): void {
    if (!draft()) {
      leave();
      return;
    }
    if (saving()) {
      setWaitingLeave(() => leave);
      return;
    }
    requestExit({ kind: "leave", leave });
  }
  createEffect(
    () => ({ leave: waitingLeave(), saving: saving() }),
    ({ leave, saving: isSaving }) => {
      if (!leave || isSaving) return;
      setWaitingLeave(null);
      untrack(() => requestLeave(leave));
    },
  );
  untrack(() => props.registerLeaveGuard?.(requestLeave));
  onCleanup(() => props.registerLeaveGuard?.(null));

  createEffect(
    () => [draft(), routines().length, runs().length, loading(), confirmDelete(), error()] as const,
    () => {
      scrollFades.remeasure();
    },
  );

  function refreshDraft(routine: RoutineEditorRecord): void {
    const base = draftBase;
    draftBase = routine;
    if (base?.id !== routine.id) return;
    setDraft((current) => {
      if (current?.id !== routine.id) return current;
      const scheduleEdited = JSON.stringify(current.schedule) !== JSON.stringify(routineScheduleOf(base));
      const triggerEdited = current.triggerKind !== routineTriggerKind(base);
      const webhookEdited =
        current.triggerKind === "webhook" &&
        JSON.stringify(webhookTriggerOf(current)) !== JSON.stringify(webhookTriggerOf(base));
      return {
        ...current,
        name: current.name === base.name ? routine.name : current.name,
        instruction: current.instruction === base.instruction ? routine.instruction : current.instruction,
        active: current.active === base.active ? routine.active : current.active,
        limitPolicy:
          current.limitPolicy === (base.limitPolicy ?? "wait") ? (routine.limitPolicy ?? "wait") : current.limitPolicy,
        missedPolicy:
          current.missedPolicy === (base.missedPolicy ?? "skip")
            ? (routine.missedPolicy ?? "skip")
            : current.missedPolicy,
        runIn: current.runIn === (base.runIn ?? "chat") ? (routine.runIn ?? "chat") : current.runIn,
        endsAt: current.endsAt === (base.endsAt ?? null) ? (routine.endsAt ?? null) : current.endsAt,
        ...(triggerEdited || scheduleEdited || webhookEdited ? {} : triggerDraftOf(routine)),
      };
    });
  }

  function openRoutine(routine: RoutineEditorRecord): void {
    draftBase = routine;
    setConfirmDelete(false);
    setError(null);
    draftRevision = 0;
    setDirty(false);
    setDraft({
      id: routine.id,
      name: routine.name,
      instruction: routine.instruction,
      active: routine.active,
      limitPolicy: routine.limitPolicy ?? "wait",
      missedPolicy: routine.missedPolicy ?? "skip",
      runIn: routine.runIn ?? "chat",
      ...triggerDraftOf(routine),
      destination: undefined,
      endsAt: routine.endsAt ?? null,
    });
    resetWebhookState();
    setShowErrors(false);
    resetResults();
    void loadRuns(routine.id);
    void loadResults(routine.id);
    void loadResultOptions();
  }

  function createDraft(): void {
    draftBase = null;
    setConfirmDelete(false);
    setRuns([]);
    setError(null);
    draftRevision = 0;
    setDirty(false);
    setDraft({
      id: null,
      name: "",
      instruction: "",
      active: true,
      schedule: routineScheduleFromDraft(NEW_ROUTINE_SCHEDULE),
      scheduleDraft: NEW_ROUTINE_SCHEDULE,
      limitPolicy: "wait",
      missedPolicy: "skip",
      runIn: "chat",
      triggerKind: "schedule",
      eventType: "",
      eventFilters: [],
      destination: undefined,
      endsAt: null,
    });
    resetWebhookState();
    setShowErrors(false);
    resetResults();
    void loadResultOptions();
  }

  function showWebhookStatus(status: EventStatus): void {
    setWebhook((state) => {
      state.connected = status.connected;
      state.removed = status.removed === true;
    });
  }

  function connectAgain(): (() => Promise<void>) | undefined {
    const api = props.port.events?.api;
    const connect = api?.connectAgain;
    if (!api || !connect) return undefined;
    return async () => {
      await connect();
      showWebhookStatus(await api.getStatus());
    };
  }

  function resetWebhookState(): void {
    setWebhook((state) => {
      state.secret = null;
    });
  }

  function closeEditor(): void {
    draftBase = null;
    setDraft(null);
    setRuns([]);
    setError(null);
    draftRevision = 0;
    setDirty(false);
    setConfirmDelete(false);
    setPendingExit(null);
    resetWebhookState();
    setShowErrors(false);
    resetResults();
  }

  function requestRoutineSelection(request: RoutineSelectionRequest, routine: RoutineEditorRecord | null): void {
    const current = draft();
    if (routine && current?.id === routine.id) {
      if (!dirty()) openRoutine(routine);
      return;
    }
    const target: PendingRoutineExit = {
      kind: "routine-selection",
      routine,
      routineName: request.routineName,
    };
    if (current && dirty() && !isBlankNewDraft(current)) {
      setPendingExit(target);
      return;
    }
    performExit(target);
  }

  function requestExit(target: PendingRoutineExit): void {
    if (saving()) return;
    const current = draft();
    if (current && dirty() && !isBlankNewDraft(current)) {
      setPendingExit(target);
      return;
    }
    performExit(target);
  }

  function requestOpenRun(messageId: string): void {
    requestExit({ kind: "conversation-message", messageId, routineId: draft()?.id ?? null });
  }

  function performExit(target: PendingRoutineExit): void {
    setPendingExit(null);
    if (target === "list") {
      closeEditor();
      return;
    }
    if (target === "close") {
      props.onClose?.();
      return;
    }
    if (target === "new") {
      createDraft();
      return;
    }
    if (target.kind === "conversation-message") {
      props.onOpenRun?.(target.messageId, target.routineId ?? undefined);
      return;
    }
    if (target.kind === "routine-thread") {
      void props.onOpenThread?.(target.routineId);
      return;
    }
    if (target.kind === "leave") {
      closeEditor();
      target.leave();
      return;
    }
    closeEditor();
    if (target.routine) {
      openRoutine(target.routine);
      return;
    }
    setError(t("routine.settings.missing", { name: target.routineName }));
  }

  function discardChanges(): void {
    const target = pendingExit();
    if (target) performExit(target);
  }

  function reopened(value: RoutineDraft): RoutineDraft {
    const base = draftBase;
    if (value.active || value.schedule.kind !== "once" || !base || !routineCompleted(base)) return value;
    return routineOncePassed(value.schedule, base.timezone) ? value : { ...value, active: true };
  }

  function changeDraft(change: (current: RoutineDraft) => RoutineDraft): void {
    setDraft((current) => (current ? change(current) : current));
    draftRevision += 1;
    setDirty(true);
  }

  function changeEndTime(endsAt: string | null): void {
    const resumes = draftBase?.ended !== undefined;
    changeDraft((value) => ({ ...value, endsAt, ...(resumes ? { active: true } : {}) }));
  }

  async function saveDraft(): Promise<void> {
    const current = draft();
    if (!current || !dirty() || saving()) return;
    if (!validDraft(current)) {
      setShowErrors(true);
      return;
    }
    const endTime = endTimeChange(current);
    if (endTime?.endsAt && Date.parse(endTime.endsAt) <= Date.now()) {
      setError(t("error.backend.routineEndTimePassed"));
      return;
    }
    const savingRevision = draftRevision;
    setSaving(true);
    setError(null);
    const startedAt = performance.now();
    const action = current.id ? "update" : "create";
    const analytics = desktopAnalytics.scope();
    const endTimeInSave = props.port.endTimeInSave === true;
    try {
      if (current.id && endTime && !endTimeInSave) await endTime.set(current.id);
      const result = await props.port.save({
        routineId: current.id,
        name: current.name.trim(),
        instruction: current.instruction.trim(),
        active: current.active,
        timezone:
          (current.id ? draftBase?.timezone : undefined) ?? (Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"),
        schedule: current.schedule,
        trigger: webhookTriggerOf(current) ?? { kind: "schedule", schedule: current.schedule },
        limitPolicy: current.limitPolicy,
        missedPolicy: current.missedPolicy,
        ...(props.port.runIn && current.runIn !== ((current.id ? draftBase?.runIn : undefined) ?? "chat")
          ? { runIn: current.runIn }
          : {}),
        ...(endTime && endTimeInSave ? { endsAt: endTime.endsAt } : {}),
      });
      const placed =
        props.port.runIn && result.routine.runIn === undefined
          ? { ...result.routine, runIn: current.runIn }
          : result.routine;
      const kept = withKeptCheckScript(placed, current.id ? draftBase : null);
      const endSaved = !endTime || endTimeInSave || current.id !== null || (await saveNewEndTime(kept.id, endTime.set));
      const saved = endTime && endSaved ? withEndTime(kept, endTime.endsAt) : kept;
      setRoutines((items) => {
        const next = items.some((routine) => routine.id === saved.id)
          ? items.map((routine) => (routine.id === saved.id ? saved : routine))
          : [saved, ...items];
        props.onCountChange(next.length);
        return next;
      });
      setDraft((latest) => (latest && latest.id === current.id ? { ...latest, id: saved.id } : latest));
      if (draft()?.id === current.id) draftBase = saved;
      const destinationSaved = await saveDestination(saved.id, current.destination);
      const placeSaved = !props.port.runIn || saved.runIn === current.runIn;
      if (!placeSaved) setError(t("routine.settings.runInSaveFailed"));
      if (draftRevision === savingRevision && destinationSaved && placeSaved && endSaved) setDirty(false);
      if (!current.id) void loadRuns(saved.id);
      if (result.secret && draft()?.id === saved.id) {
        const secret: WebhookSecret = {
          secret: result.secret,
          ...(result.urlToken === undefined ? {} : { urlToken: result.urlToken }),
        };
        setWebhook((state) => {
          state.secret = secret;
        });
      }
      trackRoutineAction(analytics, action, current, startedAt, "succeeded");
      if (action === "create" && saved.active) {
        hostedUpsellRoutineCreated({ id: saved.id, name: saved.name, agentId: null });
      }
    } catch (caught) {
      trackRoutineAction(analytics, action, current, startedAt, "failed", caught);
      setError(errorMessage(caught, t("routine.settings.saveFailed")));
    } finally {
      setSaving(false);
    }
  }

  function endTimeChange(
    current: RoutineDraft,
  ): { endsAt: string | null; set: (routineId: string) => Promise<void> } | null {
    const setEndTime = props.port.setEndTime;
    if (!setEndTime || current.triggerKind !== "schedule") return null;
    const savedEndsAt = (current.id ? draftBase?.endsAt : undefined) ?? null;
    if (current.endsAt === savedEndsAt) return null;
    const endsAt = current.endsAt;
    return { endsAt, set: (routineId) => setEndTime(routineId, endsAt) };
  }

  async function saveNewEndTime(routineId: string, set: (routineId: string) => Promise<void>): Promise<boolean> {
    try {
      await set(routineId);
      return true;
    } catch (caught) {
      setError(errorMessage(caught, t("routine.settings.saveFailed")));
      return false;
    }
  }

  async function saveDestination(
    routineId: string,
    destination: RoutineResultChoice | null | undefined,
  ): Promise<boolean> {
    const results = props.port.results;
    if (!results || destination === undefined) return true;
    try {
      const saved = await results.setDestination(routineId, destination);
      if (draft()?.id !== routineId) return true;
      setSavedDestination(saved);
      setDraft((latest) => {
        if (!latest || latest.id !== routineId || latest.destination !== destination) return latest;
        return { ...latest, destination: undefined };
      });
      return true;
    } catch (caught) {
      setError(errorMessage(caught, t("routine.settings.resultDestination.saveFailed")));
      return false;
    }
  }

  function deliveryHistory() {
    return props.port.results?.deliveries ? { items: deliveries(), onResend: resendDelivery } : undefined;
  }

  async function resendDelivery(runId: string): Promise<void> {
    const resend = props.port.results?.resend;
    const routineId = draft()?.id;
    if (!resend || !routineId) return;
    await resend(runId);
    await loadResults(routineId);
  }

  async function deleteRoutine(): Promise<void> {
    if (deleting()) return;
    const current = draft();
    if (!current?.id) {
      closeEditor();
      return;
    }
    const startedAt = performance.now();
    const analytics = desktopAnalytics.scope();
    setDeleting(true);
    setError(null);
    try {
      await props.port.remove(current.id);
      setRoutines((items) => {
        const next = items.filter((routine) => routine.id !== current.id);
        props.onCountChange(next.length);
        return next;
      });
      closeEditor();
      trackRoutineAction(analytics, "delete", current, startedAt, "succeeded");
    } catch (caught) {
      trackRoutineAction(analytics, "delete", current, startedAt, "failed", caught);
      setError(errorMessage(caught, t("routine.settings.deleteFailed")));
    } finally {
      setDeleting(false);
    }
  }

  function showRoutine(routine: RoutineEditorRecord, active: boolean): void {
    setRoutines((items) =>
      items.map((item) =>
        item.id === routine.id ? (routine.active === active ? routine : { ...routine, active }) : item,
      ),
    );
    if (draft()?.id === routine.id) refreshDraft(routine);
  }

  async function saveRoutineActive(routine: RoutineEditorRecord, active: boolean): Promise<RoutineEditorRecord> {
    const tracked = { triggerKind: routineTriggerKind(routine), schedule: routineScheduleOf(routine) };
    const startedAt = performance.now();
    const analytics = desktopAnalytics.scope();
    try {
      const { routine: saved } = await props.port.save(routineActiveSaveInput(routine, active));
      trackRoutineAction(analytics, "update", tracked, startedAt, "succeeded");
      const placed =
        saved.runIn === undefined && routine.runIn !== undefined ? { ...saved, runIn: routine.runIn } : saved;
      return withKeptCheckScript(placed, routine);
    } catch (caught) {
      trackRoutineAction(analytics, "update", tracked, startedAt, "failed", caught);
      throw caught;
    }
  }

  async function setRoutineActive(routine: RoutineEditorRecord, active: boolean): Promise<void> {
    const id = routine.id;
    showRoutine(routine, active);
    wantedActive.set(id, active);
    if (savingActive.has(id)) return;
    savingActive.add(id);
    togglesRunning += 1;
    let confirmed = routine;
    let wanted = active;
    try {
      while (wanted !== confirmed.active) {
        const saved = await saveRoutineActive(confirmed, wanted);
        confirmed = saved;
        savedDuringList.set(id, listRequest);
        togglesSaved += 1;
        if (saved.active !== wanted) wantedActive.delete(id);
        wanted = wantedActive.get(id) ?? saved.active;
        showRoutine(saved, wanted);
      }
    } catch (caught) {
      showRoutine(confirmed, confirmed.active);
      const fallback = wanted ? t("routine.settings.resumeFailed") : t("routine.settings.pauseFailed");
      actionToast.error(errorMessage(caught, fallback));
    } finally {
      wantedActive.delete(id);
      savingActive.delete(id);
      togglesRunning -= 1;
      if (togglesRunning === 0) togglesSettled();
    }
  }

  async function testRun(): Promise<void> {
    const current = draft();
    if (!current?.id || testing()) return;
    setTesting(true);
    setError(null);
    const startedAt = performance.now();
    const analytics = desktopAnalytics.scope();
    try {
      await props.port.test(current.id);
      trackRoutineAction(analytics, "test", current, startedAt, "succeeded");
      await loadRuns(current.id);
      if (!props.port.routineCards && props.onOpenThread && draftBase?.runIn === "thread")
        requestExit({ kind: "routine-thread", routineId: current.id });
    } catch (caught) {
      trackRoutineAction(analytics, "test", current, startedAt, "failed");
      setError(errorMessage(caught, t("routine.settings.testFailed")));
    } finally {
      setTesting(false);
    }
  }

  function triggerMenu(current: () => RoutineDraft): JSX.Element {
    if (!props.port.events) return undefined;
    return (
      <RoutineTriggerMenu
        value={current().scheduleDraft.kind}
        kinds={scheduleKinds()}
        onSelect={(choice) =>
          changeDraft((value) =>
            reopened(withSchedule(value, switchDraftKind(value.scheduleDraft, choice, new Date()))),
          )
        }
      />
    );
  }

  function scheduleKinds() {
    return props.port.onceSchedule ? ROUTINE_LOCAL_DRAFT_KINDS : ROUTINE_SAVED_DRAFT_KINDS;
  }

  function sendTestEvent(): (() => Promise<WebhookTestResult>) | undefined {
    const events = props.port.events;
    const send = events?.api.sendTestEvent;
    if (!events || !send) return undefined;
    return async () => {
      const id = draft()?.id;
      if (!id) throw new Error(t("routine.webhook.testFailed"));
      const result = await send({ id, owner: events.owner });
      if (draft()?.id === id) await loadRuns(id);
      return result;
    };
  }

  async function regenerateSecret(): Promise<void> {
    const events = props.port.events;
    const id = draft()?.id;
    if (!events || !id) return;
    const secret = await events.api.rotateSecret({ id, owner: events.owner });
    if (draft()?.id !== id) return;
    setWebhook((state) => {
      state.secret = secret;
    });
  }

  function senderSecret(): ((secret: string) => Promise<void>) | undefined {
    const events = props.port.events;
    const set = events?.api.setSecret;
    if (!events || !set) return undefined;
    return async (secret) => {
      const id = draft()?.id;
      if (!id) throw new Error(t("routine.webhook.senderSecretFailed"));
      await set({ id, owner: events.owner, secret });
      if (draft()?.id !== id) return;
      setWebhook((state) => {
        state.secret = null;
      });
    };
  }

  function agentSecret(): RoutineWebhookTriggerProps["agentSecret"] {
    const events = props.port.events;
    const give = events?.api.giveSecretToAgent;
    const agentName = props.agentName;
    const id = draft()?.id;
    if (!events || !give || !agentName || !id || events.owner.kind !== "agent") return undefined;
    return {
      routineId: id,
      agentName,
      give: async () => {
        await give({ id, owner: events.owner });
        if (draft()?.id !== id) return;
        setWebhook((state) => {
          state.secret = null;
        });
      },
    };
  }

  const [domainValue, setDomainValue] = createSignal<string | null | undefined>(undefined);
  createEffect(
    () => (draft()?.triggerKind === "webhook" ? props.port.events?.api.webhookDomain : undefined),
    (api) => {
      setDomainValue(undefined);
      if (!api) return;
      let current = true;
      void api.get().then(
        (settings) => {
          if (current) setDomainValue(settings.domain);
        },
        () => {
          if (current) setDomainValue(undefined);
        },
      );
      return () => {
        current = false;
      };
    },
  );

  function webhookDomain(): RoutineWebhookTriggerProps["domain"] {
    const api = props.port.events?.api.webhookDomain;
    const value = domainValue();
    if (!api || value === undefined) return undefined;
    return {
      value,
      save: async (domain) => {
        const saved = await api.set({ domain }).catch(async (error: unknown) => {
          await api.get().then(
            (settings) => setDomainValue(settings.domain),
            () => undefined,
          );
          reloadRoutines();
          throw error;
        });
        setDomainValue(saved.domain);
        reloadRoutines();
      },
    };
  }

  const savedRoutine = () => {
    const id = draft()?.id;
    return id ? routines().find((routine) => routine.id === id) : undefined;
  };
  const savedWebhook = () => {
    const routine = savedRoutine();
    return routine && isEventRoutine(routine) && routine.trigger.kind === "webhook" ? routine.trigger : null;
  };
  const webhookActivity = () => {
    const events = props.port.events;
    const id = draft()?.id;
    return events && id && savedWebhook() ? { api: events.api, routine: { id, owner: events.owner } } : undefined;
  };
  createWebhookStatusRetry(
    () =>
      draft()?.triggerKind === "webhook" && savedWebhook()?.url && webhook.connected === false
        ? props.port.events?.api
        : undefined,
    showWebhookStatus,
  );

  function routineEndText(routine: RoutineEditorRecord): string | undefined {
    const label = routineEndLabel(routine, text);
    return label ? [label, routineTimeZoneLabel(routine, text)].filter(Boolean).join(" · ") : undefined;
  }

  const endTimeShown = () => {
    const current = draft();
    return Boolean(
      props.port.endTimes &&
        props.port.setEndTime &&
        current?.triggerKind === "schedule" &&
        current.scheduleDraft.kind !== "once",
    );
  };
  const endedRoutine = () => {
    const routine = savedRoutine();
    if (!routine || draft()?.active) return undefined;
    return routine.ended || routineEndTimePassed(routine) ? routine : undefined;
  };

  const savedCheckScript = () =>
    props.port.checkScripts && props.port.removeCheckScript ? savedRoutine()?.checkScript : undefined;

  async function removeCheckScript(): Promise<void> {
    const routineId = draft()?.id;
    const remove = props.port.removeCheckScript;
    if (!routineId || !remove || removingCheckScript()) return;
    setRemovingCheckScript(true);
    setError(null);
    try {
      await remove(routineId);
      setRoutines((items) =>
        items.map((routine) => (routine.id === routineId ? withoutCheckScript(routine) : routine)),
      );
      if (draftBase?.id === routineId) draftBase = withoutCheckScript(draftBase);
    } catch (caught) {
      if (draft()?.id === routineId) setError(errorMessage(caught, t("routine.settings.checkScript.removeFailed")));
    } finally {
      setRemovingCheckScript(false);
    }
  }

  async function copyRunCommand(): Promise<void> {
    const routineId = draft()?.id;
    const runCommand = props.port.runCommand;
    if (!routineId || !runCommand) return;
    setError(null);
    try {
      await writeClipboardText(await runCommand(routineId));
      toast.success(t("routine.settings.runCommandCopied"));
    } catch (caught) {
      setError(errorMessage(caught, t("routine.settings.copyRunCommandFailed")));
    }
  }

  return (
    <div class="agent-routines-settings">
      <header class="settings-panel-header agent-routines-header">
        <Button
          variant="ghost"
          type="button"
          class="settings-panel-nav-button"
          aria-label={draft() ? t("routine.settings.backToRoutines") : t("routine.settings.backToSettings")}
          disabled={Boolean(draft() && saving())}
          onClick={() => (draft() ? requestExit("list") : props.onBack?.())}
        >
          <SettingsBackIcon />
        </Button>
        <div class="agent-routines-heading">
          <h2>{draft() ? t("routine.settings.routine") : t("routine.settings.routines")}</h2>
        </div>
        <Show
          when={!draft()}
          fallback={
            <Button
              variant="ghost"
              type="button"
              class="settings-panel-nav-button"
              aria-label={t("routine.settings.closeDetails")}
              disabled={saving()}
              onClick={() => requestExit("close")}
            >
              <SettingsForwardIcon />
            </Button>
          }
        >
          <Button
            variant="ghost"
            type="button"
            class="settings-panel-nav-button"
            aria-label={t("routine.settings.create")}
            onClick={createDraft}
          >
            <Plus aria-hidden="true" />
          </Button>
        </Show>
      </header>
      <div ref={scrollFades.bind} class={["agent-routines-body", scrollFades.classes()]} onScroll={scrollFades.measure}>
        <Show
          when={draft()}
          fallback={
            <div class="agent-routines-list-view">
              <Show when={!loading()} fallback={<p class="agent-routines-empty">{t("routine.settings.loading")}</p>}>
                <Show
                  when={routines().length > 0}
                  fallback={<p class="agent-routines-empty">{t("routine.settings.empty")}</p>}
                >
                  <div class="agent-routines-list">
                    <For each={listedRoutines()} keyed={(routine) => routine.id}>
                      {(routine) => (
                        <ItemGroup class="agent-routine-card">
                          <div class="agent-routine-list-item">
                            <Button
                              variant="ghost"
                              type="button"
                              class="agent-routine-row"
                              onClick={() => openRoutine(routine())}
                            >
                              <span
                                class={
                                  routine().active
                                    ? "agent-routine-status-icon-active"
                                    : "agent-routine-status-icon-paused"
                                }
                              >
                                <Show when={!routineCompleted(routine())} fallback={<CircleCheck aria-hidden="true" />}>
                                  <Show
                                    when={routineTriggerKind(routine()) === "webhook"}
                                    fallback={<Clock3 aria-hidden="true" />}
                                  >
                                    <Link aria-hidden="true" />
                                  </Show>
                                </Show>
                              </span>
                              <span>
                                <strong>{routine().name}</strong>
                                <small>
                                  {routineCompleted(routine())
                                    ? t("routine.settings.completed", { schedule: routineListSummary(routine(), text) })
                                    : routineListSummary(routine(), text)}
                                </small>
                                <Show when={routinePausedByRunLabel(routine(), text)}>
                                  {(reason) => <small>{reason()}</small>}
                                </Show>
                                <Show when={routineEndText(routine())}>{(ending) => <small>{ending()}</small>}</Show>
                                <Show when={routineEndTimePassed(routine())}>
                                  <small>{t("routine.settings.endTime.resumeHint")}</small>
                                </Show>
                              </span>
                            </Button>
                            <Switch
                              aria-label={routine().name}
                              checked={routine().active}
                              disabled={routineCompleted(routine()) || routineEndTimePassed(routine())}
                              onChange={(active) => void setRoutineActive(routine(), active)}
                            />
                          </div>
                        </ItemGroup>
                      )}
                    </For>
                  </div>
                </Show>
              </Show>
            </div>
          }
        >
          {(current) => (
            <div class="agent-routine-editor">
              <div class="agent-routine-editor-actions">
                <SwitchField
                  class="agent-routine-active-toggle"
                  label={current().active ? t("routine.settings.active") : t("routine.settings.paused")}
                  checked={current().active}
                  disabled={routineEndTimePassed({ active: current().active, endsAt: current().endsAt ?? undefined })}
                  onChange={(active) => changeDraft((value) => ({ ...value, active }))}
                />
                <div class="agent-routine-action-buttons">
                  <Show
                    when={!confirmDelete()}
                    fallback={
                      <>
                        <Button
                          variant="destructive"
                          type="button"
                          size="sm"
                          loading={deleting()}
                          loadingLabel={t("routine.settings.deleting")}
                          onClick={() => void deleteRoutine()}
                        >
                          {t("routine.settings.deleteNow")}
                        </Button>
                        <Button
                          variant="secondary"
                          type="button"
                          size="sm"
                          disabled={deleting()}
                          onClick={() => setConfirmDelete(false)}
                        >
                          {t("common.cancel")}
                        </Button>
                      </>
                    }
                  >
                    <Button variant="destructive" type="button" size="sm" onClick={() => setConfirmDelete(true)}>
                      {t("common.delete")}
                    </Button>
                    <Show
                      when={dirty()}
                      fallback={
                        <>
                          <Show when={props.port.runCommand && current().id}>
                            <Button variant="secondary" type="button" size="sm" onClick={() => void copyRunCommand()}>
                              {t("routine.settings.copyRunCommand")}
                            </Button>
                          </Show>
                          <Button
                            type="button"
                            size="sm"
                            class="agent-routine-test"
                            disabled={!current().id || !validDraft(current())}
                            loading={testing()}
                            loadingLabel={t("routine.settings.starting")}
                            onClick={() => void testRun()}
                          >
                            {t("routine.settings.testRun")}
                          </Button>
                        </>
                      }
                    >
                      <Button
                        type="button"
                        size="sm"
                        loading={saving()}
                        loadingLabel={t("common.saving")}
                        onClick={() => void saveDraft()}
                      >
                        {t("common.save")}
                      </Button>
                    </Show>
                  </Show>
                </div>
              </div>

              <label class="settings-field">
                <span>{t("routine.settings.name")}</span>
                <Input
                  value={current().name}
                  placeholder={t("routine.settings.namePlaceholder")}
                  maxlength={INPUT_LIMITS.routineName}
                  invalid={showErrors() && !current().name.trim()}
                  aria-describedby={showErrors() && !current().name.trim() ? "agent-routine-name-error" : undefined}
                  onValueChange={(name) => changeDraft((value) => ({ ...value, name }))}
                />
                <Show when={showErrors() && !current().name.trim()}>
                  <Text
                    as="p"
                    id="agent-routine-name-error"
                    variant="caption"
                    tone="danger"
                    class="agent-routine-field-error"
                  >
                    {t("routine.settings.nameRequired")}
                  </Text>
                </Show>
              </label>
              <section class="agent-routine-when" aria-labelledby="agent-routine-when-heading">
                <h3 id="agent-routine-when-heading">{t("routine.settings.whenToRun")}</h3>
                <Show when={props.port.events}>
                  <fieldset class="agent-routine-trigger-kind">
                    <legend class="sr-only">{t("routine.trigger.kind")}</legend>
                    <Button
                      type="button"
                      size="sm"
                      variant={current().triggerKind === "schedule" ? "secondary" : "ghost"}
                      aria-pressed={current().triggerKind === "schedule" ? "true" : "false"}
                      onClick={() => {
                        if (current().triggerKind !== "schedule")
                          changeDraft((value) => ({ ...value, triggerKind: "schedule" }));
                      }}
                    >
                      <Clock3 class="agent-routine-trigger-kind-icon" aria-hidden="true" />
                      {t("routine.trigger.groupSchedule")}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={current().triggerKind === "webhook" ? "secondary" : "ghost"}
                      aria-pressed={current().triggerKind === "webhook" ? "true" : "false"}
                      onClick={() => {
                        if (current().triggerKind !== "webhook")
                          changeDraft((value) => ({ ...value, triggerKind: "webhook" }));
                      }}
                    >
                      <Webhook class="agent-routine-trigger-kind-icon" aria-hidden="true" />
                      {t("routine.settings.triggerWebhook")}
                    </Button>
                  </fieldset>
                </Show>
                <Show
                  when={current().triggerKind === "schedule"}
                  fallback={
                    <RoutineWebhookTrigger
                      url={savedWebhook()?.url ?? null}
                      saved={savedWebhook() !== null}
                      connected={webhook.connected}
                      removed={webhook.removed}
                      onConnectAgain={connectAgain()}
                      eventType={current().eventType}
                      filters={current().eventFilters}
                      onEventTypeChange={(eventType) => changeDraft((value) => ({ ...value, eventType }))}
                      onFiltersChange={(eventFilters) => changeDraft((value) => ({ ...value, eventFilters }))}
                      secret={webhook.secret?.secret ?? null}
                      urlToken={webhook.secret?.urlToken}
                      onSecretDismiss={resetWebhookState}
                      onRegenerateSecret={regenerateSecret}
                      onUseSenderSecret={senderSecret()}
                      agentSecret={agentSecret()}
                      domain={webhookDomain()}
                      onSave={() => void saveDraft()}
                      saving={saving()}
                      onSendTest={sendTestEvent()}
                    />
                  }
                >
                  <RoutineSchedulePicker
                    schedule={current().scheduleDraft}
                    kinds={scheduleKinds()}
                    action={triggerMenu(current)}
                    onChange={(scheduleDraft) => changeDraft((value) => reopened(withSchedule(value, scheduleDraft)))}
                  />
                </Show>
              </section>
              <div class="settings-field agent-routine-instruction-field">
                <span id="agent-routine-instruction-label">{t("routine.settings.instruction")}</span>
                <Textarea
                  aria-labelledby="agent-routine-instruction-label"
                  invalid={showErrors() && !current().instruction.trim()}
                  value={current().instruction}
                  placeholder={
                    props.port.ownerNoun === "channel"
                      ? t("routine.settings.instructionPlaceholderChannel")
                      : t("routine.settings.instructionPlaceholderAgent")
                  }
                  maxlength={INPUT_LIMITS.routineInstruction}
                  aria-describedby={
                    [
                      showErrors() && !current().instruction.trim() ? "agent-routine-instruction-error" : "",
                      props.port.ownerNoun === "channel" ? "" : "agent-routine-no-update-hint",
                    ]
                      .filter(Boolean)
                      .join(" ") || undefined
                  }
                  onValueChange={(instruction) => changeDraft((value) => ({ ...value, instruction }))}
                />
                <Show when={showErrors() && !current().instruction.trim()}>
                  <Text
                    as="p"
                    id="agent-routine-instruction-error"
                    variant="caption"
                    tone="danger"
                    class="agent-routine-field-error"
                  >
                    {t("routine.settings.instructionRequired")}
                  </Text>
                </Show>
                <Show when={props.port.ownerNoun !== "channel"}>
                  <Text id="agent-routine-no-update-hint" variant="caption" tone="muted">
                    {t("routine.settings.instructionNoUpdateHint")}
                  </Text>
                </Show>
              </div>
              <Show
                when={
                  props.port.limitPolicy &&
                  !(current().triggerKind === "schedule" && current().scheduleDraft.kind === "once")
                }
              >
                <div class="settings-field">
                  <span id="agent-routine-limit-policy-label">{t("routine.settings.limitPolicy")}</span>
                  <Select<RoutineLimitPolicy>
                    options={[...ROUTINE_LIMIT_POLICIES]}
                    value={current().limitPolicy}
                    onChange={(limitPolicy) => {
                      if (limitPolicy) changeDraft((value) => ({ ...value, limitPolicy }));
                    }}
                    itemComponent={(item) => (
                      <SelectItem item={item.item}>{t(LIMIT_POLICY_LABELS[item.item.rawValue])}</SelectItem>
                    )}
                  >
                    <SelectTrigger aria-labelledby="agent-routine-limit-policy-label">
                      <SelectValue<RoutineLimitPolicy>>
                        {(state) => t(LIMIT_POLICY_LABELS[state.selectedOption()])}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent />
                  </Select>
                </div>
              </Show>
              <Show when={props.port.missedPolicy && current().triggerKind === "schedule"}>
                <div class="settings-field">
                  <span id="agent-routine-missed-policy-label">{t("routine.settings.missedPolicy")}</span>
                  <Select<RoutineMissedPolicy>
                    options={[...ROUTINE_MISSED_POLICIES]}
                    value={current().missedPolicy}
                    onChange={(missedPolicy) => {
                      if (missedPolicy) changeDraft((value) => ({ ...value, missedPolicy }));
                    }}
                    itemComponent={(item) => (
                      <SelectItem item={item.item}>{t(MISSED_POLICY_LABELS[item.item.rawValue])}</SelectItem>
                    )}
                  >
                    <SelectTrigger aria-labelledby="agent-routine-missed-policy-label">
                      <SelectValue<RoutineMissedPolicy>>
                        {(state) => t(MISSED_POLICY_LABELS[state.selectedOption()])}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent />
                  </Select>
                </div>
              </Show>

              <Show when={props.port.runIn}>
                <div class="settings-field agent-routine-run-in">
                  <SwitchField
                    label={t(
                      props.port.routineCards ? "routine.settings.keepReportsInThread" : "routine.settings.runInThread",
                    )}
                    checked={current().runIn === "thread"}
                    onChange={(thread) => changeDraft((value) => ({ ...value, runIn: thread ? "thread" : "chat" }))}
                  />
                </div>
              </Show>

              <Show when={endTimeShown()}>
                <div class="settings-field agent-routine-end-time">
                  <span id="agent-routine-end-time-label">{t("routine.settings.endTime.label")}</span>
                  <Show
                    when={current().endsAt}
                    fallback={
                      <div class="agent-routine-end-time-row">
                        <Button
                          variant="secondary"
                          type="button"
                          size="sm"
                          aria-describedby="agent-routine-end-time-label"
                          onClick={() => changeEndTime(defaultEndTime(new Date()))}
                        >
                          {t("routine.settings.endTime.add")}
                        </Button>
                      </div>
                    }
                  >
                    {(endsAt) => (
                      <div class="agent-routine-end-time-row">
                        <RoutineDateField
                          value={routineDateKey(new Date(endsAt()))}
                          today={new Date()}
                          onChange={(day) => changeEndTime(endTimeWithDay(endsAt(), day))}
                        />
                        <RoutineTimeField
                          label={t("routine.picker.time")}
                          value={clockOf(new Date(endsAt()))}
                          onChange={(clock) => changeEndTime(endTimeWithClock(endsAt(), clock))}
                        />
                        <Button variant="secondary" type="button" size="sm" onClick={() => changeEndTime(null)}>
                          {t("routine.settings.endTime.remove")}
                        </Button>
                      </div>
                    )}
                  </Show>
                  <Text variant="caption" tone="muted">
                    {t("routine.settings.endTime.help")}
                  </Text>
                  <Show when={endedRoutine()}>
                    {(routine) => (
                      <Text variant="caption" tone="muted">
                        {[routineEndText(routine()), t("routine.settings.endTime.resumeHint")]
                          .filter(Boolean)
                          .join(" ")}
                      </Text>
                    )}
                  </Show>
                </div>
              </Show>

              <Show when={savedCheckScript()}>
                {(script) => (
                  <div class="settings-field agent-routine-check-script">
                    <span>{t("routine.settings.checkScript.label")}</span>
                    <div class="agent-routine-check-script-row">
                      <code dir="ltr">{agentScriptPath(script())}</code>
                      <Button
                        variant="secondary"
                        type="button"
                        size="sm"
                        loading={removingCheckScript()}
                        loadingLabel={t("common.removing")}
                        onClick={() => void removeCheckScript()}
                      >
                        {t("routine.settings.checkScript.remove")}
                      </Button>
                    </div>
                    <Text variant="caption" tone="muted">
                      {t("routine.settings.checkScript.help")}
                    </Text>
                  </div>
                )}
              </Show>

              <Show when={props.port.results && (resultOptions().length > 0 || savedDestination())}>
                <RoutineResultDestinationField
                  options={resultOptions()}
                  saved={savedDestination()}
                  value={current().destination === undefined ? savedDestination() : (current().destination ?? null)}
                  onChange={(destination) => changeDraft((value) => ({ ...value, destination }))}
                />
              </Show>

              <RoutineRunHistory
                runs={runs()}
                onOpenRun={props.onOpenRun ? requestOpenRun : undefined}
                activity={webhookActivity()}
                deliveries={deliveryHistory()}
              />
            </div>
          )}
        </Show>
        <Show when={error()}>
          {(message) => (
            <p class="agent-settings-save-error" role="alert">
              {message()}
            </p>
          )}
        </Show>
      </div>
      <Show when={!draft() && !loading()}>
        <div class="agent-routines-footer">
          <HostedUpsellRoutinesNotice count={routines().filter((routine) => routine.active).length} />
        </div>
      </Show>
      <ConfirmDialog
        open={pendingExit() !== null}
        onCancel={() => setPendingExit(null)}
        onConfirm={discardChanges}
        title={t("routine.settings.discardTitle")}
        description={t("routine.settings.discardDescription")}
        confirmLabel={t("routine.settings.discardConfirm")}
        cancelLabel={t("routine.settings.keepEditing")}
        initialFocus="cancel"
      />
    </div>
  );
}

function routineCompleted(routine: RoutineEditorRecord): boolean {
  if (routineTriggerKind(routine) === "webhook") return false;
  return routineOnceCompleted({
    active: routine.active,
    timezone: routine.timezone,
    schedule: routineScheduleOf(routine),
    updatedAt: routine.updatedAt,
  });
}

function agentScriptPath(name: string): string {
  return `scripts/${name}`;
}

function withKeptCheckScript(saved: RoutineEditorRecord, previous: RoutineEditorRecord | null): RoutineEditorRecord {
  const checkScript = previous?.id === saved.id ? previous.checkScript : undefined;
  return checkScript && saved.checkScript === undefined ? { ...saved, checkScript } : saved;
}

function withEndTime(routine: RoutineEditorRecord, endsAt: string | null): RoutineEditorRecord {
  const { endsAt: _previous, ...rest } = routine;
  return endsAt ? { ...rest, endsAt } : rest;
}

function defaultEndTime(now: Date): string {
  const next = new Date(now);
  next.setDate(next.getDate() + 1);
  next.setMinutes(0, 0, 0);
  return next.toISOString();
}

function clockOf(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function endTimeWithDay(endsAt: string, day: string): string {
  const current = new Date(endsAt);
  const next = parseRoutineDateKey(day);
  next.setHours(current.getHours(), current.getMinutes(), 0, 0);
  return next.toISOString();
}

function endTimeWithClock(endsAt: string, clock: string): string {
  const [hours = 0, minutes = 0] = clock.split(":").map(Number);
  const next = new Date(endsAt);
  next.setHours(hours, minutes, 0, 0);
  return next.toISOString();
}

function withoutCheckScript(routine: RoutineEditorRecord): RoutineEditorRecord {
  const { checkScript: _removed, ...rest } = routine;
  return rest;
}

function withSchedule(value: RoutineDraft, scheduleDraft: RoutineScheduleDraft): RoutineDraft {
  const missedPolicy =
    scheduleDraft.kind === "once" && value.scheduleDraft.kind !== "once" ? "run-once" : value.missedPolicy;
  return {
    ...value,
    triggerKind: "schedule",
    schedule: routineScheduleFromDraft(scheduleDraft),
    scheduleDraft,
    missedPolicy,
  };
}

function routineTriggerKind(routine: RoutineEditorRecord): RoutineDraft["triggerKind"] {
  return isEventRoutine(routine) && routine.trigger.kind === "webhook" ? "webhook" : "schedule";
}

function triggerDraftOf(
  routine: RoutineEditorRecord,
): Pick<RoutineDraft, "schedule" | "scheduleDraft" | "triggerKind" | "eventType" | "eventFilters"> {
  const trigger = isEventRoutine(routine) && routine.trigger.kind === "webhook" ? routine.trigger : null;
  return {
    schedule: structuredClone(routineScheduleOf(routine)),
    scheduleDraft: routineScheduleToDraft(routineScheduleOf(routine)),
    triggerKind: routineTriggerKind(routine),
    eventType: trigger?.eventType ?? "",
    eventFilters: trigger?.filters.map(eventFilterDraft) ?? [],
  };
}

function webhookTriggerOf(routine: RoutineEditorRecord | RoutineDraft): RoutineWebhookTriggerInput | null {
  if ("triggerKind" in routine) {
    return routine.triggerKind === "webhook"
      ? {
          kind: "webhook",
          eventType: routine.eventType.trim() || null,
          filters: eventFiltersFromDrafts(routine.eventFilters),
        }
      : null;
  }
  if (!isEventRoutine(routine) || routine.trigger.kind !== "webhook") return null;
  return { kind: "webhook", eventType: routine.trigger.eventType, filters: routine.trigger.filters };
}

function validDraft(draft: RoutineDraft): boolean {
  if (!draft.name.trim() || !draft.instruction.trim()) return false;
  if (draft.triggerKind === "webhook") return eventFilterDraftsValid(draft.eventFilters);
  return routineDraftProblem(draft.scheduleDraft) === null;
}

function isBlankNewDraft(draft: RoutineDraft): boolean {
  return draft.id === null && draft.triggerKind === "schedule" && !draft.name.trim() && !draft.instruction.trim();
}

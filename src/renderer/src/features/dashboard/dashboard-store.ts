import {
  applyDashboardChange,
  type DashboardAction,
  type DashboardCard,
  DashboardRefusal,
  type DashboardSnapshot,
  withRefreshedDashboardCard,
} from "@openbot/contracts/ipc";
import { classifyFailure } from "@openbot/telemetry";
import { currentText } from "@openbot/ui/text";
import { createEffect, createSignal, untrack } from "solid-js";
import { actionToast } from "../../action-toast";
import { type DashboardPort, dashboardPort } from "./dashboard-port";

const NO_CARDS: readonly DashboardCard[] = [];

function keptCards(previous: DashboardSnapshot | null, next: DashboardSnapshot): DashboardSnapshot {
  if (!previous) return next;
  const before = new Map(previous.cards.map((card) => [card.id, card]));
  const cards = next.cards.map((card) => {
    const old = before.get(card.id);
    return old && JSON.stringify(old) === JSON.stringify(card) ? old : card;
  });
  return { ...next, cards };
}

export function createDashboardStore(serverId: () => string, calls: () => DashboardPort = dashboardPort) {
  const [ready, setReady] = createSignal(false);
  const [snapshot, setSnapshot] = createSignal<DashboardSnapshot | null>(null);
  let host: DashboardSnapshot | null = null;
  let shown: DashboardSnapshot | null = null;
  let pending = 0;
  let run = 0;
  let queue: Promise<void> = Promise.resolve();
  let readWaits = false;

  function show(next: DashboardSnapshot | null): void {
    shown = next && keptCards(shown, next);
    setSnapshot(shown);
  }

  function enqueue(job: () => Promise<void>): void {
    const id = run;
    queue = queue.then(() => (id === run ? job() : undefined));
  }

  function read(): void {
    if (readWaits) return;
    readWaits = true;
    const id = run;
    const server = untrack(serverId);
    enqueue(async () => {
      readWaits = false;
      let answer: DashboardSnapshot | null;
      try {
        answer = await untrack(calls).storage.getDashboard(server);
      } catch {
        if (id !== run) return;
        setReady(true);
        return;
      }
      if (id !== run) return;
      host = answer;
      if (pending === 0) show(answer);
      setReady(true);
    });
  }

  function reload() {
    run += 1;
    pending = 0;
    readWaits = false;
    host = null;
    show(null);
    setReady(false);
    read();
  }

  createEffect(serverId, (server) => {
    reload();
    return untrack(calls).onDashboardChanged(server, (cards) => (cards === null ? reload() : read()));
  });

  function fail(error: unknown): void {
    run += 1;
    pending = 0;
    readWaits = false;
    show(host);
    const text = currentText();
    actionToast.error(text.t("dashboard.error.change"), {
      description: text.errorMessage(error, text.t("dashboard.error.tryAgain")),
      report: { operation: "other", source: "action", cause_code: classifyFailure(error) },
    });
    read();
  }

  function change(action: DashboardAction): void {
    const base = shown;
    if (!base) return;
    let next: DashboardSnapshot | null = null;
    try {
      next = applyDashboardChange(base, action, new Date().toISOString());
    } catch (error) {
      if (!(error instanceof DashboardRefusal)) throw error;
    }
    if (next === base) return;
    if (next) show(next);
    pending += 1;
    const id = run;
    const server = untrack(serverId);
    const send = untrack(calls).storage.changeDashboard;
    enqueue(async () => {
      try {
        const answer = await send(action, server);
        if (id !== run) return;
        pending -= 1;
        host = answer;
        if (pending === 0) show(answer);
      } catch (error) {
        if (id === run) fail(error);
      }
    });
  }

  async function refresh(card: DashboardCard): Promise<boolean> {
    const server = untrack(serverId);
    const id = run;
    try {
      const result = await untrack(calls).storage.refreshDashboardCard({ cardId: card.id }, server);
      if (server !== untrack(serverId)) return false;
      if (!result.ok) {
        if (id === run) actionToast.error(currentText().t("common.refreshFailed"), { description: card.title });
        return false;
      }
      if (id === run && result.card && shown && pending === 0) {
        const next = withRefreshedDashboardCard(shown, card, result.card);
        if (next !== shown) {
          host = next;
          shown = next;
          setSnapshot(next);
        }
      }
      return true;
    } catch (error) {
      if (id !== run || server !== untrack(serverId)) return false;
      const text = currentText();
      actionToast.error(text.t("common.refreshFailed"), {
        description: text.errorMessage(error, text.t("dashboard.error.tryAgain")),
        report: { operation: "other", source: "action", cause_code: classifyFailure(error) },
      });
      return false;
    }
  }

  return {
    ready,
    cards: () => snapshot()?.cards ?? NO_CARDS,
    change,
    refresh,
  };
}

import {
  type DashboardAction,
  type DashboardCard,
  type DashboardSnapshot,
  dashboardSnapshotView,
} from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentDashboard } from "../backend/agent/dashboard-tools";
import type { DashboardRefresher } from "../backend/dashboard-refresher";
import { DashboardChangeRefused, type DashboardStore } from "../backend/dashboard-store";
import { type StoredStateFailure, storedSync } from "../backend/stored-state-effects";

export interface DashboardActionCards {
  card: DashboardCard;
  before: DashboardCard | null;
}

export interface DashboardSources {
  store: Pick<DashboardStore, "cardCount" | "getSnapshot" | "mutate" | "removeAgent">;
  refresher: Pick<DashboardRefresher, "runNow">;
}

function actionCards(
  snapshot: DashboardSnapshot,
  cardId: string,
  beforeCardId: string | null = null,
): DashboardActionCards {
  const find = (id: string) => {
    const card = snapshot.cards.find((candidate) => candidate.id === id);
    if (!card) throw new DashboardChangeRefused("unknown-card");
    return card;
  };
  return { card: find(cardId), before: beforeCardId === null ? null : find(beforeCardId) };
}

export class DashboardService {
  readonly #sources: DashboardSources;

  constructor(sources: DashboardSources) {
    this.#sources = sources;
  }

  snapshot(): DashboardSnapshot {
    return dashboardSnapshotView(this.#sources.store.getSnapshot());
  }

  cardCount(keep: (agentId: string) => boolean): number {
    return this.#sources.store.cardCount(keep);
  }

  readonly change = Effect.fn("Dashboard.change")(function* (
    this: DashboardService,
    action: DashboardAction,
    authorize?: (cards: DashboardActionCards) => void,
  ) {
    if (authorize) {
      const snapshot = this.#sources.store.getSnapshot();
      const before = action.type === "move" ? action.beforeCardId : null;
      yield* storedSync(() => authorize(actionCards(snapshot, action.cardId, before)));
    }
    return dashboardSnapshotView(yield* this.#sources.store.mutate(action));
  }).bind(this);

  readonly refresh = Effect.fn("Dashboard.refresh")(function* (
    this: DashboardService,
    cardId: string,
    authorize?: (cards: DashboardActionCards) => void,
  ) {
    const card = yield* storedSync(() => {
      const target = actionCards(this.#sources.store.getSnapshot(), cardId);
      authorize?.(target);
      return target.card;
    });
    if (!card.refresh) return { ok: true, card };
    return { ok: (yield* this.#sources.refresher.runNow(cardId)) === "ok" };
  }).bind(this);

  removeAgent(agentId: string): Effect.Effect<DashboardSnapshot, StoredStateFailure> {
    return this.#sources.store.removeAgent(agentId).pipe(Effect.map(dashboardSnapshotView));
  }

  forAgents(): AgentDashboard {
    const { store, refresher } = this.#sources;
    return {
      getSnapshot: () => store.getSnapshot(),
      mutate: (change) => store.mutate(change),
      removeAgent: (agentId) => store.removeAgent(agentId),
      runRefresh: (cardId) => refresher.runNow(cardId),
    };
  }
}

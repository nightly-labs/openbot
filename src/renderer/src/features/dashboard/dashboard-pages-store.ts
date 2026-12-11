import type {
  DashboardPageAction,
  DashboardPageIcon,
  DashboardPageList,
  DashboardPageSummary,
  DashboardPageView,
} from "@openbot/contracts/ipc";
import { classifyFailure } from "@openbot/telemetry";
import { currentText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, untrack } from "solid-js";
import { actionToast } from "../../action-toast";
import { writeClipboardText } from "../../clipboard";
import { type DashboardPort, dashboardPort } from "./dashboard-port";

const NO_PAGES: readonly DashboardPageSummary[] = [];

const selectedKey = (server: string) => `openbot:dashboard-page:${server}`;

const [pageRequest, setPageRequest] = createSignal<{ server: string; pageId: string } | null>(null);

function readSelected(server: string): string | null {
  try {
    return localStorage.getItem(selectedKey(server)) || null;
  } catch {
    return null;
  }
}

function rememberSelected(server: string, pageId: string | null): void {
  try {
    if (pageId === null) localStorage.removeItem(selectedKey(server));
    else localStorage.setItem(selectedKey(server), pageId);
  } catch {}
}

export function requestDashboardPage(server: string, pageId: string): void {
  rememberSelected(server, pageId);
  setPageRequest({ server, pageId });
}

export function createDashboardPagesStore(
  serverId: () => string,
  enabled: () => boolean,
  calls: () => DashboardPort = dashboardPort,
) {
  const [pages, setPages] = createSignal<readonly DashboardPageSummary[]>(NO_PAGES);
  const [selected, setSelected] = createSignal<string | null>(null);
  const [page, setPage] = createSignal<DashboardPageView | null>(null);
  const [mainPageId, setMainPageId] = createSignal<string | null>(null);
  const [canPublish, setCanPublish] = createSignal(false);
  const [listed, setListed] = createSignal(false);
  const [publishing, setPublishing] = createSignal<string | null>(null);
  const shownServer = createMemo(serverId);
  const shownEnabled = createMemo(enabled);
  let run = 0;
  const [listFailed, setListFailed] = createSignal(false);
  const [pageFailed, setPageFailed] = createSignal(false);
  let pageRun = 0;
  let listRun = 0;
  let revision = -1;
  let wanted: string | null = null;
  let requestedPageId: string | null = null;

  function showList(list: DashboardPageList | null): void {
    if (list && list.revision < revision) return;
    revision = list?.revision ?? -1;
    setListFailed(false);
    setPages(list?.pages ?? NO_PAGES);
    setMainPageId(list?.mainPageId ?? null);
    setCanPublish(list?.canPublish === true);
    setListed(true);
  }

  function readList(server: string, id: number): void {
    const request = ++listRun;
    void untrack(calls)
      .storage.listDashboardPages(server)
      .then(
        (list) => {
          if (id !== run || request !== listRun) return;
          showList(list);
          if (list) refuseDeletedRequest(server, list);
        },
        () => {
          if (id !== run || request !== listRun) return;
          setPages(NO_PAGES);
          setMainPageId(null);
          readPage(server, null);
          setListFailed(true);
          setCanPublish(false);
          setListed(false);
        },
      );
  }

  function readPage(server: string, pageId: string | null): void {
    pageRun += 1;
    const id = pageRun;
    wanted = pageId;
    setPageFailed(false);
    if (pageId === null) {
      setPage(null);
      return;
    }
    if (untrack(page)?.id !== pageId) setPage(null);
    void untrack(calls)
      .storage.getDashboardPage({ pageId }, server)
      .then(
        (view) => {
          if (id !== pageRun) return;
          if (!view || view.id !== pageId) {
            setPage(null);
            setPageFailed(true);
            readList(server, run);
            return;
          }
          setPage(view);
        },
        () => {
          if (id !== pageRun) return;
          setPage(null);
          setPageFailed(true);
        },
      );
  }

  createEffect(
    () => ({ server: shownServer(), on: shownEnabled() }),
    ({ server, on }) => {
      run += 1;
      const id = run;
      pageRun += 1;
      requestedPageId = null;
      showList(null);
      setListed(!on);
      setPageFailed(false);
      setPublishing(null);
      setPage(null);
      setSelected(readSelected(server));
      wanted = null;
      if (!on) return;
      readList(server, id);
      const stop = untrack(calls).onDashboardPagesChanged(server, retry);
      return () => {
        run += 1;
        pageRun += 1;
        stop();
      };
    },
  );

  createEffect(pageRequest, (request) => {
    if (!request || request.server !== untrack(shownServer)) return;
    setSelected(request.pageId);
    setPageRequest(null);
    requestedPageId = request.pageId;
    if (untrack(shownEnabled)) readList(request.server, run);
  });

  function refuseDeletedRequest(server: string, list: DashboardPageList): void {
    const pageId = requestedPageId;
    requestedPageId = null;
    if (pageId === null || list.pages.some((entry) => entry.id === pageId)) return;
    if (untrack(selected) !== pageId) return;
    setSelected(null);
    rememberSelected(server, null);
    actionToast.error(currentText().t("dashboard.error.pageDeleted"));
  }

  createEffect(shownServer, (server) => {
    const key = selectedKey(server);
    const changed = (event: StorageEvent) => {
      if (event.key === key) setSelected(event.newValue || null);
    };
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  });

  function retry(): void {
    const server = untrack(serverId);
    readList(server, run);
    readPage(server, wanted);
  }

  function remove(pageId: string): void {
    void change({ type: "remove", pageId }).then((list) => {
      if (!list || untrack(selected) !== pageId) return;
      setSelected(null);
      rememberSelected(untrack(serverId), null);
    });
  }

  function setMain(pageId: string): void {
    setMainPageId(pageId);
    void change({ type: "set-main", pageId });
  }

  function setIcon(pageId: string, icon: DashboardPageIcon | null): void {
    setPages((current) =>
      current.map((entry) => {
        if (entry.id !== pageId) return entry;
        const { icon: _previous, ...rest } = entry;
        return icon === null ? rest : { ...rest, icon };
      }),
    );
    void change({ type: "set-icon", pageId, icon });
  }

  function settle(pageId: string, action: DashboardPageAction, copyNewLink: boolean): void {
    const id = run;
    setPublishing(pageId);
    void change(action).then((list) => {
      if (id !== run) return;
      if (untrack(publishing) === pageId) setPublishing(null);
      if (list) readPage(untrack(serverId), wanted);
      const url = copyNewLink ? list?.pages.find((entry) => entry.id === pageId)?.publicUrl : undefined;
      if (url) copyLink(url);
    });
  }

  function publish(pageId: string, password?: string | null): void {
    const wasPublished = untrack(pages).some((entry) => entry.id === pageId && entry.publicUrl !== undefined);
    const current = untrack(page);
    if (!current || current.id !== pageId) return;
    const action: DashboardPageAction = {
      type: "publish",
      pageId,
      expectedUpdatedAt: current.updatedAt,
      expectedPublishedAt: current.publishedAt ?? null,
      ...(password === undefined ? {} : { password }),
    };
    settle(pageId, action, !wasPublished);
  }

  function unpublish(pageId: string): void {
    settle(pageId, { type: "unpublish", pageId }, false);
  }

  function copyLink(url: string): void {
    writeClipboardText(url).then(
      () => actionToast.success(currentText().t("dashboard.doc.linkCopied")),
      (error: unknown) => {
        const text = currentText();
        actionToast.error(text.t("app.clipboard.copyFailed"), {
          report: { operation: "other", source: "action", cause_code: classifyFailure(error) },
        });
      },
    );
  }

  function change(action: DashboardPageAction): Promise<DashboardPageList | null> {
    const id = run;
    const server = untrack(serverId);
    return untrack(calls)
      .storage.changeDashboardPages(action, server)
      .then(
        (list) => {
          if (id !== run) return null;
          showList(list);
          return list;
        },
        (error: unknown) => {
          if (id !== run) return null;
          const text = currentText();
          actionToast.error(text.t("dashboard.error.change"), {
            description: text.errorMessage(error, text.t("dashboard.error.tryAgain")),
            report: { operation: "other", source: "action", cause_code: classifyFailure(error) },
          });
          retry();
          return null;
        },
      );
  }

  async function send(agentId: string, text: string): Promise<void> {
    await untrack(calls).sendMessage(untrack(serverId), agentId, text);
  }

  return {
    pages,
    listed,
    failed: () => listFailed() || pageFailed(),
    retry,
    selected,
    select: (pageId: string | null) => {
      setSelected(pageId);
      rememberSelected(untrack(serverId), pageId);
    },
    page,
    mainPageId,
    setMain,
    setIcon,
    canPublish,
    publishing,
    publish,
    unpublish,
    copyLink,
    load: (pageId: string | null) => readPage(untrack(serverId), pageId),
    remove,
    send,
  };
}

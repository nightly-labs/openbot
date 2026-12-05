import type { BrowserTarget } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { WebContents } from "electron";
import { type BrowserOperationError, browserFailure, browserSync } from "./browser-effects";

const NAVIGATION_TIMED_OUT = "Navigation timed out.";
const TAB_CLOSED = "Browser tab was closed during navigation.";
const ERR_ABORTED = -3;
const SUCCESSOR_TIMEOUT_MS = 10_000;

class NavigationTimeoutError extends Error {
  constructor(readonly committed: boolean) {
    super(NAVIGATION_TIMED_OUT);
  }
}

export function isCommittedNavigationTimeout(failure: BrowserOperationError): boolean {
  return failure.cause instanceof NavigationTimeoutError && failure.cause.committed;
}

export type CommittedPageAtDeadline = "stop" | "keep";

export function navigateAndWait(
  contents: WebContents,
  initiate: () => boolean | Promise<unknown>,
  timeoutMs: number | null = 10_000,
  committedPage: CommittedPageAtDeadline = "stop",
): Effect.Effect<void, BrowserOperationError> {
  return watchNavigation(contents, initiate, timeoutMs, committedPage);
}

export function waitForLoading(
  contents: WebContents,
  timeoutMs: number,
  pageAtDeadline: CommittedPageAtDeadline = "stop",
): Effect.Effect<void, BrowserOperationError> {
  return Effect.suspend(() => {
    if (!contents.isLoading()) return Effect.void;
    return pageAtDeadline === "stop"
      ? watchNavigation(contents, undefined, timeoutMs, "stop")
      : waitWhileLoading(contents, timeoutMs);
  });
}

export function waitForCommit(contents: WebContents, timeoutMs: number): Effect.Effect<void, BrowserOperationError> {
  return Effect.suspend(() =>
    contents.isWaitingForResponse() ? waitWhileLoading(contents, timeoutMs, true) : Effect.void,
  );
}

function waitWhileLoading(
  contents: WebContents,
  timeoutMs: number,
  untilCommit = false,
): Effect.Effect<void, BrowserOperationError> {
  return Effect.callback<void, BrowserOperationError>((resume) => {
    const cleanup = () => {
      clearTimeout(timer);
      contents.off("did-stop-loading", done);
      contents.off("did-navigate", done);
      contents.off("destroyed", destroyed);
    };
    const done = () => {
      cleanup();
      resume(Effect.void);
    };
    const destroyed = () => {
      cleanup();
      resume(Effect.fail(browserFailure(new Error(TAB_CLOSED))));
    };
    const timer = setTimeout(done, timeoutMs);
    timer.unref();
    contents.once("did-stop-loading", done);
    if (untilCommit) contents.once("did-navigate", done);
    contents.once("destroyed", destroyed);
    return Effect.sync(cleanup);
  });
}

export const stopLoadingAndWait = Effect.fn("Browser.stopLoadingAndWait")((contents: WebContents) => {
  if (!contents.isLoading()) return Effect.void;
  return Effect.callback<void, BrowserOperationError>((resume) => {
    let settled = false;
    const cleanup = () => {
      contents.off("did-stop-loading", stopped);
      contents.off("destroyed", destroyed);
    };
    const stopped = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resume(Effect.void);
    };
    const destroyed = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resume(Effect.fail(browserFailure(new Error(TAB_CLOSED))));
    };
    contents.once("did-stop-loading", stopped);
    contents.once("destroyed", destroyed);
    try {
      contents.stop();
      if (!contents.isLoading()) setImmediate(stopped);
    } catch (error) {
      settled = true;
      cleanup();
      resume(Effect.fail(browserFailure(error)));
    }
    return Effect.sync(cleanup);
  });
});

const watchNavigation = Effect.fn("Browser.watchNavigation")(
  (
    contents: WebContents,
    initiate: (() => boolean | Promise<unknown>) | undefined,
    timeoutMs: number | null,
    committedPage: CommittedPageAtDeadline,
  ) => {
    return Effect.callback<void, BrowserOperationError>((resume) => {
      let started = initiate === undefined;
      let inPlace = false;
      let settled = false;
      let timedOut = false;
      let initiationPending = false;
      let committed = false;
      let successorStarted = false;
      let documentPending = false;
      let previousDocumentAborted = false;
      let timer: NodeJS.Timeout | undefined;
      const cleanup = () => {
        clearTimeout(timer);
        contents.off("did-start-navigation", didStartNavigation);
        contents.off("did-navigate", didNavigate);
        contents.off("did-stop-loading", didStopLoading);
        contents.off("did-navigate-in-page", didNavigateInPage);
        contents.off("did-fail-load", didFailLoad);
        contents.off("destroyed", destroyed);
      };
      const finish = (error?: unknown) => {
        if (settled) return;
        settled = true;
        cleanup();
        if (error) resume(Effect.fail(browserFailure(error)));
        else resume(Effect.void);
      };
      const complete = () => {
        finish(timedOut ? new NavigationTimeoutError(committed) : undefined);
      };
      const supersededBy = (code: unknown) => {
        if (code !== ERR_ABORTED || timedOut || !successorStarted || !contents.isLoading()) return false;
        if (timer === undefined) startDeadline(SUCCESSOR_TIMEOUT_MS);
        return true;
      };
      const didStartNavigation = (_event: unknown, _url: string, isInPlace: boolean, isMainFrame: boolean) => {
        if (!isMainFrame) return;
        if (committed && !isInPlace) successorStarted = true;
        if (!isInPlace) documentPending = true;
        inPlace = started ? inPlace && isInPlace : isInPlace;
        started = true;
      };
      const didNavigate = () => {
        documentPending = false;
        if (started) committed = true;
      };
      const didStopLoading = () => {
        if (started && !inPlace) complete();
      };
      const didNavigateInPage = (_event: unknown, _url: string, isMainFrame: boolean) => {
        if (started && inPlace && isMainFrame) complete();
      };
      const didFailLoad = (_event: unknown, code: number, description: string, _url: string, isMainFrame: boolean) => {
        if (!started || !isMainFrame) return;
        if (documentPending && code === ERR_ABORTED) {
          previousDocumentAborted = true;
          supersededBy(code);
          return;
        }
        if (supersededBy(code)) return;
        finish(
          timedOut ? new NavigationTimeoutError(committed) : new Error(`Navigation failed (${code}): ${description}`),
        );
      };
      const destroyed = () => {
        finish(new Error(TAB_CLOSED));
      };
      contents.on("did-start-navigation", didStartNavigation);
      contents.on("did-navigate", didNavigate);
      contents.on("did-stop-loading", didStopLoading);
      contents.on("did-navigate-in-page", didNavigateInPage);
      contents.on("did-fail-load", didFailLoad);
      contents.once("destroyed", destroyed);
      const startDeadline = (ms: number) => {
        timer = setTimeout(() => {
          timedOut = true;
          if (committedPage === "keep" && committed && !documentPending) return complete();
          try {
            const navigationWasActive = started || contents.isLoading();
            contents.stop();
            if (!navigationWasActive && !initiationPending) complete();
          } catch (error) {
            finish(error);
          }
        }, ms);
        timer.unref();
      };
      if (timeoutMs !== null) startDeadline(timeoutMs);
      if (!initiate) return Effect.sync(cleanup);
      try {
        const initiation = initiate();
        if (initiation === false) {
          complete();
        } else if (initiation !== true) {
          initiationPending = true;
          void initiation.then(
            () =>
              setImmediate(() => {
                initiationPending = false;
                if (!settled && !contents.isLoading()) complete();
              }),
            (error) =>
              setImmediate(() => {
                initiationPending = false;
                const errno = error instanceof Error && "errno" in error ? error.errno : undefined;
                if (settled || supersededBy(errno)) return;
                if (errno === ERR_ABORTED && previousDocumentAborted && committed) {
                  if (!contents.isLoading()) complete();
                  return;
                }
                finish(timedOut ? new NavigationTimeoutError(committed) : error);
              }),
          );
        }
      } catch (error) {
        finish(error);
      }
      return Effect.sync(cleanup);
    }).pipe(
      Effect.onInterrupt(() =>
        browserSync(() => {
          if (!contents.isDestroyed() && contents.isLoading()) contents.stop();
        }).pipe(Effect.ignore),
      ),
    );
  },
);

const nthText = (nth: number | undefined) => (nth === undefined ? "" : ` nth=${nth}`);

export function describeBrowserTarget(target: BrowserTarget): string {
  switch (target.kind) {
    case "ref":
      return `ref ${target.ref}@${target.revision}`;
    case "role":
      return `role ${target.role}${target.name ? ` “${target.name}”` : ""}${nthText(target.nth)}`;
    case "text":
      return `text “${target.text}”${nthText(target.nth)}`;
    case "css":
      return `css ${target.selector}${nthText(target.nth)}`;
    case "point":
      return `point ${target.x},${target.y}`;
  }
}

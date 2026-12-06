import type { BrowserTarget } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { WebContents } from "electron";
import { type BrowserOperationError, browserFailure, browserSync } from "./browser-effects";

const NAVIGATION_TIMED_OUT = "Navigation timed out.";
const TAB_CLOSED = "Browser tab was closed during navigation.";
const ERR_ABORTED = -3;
const SUCCESSOR_TIMEOUT_MS = 10_000;
export const NAVIGATION_TIMEOUT_MS = 10_000;

class NavigationTimeoutError extends Error {
  constructor(
    readonly committed: boolean,
    readonly pageKept = false,
  ) {
    super(NAVIGATION_TIMED_OUT);
  }
}

export function isCommittedNavigationTimeout(failure: BrowserOperationError): boolean {
  return failure.cause instanceof NavigationTimeoutError && failure.cause.committed;
}

export function isKeptPageTimeout(failure: BrowserOperationError): boolean {
  return failure.cause instanceof NavigationTimeoutError && failure.cause.pageKept;
}

export type CommittedPageAtDeadline = "stop" | "keep";

export type NavigationEnd = "load" | "ready";

export function navigateAndWait(
  contents: WebContents,
  initiate: () => boolean | Promise<unknown>,
  timeoutMs: number | null = NAVIGATION_TIMEOUT_MS,
  committedPage: CommittedPageAtDeadline = "stop",
  end: NavigationEnd = "load",
): Effect.Effect<void, BrowserOperationError> {
  return watchNavigation(contents, initiate, timeoutMs, committedPage, end);
}

export function waitForLoading(contents: WebContents, timeoutMs: number): Effect.Effect<void, BrowserOperationError> {
  return Effect.suspend(() =>
    contents.isLoading() ? watchNavigation(contents, undefined, timeoutMs, "stop", "load") : Effect.void,
  );
}

export function waitForPageLoad(contents: WebContents, timeoutMs: number): Effect.Effect<void> {
  return Effect.suspend(() =>
    contents.isDestroyed() || !contents.isLoading()
      ? Effect.void
      : Effect.callback<void>((resume) => {
          const timer = setTimeout(() => done(), timeoutMs);
          timer.unref();
          const cleanup = () => {
            clearTimeout(timer);
            contents.off("did-stop-loading", done);
            contents.off("destroyed", done);
          };
          const done = () => {
            cleanup();
            resume(Effect.void);
          };
          contents.on("did-stop-loading", done);
          contents.once("destroyed", done);
          return Effect.sync(cleanup);
        }),
  );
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
    end: NavigationEnd,
  ) => {
    return Effect.callback<void, BrowserOperationError>((resume) => {
      let started = initiate === undefined;
      let inPlace = false;
      let settled = false;
      let timedOut = false;
      let pageKept = false;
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
        contents.off("dom-ready", domReady);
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
        finish(timedOut ? new NavigationTimeoutError(committed, pageKept) : undefined);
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
      const domReady = () => {
        if (end === "ready" && started && committed && !inPlace && !documentPending) complete();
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
      contents.on("dom-ready", domReady);
      contents.on("did-navigate-in-page", didNavigateInPage);
      contents.on("did-fail-load", didFailLoad);
      contents.once("destroyed", destroyed);
      const startDeadline = (ms: number) => {
        timer = setTimeout(() => {
          timedOut = true;
          if (committedPage === "keep" && committed && !documentPending) {
            pageKept = true;
            return complete();
          }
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

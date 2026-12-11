import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { artifactPublicUrl, DASHBOARD_ARTIFACT_DESCRIPTION } from "@openbot/contracts/artifact-links";
import {
  activeDashboardPublication,
  type DashboardPage,
  type DashboardPageProtection,
  type DashboardPagePublication,
  type DashboardPagesSnapshot,
  type HostedSiteSummary,
  type PublishHostedSiteInput,
  type ReplaceHostedSiteInput,
} from "@openbot/contracts/ipc";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Effect, Schema, Semaphore } from "effect";
import { DashboardPageChangeRefused, type DashboardPagesStore } from "../backend/dashboard-pages-store";
import { causeHelpers } from "../backend/effect-boundary";
import {
  createDashboardPageProtection,
  DASHBOARD_PAGE_PROTECTED_TITLE,
  protectedContentHash,
  protectedDashboardPageHtml,
} from "./dashboard-page-protection";
import { type DashboardPageLanguage, publishedDashboardPage } from "./dashboard-page-static";
import type { HostedSiteFailure } from "./hosted-site-service";

export const DASHBOARD_PAGE_PUBLISH_FOLDER = "dashboard-artifacts";

const logger = createOpenBotLogger("dashboard-page-publisher");

export interface DashboardPageSites {
  publish(
    input: PublishHostedSiteInput,
    allowedRoots?: readonly string[],
  ): Effect.Effect<HostedSiteSummary, HostedSiteFailure>;
  replace(
    input: ReplaceHostedSiteInput,
    allowedRoots?: readonly string[],
  ): Effect.Effect<HostedSiteSummary, HostedSiteFailure>;
  delete(siteId: string): Effect.Effect<void, HostedSiteFailure>;
}

export interface DashboardPagePublisherOptions {
  store: Pick<DashboardPagesStore, "getSnapshot" | "mutate" | "onChanged" | "pendingDeletes" | "updatePendingDelete">;
  sites: DashboardPageSites;
  folder: string;
  apiOrigin: () => string;
  signedIn: () => boolean;
  language: DashboardPageLanguage;
}

export class DashboardPagePublishFailure extends Schema.TaggedError<DashboardPagePublishFailure>()(
  "DashboardPagePublishFailure",
  { cause: Schema.Defect() },
) {}

const { io: publishIO, rewrap: toPublishFailure } = causeHelpers(DashboardPagePublishFailure);

export class DashboardPagePublisher {
  readonly #options: DashboardPagePublisherOptions;
  readonly #queue = Semaphore.makeUnsafe(1);
  #stop: (() => void) | null = null;

  constructor(options: DashboardPagePublisherOptions) {
    this.#options = options;
  }

  canPublish(): boolean {
    return this.#options.signedIn();
  }

  start(): void {
    if (this.#stop) return;
    this.#stop = this.#options.store.onChanged(this.resumeDeletes);
    this.resumeDeletes();
  }

  whenIdle(): Effect.Effect<void> {
    return this.#queue.withPermit(Effect.void);
  }

  stop(): void {
    this.#stop?.();
    this.#stop = null;
  }

  publish(
    pageId: string,
    password?: string | null,
    expectedUpdatedAt?: string,
    expectedPublishedAt?: string | null,
  ): Effect.Effect<void, DashboardPagePublishFailure> {
    return this.#serialized(this.#publishNow(pageId, password, expectedUpdatedAt, expectedPublishedAt));
  }

  remove(pageId: string): Effect.Effect<DashboardPagesSnapshot, DashboardPagePublishFailure> {
    return this.#serialized(
      Effect.gen({ self: this }, function* () {
        const page = this.#page(pageId);
        const publication = page && activeDashboardPublication(page);
        if (publication) yield* this.#deleteSite(publication.siteId);
        return yield* this.#options.store.mutate({ type: "remove", pageId }).pipe(toPublishFailure);
      }),
    );
  }

  unpublish(pageId: string): Effect.Effect<void, DashboardPagePublishFailure> {
    return this.#serialized(
      Effect.gen({ self: this }, function* () {
        const page = this.#page(pageId);
        if (!page)
          return yield* new DashboardPagePublishFailure({ cause: new DashboardPageChangeRefused("unknown-page") });
        if (!page.published) return;
        yield* this.#deleteSite(page.published.siteId);
        yield* this.#setPublication(pageId, null);
      }),
    );
  }

  #serialized<A>(
    operation: Effect.Effect<A, DashboardPagePublishFailure>,
  ): Effect.Effect<A, DashboardPagePublishFailure> {
    return this.#queue.withPermit(operation.pipe(Effect.uninterruptible));
  }

  #page(pageId: string): DashboardPage | undefined {
    return this.#options.store.getSnapshot().pages.find((page) => page.id === pageId);
  }

  #access(page: DashboardPage, password: string | null | undefined) {
    if (password === undefined) return Effect.succeed(page.published?.access);
    if (password === null) return Effect.succeed(undefined);
    return publishIO(() => createDashboardPageProtection(password));
  }

  #publishNow(
    pageId: string,
    password?: string | null,
    expectedUpdatedAt?: string,
    expectedPublishedAt?: string | null,
  ): Effect.Effect<void, DashboardPagePublishFailure> {
    return Effect.gen({ self: this }, function* () {
      const page = this.#page(pageId);
      if (!page)
        return yield* new DashboardPagePublishFailure({ cause: new DashboardPageChangeRefused("unknown-page") });
      const previous = activeDashboardPublication(page);
      if (
        (expectedUpdatedAt !== undefined && expectedUpdatedAt !== page.updatedAt) ||
        (expectedPublishedAt !== undefined && expectedPublishedAt !== (previous?.publishedAt ?? null))
      )
        return yield* new DashboardPagePublishFailure({ cause: new DashboardPageChangeRefused("changed") });
      const access: DashboardPageProtection | undefined = yield* this.#access(page, password);
      const rendered = publishedDashboardPage(page, this.#options.language);
      const contentHash = protectedContentHash(rendered.contentHash, access);
      if (previous?.contentHash === contentHash && previous.expiresAt !== undefined)
        return yield* this.#setPublication(page.id, { ...previous, pageUpdatedAt: page.updatedAt });
      const html = access === undefined ? rendered.html : protectedDashboardPageHtml(rendered.html, access);
      const title = access === undefined ? rendered.title : DASHBOARD_PAGE_PROTECTED_TITLE;
      const site = yield* Effect.acquireUseRelease(
        publishIO(async () => {
          await mkdir(this.#options.folder, { recursive: true, mode: 0o700 });
          return mkdtemp(join(this.#options.folder, "publish-"));
        }),
        (directory) => {
          const input = { sourcePath: directory, title, description: DASHBOARD_ARTIFACT_DESCRIPTION };
          return publishIO(() => writeFile(join(directory, "index.html"), html, { mode: 0o600 })).pipe(
            Effect.andThen(() =>
              previous
                ? this.#options.sites.replace({ ...input, siteId: previous.siteId }, [this.#options.folder])
                : this.#options.sites.publish(input, [this.#options.folder]),
            ),
            toPublishFailure,
          );
        },
        (directory) => publishIO(() => rm(directory, { recursive: true, force: true })).pipe(Effect.ignore),
      );
      const publicUrl = artifactPublicUrl(this.#options.apiOrigin(), site.hostname);
      if (publicUrl === null) {
        if (!previous) yield* this.#discardUpload(site.id);
        return yield* new DashboardPagePublishFailure({ cause: new Error("The site address is invalid.") });
      }
      yield* this.#setPublication(page.id, {
        siteId: site.id,
        hostname: site.hostname,
        publicUrl,
        contentHash,
        expiresAt: site.expiresAt,
        publishedAt: new Date().toISOString(),
        pageUpdatedAt: page.updatedAt,
        ...(access === undefined ? {} : { access }),
      }).pipe(Effect.tapError(() => (previous ? Effect.void : this.#discardUpload(site.id))));
    });
  }

  #setPublication(pageId: string, publication: DashboardPagePublication | null) {
    return this.#options.store
      .mutate({ type: "set-publication", pageId, publication })
      .pipe(Effect.asVoid, toPublishFailure);
  }

  #deleteSite(siteId: string) {
    return this.#options.sites.delete(siteId).pipe(
      Effect.catch((failure) => {
        const cause = failure.cause;
        return cause instanceof Error && "code" in cause && cause.code === "site_deleted"
          ? Effect.void
          : Effect.fail(failure);
      }),
      toPublishFailure,
    );
  }

  #discardUpload(siteId: string) {
    return this.#deleteSite(siteId).pipe(
      Effect.catch(() => this.#options.store.updatePendingDelete(siteId, true)),
      Effect.catch((failure) =>
        Effect.sync(() => logger.warn("Could not save a pending site deletion.", toLogValue(failure.cause))),
      ),
    );
  }

  resumeDeletes = (): void => {
    const store = this.#options.store;
    if (!this.#stop || !this.canPublish() || !store.pendingDeletes().length) return;
    Effect.runFork(
      this.#queue.withPermit(
        Effect.gen({ self: this }, function* () {
          for (const siteId of store.pendingDeletes()) {
            if (!this.#stop || !this.canPublish()) return;
            yield* this.#deleteSite(siteId).pipe(
              Effect.andThen(() => store.updatePendingDelete(siteId, false)),
              Effect.catch((failure) =>
                Effect.sync(() => logger.warn("Could not delete a removed page's site.", toLogValue(failure.cause))),
              ),
            );
          }
        }),
      ),
    );
  };
}

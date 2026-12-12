import { DASHBOARD_ARTIFACT_DESCRIPTION } from "@openbot/contracts/artifact-links";
import { Effect } from "effect";
import { zipSync } from "fflate";
import { AgentMarketplace } from "../src/server/agent-marketplace";
import { assetKey } from "../src/server/hosted-site-records";
import { HostedSiteService } from "../src/server/hosted-site-service";
import { SkillMarketplace } from "../src/server/skill-marketplace";
import type { AuthUser } from "../src/server/types";
import { countedDatabase, type D1Call, type D1Count } from "./host-state-object-worker";

export interface ProbeOptions {
  catalog: "on" | "off";
  uploads: "on" | "off";
  endUploadBeforeRecord?: boolean;
}

export interface CatalogFlags {
  id: string;
  verified?: boolean | undefined;
  featured: boolean;
}

export interface SeedIds {
  skillId?: string;
  slug?: string;
  agentId?: string;
}

export type ProbeRequest =
  | { op: "seed-skill"; name: string; description?: string }
  | { op: "seed-agent"; name: string }
  | { op: "publish-report"; body: string }
  | { op: "artifact"; label: string }
  | { op: "skills-list" }
  | { op: "skills-search"; query: string }
  | { op: "skills-get"; skillId: string }
  | { op: "skills-page"; slug: string }
  | { op: "skills-summaries"; skillIds: string[] }
  | { op: "skills-mine" }
  | { op: "skills-verify"; skillId: string; verified: boolean }
  | { op: "agents-list" }
  | { op: "agents-search"; query: string }
  | { op: "agents-listing"; agentId: string }
  | { op: "agents-mine" }
  | { op: "agents-feature"; agentId: string; featured: boolean }
  | { op: "upload"; uploadId: string; path: string; body: string; mimeType: string }
  | { op: "end-upload"; uploadId: string; how: "abandon" | "delete" }
  | { op: "uploaded-files"; uploadId: string };

interface ProbeEnv {
  DB: D1Database;
  SKILLS: R2Bucket;
  SITES: R2Bucket;
}

const PROBE_USER: AuthUser = {
  id: "catalog-owner",
  email: "catalog-owner@example.test",
  name: "Catalog owner",
  avatarUrl: null,
  analyticsEnabled: null,
  chatColor: null,
};

const CONDITIONAL_RECORD = /^INSERT INTO site_upload_files\(.*\) SELECT /u;

function skillArchive(name: string, description = "Checks catalog reads."): Uint8Array {
  return zipSync({
    "SKILL.md": new TextEncoder().encode(`---\nname: ${name}\ndescription: ${description}\n---\nUse it.\n`),
  });
}

function agentSnapshot(name: string) {
  return {
    agentId: `local-${name}`,
    name,
    title: "Checks",
    description: "Checks catalog reads.",
    avatarSeed: name.toLowerCase(),
    avatarHue: null,
    avatarUrl: null,
    skills: [],
    routines: [],
  };
}

class EndUploadStatement implements D1PreparedStatement {
  constructor(
    readonly statement: D1PreparedStatement,
    readonly endUpload: () => Promise<unknown>,
  ) {}

  bind(...values: unknown[]): D1PreparedStatement {
    return new EndUploadStatement(this.statement.bind(...values), this.endUpload);
  }

  first<T = unknown>(colName: string): Promise<T | null>;
  first<T>(): Promise<T | null>;
  first<T>(colName?: string): Promise<T | null> {
    return colName === undefined ? this.statement.first<T>() : this.statement.first<T>(colName);
  }

  async run<T>(): Promise<D1Result<T>> {
    await this.endUpload();
    return this.statement.run<T>();
  }

  async all<T>(): Promise<D1Result<T>> {
    await this.endUpload();
    return this.statement.all<T>();
  }

  raw<T = unknown[]>(options: { columnNames: true }): Promise<[string[], ...T[]]>;
  raw<T = unknown[]>(options?: { columnNames?: false }): Promise<T[]>;
  raw<T = unknown[]>(options?: { columnNames?: boolean }): Promise<[string[], ...T[]] | T[]> {
    return options?.columnNames
      ? this.statement.raw<T>({ columnNames: true })
      : this.statement.raw<T>({ columnNames: false });
  }
}

function endUploadBeforeRecord(database: D1Database, source: D1Database, uploadId: string): D1Database {
  const endUpload = () =>
    source.prepare("UPDATE site_deployments SET status = 'abandoned' WHERE id = ?").bind(uploadId).run();
  return {
    batch: (statements) => database.batch(statements),
    exec: (query) => database.exec(query),
    withSession: (constraint) => database.withSession(constraint),
    dump: () => database.dump(),
    prepare: (sql: string) => {
      const statement = database.prepare(sql);
      return CONDITIONAL_RECORD.test(sql.replace(/\s+/gu, " ").trim())
        ? new EndUploadStatement(statement, endUpload)
        : statement;
    },
  };
}

async function outcome<A>(operation: Effect.Effect<A, object>) {
  const result = await Effect.runPromise(Effect.result(operation));
  if (result._tag === "Success") return { ok: true as const, value: result.success };
  const failure = result.failure;
  return {
    ok: false as const,
    code: "code" in failure ? String(failure.code) : failure.constructor.name,
  };
}

async function listOutcome<A>(operation: Effect.Effect<A, object>, items: (value: A) => readonly CatalogFlags[]) {
  const result = await outcome(operation);
  if (!result.ok) return result;
  const flags = items(result.value).map(({ id, verified, featured }) => ({ id, verified, featured }));
  return { ...result, flags };
}

async function seedOutcome(operation: Effect.Effect<SeedIds, object>) {
  const result = await outcome(operation);
  return result.ok ? { ...result, ids: result.value } : result;
}

function uploadRequest(body: string, mimeType: string): Request {
  const bytes = new TextEncoder().encode(body);
  return new Request("https://probe.test/upload", {
    method: "PUT",
    body: bytes,
    headers: { "Content-Length": String(bytes.byteLength), "Content-Type": mimeType },
  });
}

async function run(env: ProbeEnv, database: D1Database, options: ProbeOptions, request: ProbeRequest) {
  const bindings = { DB: database, SKILLS: env.SKILLS, CATALOG_CACHE: options.catalog };
  const skills = new SkillMarketplace(bindings);
  const agents = new AgentMarketplace(bindings);
  const sites = new HostedSiteService(database, env.SITES, Date.now, undefined, undefined, options.uploads === "on");
  switch (request.op) {
    case "seed-skill":
      return seedOutcome(
        Effect.gen(function* () {
          const submitted = yield* skills.submit({
            user: PROBE_USER,
            archive: skillArchive(request.name, request.description),
            category: "productivity",
            icon: null,
          });
          yield* skills.review(submitted.id, "approve");
          return { skillId: submitted.skillId, slug: submitted.slug };
        }),
      );
    case "seed-agent":
      return seedOutcome(
        Effect.gen(function* () {
          const submitted = yield* agents.submit({
            user: PROBE_USER,
            snapshot: agentSnapshot(request.name),
            avatar: null,
            category: "productivity",
          });
          yield* agents.review(submitted.id, "approved", null);
          return { agentId: submitted.agentId };
        }),
      );
    case "publish-report":
      return outcome(
        Effect.gen(function* () {
          const scope = { kind: "account", userId: "report-owner" } as const;
          const file = {
            path: "index.html",
            size: new TextEncoder().encode(request.body).byteLength,
            mimeType: "text/html",
          };
          const { uploadId } = yield* sites.createUpload(
            scope,
            {
              title: "Weekly report",
              description: DASHBOARD_ARTIFACT_DESCRIPTION,
              framework: "vanilla",
              spaFallback: false,
              siteId: null,
              files: [file],
            },
            "report-upload",
          );
          yield* sites.uploadFile(scope.userId, uploadId, file.path, uploadRequest(request.body, file.mimeType));
          const site = yield* sites.activate(scope.userId, uploadId, "report-activate");
          const label = site.hostname.split(".")[0] ?? "";
          const live = yield* sites.page(label);
          const stored = yield* Effect.promise(async () =>
            (await env.SITES.get(assetKey(site.id, uploadId, file.path)))?.text(),
          );
          yield* sites.delete(scope, site.id, "report-delete");
          const stopped = yield* sites.page(label);
          return (
            live.state === "active" &&
            live.url === `https://${site.hostname}/` &&
            stored === request.body &&
            stopped.state === "gone"
          );
        }),
      );
    case "artifact":
      return outcome(sites.page(request.label));
    case "skills-list":
      return listOutcome(skills.list({}), (value) => value.skills);
    case "skills-search":
      return listOutcome(skills.list({ query: request.query }), (value) => value.skills);
    case "skills-get":
      return outcome(skills.get(request.skillId));
    case "skills-page":
      return outcome(skills.pageBySlug(request.slug));
    case "skills-summaries":
      return outcome(skills.summariesByIds(request.skillIds));
    case "skills-mine":
      return outcome(skills.mine(PROBE_USER.id));
    case "skills-verify":
      return outcome(skills.setVerified(request.skillId, request.verified));
    case "agents-list":
      return listOutcome(agents.list({}), (value) => value.agents);
    case "agents-search":
      return listOutcome(agents.list({ query: request.query }), (value) => value.agents);
    case "agents-listing":
      return outcome(agents.getListing(request.agentId));
    case "agents-mine":
      return outcome(agents.listMine(PROBE_USER.id));
    case "agents-feature":
      return outcome(agents.setFeatured(request.agentId, request.featured));
    case "upload":
      return outcome(
        sites.uploadFile(PROBE_USER.id, request.uploadId, request.path, uploadRequest(request.body, request.mimeType)),
      );
    case "end-upload":
      await env.DB.prepare(
        request.how === "delete"
          ? "DELETE FROM site_deployments WHERE id = ?"
          : "UPDATE site_deployments SET status = 'abandoned' WHERE id = ?",
      )
        .bind(request.uploadId)
        .run();
      return { ok: true as const };
    case "uploaded-files": {
      const rows = await env.DB.prepare("SELECT path FROM site_upload_files WHERE deployment_id = ? ORDER BY path")
        .bind(request.uploadId)
        .all<{ path: string }>();
      return { ok: true as const, paths: rows.results.map((row) => row.path) };
    }
  }
}

export default {
  async fetch(request: Request, env: ProbeEnv): Promise<Response> {
    const body = await request.json<{ options: ProbeOptions; request: ProbeRequest }>();
    const calls: D1Call[] = [];
    const count: D1Count = { rowsRead: 0 };
    const counted = countedDatabase(env.DB, calls, count, false);
    const database =
      body.options.endUploadBeforeRecord && body.request.op === "upload"
        ? endUploadBeforeRecord(counted, env.DB, body.request.uploadId)
        : counted;
    const result = await run(env, database, body.options, body.request);
    return Response.json({ ...result, d1: calls });
  },
};

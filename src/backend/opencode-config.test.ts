// @vitest-environment node

import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { openCodeUserModels } from "./opencode-config";

describe("OpenCode user models", () => {
  it("reads legacy and native provider model entries from JSONC config", () => {
    const home = mkdtempSync(join(tmpdir(), "openbot-opencode-config-"));
    const config = join(home, ".config", "opencode");
    mkdirSync(config, { recursive: true });
    writeFileSync(
      join(config, "opencode.jsonc"),
      `{
        // User-defined OpenCode models.
        "provider": { "legacy": { "models": { "old-model": { "name": "Old", "variants": { "low": {}, "high": {} } } } } },
        "providers": { "native": { "models": { "new-model": { "name": "New", "variants": [{ "id": "fast" }] } } } },
      }`,
    );

    expect(openCodeUserModels({ XDG_CONFIG_HOME: join(home, ".config") }, home)).toEqual([
      { id: "legacy/old-model", name: "Old", reasoningEfforts: ["low", "high"] },
      { id: "native/new-model", name: "New", reasoningEfforts: ["fast"] },
    ]);
  });

  it("lets an explicit config replace an earlier model entry", () => {
    const home = mkdtempSync(join(tmpdir(), "openbot-opencode-config-"));
    const config = join(home, ".config", "opencode");
    mkdirSync(config, { recursive: true });
    writeFileSync(
      join(config, "opencode.json"),
      JSON.stringify({ provider: { custom: { models: { model: { name: "Global" } } } } }),
    );
    const explicit = join(home, "explicit.json");
    writeFileSync(explicit, JSON.stringify({ provider: { custom: { models: { model: { name: "Explicit" } } } } }));

    expect(openCodeUserModels({ XDG_CONFIG_HOME: join(home, ".config"), OPENCODE_CONFIG: explicit }, home)).toEqual([
      { id: "custom/model", name: "Explicit", reasoningEfforts: [] },
    ]);
  });
});

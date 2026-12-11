import type { InstalledSkill } from "@openbot/contracts/ipc";
import { redactText, registerSecretValue } from "@openbot/logging";
import { Effect } from "effect";
import { describe, expect, it } from "vitest";
import { LocalSkillLibrary } from "./local-skill-library";
import { keepSkillIdsReadable, localSkillTools, type SkillToolSource } from "./local-skill-tools";
import { isReplaceModifiedRefusal, replaceModifiedRefusal, SkillMarketplaceFailure } from "./skill-marketplace-service";

const SAVED_PASSWORD = "openbot";
const CURATED_ID = "openbot-curated-skill-daily-brief";
const GITHUB_ID = `github:openbot/skills@${"a".repeat(40)}:skills/openbot-notes`;
const WORKSPACE_ID = "home:openbot-notes";

function installed(skillId: string, origin: NonNullable<InstalledSkill["origin"]>): InstalledSkill {
  return {
    skillId,
    slug: skillId,
    name: skillId,
    installedVersion: 1,
    availableVersion: 1,
    state: "installed",
    enabled: true,
    origin,
  };
}

describe("installed skill ids and a short saved password", () => {
  it("keeps the ids of installed skills readable and masks the password everywhere else", async () => {
    registerSecretValue(SAVED_PASSWORD, { allowShort: true });
    const ids = JSON.stringify([CURATED_ID, GITHUB_ID, WORKSPACE_ID]);
    expect(JSON.parse(redactText(ids))).toEqual(["[redacted]", "github:[redacted]:[redacted]", "home:[redacted]"]);

    await Effect.runPromise(
      keepSkillIdsReadable([
        installed(CURATED_ID, "marketplace"),
        installed(GITHUB_ID, "marketplace"),
        installed(WORKSPACE_ID, "workspace"),
      ]),
    );

    expect(JSON.parse(redactText(ids))).toEqual([CURATED_ID, GITHUB_ID, "home:[redacted]"]);
    expect(redactText(`pw=${SAVED_PASSWORD}; ${SAVED_PASSWORD}-other-word "${SAVED_PASSWORD}"`)).toBe(
      'pw=[redacted]; [redacted] "[redacted]"',
    );
  });
});

describe("install_local_skill refusal for changed files", () => {
  const LOCAL_ID = "local-skill-76f6e545-8b6e-4a7f-aa69-3a3d576d4ec9";
  const INPUT = { agentId: "agent", skillId: LOCAL_ID, revision: 1 };
  const unused = Effect.die("unused");
  const toolsWith = (installLocal: SkillToolSource["installLocal"]): SkillToolSource => ({
    requireLocalLibrary: () => new LocalSkillLibrary("/unused-skills", () => []),
    installedRevision: () => unused,
    installLocal,
    listInstalled: () => unused,
    setEnabled: () => unused,
    uninstall: () => unused,
  });

  it("marks the refusal and tells the agent that only the user can confirm the replacement", async () => {
    expect(isReplaceModifiedRefusal(replaceModifiedRefusal())).toBe(true);
    expect(isReplaceModifiedRefusal(new Error("This skill has local changes. Confirm replacement to continue."))).toBe(
      false,
    );

    const tools = localSkillTools(
      toolsWith(() => Effect.fail(new SkillMarketplaceFailure({ cause: replaceModifiedRefusal() }))),
    );
    const failure = await Effect.runPromise(Effect.flip(tools.install(INPUT)));
    const message = failure.cause instanceof Error ? failure.cause.message : String(failure.cause);
    expect(message).toContain("Only the user can confirm the replacement");
    expect(message).not.toContain("Confirm replacement to continue");
  });

  it("keeps other install failures unchanged", async () => {
    const tools = localSkillTools(
      toolsWith(() => Effect.fail(new SkillMarketplaceFailure({ cause: new Error("boom") }))),
    );
    const failure = await Effect.runPromise(Effect.flip(tools.install(INPUT)));
    expect(failure.cause).toBeInstanceOf(Error);
    const cause = failure.cause;
    if (cause instanceof Error) expect(cause.message).toBe("boom");
  });
});

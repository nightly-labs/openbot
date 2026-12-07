import { join, posix } from "node:path";
import { MANAGED_SKILL_FOLDERS } from "@openbot/contracts/agent-providers";
import type { InstalledSkill, MarketplaceSkillDetail } from "@openbot/contracts/ipc";
import { registerPublicValues } from "@openbot/logging";
import { Effect, Result } from "effect";
import type { LocalSkillTools } from "../backend/agent/skill-tools";
import { ToolOperationFailed, toToolOperationFailed } from "../backend/agent/tool-operation";
import type { SkillMarketplaceService } from "./skill-marketplace-service";

export const keepSkillIdsReadable = (installed: readonly InstalledSkill[]) =>
  Effect.sync(() =>
    registerPublicValues(
      installed
        .filter((skill) => skill.origin !== "workspace")
        .flatMap((skill) => [skill.skillId, ...skill.skillId.split(":")]),
    ),
  );

export function localSkillTools(skills: SkillMarketplaceService): LocalSkillTools {
  const library = skills.requireLocalLibrary();
  return {
    list: () => library.listWithUnreadable().pipe(toToolOperationFailed),
    get: (input) =>
      Effect.gen(function* () {
        const detail = yield* library.get(input.skillId, input.revision).pipe(toToolOperationFailed);
        return { ...detail, archivePath: join(library.root, detail.id, String(detail.version), "bundle.zip") };
      }),
    revise: (input) =>
      Effect.gen(function* () {
        const installed = yield* skills.installedRevision(input.agentId, input.skillId).pipe(toToolOperationFailed);
        const save = (expectedRevision: number, sourcePath: string) =>
          library.revise(input.agentId, input.skillId, expectedRevision, sourcePath);
        const install = (skill: MarketplaceSkillDetail) =>
          skills.installLocal({ agentId: input.agentId, skillId: skill.id, revision: skill.version }).pipe(
            Effect.mapError(
              (failure) =>
                new ToolOperationFailed({
                  cause: new Error(
                    `Skill ${skill.id} was saved as revision ${skill.version}, but your installed copy was not replaced${failure.cause instanceof Error ? `: ${failure.cause.message}` : "."} Install revision ${skill.version} with install_local_skill. Do not revise it again.`,
                  ),
                }),
            ),
          );
        const skill = yield* save(input.expectedRevision, input.sourcePath).pipe(toToolOperationFailed);
        if (installed === null) return skill;
        const first = yield* Effect.result(install(skill));
        if (Result.isSuccess(first)) return skill;
        const unsaved = skills.unsavedCopies(input.agentId, input.skillId).pipe(toToolOperationFailed);
        const folders = yield* unsaved;
        if (!folders.length || (yield* library.revision(input.skillId).pipe(toToolOperationFailed)) !== skill.version)
          return yield* first.failure;
        yield* library.withdraw(input.skillId, skill.version).pipe(toToolOperationFailed);
        let latest = input.expectedRevision;
        for (const folder of folders) {
          if (!(yield* unsaved).includes(folder)) continue;
          const kept = yield* Effect.result(save(latest, folder));
          if (Result.isFailure(kept)) continue;
          if ((yield* unsaved).includes(folder))
            yield* library.withdraw(input.skillId, kept.success.version).pipe(toToolOperationFailed);
          else latest = kept.success.version;
        }
        const next = yield* save(latest, input.sourcePath).pipe(toToolOperationFailed);
        yield* install(next);
        return next;
      }),
    install: (input) =>
      skills.installLocal(input).pipe(
        Effect.tap((skill) => keepSkillIdsReadable([skill])),
        toToolOperationFailed,
      ),
    listInstalled: (agentId) =>
      skills.listInstalled(agentId).pipe(Effect.tap(keepSkillIdsReadable), toToolOperationFailed),
    setEnabled: (input) =>
      skills.setEnabled(input).pipe(
        Effect.tap((skill) => keepSkillIdsReadable([skill])),
        toToolOperationFailed,
      ),
    uninstall: (input) => skills.uninstall(input).pipe(toToolOperationFailed),
    create: (input) =>
      Effect.gen(function* () {
        const skill = yield* library.create(input.agentId, input.sourcePath).pipe(toToolOperationFailed);
        const source = posix.normalize(input.sourcePath);
        if (MANAGED_SKILL_FOLDERS.some((folder) => source === `${folder}/${skill.slug}`)) return skill;
        yield* skills.installLocal({ agentId: input.agentId, skillId: skill.id, revision: skill.version }).pipe(
          Effect.mapError(
            (failure) =>
              new ToolOperationFailed({
                cause: new Error(
                  `Skill ${skill.id} was saved as revision ${skill.version}, but installation failed${failure.cause instanceof Error ? `: ${failure.cause.message}` : "."} Read it and retry install_local_skill; do not create it again.`,
                ),
              }),
          ),
        );
        return skill;
      }),
  };
}

// @vitest-environment node

import { Effect, Result } from "effect";
import { describe, expect, it } from "vitest";
import { ProviderClientOperationError } from "../backend/provider-client-effects";
import {
  commandCodeTasteLearningReadArgv,
  commandCodeTasteLearningWriteArgv,
  createCommandCodeTasteLearningControl,
  decodeCommandCodeTasteLearningOutput,
} from "./command-code-taste-learning";

describe("Command Code taste learning", () => {
  it("reads the global user setting through the CLI", () => {
    expect(commandCodeTasteLearningReadArgv()).toEqual([
      "config",
      "get",
      "taste-learning",
      "--scope",
      "user",
      "--json",
    ]);
  });

  it("writes the global user setting through the CLI", () => {
    expect(commandCodeTasteLearningWriteArgv(false)).toEqual([
      "config",
      "set",
      "taste-learning",
      "false",
      "--scope",
      "user",
      "--json",
    ]);
  });

  it("decodes the CLI response", () => {
    expect(decodeCommandCodeTasteLearningOutput('{"id":"taste-learning","value":false,"scope":"user"}')).toEqual({
      enabled: false,
    });
  });

  it("rejects an unreadable response", () => {
    expect(() => decodeCommandCodeTasteLearningOutput("not json")).toThrow(
      "Command Code returned an unreadable taste learning setting.",
    );
  });

  it("rejects a response about another setting", () => {
    expect(() => decodeCommandCodeTasteLearningOutput('{"id":"other","value":true}')).toThrow(
      "Command Code returned an invalid taste learning setting.",
    );
  });

  it("rejects a non-boolean value", () => {
    expect(() => decodeCommandCodeTasteLearningOutput('{"id":"taste-learning","value":"inherit"}')).toThrow(
      "Command Code returned an invalid taste learning setting.",
    );
  });

  it("returns the value reported by the CLI", async () => {
    const argv: string[][] = [];
    const control = createCommandCodeTasteLearningControl({
      run: (input) => {
        argv.push([...input]);
        return Effect.succeed('{"id":"taste-learning","value":true,"scope":"user"}');
      },
    });

    await expect(Effect.runPromise(control.get())).resolves.toEqual({ enabled: true });
    expect(argv).toEqual([commandCodeTasteLearningReadArgv()]);
  });

  it("returns the written value and notifies the provider", async () => {
    const argv: string[][] = [];
    let changed = 0;
    const control = createCommandCodeTasteLearningControl({
      run: (input) => {
        argv.push([...input]);
        return Effect.succeed('{"id":"taste-learning","value":false,"scope":"user"}');
      },
      changed: () => {
        changed += 1;
      },
    });

    await expect(Effect.runPromise(control.set(false))).resolves.toEqual({ enabled: false });
    expect(argv).toEqual([commandCodeTasteLearningWriteArgv(false)]);
    expect(changed).toBe(1);
  });

  it("reports a CLI failure with its cause", async () => {
    const cause = new Error("Command failed: cmdc");
    const control = createCommandCodeTasteLearningControl({
      run: () => Effect.fail(new ProviderClientOperationError({ cause })),
    });

    const result = await Effect.runPromise(Effect.result(control.get()));
    expect(Result.isFailure(result)).toBe(true);
    if (Result.isFailure(result)) expect(result.failure.cause).toBe(cause);
  });
});

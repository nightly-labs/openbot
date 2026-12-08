import { execFile } from "node:child_process";
import { Effect } from "effect";
import { agentDisplayEnvironment } from "./agent-display";

const XRANDR_TIMEOUT_MS = 3_000;
const OUTPUT_LINE = /^\S+ (connected|disconnected|unknown connection)\b(.*)$/u;
const OUTPUT_GEOMETRY = /\b\d+x\d+\+\d+\+\d+\b/u;

function xrandrShowsNoActiveOutput(query: string): boolean {
  const outputs = query.split("\n").flatMap((line) => {
    const match = OUTPUT_LINE.exec(line);
    return match ? [{ disconnected: match[1] === "disconnected", details: match[2] ?? "" }] : [];
  });
  return outputs.length > 0 && !outputs.some((output) => !output.disconnected && OUTPUT_GEOMETRY.test(output.details));
}

function readXrandr(environment: NodeJS.ProcessEnv, signal: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      "xrandr",
      ["--query"],
      {
        encoding: "utf8",
        timeout: XRANDR_TIMEOUT_MS,
        signal,
        env: { ...environment, ...agentDisplayEnvironment("linux", environment), LC_ALL: "C" },
      },
      (error, stdout) => (error ? reject(error) : resolve(stdout)),
    );
  });
}

export const linuxHasNoActiveOutput = Effect.fn("linuxHasNoActiveOutput")(function* (
  environment: NodeJS.ProcessEnv = process.env,
) {
  const query = yield* Effect.tryPromise((signal) => readXrandr(environment, signal)).pipe(
    Effect.orElseSucceed(() => ""),
  );
  return xrandrShowsNoActiveOutput(query);
});

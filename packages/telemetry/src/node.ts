import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { type ReportStorage, telemetryIO } from "./queue";

export function fileReportStorage(path: string): ReportStorage {
  return {
    read: () =>
      telemetryIO(async () => {
        try {
          return JSON.parse(await readFile(path, "utf8"));
        } catch (error) {
          if (error instanceof SyntaxError || (isDynamicRecord(error) && error.code === "ENOENT")) return null;
          throw error;
        }
      }),
    clear: () =>
      telemetryIO(async () => {
        await rm(path, { force: true });
        await rm(`${path}.tmp`, { force: true });
      }),
    write: (value) =>
      telemetryIO(async () => {
        await mkdir(dirname(path), { recursive: true });
        await writeFile(`${path}.tmp`, JSON.stringify(value), { mode: 0o600 });
        await rename(`${path}.tmp`, path);
      }),
  };
}

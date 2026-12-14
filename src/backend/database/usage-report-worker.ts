import { DatabaseSync } from "node:sqlite";
import { parentPort, workerData } from "node:worker_threads";
import { type HostAnalyticsInput, parseHostAnalyticsInput } from "@openbot/contracts/ipc";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { readServerRecaps, type ServerRecapPerson, type ServerRecapQuery } from "./server-recap";
import { readMemberMessageStats, readUsageReport } from "./usage-report";

const BUSY_TIMEOUT_MS = 5_000;

type WorkerReport =
  | { kind: "messages"; senderIds: string[] }
  | { kind: "usage"; input: HostAnalyticsInput }
  | { kind: "recap"; query: ServerRecapQuery };

function readRecapPerson(value: unknown): ServerRecapPerson {
  if (
    !isDynamicRecord(value) ||
    !Array.isArray(value.memberIds) ||
    !value.memberIds.every(isString) ||
    typeof value.unsigned !== "boolean"
  )
    throw new Error("The usage report worker received an invalid recap person.");
  return { memberIds: value.memberIds, unsigned: value.unsigned };
}

function readRecapQuery(value: unknown): ServerRecapQuery {
  if (
    !isDynamicRecord(value) ||
    !isString(value.timeZone) ||
    !isString(value.now) ||
    !Array.isArray(value.agents) ||
    !Array.isArray(value.people) ||
    !Array.isArray(value.hiddenAgentIds) ||
    !value.hiddenAgentIds.every(isString)
  )
    throw new Error("The usage report worker received an invalid recap query.");
  return {
    people: value.people.map(readRecapPerson),
    hiddenAgentIds: value.hiddenAgentIds,
    timeZone: value.timeZone,
    now: value.now,
    agents: value.agents.map((agent) => {
      if (!isDynamicRecord(agent) || !isString(agent.id) || !isString(agent.name))
        throw new Error("The usage report worker received an invalid recap agent.");
      return { id: agent.id, name: agent.name };
    }),
  };
}

function readRequest(value: unknown): { databasePath: string; report: WorkerReport } {
  if (!isDynamicRecord(value) || typeof value.databasePath !== "string")
    throw new Error("The usage report worker received no database path.");
  if (Array.isArray(value.senderIds) && value.senderIds.every(isString))
    return { databasePath: value.databasePath, report: { kind: "messages", senderIds: value.senderIds } };
  return {
    databasePath: value.databasePath,
    report:
      value.recap === undefined
        ? { kind: "usage", input: parseHostAnalyticsInput(value.input) }
        : { kind: "recap", query: readRecapQuery(value.recap) },
  };
}

const request = readRequest(workerData);
const connection = new DatabaseSync(request.databasePath, { readOnly: true });
try {
  connection.exec(`PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS}`);
  parentPort?.postMessage(
    request.report.kind === "messages"
      ? readMemberMessageStats(connection, request.report.senderIds)
      : request.report.kind === "usage"
        ? readUsageReport(connection, request.report.input)
        : readServerRecaps(connection, request.report.query),
  );
} finally {
  connection.close();
}

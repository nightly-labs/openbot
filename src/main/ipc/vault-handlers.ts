import { readFile, stat } from "node:fs/promises";
import {
  decodeHostVaultCodes,
  decodeHostVaultImport,
  decodeHostVaultSecret,
  decodeHostVaultState,
  type VaultImportResult,
  type VaultSaveInput,
  type VaultSecretRequest,
  type VaultState,
} from "@openbot/contracts/ipc";
import type { TeamCurrentCapability } from "@openbot/contracts/team-protocol/current";
import {
  VAULT_IMPORT_CAPABILITY,
  VAULT_IMPORT_CSV_LIMIT,
  VAULT_IMPORT_ROUTES,
} from "@openbot/contracts/team-protocol/vault-import-v1";
import { VAULT_CAPABILITY, VAULT_ROUTES } from "@openbot/contracts/team-protocol/vault-v1";
import { VAULT_V2_CAPABILITY, VAULT_V2_ROUTES } from "@openbot/contracts/team-protocol/vault-v2";
import { VAULT_V3_CAPABILITY, VAULT_V3_ROUTES } from "@openbot/contracts/team-protocol/vault-v3";
import { VAULT_V4_CAPABILITY, VAULT_V4_ROUTES } from "@openbot/contracts/team-protocol/vault-v4";
import { twoStepKeySecret } from "@openbot/contracts/two-step-code";
import type { AppTranslate } from "@openbot/i18n";
import { sourceText } from "@openbot/i18n/source";
import { registerSecretValue, registerSecretValues } from "@openbot/logging";
import { importVaultCsvParts, vaultCsvParts } from "@openbot/team-client/vault-csv-parts";
import { userErrorMessage } from "@openbot/user-errors";
import type { Effect } from "effect";
import { type BrowserWindow, clipboard, dialog, type OpenDialogOptions } from "electron";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { ResponseDecoder } from "../remote-host-decoding";
import type { RemoteRequestInit } from "../remote-server-client";
import type { RemoteWorkflowError } from "../remote-service-effects";
import { parseLoginCsv } from "../vault-csv";
import { decodeVaultSaveInput, decodeVaultSecretRequest } from "../vault-inputs";
import { VAULT_CSV_LIMIT, type VaultService } from "../vault-service";
import { handler, type IpcGroupHandlers, payloadHandler } from "./define-ipc-group";
import { scopedHandler, scopedQueryHandler } from "./scoped-handler";
import { stringPayload } from "./validation";

export interface VaultIpcDependencies {
  vault: VaultService;
  getMainWindow: () => BrowserWindow | null;
  translate: AppTranslate;
  remoteServers: {
    supportsCapability(serverId: string, capability: TeamCurrentCapability): boolean;
    request<T>(
      serverId: string,
      path: string,
      decoder: ResponseDecoder<T>,
      init?: RemoteRequestInit,
    ): Effect.Effect<T, RemoteWorkflowError>;
  };
}

const VAULT_IMPORT_PART_TIMEOUT_MS = 120_000;

export function vaultIpcHandlers({
  vault,
  getMainWindow,
  translate,
  remoteServers,
}: VaultIpcDependencies): Pick<IpcGroupHandlers, "vault"> {
  function post<T>(
    serverId: string,
    route: keyof typeof VAULT_ROUTES,
    decode: ResponseDecoder<T>,
    body: VaultSaveInput | VaultSecretRequest | { id: string } | Record<string, never> = {},
  ): Promise<T> {
    const routes = remoteServers.supportsCapability(serverId, VAULT_V4_CAPABILITY)
      ? VAULT_V4_ROUTES
      : remoteServers.supportsCapability(serverId, VAULT_V3_CAPABILITY)
        ? VAULT_V3_ROUTES
        : remoteServers.supportsCapability(serverId, VAULT_V2_CAPABILITY)
          ? VAULT_V2_ROUTES
          : remoteServers.supportsCapability(serverId, VAULT_CAPABILITY)
            ? VAULT_ROUTES
            : null;
    if (!routes) throw new Error(sourceText("error.team.vaultUnsupported"));
    return runCauseEffect(remoteServers.request(serverId, routes[route], decode, { method: "POST", body }));
  }
  const hostState =
    (serverId: string): ResponseDecoder<VaultState> =>
    (value) =>
      decodeHostVaultState(value, remoteServers.supportsCapability(serverId, VAULT_V4_CAPABILITY));
  const remoteReveal = async (request: VaultSecretRequest, serverId: string): Promise<string> => {
    const secret = await post(serverId, "reveal", decodeHostVaultSecret, request);
    if (request.field !== "securityCode")
      registerSecretValue(secret, { allowShort: request.field === "password" || request.field === "key" });
    return secret;
  };

  const chooseCsv = async (): Promise<string | null> => {
    const mainWindow = getMainWindow();
    const options: OpenDialogOptions = {
      title: translate("dialog.chooseVaultCsv"),
      properties: ["openFile"],
      filters: [{ name: translate("dialog.filter.csv"), extensions: ["csv"] }],
    };
    const result = mainWindow ? await dialog.showOpenDialog(mainWindow, options) : await dialog.showOpenDialog(options);
    return result.canceled || !result.filePaths[0] ? null : result.filePaths[0];
  };

  const readCsv = async (limit: number): Promise<string | null> => {
    const path = await chooseCsv();
    if (!path) return null;
    const info = await stat(path);
    if (!info.isFile()) throw new Error(sourceText("error.vault.csvInvalid"));
    if (info.size > limit) throw new Error(sourceText("error.vault.csvTooLarge"));
    return readFile(path, "utf8");
  };

  const remoteImportCsv = async (serverId: string): Promise<VaultImportResult> => {
    if (!remoteServers.supportsCapability(serverId, VAULT_IMPORT_CAPABILITY))
      throw new Error(sourceText("error.team.vaultUnsupported"));
    const csv = await readCsv(VAULT_CSV_LIMIT);
    if (csv === null) return null;
    const { logins } = parseLoginCsv(csv);
    registerSecretValues(
      logins.map((login) => login.password),
      { allowShort: true },
    );
    registerSecretValues(logins.flatMap(({ twoStepKey }) => [twoStepKey, twoStepKeySecret(twoStepKey) ?? ""]));
    const split = vaultCsvParts(csv, VAULT_IMPORT_CSV_LIMIT);
    if (split.kind === "invalid") throw new Error(sourceText("error.vault.csvInvalid"));
    if (split.kind === "rowTooLarge")
      throw new Error(sourceText("error.vault.csvRowTooLarge", { size: String(VAULT_IMPORT_CSV_LIMIT / 1024) }));
    const { imported, skipped } = await importVaultCsvParts(
      split.parts,
      (part) =>
        runCauseEffect(
          remoteServers.request(serverId, VAULT_IMPORT_ROUTES.import, decodeHostVaultImport, {
            method: "POST",
            body: { csv: part },
            timeoutMs: VAULT_IMPORT_PART_TIMEOUT_MS,
          }),
        ),
      (count, cause) =>
        new Error(
          sourceText("error.vault.csvPartlyImported", {
            count,
            reason: userErrorMessage(cause, sourceText("error.team.requestFailed")),
          }),
        ),
    );
    return { imported, skipped, state: await post(serverId, "list", hostState(serverId)) };
  };

  return {
    vault: {
      list: handler(() => runCauseEffect(vault.reload())),
      save: payloadHandler(decodeVaultSaveInput, (input) => runCauseEffect(vault.save(input))),
      delete: payloadHandler(stringPayload("id", 64), (id) => runCauseEffect(vault.delete(id))),
      reveal: payloadHandler(decodeVaultSecretRequest, (request) => vault.reveal(request)),
      copy: payloadHandler(decodeVaultSecretRequest, (request) => {
        clipboard.writeText(vault.reveal(request));
      }),
      importCsv: handler(async () => {
        const csv = await readCsv(VAULT_CSV_LIMIT);
        return csv === null ? null : runCauseEffect(vault.importCsv(csv));
      }),
      hostImportCsv: scopedQueryHandler({
        local: async () => {
          const csv = await readCsv(VAULT_CSV_LIMIT);
          return csv === null ? null : runCauseEffect(vault.importCsv(csv));
        },
        remote: remoteImportCsv,
      }),
      reset: handler(() => runCauseEffect(vault.reset())),
      codes: handler(() => runCauseEffect(vault.codes())),
      hostList: scopedQueryHandler({
        local: () => runCauseEffect(vault.reload()),
        remote: (serverId) => post(serverId, "list", hostState(serverId)),
      }),
      hostSave: scopedHandler(decodeVaultSaveInput, {
        local: (input) => runCauseEffect(vault.save(input)),
        remote: (input, serverId) => {
          if (input.kind === "login" && input.password !== null)
            registerSecretValue(input.password, { allowShort: true });
          if (input.kind === "card" && input.number !== null) registerSecretValue(input.number);
          if (input.kind === "apiKey" && input.key !== null) registerSecretValue(input.key, { allowShort: true });
          const twoStepKey = input.kind === "login" && input.twoStepKey ? twoStepKeySecret(input.twoStepKey) : null;
          if (twoStepKey) registerSecretValue(twoStepKey);
          return post(serverId, "save", hostState(serverId), input);
        },
      }),
      hostDelete: scopedHandler(stringPayload("id", 64), {
        local: (id) => runCauseEffect(vault.delete(id)),
        remote: (id, serverId) => post(serverId, "delete", hostState(serverId), { id }),
      }),
      hostReveal: scopedHandler(decodeVaultSecretRequest, {
        local: (request) => vault.reveal(request),
        remote: remoteReveal,
      }),
      hostCopy: scopedHandler(decodeVaultSecretRequest, {
        local: (request) => {
          clipboard.writeText(vault.reveal(request));
        },
        remote: async (request, serverId) => {
          clipboard.writeText(await remoteReveal(request, serverId));
        },
      }),
      hostCodes: scopedQueryHandler({
        local: () => runCauseEffect(vault.codes()),
        remote: (serverId) =>
          remoteServers.supportsCapability(serverId, VAULT_V3_CAPABILITY)
            ? runCauseEffect(
                remoteServers.request(serverId, VAULT_V3_ROUTES.codes, decodeHostVaultCodes, {
                  method: "POST",
                  body: {},
                }),
              )
            : Promise.resolve({ codes: [] }),
      }),
      hostReset: scopedQueryHandler({
        local: () => runCauseEffect(vault.reset()),
        remote: (serverId) => post(serverId, "reset", hostState(serverId)),
      }),
    },
  };
}

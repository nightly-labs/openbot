import {
  decodeHostVaultCodes,
  decodeHostVaultSecret,
  decodeHostVaultState,
  type VaultSaveInput,
} from "@openbot/contracts/ipc";
import { VAULT_IMPORT_CSV_LIMIT } from "@openbot/contracts/team-protocol/vault-import-v1";
import { VAULT_ROUTES } from "@openbot/contracts/team-protocol/vault-v1";
import { VAULT_V2_ROUTES } from "@openbot/contracts/team-protocol/vault-v2";
import { VAULT_V3_ROUTES } from "@openbot/contracts/team-protocol/vault-v3";
import { VAULT_V4_ROUTES } from "@openbot/contracts/team-protocol/vault-v4";
import { runTeamEffect } from "@openbot/team-client";
import { importHostVaultCsv } from "@openbot/team-client/team-admin-requests";
import type { TeamApiRequest } from "@openbot/team-client/team-api-requests";
import { importVaultCsvParts, VAULT_CSV_FILE_LIMIT, vaultCsvParts } from "@openbot/team-client/vault-csv-parts";
import { currentText } from "@openbot/ui/text";
import { Effect } from "effect";
import { remoteVaultCalls, type VaultCalls } from "../vault/vault-port";
import { chooseFiles } from "./web-channels-runtime";
import type { WebWorkspace } from "./web-client-context";

export function webVaultCalls(
  request: () => TeamApiRequest,
  onHostEvent: WebWorkspace["onHostEvent"],
  version: 1 | 2 | 3 | 4,
  importable = false,
): VaultCalls {
  const routes =
    version === 4 ? VAULT_V4_ROUTES : version === 3 ? VAULT_V3_ROUTES : version === 2 ? VAULT_V2_ROUTES : VAULT_ROUTES;
  const state = (value: unknown) => decodeHostVaultState(value, version === 4);
  const post = <T>(path: string, decode: (value: unknown) => T, body: Parameters<TeamApiRequest>[3] = {}) =>
    request()("POST", path, decode, body);
  const reveal: VaultCalls["reveal"] = (secret) => post(routes.reveal, decodeHostVaultSecret, { ...secret });
  const importCsv = async () => {
    const send = request();
    const [file] = await chooseFiles({ multiple: false, accept: ".csv,text/csv" });
    if (!file) return null;
    const text = currentText();
    if (file.size > VAULT_CSV_FILE_LIMIT) throw new Error(text.t("error.vault.csvTooLarge"));
    const split = vaultCsvParts(await file.text(), VAULT_IMPORT_CSV_LIMIT);
    if (split.kind === "invalid") throw new Error(text.t("error.vault.csvInvalid"));
    if (split.kind === "rowTooLarge")
      throw new Error(text.t("error.vault.csvRowTooLarge", { size: String(VAULT_IMPORT_CSV_LIMIT / 1024) }));
    const { imported, skipped } = await importVaultCsvParts(
      split.parts,
      (part) => runTeamEffect(importHostVaultCsv(send, part).pipe(Effect.mapError((error) => error.cause))),
      (count, cause) =>
        new Error(
          text.t("error.vault.csvPartlyImported", {
            count,
            reason: text.errorMessage(cause, text.t("server.settings.actionFailed")),
          }),
        ),
    );
    return { imported, skipped, state: await send("POST", routes.list, state, {}) };
  };
  return remoteVaultCalls(
    {
      list: () => post(routes.list, state),
      save: (input) => post(routes.save, state, saveBody(input)),
      remove: (id) => post(routes.delete, state, { id }),
      reveal,
      copy: (secret) =>
        navigator.clipboard.write([
          new ClipboardItem({
            "text/plain": reveal(secret).then((value) => new Blob([value], { type: "text/plain" })),
          }),
        ]),
      reset: () => post(routes.reset, state),
      codes: async () =>
        version >= 3
          ? post(version === 4 ? VAULT_V4_ROUTES.codes : VAULT_V3_ROUTES.codes, decodeHostVaultCodes)
          : { codes: [] },
      ...(importable ? { importCsv } : {}),
    },
    (read) =>
      onHostEvent((event) => {
        if (event.type === "vault-changed") read();
      }),
  );
}

function cardBody({ fillSites, ...card }: Extract<VaultSaveInput, { kind: "card" }>) {
  return fillSites === undefined ? card : { ...card, fillSites };
}

function loginBody({ twoStepKey, ...login }: Extract<VaultSaveInput, { kind: "login" }>) {
  return twoStepKey === undefined ? login : { ...login, twoStepKey };
}

function saveBody(input: VaultSaveInput) {
  const { agents, ...body } =
    input.kind === "card" ? cardBody(input) : input.kind === "login" ? loginBody(input) : { ...input };
  return agents === undefined ? body : { ...body, agents };
}

import type { AgentProviderId, AgentProviderStatus } from "@openbot/contracts/ipc";
import { matchingSourceKeys } from "@openbot/i18n";
import { toast } from "@openbot/ui";
import { currentText } from "@openbot/ui/text";
import { normalizeMessage } from "@openbot/user-errors/reference";

type ProviderDownload = (provider: AgentProviderId) => void | Promise<void>;

const codexMissingStatus = new Map<string, string>();

function codexStatusKey(providers: readonly AgentProviderStatus[] | undefined): string {
  const codex = providers?.find((provider) => provider.id === "codex");
  return `${codex?.state ?? ""}:${codex?.version ?? ""}`;
}

export function isCodexMissing(error: unknown): boolean {
  return matchingSourceKeys(normalizeMessage(error)).includes("error.provider.codexMissing");
}

export function codexKnownMissing(serverId: string, providers: readonly AgentProviderStatus[] | undefined): boolean {
  const missingStatus = codexMissingStatus.get(serverId);
  if (missingStatus === undefined) return false;
  if (missingStatus === codexStatusKey(providers)) return true;
  codexMissingStatus.delete(serverId);
  return false;
}

export function rememberCodexMissing(
  serverId: string,
  providers: readonly AgentProviderStatus[] | undefined,
  download: ProviderDownload | undefined,
): void {
  codexMissingStatus.set(serverId, codexStatusKey(providers));
  const { t } = currentText();
  toast.warning(t("conversation.voice.liveCodexMissing.title"), {
    id: `live-voice-codex-missing-${serverId}`,
    description: t("conversation.voice.liveCodexMissing.description"),
    ...(download
      ? {
          action: {
            label: t("common.download"),
            onClick: () => {
              codexMissingStatus.delete(serverId);
              void Promise.resolve(download("codex")).catch(() => undefined);
            },
          },
        }
      : {}),
  });
}

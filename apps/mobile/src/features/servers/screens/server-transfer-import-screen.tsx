import { agentProviderName } from "@openbot/contracts/agent-providers";
import type {
  InstanceTransferPreview,
  InstanceTransferSummary,
  RemoteInstanceTransferResult,
} from "@openbot/contracts/ipc";
import { isTransferConnectionError } from "@openbot/user-errors";
import { useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { useState } from "react";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import {
  agentContents,
  confirmDuplicateNames,
  exportDate,
  IncludeRow,
  importCount,
  NotesSection,
  toggledKeys,
  transferContents,
  useReleaseOnClose,
} from "@/features/servers/components/import-parts";
import { pickZipFile } from "@/features/servers/model/transfer-file";
import { TransferUnavailablePage } from "@/features/servers/screens/server-transfer-screen";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { useMobileWorkspace, useMobileWorkspaceActions } from "@/features/workspace/context/mobile-workspace-context";
import { SheetSaveAction } from "@/shared/components/sheet-save-action";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";

type Phase = "idle" | "reading" | "review" | "importing" | "unconfirmed" | "done";

export function ServerTransferImportScreen() {
  const { t, errorMessage } = useText();
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  const { canTransferServer } = useMobileWorkspace();
  const { stageInstanceTransferFile, applyInstanceTransfer, discardInstanceTransfer } = useMobileWorkspaceActions();
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState<number | null>(null);
  const [preview, setPreview] = useState<InstanceTransferPreview | null>(null);
  const [result, setResult] = useState<RemoteInstanceTransferResult | null>(null);

  const closed = useReleaseOnClose(preview?.token ?? null, discardInstanceTransfer, serverId);

  if (phase === "unconfirmed") return <UnconfirmedTransfer serverId={serverId} />;

  if (!canTransferServer(serverId)) return <TransferUnavailablePage serverId={serverId} />;

  async function choose() {
    const open = preview;
    setPhase("reading");
    setProgress(null);
    try {
      const picked = await pickZipFile();
      if (!picked) {
        setPhase(open ? "review" : "idle");
        return;
      }
      const next = await stageInstanceTransferFile(picked, serverId, (fraction) =>
        setProgress(Math.floor(fraction * 100)),
      ).finally(picked.release);
      if (open) void discardInstanceTransfer(open.token, serverId).catch(() => undefined);
      if (closed.current) {
        void discardInstanceTransfer(next.token, serverId).catch(() => undefined);
        return;
      }
      setPreview(next);
      setPhase("review");
    } catch (caught) {
      setPhase(open ? "review" : "idle");
      showFailureAlert(
        caught,
        "team",
        t("mobile.server.transfer.openFailed"),
        errorMessage(caught, t("mobile.server.drawer.actionFailed")),
      );
    } finally {
      setProgress(null);
    }
  }

  async function apply(keys: string[], includeSettings: boolean) {
    if (!preview) return;
    setPhase("importing");
    try {
      const done = await applyInstanceTransfer({ token: preview.token, keys, includeSettings }, serverId);
      setPreview(null);
      setResult(done);
      setPhase("done");
      void haptics.notification("success");
    } catch (caught) {
      setPreview(null);
      if (isTransferConnectionError(caught)) {
        setPhase("unconfirmed");
        return;
      }
      setPhase("idle");
      showFailureAlert(
        caught,
        "team",
        t("mobile.server.transfer.importFailed"),
        errorMessage(caught, t("mobile.server.drawer.actionFailed")),
      );
    }
  }

  if (phase === "done" && result)
    return (
      <TransferResult
        result={result}
        title={t("mobile.server.transfer.imported", { count: result.agents.length })}
        footer={t("mobile.server.transfer.next")}
      />
    );

  if (preview && phase !== "idle")
    return (
      <TransferReview
        key={preview.token}
        preview={preview}
        reading={phase === "reading"}
        importing={phase === "importing"}
        progress={progress}
        onChoose={() => void choose()}
        onImport={(keys, includeSettings) => void apply(keys, includeSettings)}
      />
    );

  return (
    <SettingsContent>
      <SettingsSection title={t("mobile.server.transfer.import")} footer={t("mobile.server.transfer.importLede")}>
        <SettingsRow disclosure={false} disabled={phase === "reading"} onPress={() => void choose()}>
          <Typography.Paragraph className="text-accent">
            {phase !== "reading"
              ? t("mobile.server.transfer.choose")
              : progress === null
                ? t("mobile.server.transfer.reading")
                : t("mobile.server.transfer.sending", { percent: progress })}
          </Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
    </SettingsContent>
  );
}

export function UnconfirmedTransfer({ serverId }: { serverId: string }) {
  const { t } = useText();
  const { servers } = useMobileWorkspace();
  const { loadInstanceTransferSummary } = useMobileWorkspaceActions();
  const [summary, setSummary] = useState<InstanceTransferSummary | "checking" | "failed" | null>(null);
  const server = servers.find((item) => item.id === serverId);
  async function check() {
    setSummary("checking");
    try {
      setSummary(await loadInstanceTransferSummary(serverId));
    } catch {
      setSummary("failed");
    }
  }
  return (
    <SettingsContent>
      <SettingsSection
        title={t("mobile.server.transfer.unconfirmed")}
        footer={t("mobile.server.transfer.checkBeforeRetry")}
      >
        <SettingsRow
          disclosure={false}
          supportingText={server?.name ?? ""}
          disabled={summary === "checking" || !server}
          onPress={() => void check()}
        >
          <Typography.Paragraph className="text-accent">
            {summary === "checking" ? t("mobile.server.transfer.loading") : t("mobile.server.transfer.checkServer")}
          </Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
      {summary === "failed" && <SettingsNote>{t("mobile.server.transfer.loadFailed")}</SettingsNote>}
      {summary && typeof summary === "object" && (
        <SettingsSection title={importCount(t, "agent", summary.agents.length)}>
          {summary.agents.map((agent) => (
            <SettingsRow key={agent.id} disclosure={false} supportingText={agentContents(t, agent)}>
              <Typography.Paragraph>{agent.name}</Typography.Paragraph>
            </SettingsRow>
          ))}
        </SettingsSection>
      )}
    </SettingsContent>
  );
}

function TransferReview({
  preview,
  reading,
  importing,
  progress,
  onChoose,
  onImport,
}: {
  preview: InstanceTransferPreview;
  reading: boolean;
  importing: boolean;
  progress: number | null;
  onChoose: () => void;
  onImport: (keys: string[], includeSettings: boolean) => void;
}) {
  const { t, format } = useText();
  const [excluded, setExcluded] = useState<ReadonlySet<string>>(new Set());
  const [settings, setSettings] = useState(preview.hasSettings);
  const busy = reading || importing;
  const selected = preview.agents.filter((agent) => !excluded.has(agent.key));
  const fileBytes = selected.reduce((total, agent) => total + agent.fileBytes, 0);
  const source = preview.exportedAt
    ? t("mobile.server.transfer.source", {
        version: preview.appVersion,
        date: exportDate(preview.exportedAt, format),
      })
    : t("mobile.server.transfer.sourceNoDate", { version: preview.appVersion });
  const contents = transferContents(t, format, selected, fileBytes, settings).join(" · ");
  const label =
    selected.length > 0
      ? t("mobile.server.transfer.submit", { count: selected.length })
      : t("mobile.server.transfer.submitSettings");
  const start = () =>
    onImport(
      selected.map((agent) => agent.key),
      settings,
    );
  const confirmAndStart = () => confirmDuplicateNames(t, selected, start);

  return (
    <SettingsContent>
      <SheetSaveAction
        dirty
        canSave={(selected.length > 0 || settings) && !reading}
        pending={importing}
        label={label}
        pendingLabel={t("mobile.server.transfer.importing")}
        onSave={confirmAndStart}
      />
      <SettingsSection title={t("mobile.server.transfer.contains")} footer={label}>
        <SettingsRow disclosure={false} supportingText={contents}>
          <Typography.Paragraph>{source}</Typography.Paragraph>
        </SettingsRow>
        <SettingsRow disclosure={false} disabled={busy} onPress={onChoose}>
          <Typography.Paragraph className="text-accent">
            {!reading
              ? t("mobile.server.transfer.chooseAnother")
              : progress === null
                ? t("mobile.server.transfer.reading")
                : t("mobile.server.transfer.sending", { percent: progress })}
          </Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
      <NotesSection title={t("mobile.server.transfer.importWarnings")} notes={preview.warnings} />
      {preview.agents.length > 0 ? (
        <SettingsSection title={t("mobile.server.transfer.importAgents")}>
          {preview.agents.map((agent) => (
            <IncludeRow
              key={agent.key}
              label={agent.name}
              supportingText={[
                agentContents(t, agent),
                ...(agent.fileBytes > 0 ? [format.fileSize(agent.fileBytes)] : []),
                ...(agent.nameExists ? [t("mobile.server.transfer.nameExists")] : []),
              ].join(" · ")}
              value={!excluded.has(agent.key)}
              disabled={busy}
              onValueChange={(include) => setExcluded(toggledKeys(excluded, agent.key, include))}
            />
          ))}
        </SettingsSection>
      ) : null}
      {preview.hasSettings ? (
        <SettingsSection footer={t("mobile.server.transfer.importSettingsNote")}>
          <IncludeRow
            label={t("mobile.server.transfer.importSettings")}
            value={settings}
            disabled={busy}
            onValueChange={setSettings}
          />
        </SettingsSection>
      ) : null}
    </SettingsContent>
  );
}

export function TransferResult({
  result,
  title,
  footer,
}: {
  result: RemoteInstanceTransferResult;
  title: string;
  footer: string;
}) {
  const { t, sourceText: localize } = useText();
  return (
    <SettingsContent>
      <SettingsSection title={title} footer={footer}>
        {result.agents.map((agent) => (
          <SettingsRow key={agent.agentId} disclosure={false}>
            <Typography.Paragraph>{agent.name}</Typography.Paragraph>
          </SettingsRow>
        ))}
      </SettingsSection>
      {result.signIn.length > 0 ? (
        <SettingsSection title={t("mobile.server.transfer.signIn")} footer={t("mobile.server.transfer.signInNote")}>
          {result.signIn.map((provider) => (
            <SettingsRow key={provider} disclosure={false}>
              <Typography.Paragraph>{agentProviderName(provider)}</Typography.Paragraph>
            </SettingsRow>
          ))}
        </SettingsSection>
      ) : null}
      {result.skipped.length > 0 ? (
        <SettingsSection title={t("mobile.server.transfer.notImported")}>
          {result.skipped.map((entry) => (
            <SettingsRow key={entry.key} disclosure={false} supportingText={localize(entry.reason)}>
              <Typography.Paragraph>{entry.name}</Typography.Paragraph>
            </SettingsRow>
          ))}
        </SettingsSection>
      ) : null}
      <NotesSection title={t("mobile.server.transfer.warnings")} notes={result.warnings} />
    </SettingsContent>
  );
}

import {
  DEFAULT_PROVIDER_ACCOUNT_ID,
  type ProviderAccountStatus,
  type TeamPresenceMember,
  WORKFLOW_MEDIA_MODELS,
  type WorkflowCatalogProvider,
  type WorkflowMediaCatalogModel,
  type WorkflowMediaModel,
  type WorkflowMediaServiceAccount,
  type WorkflowMediaUnavailableModel,
  workflowAssetClipMedia,
  workflowCatalogMediaModel,
  workflowCatalogSource,
} from "@openbot/contracts/ipc";
import { classifyFailure } from "@openbot/telemetry";
import { Spinner } from "@openbot/ui";
import { providerAvailability, providerTurnedOff } from "@openbot/ui/components/provider-model-options";
import { WorkflowCanvas } from "@openbot/ui/features/workflows/WorkflowCanvas";
import { WorkflowOpenFailed } from "@openbot/ui/features/workflows/WorkflowOpenFailed";
import type { WorkflowAgentProgress } from "@openbot/ui/features/workflows/workflow-board";
import {
  WORKFLOW_FEATURES_V1,
  type WorkflowCatalogs,
  type WorkflowFeatures,
} from "@openbot/ui/features/workflows/workflow-model";
import type { WorkflowPresence } from "@openbot/ui/features/workflows/workflow-presence";
import { currentText, useText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, Errored, onCleanup, onSettled, Show, untrack } from "solid-js";
import { desktopAnalytics } from "../../analytics";
import { reportNotification } from "../../error-reports";
import { WorkflowBuilder } from "./WorkflowBuilder";
import { mediaServiceAccountName, noteMediaStepEnded } from "./workflow-media-credits";
import { createWorkflowsController, type WorkflowRequest } from "./workflows-controller";
import type { WorkflowHost } from "./workflows-port";

export function WorkflowsCanvas(props: {
  host: WorkflowHost;
  admin: boolean;
  agents: WorkflowCatalogs["agents"];
  models: WorkflowCatalogs["models"];
  status: WorkflowCatalogs["status"];
  self?: WorkflowCatalogs["self"];
  preference?: WorkflowCatalogs["preference"];
  request?: WorkflowRequest | undefined;
  serverId?: string | undefined;
  agentProgress?: ((agentId: string) => WorkflowAgentProgress | undefined) | undefined;
  members?: readonly TeamPresenceMember[] | undefined;
  selfMemberId?: string | null | undefined;
}) {
  const { t } = useText();
  const workflows = createWorkflowsController(
    untrack(() => props.host),
    () => desktopAnalytics.scope(),
    untrack(() => props.request),
    untrack(() => props.serverId),
  );
  const [sunra, setSunra] = createSignal(false);
  const [higgsfield, setHiggsfield] = createSignal(false);
  const [openbot, setOpenbot] = createSignal(false);
  const [serviceAccounts, setServiceAccounts] = createSignal<readonly WorkflowMediaServiceAccount[] | null>(null);
  const [catalog, setCatalog] = createSignal<readonly WorkflowMediaCatalogModel[]>([]);
  const [providersRead, setProvidersRead] = createSignal(false);
  const [catalogRead, setCatalogRead] = createSignal(false);
  const [unavailable, setUnavailable] = createSignal<readonly WorkflowMediaUnavailableModel[]>([]);
  const [creditBalance, setCreditBalance] = createSignal<number | null>(null);
  let disposed = false;
  let balanceRequest = 0;
  const readCreditBalance = () => {
    if (!props.host.mediaSupported()) return;
    balanceRequest += 1;
    const sent = balanceRequest;
    void props.host.workflows
      .mediaCredits()
      .then((answer) => {
        if (!disposed && sent === balanceRequest) setCreditBalance(answer.openbot?.available ?? null);
      })
      .catch(() => undefined);
  };
  const readMediaProviders = () => {
    if (!props.host.mediaSupported()) return;
    void props.host.workflows
      .mediaProviders()
      .then((providers) => {
        if (disposed) return;
        setSunra(providers.sunra);
        setHiggsfield(providers.higgsfield);
        setOpenbot(providers.openbot === true);
        setServiceAccounts(providers.accounts);
        setProvidersRead(true);
        if (providers.openbot === true) readCreditBalance();
      })
      .catch(() => undefined);
    void props.host.workflows
      .mediaCatalog()
      .then((answer) => {
        if (disposed) return;
        setCatalog(answer.models);
        setUnavailable(answer.unavailable ?? []);
        setCatalogRead(true);
      })
      .catch(() => undefined);
  };
  const serviceModels = (provider: "sunra" | "higgsfield"): readonly WorkflowMediaModel[] => {
    const live = catalog()
      .filter((entry) => entry.provider === provider)
      .flatMap((entry) => workflowCatalogMediaModel(entry) ?? []);
    const ids = new Set(live.map((model) => model.id));
    return [...live, ...WORKFLOW_MEDIA_MODELS.filter((model) => model.provider === provider && !ids.has(model.id))];
  };
  const serviceAccountRows = (provider: WorkflowCatalogProvider): readonly ProviderAccountStatus[] | undefined => {
    const accounts = serviceAccounts()?.filter((account) => account.provider === provider) ?? [];
    if (accounts.length < 2) return undefined;
    return accounts.map((account, index) => ({
      id: index === 0 ? DEFAULT_PROVIDER_ACCOUNT_ID : account.id,
      label: mediaServiceAccountName(account),
      email: null,
      state: "connected",
      message: null,
    }));
  };
  readMediaProviders();
  let shown: { workflowId: string; since: string; ends: Set<string> } | null = null;
  createEffect(
    () => ({ view: workflows.props.runs, workflow: workflows.detail() }),
    ({ view, workflow }) => {
      if (!workflow) return;
      const steps = [...view.runs.flatMap((run) => run.steps), ...view.soloSteps].filter(
        (step) => step.workflowId === workflow.summary.id,
      );
      if (shown?.workflowId !== workflow.summary.id) {
        const times = steps.flatMap((step) => [step.startedAt ?? "", step.endedAt ?? ""]);
        shown = {
          workflowId: workflow.summary.id,
          since: times.reduce((a, b) => (b > a ? b : a), ""),
          ends: new Set(),
        };
        return;
      }
      let ended = false;
      for (const step of steps) {
        if (step.endedAt === null || step.endedAt <= shown.since) continue;
        const end = `${step.id}:${step.attempt}`;
        if (shown.ends.has(end)) continue;
        shown.ends.add(end);
        const model = workflow.graph.nodes.find((node) => node.id === step.nodeId)?.fields.model;
        if (typeof model === "string" && workflowCatalogSource(model)) ended = true;
      }
      if (!ended) return;
      noteMediaStepEnded();
      if (openbot()) readCreditBalance();
    },
  );
  window.addEventListener("focus", readMediaProviders);
  onCleanup(() => {
    disposed = true;
    window.removeEventListener("focus", readMediaProviders);
  });
  const catalogs: WorkflowCatalogs = {
    get agents() {
      return props.agents;
    },
    get models() {
      return props.models;
    },
    get status() {
      return props.status;
    },
    get places() {
      return workflows.places();
    },
    get discord() {
      return workflows.discord();
    },
    get telegram() {
      return workflows.telegram();
    },
    get slack() {
      return workflows.slack();
    },
    get email() {
      return workflows.email();
    },
    get channels() {
      return workflows.channels();
    },
    get imageModels() {
      if (!props.host.mediaSupported()) return [];
      const fixed = WORKFLOW_MEDIA_MODELS.flatMap((model) => {
        if (model.provider === "sunra" || model.provider === "higgsfield" || model.provider === "openbot") return [];
        if (providerTurnedOff(props.status, model.provider)) return [];
        const status = providerAvailability(props.status, props.models, model.provider, currentText().t);
        if (status.state !== "available") return [];
        const accounts = props.host.mediaAccountSupported()
          ? props.status.providers?.find((row) => row.id === model.provider)?.accounts
          : undefined;
        const { transparent, ...rest } = model;
        return [
          {
            ...rest,
            ...(transparent && props.host.mediaTransparentSupported() ? { transparent } : {}),
            ...(status.apiKeyInUse ? { apiKey: true } : {}),
            ...(accounts && accounts.length > 1 ? { accounts } : {}),
          },
        ];
      });
      const service = (provider: WorkflowCatalogProvider, on: boolean) => {
        if (!on) return [];
        const accounts = serviceAccountRows(provider);
        return serviceModels(provider).map(({ transparent, ...rest }) => ({
          ...rest,
          ...(transparent && props.host.mediaTransparentSupported() ? { transparent } : {}),
          ...(accounts ? { accounts } : {}),
        }));
      };
      const credit = openbot()
        ? catalog()
            .filter((entry) => entry.provider === "openbot")
            .flatMap((entry) => workflowCatalogMediaModel(entry) ?? [])
        : [];
      return [...credit, ...fixed, ...service("sunra", sunra()), ...service("higgsfield", higgsfield())];
    },
    get imageModelsReady() {
      return !props.host.mediaSupported() || (providersRead() && catalogRead());
    },
    get unavailableModels() {
      if (!props.host.mediaSupported()) return [];
      const hidden = openbot()
        ? []
        : catalog()
            .filter((entry) => entry.provider === "openbot")
            .map(({ id, name, kinds }) => ({ id, name, kinds }));
      return [...unavailable(), ...hidden];
    },
    get mediaPrice() {
      return props.host.mediaSupported() ? props.host.workflows.mediaPrice : undefined;
    },
    get creditBalance() {
      return openbot() ? creditBalance() : null;
    },
    get mediaSize() {
      return props.host.mediaSizeSupported();
    },
    get agentFiles() {
      return props.host.agentFilesSupported();
    },
    get preference() {
      return props.preference;
    },
    get answers() {
      return props.host.answersSupported();
    },
    get stepSettings() {
      return props.host.stepSettingsSupported() ? props.host.workflows.stepSettings : undefined;
    },
    get media() {
      return props.host.mediaSupported() ? props.host.mediaUrl : undefined;
    },
    get mediaPreview() {
      return props.host.mediaSupported() ? props.host.mediaPreviewUrl : undefined;
    },
    get files() {
      return workflows.pictures().map((file) =>
        file.previewUrl
          ? file
          : {
              ...file,
              get previewUrl() {
                return props.host.mediaUrl(file.id, workflowAssetClipMedia(file.mimeType) ?? "image") ?? null;
              },
            },
      );
    },
    get upload() {
      return props.host.mediaSupported() ? workflows.uploadPicture : undefined;
    },
    get previewWhileUploading() {
      return props.host.remote();
    },
    get download() {
      return props.host.mediaSupported() ? workflows.downloadMedia : undefined;
    },
    get self() {
      return props.self;
    },
  };
  const presenceShown = () => props.host.presenceSupported();
  const presence = createMemo((): WorkflowPresence | undefined => {
    if (!presenceShown()) return undefined;
    const self = props.selfMemberId ?? null;
    const spots = workflows.spots();
    return {
      self,
      members: (props.members ?? []).filter((member) => member.id === self || spots[member.id] !== undefined),
      spots: Object.fromEntries(
        Object.entries(spots).map(([memberId, spot]) => [
          memberId,
          { at: spot.at ?? undefined, selected: spot.selected ?? undefined },
        ]),
      ),
    };
  });
  const features = createMemo<WorkflowFeatures>(() => {
    const github = props.admin && props.host.githubSupported();
    const discord = props.admin && workflows.discord().length > 0;
    const telegram = props.admin && workflows.telegram().length > 0;
    const slack = props.admin && workflows.slack().length > 0;
    const email = props.admin && workflows.email().length > 0;
    const outputs = [
      ...WORKFLOW_FEATURES_V1.outputs.filter((output) => output !== "channel" || workflows.places().length > 0),
      ...(props.admin && workflows.channels().length > 0 ? (["chat-channel"] as const) : []),
    ];
    const added = [
      ...(github ? (["github"] as const) : []),
      ...(discord ? (["discord"] as const) : []),
      ...(telegram ? (["telegram"] as const) : []),
      ...(slack ? (["slack"] as const) : []),
      ...(email ? (["email"] as const) : []),
    ];
    const media = props.host.mediaSupported();
    return {
      ...WORKFLOW_FEATURES_V1,
      kinds: media ? [...WORKFLOW_FEATURES_V1.kinds, "image", "asset"] : WORKFLOW_FEATURES_V1.kinds,
      uploads: media,
      clips: props.host.clipsSupported(),
      triggers: [...WORKFLOW_FEATURES_V1.triggers, ...added],
      outputs: [...outputs, ...added],
      format: workflows.detail()?.hostFormat ?? WORKFLOW_FEATURES_V1.format,
      presence: presenceShown(),
    };
  });
  const builderShown = () => props.admin && props.host.builderSupported() && !workflows.readOnly();
  const [builderCover, setBuilderCover] = createSignal(0);
  const [failedId, setFailedId] = createSignal<string>();
  const canvasShown = (workflowId: string) => failedId() !== workflowId;
  const canvasFailed = (workflowId: string, error: () => unknown) => {
    reportNotification({
      operation: "routine",
      source: "system",
      severity: "error",
      presentation: "alert",
      cause_code: classifyFailure(untrack(error)),
    });
    workflows.markOpenFailed(workflowId);
    setFailedId(workflowId);
  };
  const retryCanvas = (workflowId: string) => {
    void workflows.retryOpen(workflowId).then((opened) => {
      if (opened && failedId() === workflowId) setFailedId(undefined);
    });
  };
  const createWorkflow = () => void workflows.props.onCreate({ title: t("workflow.canvas.untitled") });
  return (
    <Show
      when={workflows.detail()}
      fallback={
        <main class="window-page workflows-notice">
          <Show when={!workflows.failed()}>
            <Spinner size="lg" label={t("workflow.canvas.opening")} />
          </Show>
        </main>
      }
    >
      {(workflow) => (
        <>
          <Show
            when={canvasShown(workflow().summary.id)}
            fallback={
              <WorkflowOpenFailed
                workflows={workflows.props.library}
                failedId={workflow().summary.id}
                onRetry={() => retryCanvas(workflow().summary.id)}
                onOpen={workflows.props.onSelect}
                onCreate={createWorkflow}
              />
            }
          >
            <Errored
              fallback={(error) => (
                <CanvasFailure
                  onFailed={() =>
                    canvasFailed(
                      untrack(() => workflow().summary.id),
                      error,
                    )
                  }
                />
              )}
            >
              <WorkflowCanvas
                workflow={workflow()}
                features={features()}
                catalogs={catalogs}
                github={workflows.github}
                frame="window"
                server={props.serverId}
                readOnly={workflows.readOnly()}
                agentProgress={props.agentProgress}
                presence={presence()}
                fitCover={builderCover}
                {...workflows.props}
                onRotateWebhookSecret={props.admin ? workflows.props.onRotateWebhookSecret : undefined}
              />
            </Errored>
          </Show>
          <Show when={builderShown() ? workflow().summary.id : undefined} keyed>
            {(workflowId) => (
              <WorkflowBuilder
                host={props.host}
                onOwnSave={workflows.onOwnSave}
                workflowId={workflowId}
                name={workflow().summary.title}
                graph={workflow().graph}
                models={props.models}
                status={props.status}
                onCover={setBuilderCover}
              />
            )}
          </Show>
        </>
      )}
    </Show>
  );
}

function CanvasFailure(props: { onFailed: () => void }) {
  onSettled(() => props.onFailed());
  return null;
}

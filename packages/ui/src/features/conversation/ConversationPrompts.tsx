import type {
  AgentApproval,
  BrowserPermissionRequest,
  BrowserPreview,
  BrowserTab,
  BrowserTakeoverRequest,
  LocalBrowserSecretResponse,
  MediaApprovalChoice,
  MediaApprovalOffer,
  MediaApprovalRead,
} from "@openbot/contracts/ipc";
import { browserPermissionSite } from "@openbot/contracts/team-protocol/browser-permissions-v1";
import { type FeedbackApproval, feedbackApproval } from "@openbot/team-client/feedback-approval";
import { approvalIsCut } from "@openbot/team-client/runtime-attention";
import { classifyFailure } from "@openbot/telemetry";
import { Button, LogIn, Maximize2, Monitor, toast } from "@openbot/ui";
import { StandingApprovalConfirmation } from "@openbot/ui/components/StandingApprovalConfirmation";
import { BrowserSecretCard, type BrowserSecretVault } from "@openbot/ui/features/conversation/BrowserSecretCard";
import { BrowserTakeoverPreview } from "@openbot/ui/features/conversation/BrowserTakeoverPreview";
import {
  MediaApprovalCard,
  type MediaApprovalControls,
  mediaApprovalCandidate,
} from "@openbot/ui/features/conversation/MediaApprovalCard";
import { type TextValue, useText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, For, Show, untrack } from "solid-js";
import { createAnswerHold, type HoldAnswer } from "./answer-hold";
import { type AppToolInputField, appToolCall, appToolInputFields } from "./app-tool-approval";
import { CreditsHoldCard } from "./CreditsHoldCard";
import { ResultWave } from "./ResultWave";
import { type AnswerStep, answerTransition } from "./result-waves";
import { UiBlockCard } from "./ui-blocks/UiBlockCard";

const APPROVAL_KEY_DECISIONS: Record<string, "accept" | "decline"> = { "1": "accept", "2": "decline" };

function typingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target instanceof HTMLTextAreaElement) return true;
  return target instanceof HTMLInputElement && target.type !== "radio" && target.type !== "checkbox";
}

export function ApprovalCard(props: {
  approval: AgentApproval;
  onApprove: () => Promise<boolean>;
  onReject: () => Promise<boolean>;
  onAlwaysAllow?: (() => Promise<boolean>) | undefined;
  agentName?: string | undefined;
  sending?: boolean | undefined;
  media?: MediaApprovalControls | undefined;
  onHold?: HoldAnswer;
}) {
  const { t, errorMessage, sourceText } = useText();
  const [submitting, setSubmitting] = createSignal(false);
  const [accepting, setAccepting] = createSignal(false);
  const [confirmingAlways, setConfirmingAlways] = createSignal(false);
  let alwaysAllowButton: HTMLButtonElement | undefined;
  const report = createMemo(() => feedbackApproval(props.approval));
  const cut = () => approvalIsCut(props.approval);
  const appTool = createMemo(() => appToolCall(props.approval));
  const appToolFields = createMemo(() => (appTool() ? appToolInputFields(props.approval.command) : null));
  const cardTitle = () => {
    const call = appTool();
    return call ? t("prompt.approval.title.appTool", { ...call }) : t(approvalTitle(props.approval));
  };
  const cardSubtitle = () => {
    if (!appTool()) return props.approval.reason ? sourceText(props.approval.reason) : undefined;
    const agent = props.agentName;
    return agent ? t("prompt.approval.appTool.agentAsks", { agent }) : t("prompt.approval.appTool.asks");
  };
  const mediaSource = () => {
    const media = props.media;
    const approval = props.approval;
    return media && mediaApprovalCandidate(approval) && !approvalIsCut(approval)
      ? { read: media.read, approval: { ...approval } }
      : null;
  };
  const [mediaRead, setMediaRead] = createSignal<MediaApprovalRead | null | undefined>(
    untrack(() => (mediaSource() ? undefined : null)),
  );
  createEffect(mediaSource, (source) => {
    if (!source) {
      setMediaRead(null);
      return;
    }
    let live = true;
    void source.read(source.approval).then(
      (read) => {
        if (live) setMediaRead(read);
      },
      () => {
        if (live) setMediaRead(null);
      },
    );
    return () => {
      live = false;
    };
  });
  const mediaOffer = () => mediaRead()?.media ?? null;
  const hold = createAnswerHold(() => (mediaOffer() ? props.onHold : undefined));
  const creditsHold = () => {
    const hold = mediaRead()?.hold;
    const controls = props.media?.hold;
    return hold && controls ? { hold, controls } : null;
  };
  const genericCard = () => mediaRead() !== undefined && !mediaOffer() && !creditsHold();
  const setMediaDefault = () => {
    const save = props.media?.setDefault;
    const kind = mediaOffer()?.kind;
    if (!save || !kind) return undefined;
    return (model: string | null) => save(kind, model);
  };
  const submit = async (decision: "accept" | "decline", choice?: MediaApprovalChoice) => {
    if (submitting()) return;
    setSubmitting(true);
    setAccepting(decision === "accept");
    hold.begin();
    const allowMedia = props.media?.allow;
    try {
      const completed = await (decision === "decline"
        ? props.onReject()
        : choice && allowMedia
          ? allowMedia(props.approval, choice)
          : props.onApprove());
      if (completed) {
        hold.answered(decision === "accept" ? "accepted" : "declined");
        return;
      }
      setSubmitting(false);
      hold.release();
    } catch (error) {
      toast.error(errorMessage(error, t("prompt.approval.answerFailed")), {
        report: { operation: "turn", source: "system", cause_code: classifyFailure(error) },
      });
      setSubmitting(false);
      hold.release();
    }
  };
  const answerKey = (event: KeyboardEvent) => {
    if (event.defaultPrevented || submitting() || event.metaKey || event.ctrlKey || event.altKey) return;
    if (typingTarget(event.target)) return;
    const decision = APPROVAL_KEY_DECISIONS[event.key];
    if (!decision || (decision === "accept" && cut())) return;
    event.preventDefault();
    void submit(decision);
  };
  const alwaysAllow = async () => {
    const grant = props.onAlwaysAllow;
    if (!grant || submitting()) return;
    setConfirmingAlways(false);
    setSubmitting(true);
    try {
      const completed = await grant();
      if (!completed) setSubmitting(false);
    } catch (error) {
      toast.error(errorMessage(error, t("prompt.approval.grantFailed")), {
        report: { operation: "turn", source: "system", cause_code: classifyFailure(error) },
      });
      setSubmitting(false);
    }
  };

  return (
    <Show
      when={report()}
      fallback={
        <>
          <Show when={creditsHold()}>
            {(credits) => (
              <CreditsHoldCard approval={props.approval} hold={credits().hold} controls={credits().controls} />
            )}
          </Show>
          <Show when={mediaOffer()}>
            {(offer) => {
              const card = (step: () => AnswerStep) => {
                const answered = () => <MediaAnswerCard offer={offer()} accepted={step() === "accepted"} />;
                return (
                  <Show when={step() === "pending"} fallback={answered()}>
                    <MediaApprovalCard
                      offer={offer()}
                      agentName={props.agentName}
                      submitting={submitting()}
                      onDeny={() => void submit("decline")}
                      onAllow={(choice) => void submit("accept", choice)}
                      onSetDefault={setMediaDefault()}
                    />
                  </Show>
                );
              };
              return (
                <ResultWave step={hold.step()} transition={answerTransition} render={card} onSettle={hold.settle} />
              );
            }}
          </Show>
          <Show when={genericCard()}>
            <UiBlockCard
              class="approval-card"
              elementRef={(element) => element.addEventListener("keydown", answerKey)}
              status="pending"
              title={cardTitle()}
              subtitle={cardSubtitle()}
              busy={submitting()}
              waiting
              actions={
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    type="button"
                    disabled={submitting()}
                    data-cuelume-tap="close"
                    data-cuelume-emphasis="normal"
                    aria-keyshortcuts="2"
                    onClick={() => void submit("decline")}
                  >
                    {t("prompt.approval.deny")}
                  </Button>
                  <Show when={props.onAlwaysAllow && !cut()}>
                    <Button
                      ref={alwaysAllowButton}
                      variant="secondary"
                      size="sm"
                      type="button"
                      disabled={submitting()}
                      onClick={() => setConfirmingAlways(true)}
                    >
                      {t("prompt.approval.alwaysAllow")}
                    </Button>
                  </Show>
                  <Show when={!cut()}>
                    <Button
                      variant="default"
                      size="sm"
                      type="button"
                      disabled={submitting()}
                      aria-keyshortcuts="1"
                      onClick={() => void submit("accept")}
                    >
                      {t("prompt.approval.allow")}
                    </Button>
                  </Show>
                </>
              }
            >
              <Show
                when={appToolFields()}
                fallback={
                  <Show when={props.approval.command}>
                    {(command) => (
                      <div class="approval-command-block">
                        <Show when={props.approval.cwd}>
                          <div class="approval-cwd">{props.approval.cwd}</div>
                        </Show>
                        <code>{command()}</code>
                      </div>
                    )}
                  </Show>
                }
              >
                {(fields) => <AppToolInput fields={fields()} />}
              </Show>
              <Show when={props.approval.kind === "file-change"}>
                <div class="approval-detail-row">
                  <span class="approval-detail-label">{t("prompt.approval.files")}</span>
                  <strong>{props.approval.grantRoot ?? t("prompt.approval.agentWorkspace")}</strong>
                </div>
              </Show>
              <Show when={props.approval.kind === "permissions"}>
                <PermissionDetails permissions={props.approval.permissions} />
              </Show>
              <Show when={cut()}>
                <p class="approval-cut-note">{t("prompt.approval.cut")}</p>
              </Show>
            </UiBlockCard>
            <StandingApprovalConfirmation
              open={confirmingAlways()}
              agentName={props.agentName}
              onCancel={() => setConfirmingAlways(false)}
              onConfirm={() => void alwaysAllow()}
              restoreFocusTarget={alwaysAllowButton}
            />
          </Show>
        </>
      }
    >
      {(offer) => (
        <FeedbackOffer
          report={offer()}
          cut={cut()}
          submitting={submitting()}
          sending={(submitting() && accepting()) || props.sending === true}
          onSend={() => void submit("accept")}
          onDismiss={() => void submit("decline")}
        />
      )}
    </Show>
  );
}

function FeedbackOffer(props: {
  report: FeedbackApproval;
  cut: boolean;
  submitting: boolean;
  sending: boolean;
  onSend: () => void;
  onDismiss: () => void;
}) {
  const { t, sourceText } = useText();
  const idea = () => props.report.kind === "idea";
  const text = () =>
    props.report.text
      .split("\n\n")
      .map((part) => sourceText(part))
      .join("\n\n");
  return (
    <section
      class="approval-card conversation-interaction-card feedback-offer"
      aria-label={t("prompt.approval.label")}
      aria-busy={props.sending ? "true" : undefined}
    >
      <span class="feedback-offer-emoji" aria-hidden="true">
        {idea() ? "💡" : "🐞"}
      </span>
      <strong class="feedback-offer-headline">
        {t(idea() ? "prompt.approval.report.ideaHeadline" : "prompt.approval.report.bugHeadline")}
      </strong>
      <blockquote class="feedback-offer-quote">
        <strong>{props.report.title}</strong>
        <Show when={text()}>{(body) => <p>{body()}</p>}</Show>
      </blockquote>
      <Show when={props.cut}>
        <p class="approval-cut-note">{t("prompt.approval.cut")}</p>
      </Show>
      <Show when={props.report.phone}>
        <p class="approval-cut-note">{t("prompt.approval.report.phoneOnly")}</p>
      </Show>
      <div class="feedback-offer-actions">
        <Button
          variant="secondary"
          type="button"
          class="approval-button"
          disabled={props.submitting || props.sending}
          data-cuelume-tap="close"
          data-cuelume-emphasis="normal"
          onClick={() => props.onDismiss()}
        >
          {t("prompt.approval.report.dontSend")}
        </Button>
        <Show when={!props.cut && !props.report.phone}>
          <Button
            variant="default"
            type="button"
            class="approval-button"
            disabled={props.submitting && !props.sending}
            loading={props.sending}
            loadingLabel={t("common.sending")}
            onClick={() => props.onSend()}
          >
            {t("prompt.approval.report.send")}
          </Button>
        </Show>
      </div>
    </section>
  );
}

interface BrowserTakeoverCardProps {
  request?: BrowserTakeoverRequest | undefined;
  agentName: string;
  tab: BrowserTab | undefined;
  preview: BrowserPreview | null;
  previewStatus: "idle" | "loading" | "ready" | "failed";
  decision?: "complete" | "cancel" | null;
  onOpen?: (() => void) | undefined;
  onComplete?: (() => Promise<boolean>) | undefined;
  onCancel: () => Promise<boolean>;
  onSignInLocally?: (() => void) | undefined;
  signInBlocked?: { server: string; signingIn: boolean } | undefined;
  signInOnDesktop?: boolean | undefined;
  browserSecret?: {
    loadPreview?: (tabId: string) => Promise<BrowserPreview>;
    vault?: BrowserSecretVault | undefined;
    onRespond: (input: LocalBrowserSecretResponse) => Promise<void>;
  };
}

export function BrowserTakeoverCard(props: BrowserTakeoverCardProps) {
  const secretRequest = () =>
    props.request?.secret && !props.request.secret.requiresReload && props.browserSecret ? props.request : undefined;
  return (
    <Show when={secretRequest()} fallback={<BrowserManualTakeoverCard {...props} />}>
      {(request) => {
        const actions = props.browserSecret;
        if (!actions) return null;
        return (
          <BrowserSecretCard
            request={request()}
            onOpen={props.onOpen}
            loadPreview={actions.loadPreview}
            vault={actions.vault}
            onRespond={actions.onRespond}
          />
        );
      }}
    </Show>
  );
}

function BrowserManualTakeoverCard(props: BrowserTakeoverCardProps) {
  const { t } = useText();
  const [submitting, setSubmitting] = createSignal<"complete" | "cancel" | null>(null);
  const [openedRequest, setOpenedRequest] = createSignal<BrowserTakeoverRequest>();
  const opened = () => {
    const done = openedRequest();
    const request = props.request;
    return (
      done !== undefined &&
      request !== undefined &&
      done.requestId === request.requestId &&
      done.agentId === request.agentId &&
      done.threadId === request.threadId
    );
  };
  const openPage = () => {
    setOpenedRequest(props.request);
    props.onOpen?.();
  };
  const pageDetails = createMemo(() => browserPageDetails(props.tab, t));
  const completed = () => props.decision === "complete";
  const cancelled = () => props.decision === "cancel";
  const title = () => {
    const host = pageDetails().host;
    const blocked = props.signInBlocked;
    if (!blocked)
      return t(
        completed()
          ? "prompt.browser.title.complete"
          : cancelled()
            ? "prompt.browser.title.cancelled"
            : "prompt.browser.title.pending",
        { host },
      );
    if (completed()) return t("browser.signIn.sent", { site: host, server: blocked.server });
    if (cancelled()) return t("prompt.browser.signInBlocked.cancelledTitle", { host });
    return t("prompt.browser.signInBlocked.title", { host, server: blocked.server });
  };
  const body = () => {
    const blocked = props.signInBlocked;
    if (completed()) return t("prompt.browser.continuing", { name: props.agentName });
    if (cancelled()) return t(blocked ? "prompt.browser.signInBlocked.cancelledBody" : "prompt.browser.cancelledBody");
    if (blocked)
      return t("prompt.browser.signInBlocked.body", {
        host: pageDetails().host,
        server: blocked.server,
        name: props.agentName,
      });
    return props.signInOnDesktop
      ? t("prompt.browser.signInBlocked.desktopBody", { host: pageDetails().host, name: props.agentName })
      : t("prompt.browser.pendingBody", { name: props.agentName });
  };
  const pageHost = () => {
    const blocked = props.signInBlocked;
    return blocked
      ? t("prompt.browser.signInBlocked.page", { host: pageDetails().host, server: blocked.server })
      : pageDetails().host;
  };
  const submit = async (decision: "complete" | "cancel") => {
    const respond = decision === "complete" ? props.onComplete : props.onCancel;
    if (submitting() || props.decision || !respond) return;
    setSubmitting(decision);
    const completed = await respond();
    if (!completed) setSubmitting(null);
  };

  return (
    <UiBlockCard
      class="browser-takeover-card"
      status={completed() ? "answered" : cancelled() ? "closed" : "pending"}
      outcome={completed() ? t("common.done") : cancelled() ? t("prompt.browser.cancelled") : undefined}
      title={title()}
      subtitle={body()}
      outcomeBadge
      busy={Boolean(submitting())}
      waiting
      waitingLabel={props.signInBlocked?.signingIn ? t("prompt.browser.signInBlocked.waiting") : undefined}
      actions={
        <>
          <Button
            variant="secondary"
            size="sm"
            type="button"
            disabled={Boolean(submitting())}
            data-cuelume-tap="close"
            onClick={() => void submit("cancel")}
          >
            {t("common.cancel")}
          </Button>
          <Show
            when={props.signInBlocked && props.onSignInLocally}
            fallback={
              <>
                <Show when={props.onSignInLocally}>
                  {(signIn) => (
                    <Button
                      variant="secondary"
                      size="sm"
                      type="button"
                      disabled={Boolean(submitting())}
                      onClick={() => signIn()()}
                    >
                      {t("browser.signIn.local")}
                    </Button>
                  )}
                </Show>
                <Show when={props.onOpen}>
                  <Button
                    variant={opened() ? "secondary" : "default"}
                    size="sm"
                    type="button"
                    disabled={Boolean(submitting())}
                    onClick={openPage}
                  >
                    <Maximize2 data-icon="inline-start" aria-hidden="true" />
                    {t("common.open")}
                  </Button>
                </Show>
                <Show when={props.onComplete}>
                  <Button
                    variant={props.onOpen && !opened() ? "secondary" : "default"}
                    size="sm"
                    type="button"
                    disabled={Boolean(submitting())}
                    onClick={() => void submit("complete")}
                  >
                    {t("prompt.browser.done")}
                  </Button>
                </Show>
              </>
            }
          >
            {(signIn) => (
              <Button
                variant="default"
                size="sm"
                type="button"
                loading={props.signInBlocked?.signingIn}
                loadingLabel={t("prompt.browser.signInBlocked.waitingButton")}
                disabled={Boolean(submitting()) || props.signInBlocked?.signingIn}
                onClick={() => signIn()()}
              >
                <LogIn data-icon="inline-start" aria-hidden="true" />
                {t("browser.signIn.local")}
              </Button>
            )}
          </Show>
        </>
      }
    >
      <Show when={props.request?.secret?.requiresReload}>
        <p>{t("prompt.browser.reload")}</p>
      </Show>
      <figure class="browser-takeover-preview">
        <figcaption class="browser-takeover-preview-bar">
          <Monitor aria-hidden="true" />
          <span title={pageDetails().title}>{pageDetails().title}</span>
          <small title={pageHost()}>{pageHost()}</small>
        </figcaption>
        <Show
          when={props.onOpen}
          fallback={
            <div class="browser-takeover-preview-viewport">
              <BrowserTakeoverPreview
                preview={props.preview}
                previewStatus={props.previewStatus}
                page={pageDetails()}
              />
            </div>
          }
        >
          <Button
            variant="ghost"
            type="button"
            class="browser-takeover-preview-viewport browser-takeover-preview-open"
            aria-label={t("prompt.browser.openPage", { title: pageDetails().title })}
            onClick={openPage}
          >
            <BrowserTakeoverPreview preview={props.preview} previewStatus={props.previewStatus} page={pageDetails()} />
            <span class="browser-takeover-preview-open-label" aria-hidden="true">
              <Maximize2 />
              {t("common.open")}
            </span>
          </Button>
        </Show>
      </figure>
    </UiBlockCard>
  );
}

function browserPageDetails(tab: BrowserTab | undefined, t: TextValue["t"]): { title: string; host: string } {
  const title = tab?.title.trim() || t("prompt.browser.pageFallback");
  if (!tab?.url) return { title, host: t("prompt.browser.hostFallback") };
  try {
    return { title, host: new URL(tab.url).hostname || t("prompt.browser.hostFallback") };
  } catch {
    return { title, host: tab.url };
  }
}

function approvalTitle(approval: AgentApproval | undefined) {
  if (approval?.kind === "command") return "prompt.approval.title.command";
  if (approval?.kind === "file-change") return "prompt.approval.title.fileChange";
  return "prompt.approval.title.permissions";
}

function AppToolInput(props: { fields: readonly AppToolInputField[] }) {
  const { t } = useText();
  return (
    <dl class="approval-input-fields" aria-label={t("prompt.approval.appTool.input")}>
      <For each={props.fields}>
        {(field) => (
          <div class="approval-input-field">
            <dt>{field.name}</dt>
            <dd>{field.value}</dd>
          </div>
        )}
      </For>
    </dl>
  );
}

function PermissionDetails(props: { permissions: AgentApproval["permissions"] }) {
  const { t } = useText();
  const details = createMemo(() => {
    const permissions = props.permissions;
    if (!permissions) return [];
    return [
      ...(permissions.network ? [t("prompt.approval.network")] : []),
      ...permissions.fileSystem.read.map((path) => t("prompt.approval.read", { path })),
      ...permissions.fileSystem.write.map((path) => t("prompt.approval.write", { path })),
    ];
  });
  return (
    <section class="approval-permissions" aria-label={t("prompt.approval.permissions")}>
      <For each={details()}>{(detail) => <span>{detail}</span>}</For>
    </section>
  );
}

export function BrowserLocationCard(props: {
  request: BrowserPermissionRequest;
  pending: boolean;
  onAnswer: (allow: boolean, always: boolean) => void;
}) {
  const { t } = useText();
  return (
    <UiBlockCard
      class="approval-card"
      status="pending"
      title={t("browser.location.title", { site: browserPermissionSite(props.request.origin) })}
      subtitle={t("browser.location.description")}
      busy={props.pending}
      waiting
      actions={
        <>
          <Button
            variant="secondary"
            size="sm"
            type="button"
            disabled={props.pending}
            onClick={() => props.onAnswer(false, false)}
          >
            {t("browser.location.block")}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            type="button"
            disabled={props.pending}
            onClick={() => props.onAnswer(true, true)}
          >
            {t("browser.location.allowAlways")}
          </Button>
          <Button
            variant="default"
            size="sm"
            type="button"
            disabled={props.pending}
            onClick={() => props.onAnswer(true, false)}
          >
            {t("browser.location.allow")}
          </Button>
        </>
      }
    />
  );
}

export function BrowserTakeoverInTaskCard(props: { task: string; onOpen: () => void }) {
  const { t } = useText();
  return (
    <UiBlockCard
      class="approval-card"
      status="pending"
      title={t("prompt.browser.inTask.title", { task: props.task })}
      waiting
      actions={
        <Button variant="default" size="sm" type="button" onClick={() => props.onOpen()}>
          {t("prompt.browser.inTask.open")}
        </Button>
      }
    />
  );
}

function MediaAnswerCard(props: { offer: MediaApprovalOffer; accepted: boolean }) {
  const { t } = useText();
  const title = () =>
    props.offer.kind === "image" ? t("prompt.mediaApproval.imageTitle") : t("prompt.mediaApproval.videoTitle");
  return (
    <UiBlockCard
      class="approval-card"
      status={props.accepted ? "answered" : "closed"}
      outcome={props.accepted ? t("prompt.mediaApproval.allowed") : t("prompt.mediaApproval.denied")}
      outcomeBadge
      title={title()}
      subtitle={props.offer.prompt}
    />
  );
}

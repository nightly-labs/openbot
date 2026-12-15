import {
  AGENT_REASONING_EFFORTS,
  type AgentModelId,
  type AgentReasoningEffort,
  WORKFLOW_DECISION_FIELDS_FORMAT,
} from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import {
  Button,
  CircleCheck,
  Input,
  Play,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Split,
  Textarea,
} from "@openbot/ui";
import { createMemo, For, Show, untrack } from "solid-js";
import { useText } from "../../text";
import { AnswerAction, AnswerProblems, useAnswerText } from "./workflow-answer-parts";
import { BRANCH_NAME, resultValue, useBoard } from "./workflow-board";
import { defaultWorkflowModel } from "./workflow-model";
import { EffortPill, ModelPill, modelOption } from "./workflow-model-pills";
import {
  asProvider,
  asString,
  FailureAlert,
  Field,
  NodeShell,
  NodeToolbar,
  oneOf,
  Port,
  RunReason,
  useField,
  useLocked,
  useStepRun,
  useTextField,
  type WfProvider,
} from "./workflow-node-parts";
import { StepSettingsAction } from "./workflow-step-settings";

const BRANCHES = ["yes", "no"] as const;

export function ConditionNode(props: { id: string; rule?: string }) {
  const board = useBoard();
  const { t } = useText();
  const [rule, setRule] = useTextField(
    () => props.id,
    "rule",
    untrack(() => props.rule ?? ""),
  );
  const models = () => board.catalogs().models;
  const [model] = useField<AgentModelId>(() => props.id, "model", "", asString);
  const [provider] = useField<WfProvider | "">(() => props.id, "provider", "", asProvider);
  const [effort, setEffort] = useField<AgentReasoningEffort | "">(
    () => props.id,
    "effort",
    "",
    oneOf(AGENT_REASONING_EFFORTS),
  );
  const chosen = () => modelOption(models(), model());
  const tab = createMemo(
    (): WfProvider => provider() || chosen()?.provider || defaultWorkflowModel(board.catalogs())?.provider || "codex",
  );
  const [check] = useAnswerText(() => props.id, "check");
  const checked = () => board.catalogs().answers === true && check().trim() !== "";
  const decisionModels = () => board.catalogs().decisionModels ?? [];
  const decisionSettings = () => board.catalogs().decisionSettings ?? null;
  const decisionEnabled = () =>
    (board.features()?.format ?? 1) >= WORKFLOW_DECISION_FIELDS_FORMAT &&
    decisionSettings()?.enabled === true &&
    decisionModels().length > 0;
  const decisionOptions = createMemo(() => ["", ...decisionModels().map((option) => option.id)], {
    equals: (a, b) => a.length === b.length && a.every((value, index) => value === b[index]),
  });
  const [decisionModel] = useTextField(() => props.id, "decisionModel", "");
  const [decisionFallback] = useTextField(() => props.id, "decisionFallback", "");
  const [decisionThreshold, setDecisionThreshold] = useTextField(() => props.id, "decisionThreshold", "");
  const decisionActive = () => decisionEnabled() && decisionModel() !== "";
  const effectiveFallback = () => decisionFallback() || decisionSettings()?.fallback || "fail";
  const textJudgeUsed = () => !decisionActive() || effectiveFallback() === "text";
  const decisionName = (id: string) =>
    id === ""
      ? t("workflow.condition.decisionModelNone")
      : (decisionModels().find((option) => option.id === id)?.name ?? id);
  const [locked, setLocked] = useLocked(() => props.id);
  const run = useStepRun(untrack(() => props.id));
  const runReason = (): AppTextKey | undefined => {
    if (locked()) return "workflow.node.reason.locked";
    if (!board.connected(props.id, "in", "text")) return "workflow.node.missingInput";
    return board.waitsForEarlier(props.id) ? "workflow.node.reason.earlier" : undefined;
  };
  const taken = () => {
    if (run.running()) return undefined;
    const shown = board.shown(props.id);
    return shown?.branch ?? resultValue(shown);
  };
  return (
    <NodeShell
      action={
        <RunReason reason={runReason()}>
          <Button
            class="wfn-run"
            fullWidth
            loading={run.running()}
            loadingLabel={t("workflow.node.running")}
            disabled={runReason() !== undefined}
            onClick={run.start}
          >
            {t("workflow.node.run")}
            <Play aria-hidden="true" />
          </Button>
        </RunReason>
      }
      id={props.id}
      label={t("workflow.condition.title")}
      icon={<Split aria-hidden="true" />}
      kind="condition"
      inputs={["text"]}
      requires
      toolbar={
        <NodeToolbar id={props.id} name={t("workflow.condition.name")} locked={locked()} onLock={setLocked}>
          <AnswerAction id={props.id} field="check" locked={locked()} />
          <StepSettingsAction id={props.id} kind="condition" />
        </NodeToolbar>
      }
    >
      <Show when={!checked()}>
        <Field class="wfn-block-field">
          <Textarea
            class="wfn-input"
            aria-label={t("workflow.condition.rule")}
            placeholder={t("workflow.condition.rulePlaceholder")}
            readonly={locked()}
            value={rule()}
            onValueChange={setRule}
          />
          <Show when={textJudgeUsed()}>
            <div class="wfn-field-foot wfn-condition-foot">
              <div class="wfn-field-pair">
                <Show when={decisionActive()}>
                  <span class="wfn-field-label">{t("workflow.condition.fallbackModel")}</span>
                </Show>
                <ModelPill
                  provider={tab()}
                  value={model()}
                  placeholder={t("workflow.model.auto")}
                  disabled={locked()}
                  onChange={(next, nextProvider) => {
                    const options = modelOption(models(), next);
                    const current = effort();
                    const keep = current !== "" && options?.supportedReasoningEfforts.includes(current);
                    board.setFields(props.id, {
                      model: next,
                      provider: nextProvider,
                      ...(keep ? {} : { effort: options?.defaultReasoningEffort ?? "medium" }),
                    });
                  }}
                />
              </div>
              <Show when={model()}>
                <EffortPill
                  efforts={chosen()?.supportedReasoningEfforts ?? []}
                  value={effort() || chosen()?.defaultReasoningEffort || "medium"}
                  disabled={locked()}
                  onChange={setEffort}
                />
              </Show>
            </div>
          </Show>
        </Field>
      </Show>
      <Show when={!checked() && decisionEnabled()}>
        <Field class="wfn-block-field">
          <div class="wfn-field-foot">
            <Select<string>
              class="wfn-decision-select"
              options={decisionOptions()}
              value={decisionModel()}
              placeholder={t("workflow.condition.decisionModelNone")}
              onChange={(model) => {
                if (model === decisionModel()) return;
                const chosen = decisionModels().find((option) => option.id === model);
                if (!chosen) {
                  board.setFields(props.id, { decisionModel: "", decisionProvider: "", decisionThreshold: "" });
                  return;
                }
                const settings = decisionSettings();
                board.setFields(props.id, {
                  decisionModel: chosen.id,
                  decisionProvider: chosen.provider,
                  decisionThreshold: decisionThreshold() || String(settings?.threshold ?? 0.5),
                });
              }}
              itemComponent={(item) => <SelectItem item={item.item}>{decisionName(item.item.rawValue)}</SelectItem>}
            >
              <SelectTrigger size="sm" aria-label={t("workflow.condition.decisionModel")}>
                <SelectValue<string>>{(state) => decisionName(state.selectedOption() ?? "")}</SelectValue>
              </SelectTrigger>
              <SelectContent />
            </Select>
            <Show when={decisionModel()}>
              <Input
                type="number"
                size="sm"
                class="wfn-decision-threshold"
                min="0"
                max="1"
                step="0.05"
                aria-label={t("workflow.condition.decisionThreshold")}
                value={decisionThreshold() || String(decisionSettings()?.threshold ?? 0.5)}
                onChange={(event) => {
                  const value = Number(event.currentTarget.value);
                  if (!Number.isFinite(value)) return;
                  setDecisionThreshold(String(Math.min(1, Math.max(0, value))));
                }}
              />
            </Show>
          </div>
        </Field>
      </Show>
      <AnswerProblems id={props.id} />
      <For each={BRANCHES}>
        {(branch) => (
          <div
            class="wfn-branch"
            data-taken={taken() === branch ? "" : undefined}
            data-skipped={taken() !== undefined && taken() !== branch ? "" : undefined}
          >
            <span class="wfn-branch-name">{t(BRANCH_NAME[branch])}</span>
            <Show when={taken() === branch}>
              <span class="wfn-branch-check" role="img" aria-label={t("workflow.condition.taken")}>
                <CircleCheck aria-hidden="true" />
              </span>
            </Show>
            <span class="wfn-branch-port">
              <Port node={props.id} type="text" side="out" branch={branch} label={t(BRANCH_NAME[branch])} />
            </span>
          </div>
        )}
      </For>
      <FailureAlert id={props.id} running={run.running()} />
    </NodeShell>
  );
}

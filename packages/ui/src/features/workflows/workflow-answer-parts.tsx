import { type WORKFLOW_ANSWER_FIELD, WORKFLOW_CHECK_FIELD, type WorkflowAnswerProblem } from "@openbot/contracts/ipc";
import type { AppTranslate } from "@openbot/i18n";
import { Button, ListChecks, Popover, Textarea, TriangleAlert } from "@openbot/ui";
import { createSignal, For, Show, untrack } from "solid-js";
import { useText } from "../../text";
import { AnswerRows, answerRows } from "./workflow-answer-rows";
import { useBoard } from "./workflow-board";
import { asString, ToolAction, useField } from "./workflow-node-parts";

type AnswerKey = typeof WORKFLOW_ANSWER_FIELD | typeof WORKFLOW_CHECK_FIELD;

export function answerProblemText(t: AppTranslate, problem: WorkflowAnswerProblem): string {
  switch (problem.code) {
    case "spec":
      switch (problem.spec.code) {
        case "name":
          return t("workflow.answer.problem.name", { line: problem.spec.line });
        case "type":
          return t("workflow.answer.problem.type", { name: problem.spec.name });
        case "labels":
          return t("workflow.answer.problem.labels", { name: problem.spec.name });
        case "duplicate":
          return t("workflow.answer.problem.duplicate", { name: problem.spec.name });
        case "many":
          return t("workflow.answer.problem.many");
      }
      break;
    case "check":
      return t("workflow.answer.problem.check");
    case "field":
    case "template":
      return t("workflow.answer.problem.field", { name: problem.name });
    case "test":
      return t("workflow.answer.problem.test", { name: problem.name });
    case "conflict":
      return t("workflow.answer.problem.conflict", { name: problem.name });
    case "path":
      return t("workflow.answer.problem.path", { name: problem.name });
    case "repeated":
      return t("workflow.answer.problem.repeated", { name: problem.name });
  }
}

export function useAnswerText(id: () => string, key: AnswerKey): [() => string, (value: string) => void] {
  const board = useBoard();
  const [value] = useField(id, key, "", asString);
  return [value, (next) => board.setField(id(), key, next, true)];
}

export function AnswerAction(props: { id: string; field: AnswerKey; locked: boolean }) {
  const board = useBoard();
  const { t } = useText();
  const [open, setOpen] = createSignal(false);
  const check = () => props.field === WORKFLOW_CHECK_FIELD;
  let trigger: HTMLButtonElement | undefined;
  return (
    <Show when={board.catalogs().answers === true}>
      <ToolAction
        text={check() ? t("workflow.check.title") : t("workflow.answer.title")}
        icon={<ListChecks />}
        expanded={open()}
        ref={(element) => {
          trigger = element;
        }}
        onClick={() => setOpen((current) => !current)}
      />
      <AnswerPopover
        id={props.id}
        field={props.field}
        locked={props.locked}
        open={open()}
        onOpenChange={setOpen}
        anchor={() => trigger}
      />
    </Show>
  );
}

export function CheckOffer(props: { id: string; locked: boolean }) {
  const board = useBoard();
  const { t } = useText();
  const [open, setOpen] = createSignal(false);
  const [check] = useAnswerText(() => props.id, WORKFLOW_CHECK_FIELD);
  const offered = () =>
    board.catalogs().answers === true &&
    !props.locked &&
    (open() || check().trim() === "") &&
    board.answerNames(props.id).length > 0;
  let trigger: HTMLButtonElement | undefined;
  let node: HTMLElement | null = null;
  const keepFocus = () => {
    const active = document.activeElement;
    const kept = active !== null && active !== document.body && active.isConnected;
    if (kept && active.closest(".wfn-answer-popover") === null) return;
    (trigger?.isConnected ? trigger : node)?.focus({ preventScroll: true });
  };
  return (
    <Show when={offered()}>
      <Button
        class="wfn-check-offer"
        variant="ghost"
        size="xs"
        aria-haspopup="dialog"
        aria-expanded={open() ? "true" : "false"}
        ref={(element: HTMLButtonElement) => {
          trigger = element;
        }}
        onClick={() => {
          node = trigger?.closest<HTMLElement>("[data-node-id]") ?? null;
          setOpen((current) => !current);
        }}
      >
        <ListChecks aria-hidden="true" />
        {t("workflow.check.offer")}
      </Button>
      <AnswerPopover
        id={props.id}
        field={WORKFLOW_CHECK_FIELD}
        locked={props.locked}
        open={open()}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) requestAnimationFrame(keepFocus);
        }}
        anchor={() => trigger}
        focusField
      />
    </Show>
  );
}

function AnswerPopover(props: {
  id: string;
  field: AnswerKey;
  locked: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  anchor: () => HTMLElement | undefined;
  focusField?: boolean;
}) {
  const board = useBoard();
  const { t } = useText();
  const [value, setValue] = useAnswerText(() => props.id, props.field);
  const check = () => props.field === WORKFLOW_CHECK_FIELD;
  const names = () => (check() ? board.answerNames(props.id) : []);
  return (
    <Popover.Root
      open={props.open}
      onOpenChange={props.onOpenChange}
      anchorRef={props.anchor}
      placement="bottom-start"
      gutter={8}
    >
      <Popover.Portal>
        <Popover.Content
          class="ui-popover-menu-surface wfn-popover wfn-answer-popover"
          data-wfn-portal=""
          ref={(element: HTMLElement) => {
            if (props.focusField) requestAnimationFrame(() => element.querySelector("textarea")?.focus());
          }}
          onInteractOutside={(event) => {
            if (event.target instanceof Node && props.anchor()?.contains(event.target)) event.preventDefault();
          }}
        >
          <Popover.Title class="wfn-popover-title">
            {check() ? t("workflow.check.title") : t("workflow.answer.title")}
          </Popover.Title>
          <Show
            when={!check() && answerRows(untrack(value)) !== null}
            fallback={
              <Textarea
                class="wfn-input wfn-answer-input"
                aria-label={check() ? t("workflow.check.title") : t("workflow.answer.title")}
                placeholder={check() ? t("workflow.check.placeholder") : t("workflow.answer.placeholder")}
                readonly={props.locked}
                spellcheck={false}
                value={value()}
                onValueChange={setValue}
              />
            }
          >
            <AnswerRows value={value()} locked={props.locked} onChange={setValue} />
          </Show>
          <Show when={check()}>
            <p class="wfn-answer-names">
              {names().length > 0
                ? t("workflow.check.fields", { names: names().join(", ") })
                : t("workflow.check.noFields")}
            </p>
          </Show>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function AnswerProblems(props: { id: string }) {
  const board = useBoard();
  const { t } = useText();
  const problems = () => (board.catalogs().answers === true ? board.answerProblems(props.id) : []);
  return (
    <For each={problems()}>
      {(problem) => (
        <p class="wfn-alert" data-tone="warning">
          <TriangleAlert aria-hidden="true" />
          <span class="wfn-alert-text">{answerProblemText(t, problem)}</span>
        </p>
      )}
    </For>
  );
}

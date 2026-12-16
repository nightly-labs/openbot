import { EMAIL_LIMITS, type EmailRewrite, type EmailSuggestedReply } from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import { Button, IconButton, Input, Pencil, Skeleton, Spinner, Undo2, X } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createEffect, createStore, For, onCleanup, Show, untrack } from "solid-js";
import { REDUCED_MOTION_QUERY } from "../../utils";

interface EmailSuggestRequest {
  instruction: string;
  draft: string;
  rewrite: EmailRewrite | null;
}

export type EmailReplySuggester = (
  request: EmailSuggestRequest,
  fresh: boolean,
) => Promise<readonly EmailSuggestedReply[] | null>;

type Style = Exclude<EmailRewrite, "custom">;
type Pending = "choices" | "reply" | EmailRewrite;
type Describe = "closed" | "open" | "closing";

interface Rewritten {
  before: string;
  after: string;
}

interface PanelState {
  choices: readonly EmailSuggestedReply[];
  pending: Pending | null;
  undo: readonly Rewritten[];
  describe: Describe;
  instruction: string;
}

const STYLES: readonly { id: Style; label: AppTextKey }[] = [
  { id: "improve", label: "email.suggest.rewrite.improve" },
  { id: "shorter", label: "email.suggest.rewrite.shorter" },
  { id: "friendlier", label: "email.suggest.rewrite.friendlier" },
  { id: "formal", label: "email.suggest.rewrite.formal" },
];

const MORPH_MS = 220;
const MORPH_EASE = "cubic-bezier(0.23, 1, 0.32, 1)";

function chipFrame(chip: HTMLElement, row: HTMLElement): Keyframe {
  const from = chip.getBoundingClientRect();
  const box = row.getBoundingClientRect();
  return { left: `${from.left - box.left}px`, top: `${from.top - box.top}px`, width: `${from.width}px` };
}

function rowFrame(row: HTMLElement): Keyframe {
  return { left: "0px", top: "0px", width: `${row.getBoundingClientRect().width}px` };
}

export function SuggestionPanel(props: {
  suggest: EmailReplySuggester;
  text: () => string;
  onPreview: (text: string | null) => void;
  onBusy: (busy: boolean) => void;
  onWrite: (text: string) => void;
  onPick: (text: string) => void;
  onClose: () => void;
}) {
  const { t } = useText();
  const [state, setState] = createStore<PanelState>({
    choices: [],
    pending: null,
    undo: [],
    describe: "closed",
    instruction: "",
  });
  let request = 0;
  let open = true;
  let row: HTMLFieldSetElement | undefined;
  let fieldBox: HTMLDivElement | undefined;
  let field: HTMLInputElement | undefined;
  let describeChip: HTMLButtonElement | undefined;
  let morph: Animation | undefined;

  const hasDraft = () => props.text().trim().length > 0;
  const draftTooLong = () => props.text().length > EMAIL_LIMITS.dictation;
  const setDescribeChip = (element: HTMLButtonElement) => {
    describeChip = element;
  };

  const stopMorph = () => {
    morph?.cancel();
    morph = undefined;
  };
  onCleanup(() => {
    open = false;
    stopMorph();
  });

  const animate = (frames: Keyframe[], done: () => void) => {
    stopMorph();
    const box = fieldBox;
    if (!box || window.matchMedia(REDUCED_MOTION_QUERY).matches) return done();
    const current = box.animate(frames, { duration: MORPH_MS, easing: MORPH_EASE });
    morph = current;
    const end = () => {
      if (morph !== current) return;
      morph = undefined;
      done();
    };
    current.finished.then(end, () => {});
    window.setTimeout(end, MORPH_MS + 80);
  };

  const expand = () => {
    setState((draft) => {
      draft.describe = "open";
    });
    queueMicrotask(() => {
      if (!open || state.describe !== "open") return;
      field?.focus();
      const chip = describeChip;
      const box = row;
      if (!chip || !box) return;
      animate([{ ...chipFrame(chip, box), opacity: 0 }, { opacity: 1, offset: 0.35 }, rowFrame(box)], () => {});
    });
  };

  const collapse = () => {
    if (untrack(() => state.describe) !== "open") return;
    if (state.pending === "custom" || state.pending === "reply") cancel();
    setState((draft) => {
      draft.describe = "closing";
    });
    const finish = () => {
      if (!open) return;
      setState((draft) => {
        draft.describe = "closed";
      });
      if (document.activeElement === document.body || fieldBox?.contains(document.activeElement)) describeChip?.focus();
    };
    const chip = describeChip;
    const box = row;
    if (!chip || !box) return finish();
    animate([rowFrame(box), { opacity: 1, offset: 0.65 }, { ...chipFrame(chip, box), opacity: 0 }], finish);
  };

  const begin = (pending: Pending) => {
    setState((draft) => {
      draft.pending = pending;
    });
    props.onBusy(pending !== "choices");
    return ++request;
  };

  const settle = (current: number) => {
    if (!open || current !== request) return false;
    setState((draft) => {
      draft.pending = null;
    });
    props.onBusy(false);
    return true;
  };

  const loadChoices = async () => {
    if (untrack(() => state.choices.length > 0 || state.pending !== null) || untrack(hasDraft)) return;
    const current = begin("choices");
    const result = await props.suggest({ instruction: "", draft: "", rewrite: null }, false);
    if (!settle(current) || result === null) return;
    setState((draft) => {
      draft.choices = [...result];
    });
  };

  const rewrite = async (style: EmailRewrite) => {
    if (untrack(() => state.pending) !== null || untrack(draftTooLong)) return;
    const before = untrack(props.text);
    const instruction = style === "custom" ? untrack(() => state.instruction).trim() : "";
    const current = begin(style);
    const result = await props.suggest({ instruction, draft: before, rewrite: style }, true);
    if (!settle(current)) return;
    const after = result?.[0]?.text;
    if (after === undefined) return;
    const changed = after.trim() !== before.trim();
    setState((draft) => {
      if (changed) draft.undo = [...draft.undo, { before, after }];
      draft.instruction = "";
    });
    if (changed) props.onWrite(after);
    collapse();
  };

  const writeOne = async (instruction: string) => {
    if (untrack(() => state.pending) !== null) return;
    const current = begin("reply");
    const result = await props.suggest({ instruction, draft: "", rewrite: null }, true);
    if (!settle(current)) return;
    const first = result?.[0];
    if (first) props.onPick(first.text);
  };

  const submit = () => {
    if (state.describe !== "open") return;
    const instruction = untrack(() => state.instruction).trim();
    if (instruction.length === 0) return;
    if (untrack(hasDraft)) void rewrite("custom");
    else void writeOne(instruction);
  };

  const cancel = () => {
    request += 1;
    setState((draft) => {
      draft.pending = null;
    });
    props.onBusy(false);
  };

  const cancelField = () => {
    cancel();
    field?.focus();
  };

  const lastRewrite = () => state.undo.at(-1);
  const canUndo = () => {
    const last = lastRewrite();
    return last !== undefined && last.after === props.text();
  };
  const undo = () => {
    const last = untrack(lastRewrite);
    if (!last) return;
    setState((draft) => {
      draft.undo = draft.undo.slice(0, -1);
    });
    props.onWrite(last.before);
  };

  createEffect(hasDraft, (draft) => {
    if (!draft) queueMicrotask(() => void loadChoices());
  });

  const busy = () => state.pending !== null && state.pending !== "choices";
  const loadingChoices = () => state.pending === "choices";
  const running = (style: EmailRewrite) => state.pending === style;
  const runningFlag = (style: EmailRewrite) => (running(style) ? "true" : "false");
  const blocked = (style: EmailRewrite) => (busy() && !running(style)) || draftTooLong();
  const describeBlocked = () => busy() || (hasDraft() && draftTooLong());
  const groupLabel = () => (hasDraft() ? t("email.suggest.improve") : t("email.suggest.title"));
  const fieldLabel = () => (hasDraft() ? t("email.suggest.describeChange") : t("email.suggest.custom"));
  const spinnerLabel = () => (hasDraft() ? t("email.suggest.rewriting") : t("email.suggest.writingOne"));
  const labelOf = (reply: EmailSuggestedReply, index: number) =>
    reply.label.length > 0 ? reply.label : t("email.suggest.option", { number: index + 1 });

  const describeButton = () => (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      class="email-suggest-chip"
      disabled={describeBlocked()}
      ref={setDescribeChip}
      onClick={expand}
    >
      <Pencil aria-hidden="true" />
      {t("email.suggest.describe")}
    </Button>
  );

  return (
    <fieldset
      ref={row}
      class="email-suggest"
      aria-label={groupLabel()}
      data-describe={state.describe}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        if (untrack(() => state.describe) === "open") collapse();
        else props.onClose();
      }}
    >
      <div class="email-suggest-chips" inert={state.describe === "open"}>
        <Show
          when={hasDraft()}
          fallback={
            <Show
              when={!loadingChoices()}
              fallback={
                <>
                  <Skeleton class="email-suggest-skeleton" />
                  <Skeleton class="email-suggest-skeleton" />
                  <Skeleton class="email-suggest-skeleton" />
                  <span class="sr-only" role="status">
                    {t("email.suggest.writing")}
                  </span>
                  <IconButton variant="ghost" size="icon-sm" label={t("common.cancel")} onClick={cancel}>
                    <X aria-hidden="true" />
                  </IconButton>
                </>
              }
            >
              <For each={state.choices}>
                {(reply, index) => (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    class="email-suggest-chip"
                    disabled={busy()}
                    onMouseEnter={() => props.onPreview(reply.text)}
                    onMouseLeave={() => props.onPreview(null)}
                    onFocus={() => props.onPreview(reply.text)}
                    onBlur={() => props.onPreview(null)}
                    onClick={() => props.onPick(reply.text)}
                  >
                    <span class="email-suggest-chip-label">{labelOf(reply, index())}</span>
                  </Button>
                )}
              </For>
              {describeButton()}
            </Show>
          }
        >
          <Show when={canUndo()}>
            <Button type="button" variant="ghost" size="sm" class="email-suggest-chip" disabled={busy()} onClick={undo}>
              <Undo2 aria-hidden="true" />
              {t("email.suggest.undo")}
            </Button>
          </Show>
          <For each={STYLES}>
            {(style) => (
              <Button
                type="button"
                variant="outline"
                size="sm"
                class="email-suggest-chip"
                disabled={blocked(style.id)}
                aria-busy={runningFlag(style.id)}
                onClick={() => void rewrite(style.id)}
              >
                <Show when={running(style.id)}>
                  <Spinner size="sm" label={t("email.suggest.rewriting")} />
                </Show>
                {t(style.label)}
              </Button>
            )}
          </For>
          {describeButton()}
          <Show when={busy() && state.describe === "closed"}>
            <IconButton variant="ghost" size="icon-sm" label={t("common.cancel")} onClick={cancel}>
              <X aria-hidden="true" />
            </IconButton>
          </Show>
        </Show>
      </div>
      <Show when={state.describe !== "closed"}>
        <div ref={fieldBox} class="email-suggest-field" inert={state.describe === "closing"}>
          <Pencil class="email-suggest-field-icon" aria-hidden="true" />
          <Input
            ref={field}
            aria-label={fieldLabel()}
            placeholder={fieldLabel()}
            value={state.instruction}
            maxlength={EMAIL_LIMITS.instruction}
            readonly={busy()}
            onValueChange={(value: string) =>
              setState((draft) => {
                draft.instruction = value;
              })
            }
            onKeyDown={(event: KeyboardEvent) => {
              if (event.key !== "Enter" || event.isComposing) return;
              event.preventDefault();
              submit();
            }}
          />
          <Show
            when={!busy()}
            fallback={
              <>
                <Spinner size="sm" label={spinnerLabel()} />
                <Button type="button" variant="ghost" size="xs" onClick={cancelField}>
                  {t("common.cancel")}
                </Button>
              </>
            }
          >
            <IconButton variant="ghost" size="icon-sm" label={t("common.back")} onClick={collapse}>
              <X aria-hidden="true" />
            </IconButton>
          </Show>
        </div>
      </Show>
    </fieldset>
  );
}

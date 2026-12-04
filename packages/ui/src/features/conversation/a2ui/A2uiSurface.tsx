import {
  type ActionPayload,
  type ComponentApi,
  type ComponentNode,
  effect,
  getValue,
  isComponentNode,
  isWritable,
  MessageProcessor,
  type NodeProps,
  NodeResolver,
  peekValue,
  ResolvedBinding,
  type Signal,
  type SurfaceModel,
} from "@a2ui/web_core/v1_0";
import { a2uiCatalog } from "@openbot/contracts/a2ui-catalog";
import type { DynamicRecord } from "@openbot/contracts/runtime-values";
import { Bubble, BubbleContent, Button, Checkbox, Field, Input } from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createEffect, createSignal, createUniqueId, For, onCleanup, Show, untrack } from "solid-js";

export type A2uiAction = ActionPayload;

const HEADING = /^(#{1,6})\s+(.*)$/u;

function followSignal<T>(source: Signal<T>): () => T {
  const [value, setValue] = createSignal<{ current: T }>({ current: peekValue(source) }, { ownedWrite: true });
  onCleanup(
    effect(() => {
      const current = getValue(source);
      setValue({ current });
    }),
  );
  return () => value().current;
}

function read<Result>(value: unknown, as: (plain: unknown) => Result): Result {
  return as(value instanceof ResolvedBinding ? value.value : value);
}

function text(value: unknown): string {
  return read(value, (plain) => (plain === undefined || plain === null ? "" : String(plain)));
}

function write(binding: unknown, value: unknown): void {
  if (binding instanceof ResolvedBinding && isWritable(binding)) binding.set(value);
}

function childNodes(value: unknown): ComponentNode[] {
  return read(value, (plain) => (Array.isArray(plain) ? plain : [plain]).filter(isComponentNode));
}

interface ViewProps {
  node: ComponentNode;
  values: NodeProps;
}

function Children(props: { of: unknown }) {
  return <For each={childNodes(props.of)}>{(child) => <A2uiNode node={child} />}</For>;
}

function TextView(props: ViewProps) {
  const content = () => text(props.values.text);
  const heading = () => HEADING.exec(content());
  return (
    <Show
      when={heading()}
      fallback={
        <p class="a2ui-text" data-variant={text(props.values.variant) || "body"}>
          {content()}
        </p>
      }
    >
      {(match) => <h3 class="ui-block-title">{match()[2]}</h3>}
    </Show>
  );
}

function StackView(props: ViewProps) {
  return (
    <div
      class="a2ui-stack"
      data-axis={props.node.type === "Row" ? "row" : "column"}
      data-justify={text(props.values.justify) || undefined}
      data-align={text(props.values.align) || undefined}
    >
      <Children of={props.values.children} />
    </div>
  );
}

function CardView(props: ViewProps) {
  return (
    <div class="a2ui-card">
      <Children of={props.values.child} />
    </div>
  );
}

function ButtonView(props: ViewProps) {
  const variant = () => {
    const name = text(props.values.variant);
    if (name === "primary") return "default";
    return name === "borderless" ? "ghost" : "secondary";
  };
  return (
    <Button
      type="button"
      size="sm"
      variant={variant()}
      onClick={() => {
        const action = props.values.action;
        if (typeof action === "function") void action();
      }}
    >
      <Children of={props.values.child} />
    </Button>
  );
}

function ChoiceView(props: ViewProps) {
  const selected = () => read(props.values.value, (plain) => (Array.isArray(plain) ? plain.map(String) : []));
  const options = () => (Array.isArray(props.values.options) ? props.values.options : []);
  const choose = (value: string) => {
    if (text(props.values.variant) !== "multipleSelection") return write(props.values.value, [value]);
    const next = selected().includes(value) ? selected().filter((item) => item !== value) : [...selected(), value];
    write(props.values.value, next);
  };
  return (
    <fieldset class="ui-block-field">
      <Show when={text(props.values.label)}>{(label) => <legend class="ui-block-field-label">{label()}</legend>}</Show>
      <div class="ui-block-segmented">
        <For each={options()}>
          {(option) => (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              class="ui-block-segment"
              aria-pressed={selected().includes(text(option.value)) ? "true" : "false"}
              onClick={() => choose(text(option.value))}
            >
              {text(option.label)}
            </Button>
          )}
        </For>
      </div>
    </fieldset>
  );
}

function TextFieldView(props: ViewProps) {
  return (
    <Field label={text(props.values.label)}>
      <Input value={text(props.values.value)} onValueChange={(value) => write(props.values.value, value)} />
    </Field>
  );
}

function CheckBoxView(props: ViewProps) {
  const id = createUniqueId();
  return (
    <label class="a2ui-check" for={id}>
      <Checkbox
        id={id}
        checked={read(props.values.value, (plain) => plain === true)}
        onChange={(event) => write(props.values.value, event.currentTarget.checked)}
      />
      <span>{text(props.values.label)}</span>
    </label>
  );
}

const VIEWS: Record<string, (props: ViewProps) => JSX.Element> = {
  Text: TextView,
  Row: StackView,
  Column: StackView,
  List: StackView,
  Card: CardView,
  Divider: () => <hr class="a2ui-divider" />,
  Button: ButtonView,
  ChoicePicker: ChoiceView,
  TextField: TextFieldView,
  CheckBox: CheckBoxView,
};

function A2uiNode(props: { node: ComponentNode }) {
  const node = untrack(() => props.node);
  const values = followSignal(node.props);
  const View = VIEWS[node.type];
  return View ? <View node={node} values={values()} /> : null;
}

function Surface(props: { surface: SurfaceModel<ComponentApi> }) {
  const surface = untrack(() => props.surface);
  const resolver = new NodeResolver(surface, surface.defaultCatalog);
  onCleanup(() => resolver.dispose());
  const root = followSignal(resolver.rootNode);
  return (
    <Show when={root()} keyed>
      {(node) => <A2uiNode node={node} />}
    </Show>
  );
}

export function A2uiSurface(props: {
  messages: readonly DynamicRecord[];
  onAction: (action: A2uiAction) => void;
  onError?: ((error: unknown) => void) | undefined;
}) {
  const [surfaces, setSurfaces] = createSignal<SurfaceModel<ComponentApi>[]>([]);
  const processor = new MessageProcessor<ComponentApi>([a2uiCatalog], (action) => props.onAction(action));
  const refresh = () => setSurfaces([...processor.getSurfaces().values()]);
  const created = processor.onSurfaceCreated(refresh);
  const deleted = processor.onSurfaceDeleted(refresh);
  onCleanup(() => {
    created.unsubscribe();
    deleted.unsubscribe();
    processor.dispose();
  });
  let processed = 0;
  createEffect(
    () => props.messages,
    (messages) => {
      const errors = processor.processMessagesWithErrors(messages.slice(processed));
      processed = messages.length;
      for (const error of errors) untrack(() => props.onError)?.(error);
    },
  );
  return (
    <Bubble variant="muted" class="ui-block-card a2ui-surface">
      <BubbleContent as="article" class="ui-block-content">
        <For each={surfaces()}>{(surface) => <Surface surface={surface} />}</For>
      </BubbleContent>
    </Bubble>
  );
}

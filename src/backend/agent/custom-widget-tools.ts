import {
  type CustomWidgetDesign,
  decodeCustomWidgetDesign,
  WIDGET_CONTENT_MARGIN,
  WIDGET_CORNER_RADIUS,
  WIDGET_DESIGN_FAMILIES,
  WIDGET_DESIGN_LIMITS,
  WIDGET_FAMILY_SIZES,
  WidgetDesignError,
  type WidgetDesignFamily,
  type WidgetPictureInfo,
} from "@openbot/contracts/custom-widget-design";
import {
  CUSTOM_WIDGET_ACCENTS,
  CUSTOM_WIDGET_HEALTH_DAYS,
  CUSTOM_WIDGET_HEALTH_TYPES,
  CUSTOM_WIDGET_LAYOUTS,
  CUSTOM_WIDGET_LIMITS,
  CUSTOM_WIDGET_REFRESH_MINUTES,
  type CustomWidget,
  type CustomWidgetBody,
  type CustomWidgetLayout,
  decodeCustomWidgetBody,
  decodeCustomWidgetHealthSource,
  decodeCustomWidgetName,
} from "@openbot/contracts/custom-widgets";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect, Result, Schema } from "effect";
import { z } from "zod";
import {
  CUSTOM_WIDGET_COMMAND_LIMIT,
  CustomWidgetChangeRefused,
  type CustomWidgetPictureFile,
  type CustomWidgetPictureType,
  type CustomWidgetRefreshInput,
  type CustomWidgetRefreshResult,
  type CustomWidgetStore,
  customWidgetPictureHash,
  type StoredCustomWidget,
} from "../custom-widget-store";
import type { DynamicToolResult } from "../protocol";
import { StoredStateFailure } from "../stored-state-effects";
import {
  changeCustomWidgetValues,
  checkCustomWidgetDesign,
  customWidgetRefreshIcons,
  WIDGET_APPEARANCES,
  type WidgetAppearance,
  type WidgetDesignProblem,
  widgetPictureKeys,
} from "./custom-widget-checks";
import { CUSTOM_WIDGET_PREVIEW_WIDTH, customWidgetPreviewHtml } from "./custom-widget-preview";
import { type OpenBotToolResponse, openBotToolFailure, openBotToolResult } from "./routine-tools";

export const CUSTOM_WIDGET_TOOL = "home_screen_widget";

export type AgentCustomWidgets = Pick<
  CustomWidgetStore,
  "snapshot" | "find" | "create" | "update" | "remove" | "removeAgent" | "readPicture" | "refreshNow"
>;

export const CUSTOM_WIDGET_TOOL_DESCRIPTION = `Make and update the user's Home Screen widgets of the OpenBot phone app (iOS and Android). Use it for every widget request; never build a page or file for one. For a custom look, give design: a background (color, gradient, or a picture you made with tone and dim) and one part tree for each of small, medium, large and extraLarge, with values for the data. The phone draws it natively inside the system margins. OpenBot checks each design for legible contrast, missing values and pictures, and size fit, and refuses it with the path of each problem. Always call preview and look at the images before create or a design update. pictures maps a picture key to a PNG, JPEG or WebP file up to 1 MB. values sets the values of a saved design; refresh updates them. Simple layouts without design: number, progress, list, text. list gives the widgets of the people who asked. create works only in your own chat. For the user's place, use openbot.request_location. After create, tell the user to add the OpenBot "Custom widget" from the Home Screen widget gallery and choose this widget (iPhone: touch and hold it, then Edit Widget), or to see it at Settings > Widgets. If the gallery has no Custom widget or the app has no Settings > Widgets, the installed OpenBot app is too old to show it: the widget stays saved, and the user must update the app when a newer version is in the store.`;

const WIDGET_EXAMPLE = [
  'P={"type":"hstack","spacing":6,"children":[{"type":"icon","name":{"value":"icon"},"size":20,"color":"#FFFFFF"},{"type":"text","text":"{city}","style":"footnote","weight":"semibold","color":"#FFFFFF"}]}',
  'T={"type":"text","text":"{temp}","style":"largeTitle","weight":"bold","color":"#FFFFFF"}',
  'S={"type":"text","text":"{summary}","style":"caption","color":"#FFFFFFCC","lines":1}',
  'C(kind,height)={"type":"chart","kind":kind,"points":{"value":"hourly"},"labels":{"value":"hours"},"color":"#FFFFFF","height":height}',
  'design={"background":{"picture":"sky","tone":"dark","dim":0.25},"families":{"small":{"type":"vstack","children":[P,{"type":"spacer"},T,S]},"medium":{"type":"hstack","spacing":16,"children":[{"type":"vstack","fill":true,"children":[P,{"type":"spacer"},T,S]},C("bar",64)]},"large":{"type":"vstack","children":[P,T,S,{"type":"spacer"},C("line",80)]},"extraLarge":{"type":"vstack","spacing":16,"children":[P,T,S,C("line",96),{"type":"spacer"},C("bar",140)]}},"values":{"city":"Warsaw","icon":"cloud-sun","temp":"21°","summary":"Partly cloudy","hourly":[16,18,21,23,22,19],"hours":["9","12","15","18","21","0"]}}',
  'pictures={"sky":"<the file from generate_image>"}',
].join("\n");

const inside = (family: WidgetDesignFamily) =>
  `${family} ${WIDGET_FAMILY_SIZES[family].width - 2 * WIDGET_CONTENT_MARGIN}x${WIDGET_FAMILY_SIZES[family].height - 2 * WIDGET_CONTENT_MARGIN}`;

export const CUSTOM_WIDGET_GUIDANCE = [
  "List first and update a match instead of making a second widget. Write short labels in the user's language. Show no secrets or private data that the user did not ask for: the Home Screen shows it.",
  `Follow the Apple and Android widget guidelines: one clear focus, read at a glance, real data, legible text, no decoration that hides the data. OpenBot adds the ${WIDGET_CONTENT_MARGIN} pt margins and ${WIDGET_CORNER_RADIUS} pt corners: add no outer padding, and keep inner radii at 16 or less. Space inside the margins, in pt: ${WIDGET_DESIGN_FAMILIES.map(inside).join(", ")}. Design all four sizes. extraLarge is tall (a full iPhone Home Screen page): use its height for more data, such as more rows or a second chart.`,
  "Parts: vstack, hstack, zstack (children, spacing, align, padding, background, radius, fill), text (text with {key} slots, style, weight, design, color, lines, align), date (date, display time, date, relative or timer), icon, picture, shape, chart (bar, line or area; points, labels), progress (bar or ring, label), spacer. Spacing is 8 when not given; vstack aligns at the start, hstack at the center; the root fills the space. Text styles go from caption2 (11 pt) to largeTitle (34 pt).",
  "A polished background is a gradient of 2 or 3 near colors, or a picture: ask generate_image for a scenic picture with no text, about 1000 px; give its tone (dark or light) and dim (0 to 0.7).",
  "OpenBot checks contrast in light and dark mode: text below title3 needs 4.5:1, larger text, icons, charts and progress 3:1. Chart and progress labels use their part color. A picture counts as #595959 (tone dark) or #C8C8C8 (tone light), darkened by dim. primary, secondary and tertiary change with the mode: on a fixed color, a gradient or a picture use hex or {light, dark} colors. Put no text over a picture part.",
  'Put changing data in values: {key} in text, {"value": key} for a date, an icon name, chart points and labels, and a progress value.',
  'refresh keeps values current with no model: {command, everyMinutes}, last output line {"values": {...}}, test with action refresh; or {health} for Apple Health. Icon action refresh refreshes.',
  "Call preview, look at both images, fix each problem, then create with the same design and pictures. Without a custom look, the layouts number, progress, list and text also work.",
  `Weather example (P, T, S and C are reused parts):\n${WIDGET_EXAMPLE}`,
].join("\n");

const widgetIdArgument = z.string().min(1).max(INPUT_LIMITS.identifier);

export const customWidgetToolSchema = z.strictObject({
  action: z.enum(["list", "preview", "create", "update", "values", "refresh", "remove"]),
  widgetId: widgetIdArgument.optional(),
  name: z.string().min(1).max(CUSTOM_WIDGET_LIMITS.name).optional(),
  accent: z.enum(CUSTOM_WIDGET_ACCENTS).optional(),
  layout: z.enum(CUSTOM_WIDGET_LAYOUTS).optional(),
  design: z.record(z.string(), z.unknown()).describe("{ background, families, values }. See the guidance.").optional(),
  pictures: z
    .record(z.string(), z.string().min(1).max(INPUT_LIMITS.path))
    .describe("Picture key to a file path in your workspace.")
    .optional(),
  values: z.record(z.string(), z.unknown()).describe("The values to change.").optional(),
  refresh: z.record(z.string(), z.unknown()).nullable().optional(),
  value: z
    .union([z.string().min(1).max(CUSTOM_WIDGET_LIMITS.value), z.number()])
    .describe("number: text such as 1,240 or 72%. progress: the amount.")
    .optional(),
  max: z.number().positive().describe("progress: the goal.").optional(),
  caption: z.string().min(1).max(CUSTOM_WIDGET_LIMITS.caption).optional(),
  trend: z
    .strictObject({
      points: z.array(z.number().min(0)).min(CUSTOM_WIDGET_LIMITS.minTrendPoints).max(CUSTOM_WIDGET_LIMITS.trendPoints),
      labels: z.array(z.string().min(1).max(CUSTOM_WIDGET_LIMITS.trendLabel)).optional(),
    })
    .describe("number: last values, oldest first; labels such as Mon.")
    .optional(),
  items: z
    .array(
      z.strictObject({
        label: z.string().min(1).max(CUSTOM_WIDGET_LIMITS.itemLabel),
        value: z.string().min(1).max(CUSTOM_WIDGET_LIMITS.itemValue),
      }),
    )
    .min(CUSTOM_WIDGET_LIMITS.minItems)
    .max(CUSTOM_WIDGET_LIMITS.items)
    .optional(),
  text: z.string().min(1).max(CUSTOM_WIDGET_LIMITS.text).optional(),
});

type CustomWidgetToolArguments = z.infer<typeof customWidgetToolSchema>;

export type CustomWidgetSavedAction = "created" | "updated";

export class CustomWidgetInputFailed extends Schema.TaggedError<CustomWidgetInputFailed>()("CustomWidgetInputFailed", {
  reason: Schema.String,
}) {}

export interface CustomWidgetToolContext {
  agentId: string;
  threadId: string;
  ownerIds: readonly string[];
  createRefusal: string | null;
  routineTurn: boolean;
  mayUse: (widget: StoredCustomWidget) => boolean;
  onSaved: (action: CustomWidgetSavedAction, widget: CustomWidget) => void;
  readPicture: (path: string) => Effect.Effect<Uint8Array, CustomWidgetInputFailed>;
  capture:
    | ((html: string, width: number, appearance: WidgetAppearance) => Effect.Effect<string, CustomWidgetInputFailed>)
    | null;
}

type FixedLayout = Exclude<CustomWidgetLayout, "design">;

const LAYOUT_FIELDS: Record<CustomWidgetLayout, string> = {
  number: `value (text up to ${CUSTOM_WIDGET_LIMITS.value} characters), optional caption and trend`,
  progress: "value and max (numbers, max above 0), optional caption",
  list: `items (${CUSTOM_WIDGET_LIMITS.minItems}-${CUSTOM_WIDGET_LIMITS.items} of label and value)`,
  text: `text (up to ${CUSTOM_WIDGET_LIMITS.text} characters)`,
  design: "design and, for pictures, pictures",
};

const CONTENT_FIELDS = ["value", "max", "caption", "trend", "items", "text"] as const;

type ContentField = (typeof CONTENT_FIELDS)[number];

type BodyInput = Partial<Pick<CustomWidgetToolArguments, ContentField>> & { layout: FixedLayout };

const LAYOUT_CONTENT: Record<FixedLayout, readonly ContentField[]> = {
  number: ["value", "caption", "trend"],
  progress: ["value", "max", "caption"],
  list: ["items"],
  text: ["text"],
};

const NEXT_AFTER_CREATE =
  'Tell the user to add the OpenBot "Custom widget" from the Home Screen widget gallery and choose this widget (on iPhone: touch and hold the widget, then Edit Widget), or to find it in the app at Settings > Widgets. If the gallery has no Custom widget or the app has no Settings > Widgets, the installed app is too old to show it: say that the widget is saved, and that the user must update the OpenBot app when a newer version is in the store.';

const NEXT_WITHOUT_REFRESH =
  "If its data changes, offer to keep it current with refresh: a command, or Apple Health on iPhone. Offer a routine only when an update needs your judgment.";

const NOT_FOUND = "No widget of yours for this person has this widgetId. List the widgets first.";

const PICTURE_KEY = /^[a-z][a-z0-9-]{0,23}$/u;

interface DesignInput {
  design: CustomWidgetDesign;
  files: CustomWidgetPictureFile[];
  pictureUrls: Map<string, string>;
}

type ToolEffect = Effect.Effect<DynamicToolResult, StoredStateFailure>;

function failed(message: string): ToolEffect {
  return Effect.succeed(openBotToolFailure(message));
}

function designFailure(error: string, problems: readonly WidgetDesignProblem[]): OpenBotToolResponse {
  return {
    success: false,
    contentItems: [{ type: "inputText", text: JSON.stringify({ error, problems }) }],
  };
}

function contentGiven(args: CustomWidgetToolArguments): boolean {
  return CONTENT_FIELDS.some((field) => args[field] !== undefined);
}

function designGiven(args: CustomWidgetToolArguments): boolean {
  return args.design !== undefined || args.pictures !== undefined || args.layout === "design";
}

function bodyInput(layout: FixedLayout, args: CustomWidgetToolArguments): BodyInput {
  const value = layout === "number" && typeof args.value === "number" ? String(args.value) : args.value;
  return {
    layout,
    ...(value === undefined ? {} : { value }),
    ...(args.max === undefined ? {} : { max: args.max }),
    ...(args.caption === undefined ? {} : { caption: args.caption }),
    ...(args.trend === undefined ? {} : { trend: args.trend }),
    ...(args.items === undefined ? {} : { items: args.items }),
    ...(args.text === undefined ? {} : { text: args.text }),
  };
}

function bodyFrom(layout: FixedLayout, args: CustomWidgetToolArguments): CustomWidgetBody | string {
  const extra = CONTENT_FIELDS.filter((field) => args[field] !== undefined && !LAYOUT_CONTENT[layout].includes(field));
  if (extra.length > 0)
    return `A ${layout} widget does not take ${extra.join(", ")}. It takes ${LAYOUT_FIELDS[layout]}.`;
  try {
    return decodeCustomWidgetBody(bodyInput(layout, args));
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Invalid widget content.";
    return `${reason} A ${layout} widget takes ${LAYOUT_FIELDS[layout]}.`;
  }
}

function listedContent(body: CustomWidgetBody) {
  switch (body.layout) {
    case "number":
      return {
        value: body.value,
        ...(body.caption === undefined ? {} : { caption: body.caption }),
        ...(body.trend === undefined ? {} : { trend: body.trend }),
      };
    case "progress":
      return { value: body.value, max: body.max, ...(body.caption === undefined ? {} : { caption: body.caption }) };
    case "list":
      return { items: body.items };
    case "text":
      return { text: body.text };
    case "design":
      return { design: body.design };
  }
}

function listedWidget(widget: CustomWidget, command?: string) {
  return {
    widgetId: widget.id,
    name: widget.name,
    accent: widget.accent,
    layout: widget.body.layout,
    ...listedContent(widget.body),
    ...(widget.refresh === undefined
      ? {}
      : { refresh: command === undefined ? widget.refresh : { ...widget.refresh, command } }),
    updatedAt: widget.updatedAt,
  };
}

const NEXT_AFTER_REFRESH_SET =
  "Call action refresh with this widgetId now. It runs the command once and shows its values or its error.";

const NEXT_AFTER_HEALTH_SET =
  "The iPhone reads Apple Health and updates this widget by itself; you cannot test it here. Do not offer a routine for it.";

function nextAfterRefresh(refresh: CustomWidgetRefreshInput | null | undefined) {
  if (refresh?.source === "command") return NEXT_AFTER_REFRESH_SET;
  if (refresh?.source === "health") return NEXT_AFTER_HEALTH_SET;
  return null;
}

const REFRESH_FORM = `refresh is {command, everyMinutes: ${CUSTOM_WIDGET_REFRESH_MINUTES.join("|")}, on?} or {health: {type: ${CUSTOM_WIDGET_HEALTH_TYPES.join("|")}, days: 1-${CUSTOM_WIDGET_HEALTH_DAYS}, keys: {total?, amount?, daily?, labels?}}, on?}. The command runs in your workspace with no model; its last output line is {"values": {...}}. The iPhone fills the health keys: total (text), amount (number, today), daily (numbers, oldest first), labels (weekday letters).`;

function refreshInput(
  args: CustomWidgetToolArguments,
  design: CustomWidgetDesign | null,
  current: StoredCustomWidget | undefined,
): CustomWidgetRefreshInput | null | undefined | string {
  const given = args.refresh;
  if (given === undefined || given === null) return given;
  if (!design) return "refresh works only for a widget with a design.";
  const { command, everyMinutes, health, on: givenOn, ...extra } = given;
  if (Object.keys(extra).length > 0 || (givenOn !== undefined && typeof givenOn !== "boolean")) return REFRESH_FORM;
  const on = typeof givenOn === "boolean" ? givenOn : current?.refresh?.on !== false;
  if (command !== undefined) {
    const minutes = CUSTOM_WIDGET_REFRESH_MINUTES.find((value) => value === everyMinutes);
    if (
      health !== undefined ||
      typeof command !== "string" ||
      command.trim().length === 0 ||
      command.length > CUSTOM_WIDGET_COMMAND_LIMIT ||
      minutes === undefined
    )
      return REFRESH_FORM;
    return { source: "command", command, everyMinutes: minutes, on };
  }
  if (everyMinutes !== undefined) return REFRESH_FORM;
  let source: ReturnType<typeof decodeCustomWidgetHealthSource>;
  try {
    source = decodeCustomWidgetHealthSource(health);
  } catch (error) {
    return `${error instanceof Error ? error.message : "refresh.health is not valid."} ${REFRESH_FORM}`;
  }
  const missing = Object.values(source.keys).filter((key) => key !== undefined && design.values?.[key] === undefined);
  if (missing.length > 0)
    return `refresh.health.keys: the design values have no ${missing.join(", ")}. Give each key a first value in design.values.`;
  return { source: "health", health: source, on };
}

function refreshIconProblem(design: CustomWidgetDesign | null, refreshes: boolean) {
  return design && !refreshes && customWidgetRefreshIcons(design)
    ? "The design has a refresh icon, but the widget has no refresh. Give refresh, or remove the action of the icon."
    : null;
}

function refused(failure: StoredStateFailure) {
  return failure.cause instanceof CustomWidgetChangeRefused
    ? Effect.succeed(openBotToolFailure(failure.cause.message))
    : Effect.fail(new StoredStateFailure({ cause: new Error("OpenBot could not save the widget.") }));
}

function pictureType(bytes: Uint8Array): CustomWidgetPictureType | null {
  const starts = (prefix: readonly number[], at = 0) => prefix.every((byte, index) => bytes[at + index] === byte);
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (starts([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  return null;
}

function dataUrl(type: CustomWidgetPictureType, bytes: Uint8Array): string {
  return `data:${type};base64,${Buffer.from(bytes).toString("base64")}`;
}

function readPictureFile(
  key: string,
  path: string,
  context: CustomWidgetToolContext,
): Effect.Effect<CustomWidgetPictureFile, CustomWidgetInputFailed> {
  return Effect.gen(function* () {
    if (!PICTURE_KEY.test(key))
      return yield* new CustomWidgetInputFailed({
        reason: `pictures.${key}: a picture key has 1 to 24 characters: a-z, 0-9 and -, and starts with a letter.`,
      });
    const bytes = yield* context.readPicture(path);
    const type = pictureType(bytes);
    if (type === null)
      return yield* new CustomWidgetInputFailed({
        reason: `pictures.${key}: ${path} is not a PNG, JPEG or WebP picture.`,
      });
    if (bytes.byteLength > WIDGET_DESIGN_LIMITS.pictureBytes)
      return yield* new CustomWidgetInputFailed({
        reason: `pictures.${key}: ${path} has ${bytes.byteLength} bytes; the limit is ${WIDGET_DESIGN_LIMITS.pictureBytes}. Make a smaller copy, such as 1000 pixels on the long side as JPEG or WebP.`,
      });
    return { key, type, bytes };
  });
}

function pictureInfo(file: CustomWidgetPictureFile): WidgetPictureInfo {
  return { key: file.key, type: file.type, bytes: file.bytes.byteLength, hash: customWidgetPictureHash(file.bytes) };
}

function decodedDesign(raw: unknown): CustomWidgetDesign | OpenBotToolResponse {
  try {
    if (!isDynamicRecord(raw)) return decodeCustomWidgetDesign(raw);
    const { pictures: _pictures, ...rest } = raw;
    return decodeCustomWidgetDesign(rest);
  } catch (error) {
    if (error instanceof WidgetDesignError)
      return designFailure("The design is not valid. Fix the problem and try again.", [
        { path: error.path, message: error.message.slice(error.path.length + 2) },
      ]);
    throw error;
  }
}

function isFailure(value: CustomWidgetDesign | OpenBotToolResponse): value is OpenBotToolResponse {
  return "contentItems" in value;
}

function savedDesign(widget: StoredCustomWidget | undefined): CustomWidgetDesign | null {
  return widget?.body.layout === "design" ? widget.body.design : null;
}

function designInput(
  widgets: AgentCustomWidgets,
  raw: unknown,
  current: StoredCustomWidget | undefined,
  args: CustomWidgetToolArguments,
  context: CustomWidgetToolContext,
): Effect.Effect<DesignInput | OpenBotToolResponse, StoredStateFailure> {
  return Effect.gen(function* () {
    const decoded = decodedDesign(raw);
    if (isFailure(decoded)) return decoded;
    const entries = Object.entries(args.pictures ?? {});
    if (entries.length > WIDGET_DESIGN_LIMITS.pictures)
      return openBotToolFailure(`pictures can have at most ${WIDGET_DESIGN_LIMITS.pictures} pictures.`);
    const read = yield* Effect.result(Effect.forEach(entries, ([key, path]) => readPictureFile(key, path, context)));
    if (Result.isFailure(read)) return openBotToolFailure(read.failure.reason);
    const files = read.success;
    const used = widgetPictureKeys(decoded);
    const unused = files.filter((file) => !used.has(file.key)).map((file) => file.key);
    if (unused.length > 0)
      return designFailure("Some pictures are not used.", [
        { path: "pictures", message: `the design does not use ${unused.join(", ")}. Remove them or use them.` },
      ]);
    const given = new Set(files.map((file) => file.key));
    const kept = (savedDesign(current)?.pictures ?? []).filter(
      (picture) => used.has(picture.key) && !given.has(picture.key),
    );
    const pictureUrls = new Map<string, string>();
    for (const file of files) pictureUrls.set(file.key, dataUrl(file.type, file.bytes));
    if (current)
      for (const picture of kept) {
        const stored = yield* widgets.readPicture(current.id, picture.key);
        if (stored) pictureUrls.set(stored.key, dataUrl(stored.type, stored.bytes));
      }
    const pictures = [...kept, ...files.map(pictureInfo)];
    const design: CustomWidgetDesign = { ...decoded, ...(pictures.length > 0 ? { pictures } : {}) };
    return { design, files, pictureUrls };
  });
}

function checkedDesign(input: DesignInput): DesignInput | OpenBotToolResponse {
  const problems = checkCustomWidgetDesign(input.design);
  if (problems.length === 0) return input;
  return designFailure(
    "OpenBot refused the design because it breaks the widget guidelines. Fix every problem, call preview, then try again.",
    problems,
  );
}

function isDesignInput(value: DesignInput | OpenBotToolResponse): value is DesignInput {
  return "design" in value;
}

function previewWidget(
  widgets: AgentCustomWidgets,
  args: CustomWidgetToolArguments,
  current: StoredCustomWidget | undefined,
  context: CustomWidgetToolContext,
): ToolEffect {
  return Effect.gen(function* () {
    const capture = context.capture;
    if (!capture)
      return openBotToolFailure("This OpenBot cannot draw a preview. Check the design by its problems only.");
    const saved = savedDesign(current);
    const raw = args.design ?? saved ?? undefined;
    if (raw === undefined)
      return openBotToolFailure("preview needs design, or the widgetId of a widget with a design.");
    const input = yield* designInput(widgets, raw, current, args, context);
    if (!isDesignInput(input)) return input;
    const problems = checkCustomWidgetDesign(input.design);
    const now = new Date();
    const images = yield* Effect.result(
      Effect.forEach(WIDGET_APPEARANCES, (appearance) =>
        capture(
          customWidgetPreviewHtml(input.design, appearance, input.pictureUrls, now),
          CUSTOM_WIDGET_PREVIEW_WIDTH,
          appearance,
        ),
      ),
    );
    if (Result.isFailure(images)) return openBotToolFailure(images.failure.reason);
    return {
      success: true,
      contentItems: [
        {
          type: "inputText",
          text: JSON.stringify({
            images: "light mode, then dark mode; each shows small, medium, large and extraLarge",
            problems,
            next:
              problems.length === 0
                ? "Look at each size. If the design is clear and polished, call create or update with the same design and pictures."
                : "create and update refuse this design. Fix every problem and preview again.",
          }),
        },
        ...images.success.map((imageUrl) => ({ type: "inputImage" as const, imageUrl })),
      ],
    };
  });
}

function saveDesign(
  widgets: AgentCustomWidgets,
  raw: unknown,
  current: StoredCustomWidget | undefined,
  args: CustomWidgetToolArguments,
  context: CustomWidgetToolContext,
): Effect.Effect<DesignInput | OpenBotToolResponse, StoredStateFailure> {
  if (raw === undefined) return Effect.succeed(openBotToolFailure(`A design widget takes ${LAYOUT_FIELDS.design}.`));
  if (args.layout !== undefined && args.layout !== "design")
    return Effect.succeed(openBotToolFailure("design works only with layout design. Leave layout out."));
  if (contentGiven(args))
    return Effect.succeed(
      openBotToolFailure(
        `A design widget does not take ${CONTENT_FIELDS.filter((field) => args[field] !== undefined).join(", ")}. Put the data in design.values.`,
      ),
    );
  return designInput(widgets, raw, current, args, context).pipe(
    Effect.map((input) => (isDesignInput(input) ? checkedDesign(input) : input)),
  );
}

const NAME_REFUSED = `name has 1 to ${CUSTOM_WIDGET_LIMITS.name} characters that are not only spaces.`;

const ROUTINE_ACTIONS: ReadonlySet<CustomWidgetToolArguments["action"]> = new Set(["list", "values", "refresh"]);

function widgetName(name: string | undefined): string | undefined | null {
  if (name === undefined) return undefined;
  try {
    return decodeCustomWidgetName(name);
  } catch {
    return null;
  }
}

function createWidget(
  widgets: AgentCustomWidgets,
  args: CustomWidgetToolArguments,
  context: CustomWidgetToolContext,
): ToolEffect {
  return Effect.gen(function* () {
    if (context.createRefusal !== null) return openBotToolFailure(context.createRefusal);
    if (args.widgetId !== undefined) return openBotToolFailure("create takes no widgetId.");
    if (args.name === undefined)
      return openBotToolFailure("create needs name and a design or a layout with its fields.");
    const name = widgetName(args.name);
    if (!name) return openBotToolFailure(NAME_REFUSED);
    let body: CustomWidgetBody;
    let pictures: CustomWidgetPictureFile[] = [];
    if (designGiven(args)) {
      const input = yield* saveDesign(widgets, args.design, undefined, args, context);
      if (!isDesignInput(input)) return input;
      body = { layout: "design", design: input.design };
      pictures = input.files;
    } else {
      if (args.layout === undefined || args.layout === "design")
        return openBotToolFailure("create needs name and a design or a layout with its fields.");
      const fixed = bodyFrom(args.layout, args);
      if (typeof fixed === "string") return openBotToolFailure(fixed);
      body = fixed;
    }
    const design = body.layout === "design" ? body.design : null;
    const refresh = refreshInput(args, design, undefined);
    if (typeof refresh === "string") return openBotToolFailure(refresh);
    const iconProblem = refreshIconProblem(design, Boolean(refresh));
    if (iconProblem) return openBotToolFailure(iconProblem);
    return yield* widgets
      .create({
        agentId: context.agentId,
        threadId: context.threadId,
        ownerIds: context.ownerIds,
        name,
        accent: args.accent ?? "blue",
        body,
        pictures,
        ...(refresh ? { refresh } : {}),
      })
      .pipe(
        Effect.tap((widget) => Effect.sync(() => context.onSaved("created", widget))),
        Effect.map((widget) =>
          openBotToolResult({
            status: "created",
            widget: listedWidget(widget, refresh?.source === "command" ? refresh.command : undefined),
            next: [nextAfterRefresh(refresh) ?? NEXT_WITHOUT_REFRESH, NEXT_AFTER_CREATE].join(" "),
          }),
        ),
        Effect.catch(refused),
      );
  });
}

function updateWidget(
  widgets: AgentCustomWidgets,
  current: StoredCustomWidget,
  args: CustomWidgetToolArguments,
  context: CustomWidgetToolContext,
): ToolEffect {
  return Effect.gen(function* () {
    const withDesign = designGiven(args);
    const withContent = !withDesign && (args.layout !== undefined || contentGiven(args));
    if (
      !withDesign &&
      !withContent &&
      args.name === undefined &&
      args.accent === undefined &&
      args.refresh === undefined
    )
      return openBotToolFailure("update needs name, accent, a design, refresh, or all fields of the layout.");
    const name = widgetName(args.name);
    if (name === null) return openBotToolFailure(NAME_REFUSED);
    let body: CustomWidgetBody | undefined;
    let pictures: CustomWidgetPictureFile[] = [];
    if (withDesign) {
      const saved = savedDesign(current);
      const raw = args.design ?? saved ?? undefined;
      const input = yield* saveDesign(widgets, raw, current, args, context);
      if (!isDesignInput(input)) return input;
      body = { layout: "design", design: input.design };
      pictures = input.files;
    } else if (withContent) {
      const layout = args.layout ?? current.body.layout;
      if (layout === "design") return openBotToolFailure(`A design widget takes ${LAYOUT_FIELDS.design}.`);
      const fixed = bodyFrom(layout, args);
      if (typeof fixed === "string") return openBotToolFailure(fixed);
      body = fixed;
    }
    const nextBody = body ?? current.body;
    const design = nextBody.layout === "design" ? nextBody.design : null;
    const refresh = refreshInput(args, design, current);
    if (typeof refresh === "string") return openBotToolFailure(refresh);
    if (refresh === undefined && !design && current.refresh)
      return openBotToolFailure("A widget without a design cannot keep refresh. Give refresh null too.");
    const iconProblem = refreshIconProblem(
      design,
      refresh === undefined ? current.refresh !== undefined : refresh !== null,
    );
    if (iconProblem) return openBotToolFailure(iconProblem);
    return yield* widgets
      .update(current.id, {
        ...(name === undefined ? {} : { name }),
        ...(args.accent === undefined ? {} : { accent: args.accent }),
        ...(body === undefined ? {} : { body }),
        ...(refresh === undefined ? {} : { refresh }),
        pictures,
      })
      .pipe(
        Effect.tap((widget) => Effect.sync(() => context.onSaved("updated", widget))),
        Effect.map((widget) =>
          openBotToolResult({
            status: "updated",
            widget: listedWidget(widget, widgets.find(widget.id)?.refreshCommand),
            ...(nextAfterRefresh(refresh) ? { next: nextAfterRefresh(refresh) } : {}),
          }),
        ),
        Effect.catch(refused),
      );
  });
}

function updateValues(
  widgets: AgentCustomWidgets,
  current: StoredCustomWidget,
  args: CustomWidgetToolArguments,
): ToolEffect {
  const saved = savedDesign(current);
  if (!saved) return failed("values works only for a widget with a design. Use update for this widget.");
  if (args.values === undefined || Object.keys(args.values).length === 0) return failed("values needs values.");
  const change = changeCustomWidgetValues(saved, args.values);
  if (change.status === "invalid") return Effect.succeed(designFailure(change.summary, change.problems));
  return widgets.update(current.id, { body: { layout: "design", design: change.design } }).pipe(
    Effect.map((widget) =>
      openBotToolResult({ status: "updated", widgetId: widget.id, values: change.values, updatedAt: widget.updatedAt }),
    ),
    Effect.catch(refused),
  );
}

function refreshWidget(widgets: AgentCustomWidgets, current: StoredCustomWidget): ToolEffect {
  if (current.refresh?.source === "health")
    return failed("The iPhone refreshes this widget from Apple Health. The host cannot run it.");
  if (current.refresh?.source !== "command") return failed("This widget has no refresh. Give refresh with update.");
  return widgets.refreshNow(current.id).pipe(Effect.map(refreshResponse));
}

function refreshResponse(result: CustomWidgetRefreshResult): OpenBotToolResponse {
  if (result.status === "refreshed")
    return openBotToolResult({
      status: "refreshed",
      widgetId: result.widget.id,
      values: result.widget.body.layout === "design" ? result.widget.body.design.values : undefined,
      refreshedAt: result.widget.updatedAt,
    });
  if (result.status === "failed")
    return openBotToolFailure(
      `The refresh command failed (${result.failure}). Fix it and call refresh again.\n${result.detail}`,
    );
  if (result.status === "gone") return openBotToolFailure(NOT_FOUND);
  if (result.status === "stopped")
    return openBotToolFailure("The refresh stopped because the widget changed. Call refresh again.");
  return openBotToolFailure("This OpenBot cannot run widget refresh commands.");
}

export function runCustomWidgetTool(
  widgets: AgentCustomWidgets,
  args: CustomWidgetToolArguments,
  context: CustomWidgetToolContext,
): ToolEffect {
  const usable = (widget: StoredCustomWidget) => widget.agentId === context.agentId && context.mayUse(widget);
  const target = () => {
    const current = args.widgetId === undefined ? undefined : widgets.find(args.widgetId);
    return current && usable(current) ? current : undefined;
  };
  if (context.routineTurn && !ROUTINE_ACTIONS.has(args.action))
    return failed("A routine can only list widgets, change their values and refresh them.");
  switch (args.action) {
    case "list":
      return Effect.succeed(
        openBotToolResult({
          widgets: widgets
            .snapshot(usable)
            .widgets.map((widget) => listedWidget(widget, widgets.find(widget.id)?.refreshCommand)),
          widgetLimit: CUSTOM_WIDGET_LIMITS.widgets,
        }),
      );
    case "preview": {
      const current = target();
      if (args.widgetId !== undefined && !current) return failed(NOT_FOUND);
      return previewWidget(widgets, args, current, context);
    }
    case "create":
      return createWidget(widgets, args, context);
    case "update":
    case "values":
    case "refresh":
    case "remove": {
      if (args.widgetId === undefined) return failed(`${args.action} needs widgetId.`);
      const current = target();
      if (!current) return failed(NOT_FOUND);
      if (args.action === "update") return updateWidget(widgets, current, args, context);
      if (args.action === "values") return updateValues(widgets, current, args);
      if (args.action === "refresh") return refreshWidget(widgets, current);
      return widgets
        .remove(current.id)
        .pipe(Effect.as(openBotToolResult({ status: "removed", widgetId: current.id })), Effect.catch(refused));
    }
  }
}

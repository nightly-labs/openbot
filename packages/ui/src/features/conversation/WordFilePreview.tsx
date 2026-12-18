import { Dynamic, type JSX } from "@solidjs/web";
import { createMemo, For, Show } from "solid-js";
import { ScrollEdges } from "../../components/ScrollEdges";
import { useText } from "../../text";
import {
  parseWordDocument,
  type WordBlock,
  type WordCellParagraph,
  type WordListItem,
  type WordListMarker,
  type WordPage,
  type WordPageSetup,
  type WordParagraphStyle,
  type WordRun,
  type WordTableCell,
  type WordTableRow,
} from "./word-document";

const SERIF_FONT_HINT = /\b(?:times|georgia|cambria|garamond|palatino|serif|baskerville|book)\b/iu;
const MONO_FONT_HINT = /\b(?:courier|consolas|menlo|monaco|mono|code)\b/iu;
const PT_TO_PX = 1.28;
const BASE64_CHUNK_SIZE = 0x8000;

export interface WordFilePreviewProps {
  bytes: Uint8Array | null;
  loading?: boolean;
  error?: string | null;
  onOpenLink?: ((url: string) => void) | undefined;
  class?: string;
}

function bytesToDataUrl(bytes: Uint8Array, mimeType: string): string {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += BASE64_CHUNK_SIZE) {
    const slice = bytes.subarray(offset, offset + BASE64_CHUNK_SIZE);
    binary += String.fromCharCode(...slice);
  }
  return `data:${mimeType};base64,${btoa(binary)}`;
}

function fontStack(family: string): string {
  if (MONO_FONT_HINT.test(family)) return `"${family}", var(--openbot-font-mono)`;
  if (SERIF_FONT_HINT.test(family)) return `"${family}", Georgia, serif`;
  return `"${family}", var(--openbot-font-sans)`;
}

function runStyle(run: WordRun): JSX.CSSProperties | undefined {
  const style: JSX.CSSProperties = {};
  if (run.color) style["--word-run-color"] = run.color;
  if (run.background) style["--word-run-bg"] = run.background;
  if (run.fontSizePt !== undefined) {
    style["--word-run-size"] = `${Math.round(run.fontSizePt * PT_TO_PX * 10) / 10}px`;
  }
  if (run.fontFamily) style["--word-run-font"] = fontStack(run.fontFamily);
  return Object.keys(style).length > 0 ? style : undefined;
}

function paragraphCss(pStyle: WordParagraphStyle): JSX.CSSProperties | undefined {
  const style: JSX.CSSProperties = {};
  if (pStyle.align) style["text-align"] = pStyle.align;
  if (pStyle.spaceBeforePt !== undefined) {
    style["--word-space-before"] = `${Math.round(pStyle.spaceBeforePt * PT_TO_PX)}px`;
  }
  if (pStyle.spaceAfterPt !== undefined) {
    style["--word-space-after"] = `${Math.round(pStyle.spaceAfterPt * PT_TO_PX)}px`;
  }
  if (pStyle.lineHeight !== undefined) {
    style["line-height"] = String(Math.round(pStyle.lineHeight * 100) / 100);
  }
  if (pStyle.indentLeftPt !== undefined) {
    style["padding-inline-start"] = `min(${Math.round(pStyle.indentLeftPt * 0.9)}px, 32%)`;
  }
  if (pStyle.indentRightPt !== undefined) {
    style["padding-inline-end"] = `min(${Math.round(pStyle.indentRightPt * 0.9)}px, 24%)`;
  }
  if (pStyle.indentFirstLinePt !== undefined) {
    style["text-indent"] = `${Math.round(pStyle.indentFirstLinePt * 0.9)}px`;
  }
  if (pStyle.background) style["--word-block-bg"] = pStyle.background;
  if (pStyle.borderBottom) style["--word-border-bottom"] = pStyle.borderBottom;
  if (pStyle.borderLeft) style["--word-border-left"] = pStyle.borderLeft;
  return Object.keys(style).length > 0 ? style : undefined;
}

function pageCss(setup: WordPageSetup): JSX.CSSProperties {
  const topRatio = Math.max(4, Math.min(12, Math.round((setup.marginTopPt / setup.widthPt) * 70 * 10) / 10));
  const bottomRatio = Math.max(4, Math.min(12, Math.round((setup.marginBottomPt / setup.widthPt) * 70 * 10) / 10));
  const leftRatio = Math.max(4, Math.min(13, Math.round((setup.marginLeftPt / setup.widthPt) * 75 * 10) / 10));
  const rightRatio = Math.max(4, Math.min(13, Math.round((setup.marginRightPt / setup.widthPt) * 75 * 10) / 10));
  return {
    "--word-pad-top": `clamp(18px, ${topRatio}cqi, 56px)`,
    "--word-pad-right": `clamp(18px, ${rightRatio}cqi, 64px)`,
    "--word-pad-bottom": `clamp(20px, ${bottomRatio}cqi, 56px)`,
    "--word-pad-left": `clamp(18px, ${leftRatio}cqi, 64px)`,
  };
}

function cellCss(cell: WordTableCell): JSX.CSSProperties | undefined {
  const style: JSX.CSSProperties = {};
  if (cell.background) style["--word-cell-bg"] = cell.background;
  if (cell.vAlign) style["vertical-align"] = cell.vAlign;
  if (cell.borderColor) style["--word-cell-border"] = cell.borderColor;
  return Object.keys(style).length > 0 ? style : undefined;
}

function styledRun(run: WordRun, onOpenLink: ((url: string) => void) | undefined): JSX.Element {
  if (run.image) {
    const image = run.image;
    const src = bytesToDataUrl(image.bytes, image.mimeType);
    const imgStyle: JSX.CSSProperties | undefined = image.widthPx
      ? {
          width: `${image.widthPx}px`,
          ...(image.heightPx ? { "aspect-ratio": `${image.widthPx} / ${image.heightPx}` } : {}),
        }
      : undefined;
    const element = <img class="word-document-image" src={src} alt={image.alt ?? ""} style={imgStyle} />;
    if (run.href) {
      const href = run.href;
      return (
        <a
          class="word-document-link"
          href={href}
          rel="noopener noreferrer"
          onClick={(event) => {
            event.preventDefault();
            onOpenLink?.(href);
          }}
        >
          {element}
        </a>
      );
    }
    return element;
  }

  let content: JSX.Element = run.text;
  if (run.vertAlign === "superscript") content = <sup>{content}</sup>;
  if (run.vertAlign === "subscript") content = <sub>{content}</sub>;
  if (run.strike) content = <del>{content}</del>;
  if (run.underline) content = <u>{content}</u>;
  if (run.italic) content = <em>{content}</em>;
  if (run.bold) content = <strong>{content}</strong>;

  const style = runStyle(run);
  if (run.href) {
    const href = run.href;
    return (
      <a
        class="word-document-link word-document-run"
        href={href}
        rel="noopener noreferrer"
        style={style}
        onClick={(event) => {
          event.preventDefault();
          onOpenLink?.(href);
        }}
      >
        {content}
      </a>
    );
  }
  if (style) {
    return (
      <span class="word-document-run" style={style}>
        {content}
      </span>
    );
  }
  return content;
}

function WordRuns(props: { runs: WordRun[]; onOpenLink?: ((url: string) => void) | undefined }) {
  return <For each={props.runs}>{(run) => styledRun(run, props.onOpenLink)}</For>;
}

function WordCellParagraphs(props: {
  paragraphs: WordCellParagraph[];
  onOpenLink?: ((url: string) => void) | undefined;
}) {
  return (
    <For each={props.paragraphs}>
      {(paragraph) => (
        <div class="word-document-cell-line file-preview-document-line" style={paragraphCss(paragraph.style)}>
          <WordRuns runs={paragraph.runs} onOpenLink={props.onOpenLink} />
        </div>
      )}
    </For>
  );
}

function WordTable(props: {
  rows: WordTableRow[];
  borders: boolean;
  onOpenLink?: ((url: string) => void) | undefined;
}) {
  const { t } = useText();
  return (
    <ScrollEdges
      axis="x"
      class="word-document-table-frame"
      viewClass="word-document-table-wrap"
      label={t("chat.table.data")}
    >
      <table class="word-document-table" data-borders={props.borders ? "true" : "false"}>
        <tbody>
          <For each={props.rows}>
            {(row) => (
              <tr class="word-document-table-row" data-header={row.header ? "true" : undefined}>
                <For each={row.cells}>
                  {(cell) => {
                    const style = cellCss(cell);
                    const darkFill = cell.darkBackground ? "true" : undefined;
                    const rowSpan = cell.rowSpan > 1 ? cell.rowSpan : undefined;
                    const colSpan = cell.columnSpan > 1 ? cell.columnSpan : undefined;
                    if (row.header) {
                      return (
                        <th
                          class="word-document-table-cell"
                          colspan={colSpan}
                          rowspan={rowSpan}
                          data-dark-fill={darkFill}
                          style={style}
                        >
                          <WordCellParagraphs paragraphs={cell.paragraphs} onOpenLink={props.onOpenLink} />
                        </th>
                      );
                    }
                    return (
                      <td
                        class="word-document-table-cell"
                        colspan={colSpan}
                        rowspan={rowSpan}
                        data-dark-fill={darkFill}
                        style={style}
                      >
                        <WordCellParagraphs paragraphs={cell.paragraphs} onOpenLink={props.onOpenLink} />
                      </td>
                    );
                  }}
                </For>
              </tr>
            )}
          </For>
        </tbody>
      </table>
    </ScrollEdges>
  );
}

interface ListTreeGroup {
  level: number;
  ordered: boolean;
  marker: WordListMarker;
  nodes: ListTreeNode[];
}

interface ListTreeNode {
  item: WordListItem;
  children: ListTreeGroup[];
}

function buildListGroups(
  items: readonly WordListItem[],
  startIndex: number,
  minLevel: number,
): [ListTreeGroup[], number] {
  const groups: ListTreeGroup[] = [];
  let index = startIndex;
  while (index < items.length) {
    const current = items[index];
    if (!current || current.level < minLevel) break;
    const groupLevel = current.level;
    const group: ListTreeGroup = {
      level: groupLevel,
      ordered: current.ordered,
      marker: current.marker,
      nodes: [],
    };
    while (index < items.length) {
      const item = items[index];
      if (!item || item.level < groupLevel) break;
      if (item.level > groupLevel) {
        const parent = group.nodes.at(-1);
        const [nested, nextIndex] = buildListGroups(items, index, item.level);
        if (parent) {
          parent.children.push(...nested);
        } else {
          groups.push(...nested);
        }
        index = nextIndex;
        continue;
      }
      if (item.ordered !== group.ordered || item.marker !== group.marker) break;
      group.nodes.push({ item, children: [] });
      index += 1;
    }
    if (group.nodes.length > 0) groups.push(group);
  }
  return [groups, index];
}

function WordListGroup(props: {
  group: ListTreeGroup;
  nested?: boolean;
  onOpenLink?: ((url: string) => void) | undefined;
}): JSX.Element {
  const listStyle: JSX.CSSProperties = { "list-style-type": props.group.marker };
  const listClass = props.nested ? "word-document-list word-document-sublist" : "word-document-list";
  const content = (
    <For each={props.group.nodes}>
      {(node) => (
        <li class="word-document-list-item file-preview-document-line" style={paragraphCss(node.item.style)}>
          <WordRuns runs={node.item.runs} onOpenLink={props.onOpenLink} />
          <For each={node.children}>
            {(childGroup) => <WordListGroup group={childGroup} nested onOpenLink={props.onOpenLink} />}
          </For>
        </li>
      )}
    </For>
  );
  if (props.group.ordered) {
    return (
      <ol class={listClass} dir="auto" style={listStyle}>
        {content}
      </ol>
    );
  }
  return (
    <ul class={listClass} dir="auto" style={listStyle}>
      {content}
    </ul>
  );
}

function WordBlockView(props: { block: WordBlock; onOpenLink?: ((url: string) => void) | undefined }): JSX.Element {
  const block = props.block;
  switch (block.kind) {
    case "heading": {
      const tag = `h${block.level}`;
      return (
        <Dynamic
          component={tag}
          class="word-document-heading file-preview-document-line"
          data-level={block.level}
          data-shaded={block.style.background ? "true" : undefined}
          data-ruled={block.style.borderBottom ? "true" : undefined}
          dir="auto"
          style={paragraphCss(block.style)}
        >
          <WordRuns runs={block.runs} onOpenLink={props.onOpenLink} />
        </Dynamic>
      );
    }
    case "paragraph":
      return (
        <p
          class="word-document-paragraph file-preview-document-line"
          data-shaded={block.style.background ? "true" : undefined}
          data-callout={block.style.borderLeft ? "true" : undefined}
          data-ruled={block.style.borderBottom ? "true" : undefined}
          dir="auto"
          style={paragraphCss(block.style)}
        >
          <WordRuns runs={block.runs} onOpenLink={props.onOpenLink} />
        </p>
      );
    case "list": {
      const [groups] = buildListGroups(block.items, 0, 0);
      return <For each={groups}>{(group) => <WordListGroup group={group} onOpenLink={props.onOpenLink} />}</For>;
    }
    case "table":
      return <WordTable rows={block.rows} borders={block.borders} onOpenLink={props.onOpenLink} />;
    case "rule": {
      const ruleStyle: JSX.CSSProperties | undefined = block.color ? { "--word-rule-color": block.color } : undefined;
      return <hr class="word-document-rule" style={ruleStyle} />;
    }
  }
}

function WordPageSheet(props: {
  page: WordPage;
  pageSetup: WordPageSetup;
  header: WordCellParagraph[];
  footer: WordCellParagraph[];
  emptyMessage: string;
  onOpenLink?: ((url: string) => void) | undefined;
}) {
  return (
    <article class="word-document-page" style={pageCss(props.pageSetup)}>
      <Show when={props.header.length > 0}>
        <header class="word-document-header">
          <WordCellParagraphs paragraphs={props.header} onOpenLink={props.onOpenLink} />
        </header>
      </Show>
      <div class="word-document-body">
        <Show when={props.page.blocks.length > 0} fallback={<p class="word-document-empty">{props.emptyMessage}</p>}>
          <For each={props.page.blocks}>{(block) => <WordBlockView block={block} onOpenLink={props.onOpenLink} />}</For>
        </Show>
      </div>
      <Show when={props.footer.length > 0}>
        <footer class="word-document-footer">
          <WordCellParagraphs paragraphs={props.footer} onOpenLink={props.onOpenLink} />
        </footer>
      </Show>
    </article>
  );
}

export function WordFilePreview(props: WordFilePreviewProps) {
  const { t } = useText();
  const parsed = createMemo(() => {
    if (props.loading || props.error || !props.bytes) return null;
    try {
      return parseWordDocument(props.bytes);
    } catch {
      return null;
    }
  });

  const status = () => {
    if (props.loading) return t("common.loading");
    if (props.error) return props.error;
    if (props.bytes) return t("preview.document.readFailed");
    return t("preview.unavailable");
  };

  return (
    <div class={`word-file-preview${props.class ? ` ${props.class}` : ""}`}>
      <Show when={parsed()} fallback={<pre class="file-preview-markdown-status">{status()}</pre>}>
        {(doc) => (
          <>
            <div class="word-document-stage">
              <For each={doc().pages}>
                {(page) => (
                  <WordPageSheet
                    page={page}
                    pageSetup={doc().pageSetup}
                    header={doc().header}
                    footer={doc().footer}
                    emptyMessage={t("preview.document.empty")}
                    onOpenLink={props.onOpenLink}
                  />
                )}
              </For>
            </div>
            <Show when={doc().truncated}>
              <p class="file-preview-truncated">{t("preview.document.truncated")}</p>
            </Show>
          </>
        )}
      </Show>
    </div>
  );
}

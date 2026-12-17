import { Button, Check, Copy } from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import type { Tokens } from "marked";
import { createSignal, For, onCleanup } from "solid-js";
import { ScrollEdges } from "../../components/ScrollEdges";
import { firstTextDirection, plainTextDirectionOverride } from "../../content-direction";
import { useText } from "../../text";

type DataTableFormat = "markdown" | "csv";

export function DataTable(props: { table: Tokens.Table; renderCell: (cell: Tokens.TableCell) => JSX.Element }) {
  const { t } = useText();
  const [copied, setCopied] = createSignal<DataTableFormat | null>(null);
  let copiedTimer: ReturnType<typeof setTimeout> | undefined;
  let table: HTMLTableElement | undefined;
  onCleanup(() => {
    if (copiedTimer) clearTimeout(copiedTimer);
  });

  const copy = async (format: DataTableFormat) => {
    const text =
      format === "markdown"
        ? props.table.raw.replace(/^[ \t]+/gmu, "").trimEnd()
        : dataTableCsv([...(table?.rows ?? [])].map((row) => [...row.cells].map((cell) => cell.innerText.trim())));
    try {
      await navigator.clipboard.writeText(text);
      setCopied(format);
      if (copiedTimer) clearTimeout(copiedTimer);
      copiedTimer = setTimeout(() => setCopied(null), 1_500);
    } catch {
      setCopied(null);
    }
  };

  const copyButton = (format: DataTableFormat, label: string) => (
    <Button type="button" variant="ghost" size="xs" class="message-code-copy" onClick={() => void copy(format)}>
      <span class="message-code-copy-icons" aria-hidden="true">
        <span data-visible={copied() !== format ? "true" : undefined}>
          <Copy />
        </span>
        <span data-visible={copied() === format ? "true" : undefined}>
          <Check />
        </span>
      </span>
      <span>{copied() === format ? t("common.copied") : label}</span>
    </Button>
  );

  return (
    <div class="message-data-table-frame">
      <ScrollEdges
        axis="x"
        class="message-table-frame"
        viewClass="message-data-table-scroll"
        label={t("chat.table.data")}
      >
        <table
          ref={(element) => (table = element)}
          class="message-data-table"
          style={`--message-data-table-columns: ${props.table.header.length}`}
          dir={firstTextDirection([...props.table.header, ...props.table.rows.flat()].map((cell) => cell.text))}
        >
          <TableRows table={props.table} renderCell={props.renderCell} />
        </table>
      </ScrollEdges>
      <div class="message-data-table-actions">
        {copyButton("markdown", t("chat.table.copyMarkdown"))}
        {copyButton("csv", t("chat.table.copyCsv"))}
      </div>
    </div>
  );
}

export function TableRows(props: {
  table: Tokens.Table;
  renderCell: (cell: Tokens.TableCell, column: number) => JSX.Element;
  cellDirection?: (cell: Tokens.TableCell) => "rtl" | undefined;
}) {
  const direction = (cell: Tokens.TableCell) =>
    props.cellDirection ? props.cellDirection(cell) : plainTextDirectionOverride(cell.text);
  return (
    <>
      <thead>
        <tr>
          <For each={props.table.header}>
            {(cell, index) => (
              <th scope="col" data-align={cell.align} dir={direction(cell)}>
                {props.renderCell(cell, index())}
              </th>
            )}
          </For>
        </tr>
      </thead>
      <tbody>
        <For each={props.table.rows}>
          {(row) => (
            <tr>
              <For each={row}>
                {(cell, index) => (
                  <td data-align={cell.align} dir={direction(cell)}>
                    {props.renderCell(cell, index())}
                  </td>
                )}
              </For>
            </tr>
          )}
        </For>
      </tbody>
    </>
  );
}

export function dataTableCsv(rows: readonly (readonly string[])[]): string {
  return rows
    .map((cells) => cells.map((cell) => (/[",\r\n]/u.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell)).join(","))
    .join("\n");
}

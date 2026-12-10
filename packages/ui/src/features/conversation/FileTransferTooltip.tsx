import { Progress } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { type Accessor, createEffect, createSignal, Show } from "solid-js";

export interface FileTransferProgress {
  received: number;
  total: number;
}

const MIN_RATE_SECONDS = 0.5;
const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;

export function transferPercent(transfer: FileTransferProgress | undefined): number | undefined {
  if (!transfer || transfer.total <= 0) return undefined;
  return Math.min(100, Math.floor((transfer.received / transfer.total) * 100));
}

export function createTransferRate(transfer: () => FileTransferProgress | undefined): Accessor<number | null> {
  const [rate, setRate] = createSignal<number | null>(null);
  let start: { at: number; received: number } | null = null;
  createEffect(
    (): FileTransferProgress | undefined => {
      const current = transfer();
      return current ? { received: current.received, total: current.total } : undefined;
    },
    (current) => {
      const now = Date.now();
      if (!current || !start || current.received < start.received) {
        start = current ? { at: now, received: current.received } : null;
        setRate(null);
        return;
      }
      const seconds = (now - start.at) / 1000;
      const bytes = current.received - start.received;
      if (seconds >= MIN_RATE_SECONDS && bytes > 0) setRate(bytes / seconds);
    },
  );
  return rate;
}

function timeLeftParts(seconds: number): { value: number; unit: "second" | "minute" | "hour" } {
  if (seconds < SECONDS_PER_MINUTE) return { value: Math.max(1, Math.ceil(seconds)), unit: "second" };
  const minutes = Math.ceil(seconds / SECONDS_PER_MINUTE);
  if (minutes < MINUTES_PER_HOUR) return { value: minutes, unit: "minute" };
  return { value: Math.ceil(minutes / MINUTES_PER_HOUR), unit: "hour" };
}

export function TransferTooltip(props: { received: number; total: number; percent: number; rate: number | null }) {
  const { t, format } = useText();
  const speed = () => (props.rate === null ? undefined : format.fileSize(Math.round(props.rate)));
  const timeLeft = () => {
    const rate = props.rate;
    const remaining = props.total - props.received;
    if (rate === null || remaining <= 0) return undefined;
    const { value, unit } = timeLeftParts(remaining / rate);
    return format.number(value, { style: "unit", unit, unitDisplay: "short" });
  };
  return (
    <div class="file-preview-transfer-card">
      <div class="file-preview-transfer-head">
        <span>{t("preview.panel.transfer.title")}</span>
        <span class="file-preview-transfer-percent">{format.percent(props.percent / 100)}</span>
      </div>
      <Progress class="file-preview-transfer-bar" value={props.percent} aria-hidden="true" />
      <div class="file-preview-transfer-details">
        <span>
          {t("attachment.downloadProgress", {
            received: format.fileSizeAmount(props.received, props.total),
            total: format.fileSize(props.total),
          })}
        </span>
        <Show when={speed()}>{(size) => <span>{t("preview.panel.transfer.speed", { size: size() })}</span>}</Show>
        <Show when={timeLeft()}>{(time) => <span>{t("preview.panel.transfer.timeLeft", { time: time() })}</span>}</Show>
      </div>
    </div>
  );
}

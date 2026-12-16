import { isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { createSignal, onCleanup, untrack } from "solid-js";
import { useText } from "../../text";

const HUMAN_CHECK_MESSAGE = "openbot-human-check";
const INITIAL_HEIGHT = 96;
const MAX_HEIGHT = 480;

interface HumanCheckMessage {
  step: string;
  height: number;
}

function humanCheckMessage(value: unknown): HumanCheckMessage | null {
  if (!isDynamicRecord(value) || value.type !== HUMAN_CHECK_MESSAGE) return null;
  return isString(value.step) && isNumber(value.height) ? { step: value.step, height: value.height } : null;
}

function embeddedUrl(url: string): string {
  const page = new URL(url);
  page.searchParams.set("embed", "true");
  return page.toString();
}

export function HumanCheckFrame(props: { url: string; onPassed: () => void }) {
  const { t } = useText();
  const [height, setHeight] = createSignal(INITIAL_HEIGHT);
  const source = untrack(() => embeddedUrl(props.url));
  const origin = new URL(source).origin;
  let frame: HTMLIFrameElement | undefined;
  let passed = false;

  const receive = (event: MessageEvent) => {
    if (!frame || event.source !== frame.contentWindow || event.origin !== origin) return;
    const message = humanCheckMessage(event.data);
    if (!message) return;
    setHeight(Math.min(Math.max(Math.ceil(message.height), 0), MAX_HEIGHT));
    if (message.step !== "done" || passed) return;
    passed = true;
    props.onPassed();
  };
  window.addEventListener("message", receive);
  onCleanup(() => window.removeEventListener("message", receive));

  return (
    <iframe
      ref={frame}
      class="account-login-human-check-frame"
      src={source}
      title={t("account.login.humanCheck")}
      referrerpolicy="no-referrer"
      style={{ height: `${height()}px` }}
    />
  );
}

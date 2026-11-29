import {
  DISCORD_MARK_PATH,
  GITHUB_MARK_PATH,
  ONEPASSWORD_MARK_PATH,
  PROTON_MARK_PATH,
  SLACK_MARK_PATH,
  STRIPE_MARK_PATH,
  TELEGRAM_MARK_PATH,
  WHATSAPP_MARK_PATH,
} from "@openbot/brand/connector-mark-shape";
import type { JSX } from "@solidjs/web";

export function GitHubMark(props: { class?: string | undefined }) {
  return (
    <svg class={props.class} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d={GITHUB_MARK_PATH} />
    </svg>
  );
}

export function SlackMark(props: { class?: string | undefined }) {
  return (
    <svg class={props.class} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d={SLACK_MARK_PATH} />
    </svg>
  );
}

export function DiscordMark(props: { class?: string | undefined }) {
  return (
    <svg class={props.class} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d={DISCORD_MARK_PATH} />
    </svg>
  );
}

export function TelegramMark(props: { class?: string | undefined }) {
  return (
    <svg class={props.class} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d={TELEGRAM_MARK_PATH} />
    </svg>
  );
}

export function WhatsAppMark(props: { class?: string | undefined }) {
  return (
    <svg class={props.class} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d={WHATSAPP_MARK_PATH} />
    </svg>
  );
}

const WECHAT_MARK_PATH =
  "M9.6 6.2c-3.2 0-5.8 2.2-5.8 5 0 1.6.9 3 2.2 3.9l-.6 1.8 2-.9c.7.2 1.4.3 2.2.3.3 0 .6 0 .9-.1-.2-.5-.3-1.1-.3-1.7 0-2.6 2.3-4.7 5.2-4.7.2 0 .5 0 .7.1-.6-2.2-3.3-3.7-6.5-3.7zm-2 3.9a.8.8 0 1 1 0-1.6.8.8 0 0 1 0 1.6zm4 0a.8.8 0 1 1 0-1.6.8.8 0 0 1 0 1.6zm3.9.5c-2.6 0-4.7 1.8-4.7 4s2.1 4 4.7 4c.6 0 1.2-.1 1.7-.3l1.6.8-.5-1.5c1.1-.7 1.8-1.8 1.8-3 0-2.2-2.1-4-4.6-4zm-1.6 3.2a.65.65 0 1 1 0-1.3.65.65 0 0 1 0 1.3zm3.2 0a.65.65 0 1 1 0-1.3.65.65 0 0 1 0 1.3z";

export function WeChatMark(props: { class?: string | undefined }) {
  return (
    <svg class={props.class} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d={WECHAT_MARK_PATH} />
    </svg>
  );
}

const X_MARK_PATH =
  "m21.62 21.5-7.47-10.9 6.97-8.1H18.7l-5.62 6.54L8.6 2.5H2.48L9.68 13l-7.3 8.5H4.8l5.96-6.93 4.76 6.93zM7.8 4.03l10.93 15.94H16.3L5.38 4.03z";

export function XMark(props: { class?: string | undefined }) {
  return (
    <svg class={props.class} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d={X_MARK_PATH} />
    </svg>
  );
}

function BrandTile(props: { background: string; children: JSX.Element }) {
  return (
    <svg class="connector-brand-tile" viewBox="-6 -6 36 36" aria-hidden="true">
      <rect x="-6" y="-6" width="36" height="36" fill={props.background} />
      {props.children}
    </svg>
  );
}

const SLACK_ARM_COLORS = ["#E01E5A", "#36C5F0", "#2EB67D", "#ECB22E"] as const;

export function SlackTile() {
  const parts = SLACK_MARK_PATH.split(/(?=M)/);
  return (
    <BrandTile background="#FFFFFF">
      {parts.map((d, index) => (
        <path d={d} fill={SLACK_ARM_COLORS[Math.floor(index / 2)]} />
      ))}
    </BrandTile>
  );
}

export function XTile() {
  return (
    <BrandTile background="#000000">
      <path d={X_MARK_PATH} fill="#FFFFFF" />
    </BrandTile>
  );
}

export function DiscordTile() {
  return (
    <BrandTile background="#5865F2">
      <path d={DISCORD_MARK_PATH} fill="#FFFFFF" />
    </BrandTile>
  );
}

export function StripeTile() {
  return (
    <BrandTile background="#635BFF">
      <path d={STRIPE_MARK_PATH} fill="#FFFFFF" />
    </BrandTile>
  );
}

export function TelegramTile() {
  return (
    <BrandTile background="#26A5E4">
      <path d={TELEGRAM_MARK_PATH} fill="#FFFFFF" />
    </BrandTile>
  );
}

export function WhatsAppTile() {
  return (
    <BrandTile background="#25D366">
      <path d={WHATSAPP_MARK_PATH} fill="#FFFFFF" />
    </BrandTile>
  );
}

export function WeChatTile() {
  return (
    <BrandTile background="#07C160">
      <path d={WECHAT_MARK_PATH} fill="#FFFFFF" />
    </BrandTile>
  );
}

export function GitHubTile() {
  return (
    <BrandTile background="#181717">
      <path d={GITHUB_MARK_PATH} fill="#FFFFFF" />
    </BrandTile>
  );
}

export function OnePasswordTile() {
  return (
    <BrandTile background="#3B66BC">
      <path d={ONEPASSWORD_MARK_PATH} fill="#FFFFFF" />
    </BrandTile>
  );
}

const BITWARDEN_SHIELD_PATH =
  "M5.11 2.92h13.8c.208 0 .388.076.54.228a.737.737 0 01.227.539v9.2c0 .687-.134 1.367-.401 2.042a7.618 7.618 0 01-.995 1.797 11.097 11.097 0 01-1.413 1.528c-.547.495-1.052.906-1.515 1.234-.464.327-.947.636-1.45.928-.503.291-.86.489-1.072.593-.212.104-.381.184-.51.24a.687.687 0 01-.31.071.688.688 0 01-.312-.072 13.784 13.784 0 01-.51-.24 20.61 20.61 0 01-1.071-.592 19.133 19.133 0 01-1.45-.928 16.457 16.457 0 01-1.515-1.234 11.11 11.11 0 01-1.414-1.528 7.617 7.617 0 01-.994-1.797 5.502 5.502 0 01-.401-2.042v-9.2c0-.208.076-.387.227-.54a.737.737 0 01.54-.227z";
const BITWARDEN_HALF_PATH = "M12.01 5.22v13.62c.95-.502 1.801-1.05 2.552-1.64 1.877-1.47 2.815-2.907 2.815-4.313V5.22Z";

export function BitwardenTile() {
  return (
    <BrandTile background="#175DDC">
      <path d={BITWARDEN_SHIELD_PATH} fill="#FFFFFF" />
      <path d={BITWARDEN_HALF_PATH} fill="#175DDC" />
    </BrandTile>
  );
}

export function ProtonPassTile() {
  return (
    <BrandTile background="#6D4AFF">
      <path d={PROTON_MARK_PATH} fill="#FFFFFF" />
    </BrandTile>
  );
}

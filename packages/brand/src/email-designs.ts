import {
  EMAIL_TEMPLATE_DEFAULT_COLOR,
  type EmailSignatureCard,
  type EmailSignatureLink,
  type EmailTemplateDesign,
  type EmailTemplateStyle,
  isEmailTemplateStyle,
} from "@openbot/contracts/ipc";

export interface EmailDesignPicture {
  src: string;
  width: number;
  height: number;
}

export interface EmailDesignSignatureCard extends Omit<EmailSignatureCard, "logo"> {
  logo: EmailDesignPicture | null;
}

export interface EmailDesignInput {
  design: EmailTemplateDesign;
  color: string;
  subject: string;
  text: string;
  logo: EmailDesignPicture | null;
  picture: EmailDesignPicture | null;
  card?: EmailDesignSignatureCard | null;
  marker?: EmailTemplateStyle;
}

export interface SignatureCardEmailInput {
  subject: string;
  text: string;
  card: EmailDesignSignatureCard;
}

export interface RenderedEmailDesign {
  html: string;
  preheader: string;
}

interface Letter {
  greeting: string | null;
  paragraphs: string[][];
  signature: string[];
}

interface Palette {
  accent: string;
  tint: string;
  line: string;
  deep: string;
}

interface Context {
  letter: Letter;
  palette: Palette;
  logo: EmailDesignPicture | null;
  picture: EmailDesignPicture | null;
  card: EmailDesignSignatureCard | null;
}

interface TextStyle {
  size: number;
  line: number;
  color: string;
}

const FONT_STACK = "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const PREHEADER_FILLER = "&#8199;&#65279;&#847; ".repeat(60);
const PREHEADER_LENGTH = 140;
const WIDTH = 600;
const LOGO_BOX = { width: 160, height: 60 } as const;
const CARD_LOGO_BOX = { width: 280, height: 80 } as const;
const CARD_WIDTH = 520;
const CARD_COLUMN_GAP = 32;
const CARD_RULE = "#d9d6dd";
const GREETING_LENGTH = 60;
const SIGNATURE_DELIMITER = /^--[ \t]*$/u;
const COLOR_PATTERN = /^#[0-9a-f]{6}$/u;
const BODY_TEXT: TextStyle = { size: 16, line: 26, color: "#34303a" };
const MUTED_TEXT = "#6f6a75";
const HEADING_TEXT = "#211e25";
const LINK_PATTERN =
  /https?:\/\/[^\s<>"']*[^\s<>"'.,;:!?)\]]|[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/gu;
const LINK_STYLE = "color:inherit;text-decoration:underline;";
const MARKER_NAME = "openbot-email-design";
const MARKER_PATTERN = new RegExp(`<meta name="${MARKER_NAME}" content="([^"]*)">`, "u");

export function renderEmailDesign(input: EmailDesignInput): RenderedEmailDesign {
  const letter = letterFromText(input.text);
  const card = input.card ?? null;
  const context: Context = {
    letter: card ? { ...letter, signature: [] } : letter,
    palette: palette(input.color),
    logo: input.logo,
    picture: input.picture,
    card,
  };
  const preheader = [letter.greeting, ...letter.paragraphs.flat()]
    .filter((line) => line !== null)
    .join(" ")
    .slice(0, PREHEADER_LENGTH);
  const { background, body } = DESIGNS[input.design](context);
  const marker = input.marker ? JSON.stringify(input.marker) : null;
  return { preheader, html: shell({ title: input.subject, preheader, background, body, marker }) };
}

export function signatureCardText(card: Omit<EmailSignatureCard, "logo" | "color">): string {
  return [card.fullName, card.jobTitle, ...card.lines, ...card.links.map(linkText)]
    .map((line) => line.trim())
    .filter((line) => line !== "")
    .join("\n");
}

export function renderSignatureCard(card: EmailDesignSignatureCard): string {
  const accent = COLOR_PATTERN.test(card.color) ? card.color : EMAIL_TEMPLATE_DEFAULT_COLOR;
  const details = card.lines.filter((line) => line.trim() !== "").map(linkedText);
  const links = card.links.map(
    (link) =>
      `<a href="${escapeHtml(link.url)}" style="color:${accent};font-weight:700;text-decoration:underline;">${escapeHtml(link.label)}</a>`,
  );
  const left = [...details, ...links].join("<br>");
  const person = [
    card.fullName.trim()
      ? `<p style="margin:0;font-family:${FONT_STACK};font-size:15px;line-height:22px;font-weight:700;color:${HEADING_TEXT};">${escapeHtml(card.fullName.trim())}</p>`
      : "",
    card.jobTitle.trim()
      ? `<p style="margin:0;font-family:${FONT_STACK};font-size:13px;line-height:20px;color:${MUTED_TEXT};">${escapeHtml(card.jobTitle.trim())}</p>`
      : "",
  ].join("");
  const logo = card.logo ? `<tr><td style="padding:0 0 14px;">${cardLogoImage(card.logo)}</td></tr>` : "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:${CARD_WIDTH}px;border-top:1px solid ${CARD_RULE};border-collapse:collapse;">
  <tr><td style="padding:16px 0 0;font-size:0;line-height:0;">&nbsp;</td></tr>
  ${logo}
  <tr><td style="padding:0;">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">
      <tr>
        <td valign="top" style="padding:0 ${CARD_COLUMN_GAP}px 0 0;font-family:${FONT_STACK};font-size:13px;line-height:21px;color:${MUTED_TEXT};">${left || "&nbsp;"}</td>
        <td valign="top" align="right" style="padding:0;text-align:right;">${person || "&nbsp;"}</td>
      </tr>
    </table>
  </td></tr>
</table>`;
}

export function renderSignatureCardEmail(input: SignatureCardEmailInput): string {
  const { paragraphs: blocks, greeting } = letterFromText(input.text);
  const text: TextStyle = { size: 14, line: 21, color: "#222222" };
  const body = [greeting ? [greeting] : null, ...blocks]
    .filter((block) => block !== null)
    .map((block) => paragraph(lines(block), text, text.line))
    .join("");
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no, url=no">
<title>${escapeHtml(input.subject)}</title>
</head>
<body style="margin:0;padding:16px;background:#ffffff;">
<div dir="auto" style="font-family:${FONT_STACK};word-break:break-word;overflow-wrap:break-word;">
${body}${renderSignatureCard(input.card)}
</div>
</body>
</html>`;
}

function linkText(link: EmailSignatureLink): string {
  const target = link.url.replace(/^(?:mailto|tel):/iu, "");
  return `${link.label.trim()}: ${target}`;
}

function cardLogoImage(logo: EmailDesignPicture): string {
  const { width, height } = fitted(logo, CARD_LOGO_BOX.width, CARD_LOGO_BOX.height);
  return `<img src="${escapeHtml(logo.src)}" width="${width}" height="${height}" alt="" style="display:block;width:${width}px;max-width:100%;height:auto;border:0;outline:none;text-decoration:none;">`;
}

function cardBlock(card: EmailDesignSignatureCard | null, gap: number): string {
  return card ? `${spacer(gap)}${renderSignatureCard(card)}` : "";
}

export function readEmailDesignMarker(html: string): EmailTemplateStyle | null {
  const content = MARKER_PATTERN.exec(html)?.[1];
  if (content === undefined) return null;
  try {
    const marker = JSON.parse(unescapeHtml(content));
    return isEmailTemplateStyle(marker) ? marker : null;
  } catch {
    return null;
  }
}

export function letterFromText(text: string): Letter {
  const lines = text.replace(/\r\n?/gu, "\n").split("\n");
  const delimiter = lines.findLastIndex((line) => SIGNATURE_DELIMITER.test(line));
  const bodyLines = delimiter === -1 ? lines : lines.slice(0, delimiter);
  const signature = delimiter === -1 ? [] : trimBlankLines(lines.slice(delimiter + 1));
  const blocks = blocksFromLines(bodyLines);
  const [first, ...rest] = blocks;
  if (first && first.length === 1 && isGreeting(first[0] ?? "")) {
    return { greeting: first[0] ?? null, paragraphs: rest, signature };
  }
  return { greeting: null, paragraphs: blocks, signature };
}

function isGreeting(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.length <= GREETING_LENGTH && /[,!]$/u.test(trimmed);
}

function blocksFromLines(lines: readonly string[]): string[][] {
  const blocks: string[][] = [];
  let current: string[] = [];
  for (const line of lines) {
    if (line.trim() === "") {
      if (current.length > 0) blocks.push(current);
      current = [];
    } else {
      current.push(line.trimEnd());
    }
  }
  if (current.length > 0) blocks.push(current);
  return blocks;
}

function trimBlankLines(lines: readonly string[]): string[] {
  const kept = lines.map((line) => line.trimEnd());
  const start = kept.findIndex((line) => line !== "");
  if (start === -1) return [];
  const end = kept.findLastIndex((line) => line !== "");
  return kept.slice(start, end + 1);
}

function palette(color: string): Palette {
  const accent = COLOR_PATTERN.test(color) ? color : EMAIL_TEMPLATE_DEFAULT_COLOR;
  return {
    accent,
    tint: mix(accent, "#ffffff", 0.88),
    line: mix(accent, "#ffffff", 0.7),
    deep: mix(accent, "#000000", 0.78),
  };
}

function mix(color: string, other: string, amount: number): string {
  const channel = (hex: string, index: number) => Number.parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16);
  const parts = [0, 1, 2].map((index) =>
    Math.round(channel(color, index) * (1 - amount) + channel(other, index) * amount)
      .toString(16)
      .padStart(2, "0"),
  );
  return `#${parts.join("")}`;
}

type DesignRenderer = (context: Context) => { background: string; body: string };

const DESIGNS: Record<EmailTemplateDesign, DesignRenderer> = {
  banner: renderBanner,
  card: renderCard,
  letter: renderLetter,
  editorial: renderEditorial,
};

function renderBanner(context: Context): { background: string; body: string } {
  const { palette, picture, logo } = context;
  const top = picture
    ? fullImage(picture, palette.tint)
    : logo
      ? section(palette.tint, "28px 48px", logoImage(logo))
      : `<tr><td style="background:${palette.accent};height:6px;line-height:6px;font-size:6px;">&nbsp;</td></tr>`;
  const logoRow = picture && logo ? `${logoImage(logo)}${spacer(28)}` : "";
  const letter = section(
    "#ffffff",
    "40px 48px 44px",
    logoRow + letterHtml(context, BODY_TEXT, { size: 21, line: 28, color: HEADING_TEXT }),
  );
  return { background: "#ffffff", body: top + letter };
}

function renderCard(context: Context): { background: string; body: string } {
  const { palette, picture, logo } = context;
  const header =
    logo || picture
      ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td valign="middle" style="padding:0;">${logo ? logoImage(logo) : "&nbsp;"}</td>
          ${picture ? `<td valign="middle" class="k-art" align="right" width="210" style="width:210px;padding:0;">${boxedImage(picture, 210, 140)}</td>` : ""}
        </tr>
      </table>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:16px 0 24px;">
        <tr><td style="border-top:1px solid ${palette.line};font-size:0;line-height:0;">&nbsp;</td></tr>
      </table>`
      : "";
  const card = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff;border:1px solid ${palette.line};border-radius:12px;border-collapse:separate;">
  <tr>
    <td class="k-card" style="padding:28px 36px 38px;">
      ${header}
      ${letterHtml(context, { size: 16, line: 26, color: "#38333c" }, { size: 22, line: 29, color: HEADING_TEXT })}
    </td>
  </tr>
</table>`;
  return { background: palette.tint, body: section(palette.tint, "24px", card, "k-frame") };
}

function renderLetter(context: Context): { background: string; body: string } {
  const { palette, picture, logo, letter, card } = context;
  const head = logo ? `${logoImage(logo)}${spacer(24)}` : "";
  const body = section(
    "#ffffff",
    "38px 48px 46px",
    head +
      greetingParagraph(letter.greeting, BODY_TEXT) +
      paragraphs(letter.paragraphs, BODY_TEXT, 0) +
      cardBlock(card, BODY_TEXT.line),
  );
  const hasSignature = letter.signature.length > 0;
  if (!hasSignature && !picture) return { background: "#ffffff", body };
  const [name = "", ...details] = letter.signature;
  const signature = hasSignature
    ? `<p style="margin:0 0 7px;font-size:23px;line-height:29px;font-weight:600;color:#ffffff;">${escapeHtml(name)}</p>${
        details.length > 0
          ? `<p style="margin:0;font-size:13px;line-height:19px;color:${mix(palette.accent, "#ffffff", 0.6)};">${lines(details)}</p>`
          : ""
      }`
    : "&nbsp;";
  const band = `<tr>
  <td style="background:${palette.deep};padding:0;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td valign="top" style="padding:32px 12px 28px 48px;font-family:${FONT_STACK};">${signature}</td>
        ${picture ? `<td valign="bottom" class="k-art" align="right" width="300" style="width:300px;padding:0;">${boxedImage(picture, 300, 170)}</td>` : ""}
      </tr>
    </table>
  </td>
</tr>`;
  return { background: "#ffffff", body: body + band };
}

function renderEditorial(context: Context): { background: string; body: string } {
  const { palette, picture, logo, letter } = context;
  const [headline = [], ...rest] = letter.paragraphs;
  const greeting = letter.greeting
    ? `<p style="margin:${logo ? 30 : 0}px 0 8px;font-family:${FONT_STACK};font-size:15px;line-height:20px;color:${MUTED_TEXT};">${escapeHtml(letter.greeting)}</p>`
    : logo
      ? spacer(24)
      : "";
  const hero = `<tr>
  <td class="k-pad" style="background:${palette.tint};padding:28px 16px 28px 40px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td valign="top" style="padding:0 12px 0 0;">
          ${logo ? logoImage(logo) : ""}
          ${greeting}
          <h1 class="k-hero" style="margin:0;font-family:${FONT_STACK};font-size:25px;line-height:31px;font-weight:600;color:${HEADING_TEXT};">${lines(headline)}</h1>
        </td>
        ${picture ? `<td valign="bottom" class="k-art" align="right" width="240" style="width:240px;padding:0;">${boxedImage(picture, 240, 180)}</td>` : ""}
      </tr>
    </table>
  </td>
</tr>`;
  const text: TextStyle = { size: 15, line: 24, color: "#39333e" };
  const after =
    paragraphs(rest, text, 0) + signatureBlock(letter.signature, text, palette) + cardBlock(context.card, text.line);
  return { background: "#ffffff", body: hero + (after ? section("#ffffff", "30px 40px 34px", after) : "") };
}

function letterHtml(context: Context, text: TextStyle, heading: TextStyle): string {
  const { letter, palette, card } = context;
  const greeting = letter.greeting
    ? `<h1 style="margin:0 0 24px;font-family:${FONT_STACK};font-size:${heading.size}px;line-height:${heading.line}px;font-weight:600;color:${heading.color};">${escapeHtml(letter.greeting)}</h1>`
    : "";
  const hasSignature = letter.signature.length > 0;
  return (
    greeting +
    paragraphs(letter.paragraphs, text, hasSignature ? text.line : 0) +
    signatureBlock(letter.signature, text, palette) +
    cardBlock(card, text.line)
  );
}

function greetingParagraph(greeting: string | null, text: TextStyle): string {
  return greeting ? paragraph(escapeHtml(greeting), text) : "";
}

function signatureBlock(signature: readonly string[], text: TextStyle, palette: Palette): string {
  if (signature.length === 0) return "";
  const [name = "", ...details] = signature;
  const rule = `<div style="width:32px;height:2px;line-height:2px;font-size:2px;background:${palette.accent};margin:0 0 14px;">&nbsp;</div>`;
  const nameLine = `<p style="margin:0;font-family:${FONT_STACK};font-size:${text.size}px;line-height:${text.line}px;font-weight:600;color:${HEADING_TEXT};">${escapeHtml(name)}</p>`;
  const detailLines =
    details.length > 0
      ? `<p style="margin:0;font-family:${FONT_STACK};font-size:13px;line-height:20px;color:${MUTED_TEXT};">${lines(details)}</p>`
      : "";
  return rule + nameLine + detailLines;
}

function paragraphs(blocks: readonly string[][], text: TextStyle, lastGap: number): string {
  return blocks
    .map((block, index) => paragraph(lines(block), text, index === blocks.length - 1 ? lastGap : text.line))
    .join("");
}

function paragraph(html: string, text: TextStyle, gap = text.line): string {
  return `<p style="margin:0 0 ${gap}px;font-family:${FONT_STACK};font-size:${text.size}px;line-height:${text.line}px;color:${text.color};">${html}</p>`;
}

function lines(block: readonly string[]): string {
  return block.map(linkedText).join("<br>");
}

function linkedText(value: string): string {
  let html = "";
  let from = 0;
  for (const match of value.matchAll(LINK_PATTERN)) {
    const [found] = match;
    html += escapeHtml(value.slice(from, match.index));
    const href = found.includes("://") ? found : `mailto:${found}`;
    html += `<a href="${escapeHtml(href)}" style="${LINK_STYLE}">${escapeHtml(found)}</a>`;
    from = match.index + found.length;
  }
  return html + escapeHtml(value.slice(from));
}

function spacer(height: number): string {
  return `<div style="height:${height}px;line-height:${height}px;font-size:${height}px;">&nbsp;</div>`;
}

function section(background: string, padding: string, html: string, className = "k-pad"): string {
  return `<tr><td class="${className}" style="background:${background};padding:${padding};">${html}</td></tr>`;
}

function fitted(picture: EmailDesignPicture, boxWidth: number, boxHeight: number): { width: number; height: number } {
  const scale = Math.min(boxWidth / picture.width, boxHeight / picture.height, 1);
  return {
    width: Math.max(1, Math.round(picture.width * scale)),
    height: Math.max(1, Math.round(picture.height * scale)),
  };
}

function logoImage(logo: EmailDesignPicture): string {
  const { width, height } = fitted(logo, LOGO_BOX.width, LOGO_BOX.height);
  return `<img class="k-logo" src="${escapeHtml(logo.src)}" width="${width}" height="${height}" alt="" style="display:block;width:${width}px;max-width:100%;height:auto;border:0;outline:none;text-decoration:none;">`;
}

function boxedImage(picture: EmailDesignPicture, boxWidth: number, boxHeight: number): string {
  const { width, height } = fitted(picture, boxWidth, boxHeight);
  return image(picture.src, width, height, "margin-left:auto;");
}

function fullImage(picture: EmailDesignPicture, background: string): string {
  const width = WIDTH;
  const height = Math.max(1, Math.round((picture.height * WIDTH) / picture.width));
  return `<tr><td style="background:${background};padding:0;font-size:0;line-height:0;">${image(picture.src, width, height)}</td></tr>`;
}

function image(src: string, width: number, height: number, extraStyle = ""): string {
  return `<img src="${escapeHtml(src)}" width="${width}" height="${height}" alt="" style="display:block;${extraStyle}width:100%;max-width:${width}px;height:auto;border:0;outline:none;text-decoration:none;">`;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function unescapeHtml(value: string): string {
  return value
    .replaceAll("&#39;", "'")
    .replaceAll("&quot;", '"')
    .replaceAll("&gt;", ">")
    .replaceAll("&lt;", "<")
    .replaceAll("&amp;", "&");
}

interface ShellInput {
  title: string;
  preheader: string;
  background: string;
  body: string;
  marker: string | null;
}

function shell(input: ShellInput): string {
  return `<!doctype html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no, url=no">
${input.marker === null ? "" : `<meta name="${MARKER_NAME}" content="${escapeHtml(input.marker)}">\n`}<title>${escapeHtml(input.title)}</title>
<!--[if mso]>
<noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript>
<style>body, table, td, p, h1 { font-family: Arial, sans-serif !important; }</style>
<![endif]-->
<style>
  :root { color-scheme: light only; supported-color-schemes: light only; }
  @media (max-width: 620px) {
    .k-pad { padding-left: 24px !important; padding-right: 24px !important; }
    .k-frame { padding: 12px !important; }
    .k-card { padding-left: 22px !important; padding-right: 22px !important; }
    .k-hero { font-size: 21px !important; line-height: 27px !important; }
    .k-art { width: 42% !important; }
    .k-logo { max-width: 120px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;width:100%;background:${input.background};-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;">${escapeHtml(input.preheader)}${PREHEADER_FILLER}</div>
<div role="article" aria-roledescription="email" aria-label="${escapeHtml(input.title)}" dir="auto">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${input.background};">
  <tr>
    <td align="center" style="padding:0;">
      <!--[if mso]><table role="presentation" width="${WIDTH}" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:${WIDTH}px;margin:0 auto;word-break:break-word;overflow-wrap:break-word;">
${input.body}
      </table>
      <!--[if mso]></td></tr></table><![endif]-->
    </td>
  </tr>
</table>
</div>
</body>
</html>`;
}

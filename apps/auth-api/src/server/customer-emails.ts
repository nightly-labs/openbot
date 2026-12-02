import { escapeHtml, type RenderedEmail } from "./email-templates";

export const CUSTOMER_EMAIL_MESSAGES = ["welcome", "company", "feedback", "upgraded"] as const;
export const CUSTOMER_EMAIL_DIRECTIONS = ["banner", "card", "letter", "editorial"] as const;
export const CUSTOMER_EMAIL_LOCALES = ["en", "pl"] as const;

export type CustomerEmailMessage = (typeof CUSTOMER_EMAIL_MESSAGES)[number];
export type CustomerEmailDirection = (typeof CUSTOMER_EMAIL_DIRECTIONS)[number];
export type CustomerEmailLocale = (typeof CUSTOMER_EMAIL_LOCALES)[number];

export interface CustomerEmailInput {
  message: CustomerEmailMessage;
  direction: CustomerEmailDirection;
  locale: CustomerEmailLocale;
}

export interface CustomerEmailOptions {
  assetBaseUrl?: string;
}

export interface CustomerRenderedEmail extends RenderedEmail {
  from: string;
}

interface CustomerCopy {
  subject: string;
  from: string;
  greeting: string;
  paragraphs: string[][];
}

interface LocaleCopy {
  signoff: string;
  team: string;
  messages: Record<CustomerEmailMessage, CustomerCopy>;
}

const CUSTOMERS = "OpenBot <sender@example.com>";
const LICENSES = "OpenBot <licenses@openbot.run>";
const DEFAULT_ASSET_BASE_URL = "https://openbot.run/email";
const FONT_STACK = "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const PREHEADER_FILLER = "&#8199;&#65279;&#847; ".repeat(60);
const WIDTH = 600;

const LOREM_MESSAGES: Record<CustomerEmailMessage, CustomerCopy> = {
  welcome: {
    subject: "Lorem ipsum dolor sit amet?",
    from: CUSTOMERS,
    greeting: "Lorem,",
    paragraphs: [
      ["Lorem ipsum dolor sit amet!"],
      ["Consectetur adipiscing elit, sed do eiusmod tempor?", "Incididunt ut labore et dolore magna aliqua?"],
      ["Ut enim ad minim veniam, quis nostrud exercitation."],
    ],
  },
  company: {
    subject: "Lorem ipsum dolor sit amet",
    from: LICENSES,
    greeting: "Lorem,",
    paragraphs: [
      ["Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore."],
      [
        "Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor.",
      ],
    ],
  },
  feedback: {
    subject: "Lorem ipsum dolor sit amet consectetur?",
    from: CUSTOMERS,
    greeting: "Lorem,",
    paragraphs: [
      ["Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore."],
      [
        "Ut enim ad minim veniam, quis nostrud exercitation? Ullamco laboris nisi ut aliquip ex ea commodo consequat, duis aute irure dolor in reprehenderit. Excepteur sint occaecat.",
      ],
    ],
  },
  upgraded: {
    subject: "Lorem ipsum dolor sit amet",
    from: CUSTOMERS,
    greeting: "Lorem,",
    paragraphs: [
      [
        "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore.",
      ],
      ["Ut enim ad minim veniam, quis nostrud exercitation ullamco."],
    ],
  },
};

const COPY: Record<CustomerEmailLocale, LocaleCopy> = {
  en: { signoff: "Lorem ipsum,", team: "Dolor sit", messages: LOREM_MESSAGES },
  pl: { signoff: "Lorem ipsum,", team: "Dolor sit", messages: LOREM_MESSAGES },
};

const ART = {
  letter: { file: "art-letter.png", ratio: 460 / 560 },
  company: { file: "art-company.png", ratio: 393 / 600 },
  feedback: { file: "art-feedback.png", ratio: 333 / 560 },
  servers: { file: "art-servers.png", ratio: 415 / 560 },
} as const;

type ArtName = keyof typeof ART;

const CARD_ART: Record<CustomerEmailMessage, ArtName> = {
  welcome: "letter",
  company: "company",
  feedback: "feedback",
  upgraded: "servers",
};

const CARD_BACKGROUND: Record<CustomerEmailMessage, string> = {
  welcome: "#f3eaf6",
  company: "#edf3eb",
  feedback: "#edf1f8",
  upgraded: "#f8efe2",
};

interface TextStyle {
  size: number;
  line: number;
  color: string;
}

interface GreetingStyle {
  size: number;
  line: number;
  color: string;
  gap: number;
}

interface Context {
  copy: CustomerCopy;
  locale: LocaleCopy;
  message: CustomerEmailMessage;
  assets: string;
}

export function renderCustomerEmail(
  input: CustomerEmailInput,
  options: CustomerEmailOptions = {},
): CustomerRenderedEmail {
  const locale = COPY[input.locale];
  const copy = locale.messages[input.message];
  const context: Context = {
    copy,
    locale,
    message: input.message,
    assets: (options.assetBaseUrl ?? DEFAULT_ASSET_BASE_URL).replace(/\/$/, ""),
  };
  const preheader = copy.paragraphs.map((lines) => lines.join(" ")).join(" ");
  const { background, body } = DIRECTIONS[input.direction](context);
  return {
    subject: copy.subject,
    from: copy.from,
    preheader,
    text: plainText(copy, locale),
    html: shell({ title: copy.subject, preheader, lang: input.locale, background, body }),
  };
}

export function customerEmailFileName(input: CustomerEmailInput): string {
  return `${input.direction}/${input.message}.${input.locale}.html`;
}

type DirectionRenderer = (context: Context) => { background: string; body: string };

const DIRECTIONS: Record<CustomerEmailDirection, DirectionRenderer> = {
  banner: renderBannerDirection,
  card: renderCardDirection,
  letter: renderLetterDirection,
  editorial: renderEditorialDirection,
};

const BANNER_TEXT: TextStyle = { size: 16, line: 26, color: "#34303a" };
const BANNER_GREETING: GreetingStyle = { size: 21, line: 28, color: "#211e25", gap: 24 };

function renderBannerDirection(context: Context): { background: string; body: string } {
  switch (context.message) {
    case "welcome":
      return {
        background: "#fffefd",
        body: [
          fullImage(context, "banner-felt-world.jpg", 164, "OpenBot", "#08060a"),
          section(
            "#fffefd",
            "41px 48px 46px",
            letterText(context, { size: 16, line: 26, color: "#28262c" }, { plainGreeting: true }),
          ),
        ].join(""),
      };
    case "company":
      return {
        background: "#ffffff",
        body: [
          fullImage(context, "banner-space-letter.jpg", 180, "OpenBot", "#08060a"),
          section("#ffffff", "39px 48px 42px", letterText(context, BANNER_TEXT, { greeting: BANNER_GREETING })),
        ].join(""),
      };
    case "feedback":
      return {
        background: "#ffffff",
        body: [
          logoAndArt(context, {
            background: "#f0e7f5",
            padding: "8px 25px 8px 38px",
            logo: "dark",
            art: "letter",
            artWidth: 280,
            artHeight: 190,
          }),
          `<tr><td style="background:#caa1de;height:3px;line-height:3px;font-size:3px;">&nbsp;</td></tr>`,
          section("#ffffff", "39px 48px 42px", letterText(context, BANNER_TEXT, { greeting: BANNER_GREETING })),
        ].join(""),
      };
    case "upgraded":
      return {
        background: "#fffcf8",
        body: [
          fullImage(context, "banner-paper-world.jpg", 180, "OpenBot", "#f5e4d4"),
          section("#fffcf8", "39px 48px 42px", letterText(context, BANNER_TEXT, { greeting: BANNER_GREETING })),
        ].join(""),
      };
  }
}

function renderCardDirection(context: Context): { background: string; body: string } {
  const background = CARD_BACKGROUND[context.message];
  const card = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff;border:1px solid #e8dee9;border-radius:12px;border-collapse:separate;">
  <tr>
    <td class="k-card" style="padding:24px 36px 38px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td valign="middle" style="padding:0;">${logo(context, "dark")}</td>
          <td valign="middle" class="k-art" align="right" width="210" style="width:210px;padding:0;">${art(context, CARD_ART[context.message], 210, 140)}</td>
        </tr>
      </table>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:16px 0 24px;">
        <tr><td style="border-top:1px solid #ece6ed;font-size:0;line-height:0;">&nbsp;</td></tr>
      </table>
      ${letterText(context, { size: 16, line: 26, color: "#38333c" }, { greeting: { size: 22, line: 29, color: "#201b25", gap: 24 } })}
    </td>
  </tr>
</table>`;
  return { background, body: section(background, "24px", card, "k-frame") };
}

const LETTER_TEXT: TextStyle = { size: 15, line: 23, color: "#39333e" };
const LETTER_GREETING: GreetingStyle = { size: 17, line: 26, color: "#28232d", gap: 20 };

function renderLetterDirection(context: Context): { background: string; body: string } {
  switch (context.message) {
    case "welcome":
    case "company": {
      const letter = section(
        "#ffffff",
        "38px 48px 46px",
        `${logo(context, "dark", 130)}<div style="height:24px;line-height:24px;font-size:24px;">&nbsp;</div>${letterText(
          context,
          { size: 16, line: 26, color: "#25242a" },
          { plainGreeting: true },
        )}`,
      );
      return { background: "#ffffff", body: letter };
    }
    case "feedback":
      return {
        background: "#ffffff",
        body: [
          section("#ffffff", "14px 39px 19px", logo(context, "dark")),
          section("#ffffff", "12px 43px 34px", letterText(context, LETTER_TEXT, { greeting: LETTER_GREETING })),
          fullImage(context, "banner-feedback-night.jpg", 176, "", "#ede8f1"),
        ].join(""),
      };
    case "upgraded":
      return {
        background: "#ffffff",
        body: [
          logoAndArt(context, {
            background: "#211a25",
            padding: "0 15px 0 36px",
            logo: "light",
            art: "servers",
            artWidth: 275,
            artHeight: 153,
            logoAlign: "top",
            logoPadding: "28px 0 0",
          }),
          section("#ffffff", "30px 43px 34px", letterText(context, LETTER_TEXT, { greeting: LETTER_GREETING })),
        ].join(""),
      };
  }
}

const EDITORIAL_TEXT: TextStyle = { size: 15, line: 23, color: "#403947" };
const EDITORIAL_GREETING: GreetingStyle = { size: 17, line: 22, color: "#302838", gap: 18 };

function renderEditorialDirection(context: Context): { background: string; body: string } {
  switch (context.message) {
    case "welcome":
      return { background: "#ffffff", body: editorialWelcome(context) };
    case "company":
      return { background: "#fcfaf7", body: editorialLetter(context) };
    case "feedback":
      return { background: "#201925", body: editorialNote(context) };
    case "upgraded":
      return { background: "#f8f3eb", body: editorialUpdate(context) };
  }
}

function editorialWelcome(context: Context): string {
  const [headline = [], ...rest] = context.copy.paragraphs;
  const hero = `<tr>
  <td style="background:#eee5f1;padding:25px 10px 7px 37px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td valign="top" style="padding:0 12px 0 0;">
          ${logo(context, "dark")}
          <p style="margin:34px 0 8px;font-family:${FONT_STACK};font-size:15px;line-height:20px;color:#6c5871;">${escapeHtml(context.copy.greeting)}</p>
          <h1 class="k-hero" style="margin:0;font-family:${FONT_STACK};font-size:25px;line-height:31px;font-weight:600;color:#241e29;">${lines(headline)}</h1>
        </td>
        <td valign="bottom" class="k-art" align="right" width="263" style="width:263px;padding:0;">${art(context, "letter", 263, 190)}</td>
      </tr>
    </table>
  </td>
</tr>`;
  const body = section(
    "#ffffff",
    "30px 40px 34px",
    paragraphs(rest, { size: 15, line: 24, color: "#39333e" }) +
      signoff(context, { size: 15, line: 24, color: "#39333e" }),
  );
  return hero + body;
}

function editorialLetter(context: Context): string {
  const header = section(
    "#fcfaf7",
    "25px 40px 0",
    `${logo(context, "dark")}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:19px;"><tr><td style="border-top:1px solid #e6dbe6;font-size:0;line-height:0;">&nbsp;</td></tr></table>`,
  );
  const letter = section(
    "#fcfaf7",
    "20px 42px 0",
    letterText(
      context,
      { size: 15, line: 23, color: "#39323d" },
      { greeting: { size: 17, line: 22, color: "#2a242c", gap: 20 } },
    ),
  );
  const footer = `<tr>
  <td style="background:#fcfaf7;padding:0 40px 0 42px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td valign="middle" style="padding:0;"><div style="width:132px;height:2px;line-height:2px;font-size:2px;background:#c8aed4;">&nbsp;</div></td>
        <td valign="bottom" class="k-art" align="right" width="260" style="width:260px;padding:0;">${art(context, "company", 260, 160)}</td>
      </tr>
    </table>
  </td>
</tr>`;
  return header + letter + footer;
}

function editorialNote(context: Context): string {
  const note = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#faf7f1;border-radius:14px;border-collapse:separate;">
  <tr>
    <td class="k-card" style="padding:25px 30px 28px;">${letterText(context, EDITORIAL_TEXT, { greeting: EDITORIAL_GREETING })}</td>
  </tr>
</table>`;
  const header = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
  <tr>
    <td valign="middle" style="padding:0 0 0 4px;">${logo(context, "light")}</td>
    <td valign="bottom" class="k-art" align="right" width="220" style="width:220px;padding:0 10px 0 0;">${art(context, "feedback", 220, 142)}</td>
  </tr>
</table>`;
  return section("#201925", "24px 38px 30px", header + note, "k-frame");
}

function editorialUpdate(context: Context): string {
  const header = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
  <tr>
    <td valign="top" style="padding:8px 0 0;">
      ${logo(context, "dark")}
      <p style="margin:60px 0 0;font-family:${FONT_STACK};font-size:${EDITORIAL_GREETING.size}px;line-height:${EDITORIAL_GREETING.line}px;font-weight:600;color:${EDITORIAL_GREETING.color};">${escapeHtml(context.copy.greeting)}</p>
    </td>
    <td valign="top" class="k-art" align="right" width="196" style="width:196px;padding:0;">${art(context, "servers", 196, 150)}</td>
  </tr>
</table>
<div style="height:14px;line-height:14px;font-size:14px;">&nbsp;</div>`;
  return section(
    "#f8f3eb",
    "23px 40px 32px",
    header + paragraphs(context.copy.paragraphs, EDITORIAL_TEXT) + signoff(context, EDITORIAL_TEXT),
  );
}

interface LogoAndArtInput {
  background: string;
  padding: string;
  logo: "dark" | "light";
  art: ArtName;
  artWidth: number;
  artHeight: number;
  logoAlign?: "top" | "middle";
  logoPadding?: string;
}

function logoAndArt(context: Context, input: LogoAndArtInput): string {
  return `<tr>
  <td style="background:${input.background};padding:${input.padding};">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td valign="${input.logoAlign ?? "middle"}" style="padding:${input.logoPadding ?? "0"};">${logo(context, input.logo)}</td>
        <td valign="middle" class="k-art" align="right" width="${input.artWidth}" style="width:${input.artWidth}px;padding:0;">${art(context, input.art, input.artWidth, input.artHeight)}</td>
      </tr>
    </table>
  </td>
</tr>`;
}

function letterText(
  context: Context,
  text: TextStyle,
  options: { greeting?: GreetingStyle; plainGreeting?: boolean },
): string {
  const greeting = options.greeting
    ? `<h1 style="margin:0 0 ${options.greeting.gap}px;font-family:${FONT_STACK};font-size:${options.greeting.size}px;line-height:${options.greeting.line}px;font-weight:600;color:${options.greeting.color};">${escapeHtml(context.copy.greeting)}</h1>`
    : paragraphs([[context.copy.greeting]], text);
  return greeting + paragraphs(context.copy.paragraphs, text) + signoff(context, text);
}

function paragraphs(blocks: string[][], text: TextStyle): string {
  return blocks.map((block) => paragraph(lines(block), text)).join("");
}

function signoff(context: Context, text: TextStyle): string {
  return paragraph(`${escapeHtml(context.locale.signoff)}<br>${escapeHtml(context.locale.team)}`, text, 0);
}

function paragraph(html: string, text: TextStyle, gap = text.line): string {
  return `<p style="margin:0 0 ${gap}px;font-family:${FONT_STACK};font-size:${text.size}px;line-height:${text.line}px;color:${text.color};">${html}</p>`;
}

function lines(block: string[]): string {
  return block.map(escapeHtml).join("<br>");
}

function section(background: string, padding: string, html: string, className = "k-pad"): string {
  return `<tr><td class="${className}" style="background:${background};padding:${padding};">${html}</td></tr>`;
}

function fullImage(context: Context, file: string, height: number, alt: string, background: string): string {
  return `<tr><td style="background:${background};padding:0;font-size:0;line-height:0;">${image(context, file, WIDTH, height, alt)}</td></tr>`;
}

function logo(context: Context, tone: "dark" | "light", width = 142): string {
  const height = Math.round((width * 66) / 284);
  return `<img class="k-logo" src="${context.assets}/logo-felt-${tone}.png" width="${width}" height="${height}" alt="OpenBot" style="display:block;width:${width}px;height:auto;border:0;outline:none;text-decoration:none;">`;
}

function art(context: Context, name: ArtName, boxWidth: number, boxHeight: number): string {
  const { file, ratio } = ART[name];
  const width = Math.min(boxWidth, Math.round(boxHeight / ratio));
  return image(context, file, width, Math.round(width * ratio), "", "margin-left:auto;");
}

function image(context: Context, file: string, width: number, height: number, alt: string, extraStyle = ""): string {
  return `<img src="${context.assets}/${file}" width="${width}" height="${height}" alt="${escapeHtml(alt)}" style="display:block;${extraStyle}width:100%;max-width:${width}px;height:auto;border:0;outline:none;text-decoration:none;">`;
}

function plainText(copy: CustomerCopy, locale: LocaleCopy): string {
  return [copy.greeting, "", ...copy.paragraphs.flatMap((block) => [...block, ""]), locale.signoff, locale.team].join(
    "\n",
  );
}

interface ShellInput {
  title: string;
  preheader: string;
  lang: CustomerEmailLocale;
  background: string;
  body: string;
}

function shell(input: ShellInput): string {
  return `<!doctype html>
<html lang="${input.lang}" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no, url=no">
<title>${escapeHtml(input.title)}</title>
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
    .k-logo { width: 120px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;width:100%;background:${input.background};-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;">${escapeHtml(input.preheader)}${PREHEADER_FILLER}</div>
<div role="article" aria-roledescription="email" aria-label="${escapeHtml(input.title)}" lang="${input.lang}">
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

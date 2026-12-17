import { signatureCardText } from "@openbot/brand/email-designs";
import {
  canSendFromEmailAddress,
  EMAIL_PICTURE_ERROR,
  EMAIL_TEMPLATE_LIMITS,
  type EmailAccount,
  type EmailAccountResult,
  type EmailApplyResult,
  type EmailAttachment,
  type EmailChange,
  type EmailDetectResult,
  type EmailDomainRule,
  type EmailDraftResult,
  type EmailErrorCode,
  type EmailFolder,
  type EmailFolderRole,
  type EmailInlinePart,
  type EmailInlinePicture,
  type EmailMessage,
  type EmailMessageRef,
  type EmailOrder,
  type EmailPerson,
  type EmailPictureType,
  type EmailRewrite,
  type EmailRule,
  type EmailServer,
  type EmailSignature,
  type EmailSignatureCard,
  type EmailSignatureCardEntry,
  type EmailSignatureDefault,
  type EmailSuggestedReply,
  type EmailSyncStatus,
  type EmailTag,
  type EmailTemplate,
  type EmailThreadSummary,
  type OpenBotDesktopApi,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import demoCardLogoUrl from "../assets/openbot-logo-production.png?inline";
import { buildPdf } from "./mock-pdf";

export interface MockEmailMessage extends EmailMessage {
  accountId: string;
  threadId: string;
  tagIds: string[];
}

type MockEmailFolder = Omit<EmailFolder, "unread" | "total" | "icon"> & { icon?: string | null };

export interface MockEmailSeed {
  enabled?: boolean;
  accounts?: EmailAccount[];
  defaultAccountId?: string;
  folders?: MockEmailFolder[];
  tags?: EmailTag[];
  rules?: EmailRule[];
  domainRules?: EmailDomainRule[];
  messages?: MockEmailMessage[];
  templates?: EmailTemplate[];
  signatures?: EmailSignature[];
  cards?: EmailSignatureCardEntry[];
  pictures?: MockEmailPicture[];
  defaults?: EmailSignatureDefault[];
  sync?: EmailSyncStatus[];
}

const PAGE_SIZE = 25;
const PREVIEW_LENGTH = 140;
const ACCOUNT_HUES = [155, 240, 25, 300, 75, 200];

const NORTHWIND = "northwind";

const ME: EmailPerson = { name: "Anna Kowalska", address: "hello@northwind.studio" };
const ME_JOBS: EmailPerson = { name: "Anna Kowalska", address: "jobs@northwind.studio" };
const MAREK: EmailPerson = { name: "Marek", address: "hello@northwind.studio" };
const MAYA: EmailPerson = { name: "Maya Chen", address: "maya@lumen.design" };
const OLA: EmailPerson = { name: "Ola Nowak", address: "ola@northwind.studio" };

function privateEmailServer(port: number): EmailServer {
  return { host: "mail.privateemail.com", port, security: "tls" };
}

function demoAccounts(): EmailAccount[] {
  return [
    {
      id: NORTHWIND,
      address: ME.address,
      name: "Northwind Studio",
      hue: 155,
      username: ME.address,
      imap: privateEmailServer(993),
      smtp: privateEmailServer(465),
      providerId: "privateemail",
      savesSent: true,
      aliases: ["anna@northwind.studio", "press@northwind.studio"],
      catchAll: true,
      state: "ok",
      errorCode: null,
    },
  ];
}

function folder(
  accountId: string,
  path: string,
  role: EmailFolderRole | null,
  parentPath: string | null = null,
  selectable = true,
): MockEmailFolder {
  const name = parentPath === null ? path : path.slice(parentPath.length + 1);
  return { accountId, path, name: path === "INBOX" ? "Inbox" : name, parentPath, role, selectable };
}

function demoFolders(): MockEmailFolder[] {
  return [
    folder(NORTHWIND, "INBOX", "inbox"),
    folder(NORTHWIND, "Drafts", "drafts"),
    folder(NORTHWIND, "Sent", "sent"),
    folder(NORTHWIND, "Archive", "archive"),
    folder(NORTHWIND, "Trash", "trash"),
    folder(NORTHWIND, "Clients", null),
    folder(NORTHWIND, "Clients/Lumen", null, "Clients"),
    { ...folder(NORTHWIND, "Travel", null), icon: "✈️" },
    { ...folder(NORTHWIND, "Invoices", null), icon: "🧾" },
  ];
}

function demoTags(): EmailTag[] {
  return [
    { id: "urgent", name: "Urgent", hue: 25 },
    { id: "follow-up", name: "Follow up", hue: 240 },
    { id: "waiting", name: "Waiting", hue: 95 },
  ];
}

function demoRules(): EmailRule[] {
  return [
    { accountId: NORTHWIND, address: "booking@flytap.com", folderPath: "Travel" },
    { accountId: NORTHWIND, address: "billing@figma.com", folderPath: "Invoices" },
    { accountId: NORTHWIND, address: "aws-billing@amazon.com", folderPath: "Invoices" },
  ];
}

function demoDomainRules(): EmailDomainRule[] {
  return [
    { accountId: NORTHWIND, domain: "lumen.design", folderPath: "Clients/Lumen" },
    { accountId: NORTHWIND, domain: "stripe.com", folderPath: "Invoices" },
  ];
}

interface DemoThread {
  id: string;
  accountId: string;
  folderPath: string;
  sentPath: string;
  own?: EmailPerson;
  subject: string;
  tagIds?: string[];
  unread?: boolean;
  starred?: boolean;
  attachments?: EmailAttachment[];
  html?: string;
  inline?: EmailInlinePart[];
  cc?: EmailPerson[];
  messages: [EmailPerson, number, string][];
}

const DEMO_INLINE_PICTURE: EmailInlinePicture = {
  type: "image/png",
  data: "iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAIAAADYYG7QAAAAOklEQVR42u3OQQ0AAAgEoEtiMJMY3xbOBxsBSE2/EiEhISEhISEhISEhISEhISEhISEhISEhISGhOws36XB5LN9HRwAAAABJRU5ErkJggg==",
};

const DEMO_NEWSLETTER_HTML = [
  '<table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f1ea;font-family:Georgia,serif">',
  '<tr><td align="center" style="padding:24px">',
  '<table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px">',
  '<tr><td style="padding:24px 32px"><img src="cid:fieldnotes-logo@fieldnotes.io" width="48" height="48" alt="Fieldnotes"></td></tr>',
  '<tr><td style="padding:0 32px"><h1 style="margin:0 0 12px;font-size:24px;color:#1e2a22">Small studios, big ideas</h1>',
  '<p style="margin:0 0 12px;font-size:16px;line-height:1.5;color:#33413a">This week we visited three studios that ship with teams of five or fewer. ',
  '<a href="https://fieldnotes.io/weekly/42" style="color:#1e785a">Read the full issue</a>.</p>',
  '<img src="https://images.fieldnotes.io/weekly/42/cover.jpg" width="496" alt="Studio desk" style="display:block;width:100%;border-radius:6px">',
  '<p style="margin:16px 0 24px;font-size:14px;color:#5c6b63">Reply to <a href="mailto:editor@fieldnotes.io">editor@fieldnotes.io</a> with your story.</p>',
  "</td></tr></table></td></tr></table>",
].join("");

function pdf(name: string, size: number): EmailAttachment {
  return { name, size, type: "application/pdf", part: "2" };
}

const DEMO_THREADS: DemoThread[] = [
  {
    id: "maya-homepage",
    accountId: NORTHWIND,
    folderPath: "INBOX",
    sentPath: "Sent",
    subject: "Re: Homepage redesign — round 2 feedback",
    tagIds: ["urgent", "follow-up"],
    unread: true,
    starred: true,
    attachments: [pdf("homepage-v2-notes.pdf", 482_113)],
    cc: [{ name: "Tom Reyes", address: "tom@lumen.design" }, ME],
    messages: [
      [
        MAYA,
        170,
        "Hi Anna,\n\nWe are ready to start the homepage redesign. The brief and the brand files are in the shared folder.\n\nMaya",
      ],
      [ME, 168, "Thanks, Maya. We will read the brief today and send three directions by Thursday."],
      [MAYA, 167, "Great. One more thing: the launch date is Dec 10, so we need the final design by Dec 3."],
      [
        MAREK,
        95,
        "Hi Maya,\n\nThe three directions are in the folder: Calm, Product first, and Bold type. Each one has the hero and the pricing section.",
      ],
      [MAYA, 72, "We like Product first. Can the hero show the product video, not a still image?"],
      [MAREK, 71, "Yes. We need the video file in 1080p. Can you send it?"],
      [MAYA, 67, "The video is in the folder now: hero-loop-1080p.mp4."],
      [ME, 49, "Round 1 is up. The hero uses a still from the video for now, while we cut the loop."],
      [
        MAYA,
        42,
        "Round 1 looks good. Feedback: the hero feels empty without the video, and the testimonials are too small.",
      ],
      [ME, 24, "Thanks. We will fix both in round 2."],
      [ME, 18, "Hi Maya,\n\nRound 2 of the homepage is in the shared folder. The hero now uses the product video."],
      [
        MAYA,
        1,
        "Thanks for the new hero, it works much better with the video.\n\nTwo things before we lock it: can the launch move to Dec 12? Our press embargo ends that morning. And can the pricing table go to two columns? Three feels crowded on a laptop.\n\nNotes for the other sections are in the PDF.\n\nMaya",
      ],
    ],
  },
  {
    id: "linear-code",
    accountId: NORTHWIND,
    folderPath: "INBOX",
    sentPath: "Sent",
    subject: "Your verification code",
    unread: true,
    messages: [
      [
        { name: "Linear", address: "no-reply@linear.app" },
        0.3,
        "Your Linear verification code is 482 913. It expires in 10 minutes.",
      ],
    ],
  },
  {
    id: "jonas-partnership",
    accountId: NORTHWIND,
    folderPath: "INBOX",
    sentPath: "Sent",
    subject: "Partnership for the Q1 campaign",
    tagIds: ["waiting"],
    unread: true,
    attachments: [pdf("fieldnotes-media-kit.pdf", 1_204_551)],
    messages: [
      [
        { name: "Jonas Weber", address: "jonas@fieldnotes.io" },
        3,
        "Hi Anna,\n\nWe plan a Q1 campaign about small design studios and would like to feature Northwind. The media kit is attached. Do you have 20 minutes next week?\n\nJonas",
      ],
    ],
  },
  {
    id: "fieldnotes-weekly",
    accountId: NORTHWIND,
    folderPath: "INBOX",
    sentPath: "Sent",
    subject: "Fieldnotes Weekly #42: Small studios, big ideas",
    unread: true,
    html: DEMO_NEWSLETTER_HTML,
    inline: [{ contentId: "fieldnotes-logo@fieldnotes.io", part: "1.2", size: 160 }],
    messages: [
      [
        { name: "Fieldnotes Weekly", address: "weekly@fieldnotes.io" },
        4,
        "Small studios, big ideas\n\nThis week we visited three studios that ship with teams of five or fewer. Read the full issue: https://fieldnotes.io/weekly/42\n\nReply to editor@fieldnotes.io with your story.",
      ],
    ],
  },
  {
    id: "figma-invoice",
    accountId: NORTHWIND,
    folderPath: "Invoices",
    sentPath: "Sent",
    subject: "Invoice INV-2048",
    attachments: [pdf("INV-2048.pdf", 88_402)],
    messages: [
      [
        { name: "Figma", address: "billing@figma.com" },
        5,
        "Your invoice INV-2048 for €144.00 is attached. Thank you for using Figma.",
      ],
    ],
  },
  {
    id: "tap-booking",
    accountId: NORTHWIND,
    folderPath: "Travel",
    sentPath: "Sent",
    subject: "Booking confirmed: Warsaw → Lisbon",
    attachments: [pdf("e-ticket-Q7HX2M.pdf", 214_009)],
    messages: [
      [
        { name: "TAP Air Portugal", address: "booking@flytap.com" },
        26,
        "Your booking Q7HX2M is confirmed. TP 1251, Warsaw (WAW) 06:25 → Lisbon (LIS) 09:40, Dec 9.",
      ],
    ],
  },
  {
    id: "docusign-contract",
    accountId: NORTHWIND,
    folderPath: "Clients/Lumen",
    sentPath: "Sent",
    subject: "Please sign: Northwind × Lumen — Contract v3",
    tagIds: ["urgent"],
    unread: true,
    messages: [
      [
        { name: "DocuSign", address: "dse@docusign.net" },
        28,
        "Maya Chen sent you a document to review and sign: Northwind × Lumen — Contract v3. Review the document before Dec 5.",
      ],
    ],
  },
  {
    id: "office-keys",
    accountId: NORTHWIND,
    folderPath: "INBOX",
    sentPath: "Sent",
    subject: "Re: Office keys",
    messages: [
      [MAREK, 31, "Ola, do you have the spare office keys? The cleaner comes on Friday."],
      [OLA, 30, "Yes, they are in my bag. I will leave them at the front desk tomorrow morning."],
    ],
  },
  {
    id: "stripe-payout",
    accountId: NORTHWIND,
    folderPath: "INBOX",
    sentPath: "Sent",
    subject: "Payout of €3,214.60 is on the way",
    messages: [
      [
        { name: "Stripe", address: "notifications@stripe.com" },
        60,
        "A payout of €3,214.60 is on the way to your bank account ending in 4410. It should arrive in 2 business days.",
      ],
    ],
  },
  {
    id: "podcast-invite",
    accountId: NORTHWIND,
    folderPath: "INBOX",
    sentPath: "Sent",
    subject: "Podcast invite: Building Small, episode 41",
    unread: true,
    messages: [
      [
        { name: "Lea Fischer", address: "lea@buildingsmall.fm" },
        75,
        "Hi Anna,\n\nWe would love to have you on Building Small to talk about running a 3-person studio. We record on Tuesdays, remote, about 45 minutes. Past episodes: https://buildingsmall.fm/episodes.\n\nLea",
      ],
    ],
  },
  {
    id: "aws-bill",
    accountId: NORTHWIND,
    folderPath: "Invoices",
    sentPath: "Sent",
    subject: "Your AWS bill for November",
    attachments: [pdf("aws-invoice-november.pdf", 64_220)],
    messages: [
      [
        { name: "Amazon Web Services", address: "aws-billing@amazon.com" },
        90,
        "Your bill for November is $41.27. The invoice is attached.",
      ],
    ],
  },
  {
    id: "product-hunt",
    accountId: NORTHWIND,
    folderPath: "INBOX",
    sentPath: "Sent",
    subject: "The best of the week: 5 tools for small teams",
    messages: [
      [
        { name: "Product Hunt", address: "hello@digest.producthunt.com" },
        110,
        "This week: a calendar for small teams, a faster screenshot tool, and three more launches you should know.",
      ],
    ],
  },
  {
    id: "linear-issues",
    accountId: NORTHWIND,
    folderPath: "INBOX",
    sentPath: "Sent",
    subject: "3 issues were assigned to you",
    tagIds: ["follow-up"],
    messages: [
      [
        { name: "Linear", address: "no-reply@linear.app" },
        130,
        "NW-112 Pricing table on tablet\nNW-118 Hero video fallback\nNW-121 Footer links on the blog",
      ],
    ],
  },
  {
    id: "lumen-assets",
    accountId: NORTHWIND,
    folderPath: "Archive",
    sentPath: "Sent",
    subject: "Lumen brand assets",
    tagIds: ["waiting"],
    messages: [
      [
        MAYA,
        200,
        "Hi Anna,\n\nThe logo files and the font licenses are in the shared folder. The new colors come next week.",
      ],
      [ME, 198, "Thanks, Maya. We will wait for the colors before we start the icons."],
    ],
  },
  {
    id: "trial-ending",
    accountId: NORTHWIND,
    folderPath: "Trash",
    sentPath: "Sent",
    subject: "Your free trial ends in 3 days",
    messages: [
      [
        { name: "Notion", address: "team@makenotion.com" },
        240,
        "Your Plus trial ends in 3 days. Choose a plan to keep your pages.",
      ],
    ],
  },
  {
    id: "priya-portfolio",
    accountId: NORTHWIND,
    folderPath: "INBOX",
    sentPath: "Sent",
    own: ME_JOBS,
    subject: "Portfolio — senior product designer",
    tagIds: ["follow-up"],
    unread: true,
    attachments: [pdf("priya-raman-cv.pdf", 320_778)],
    messages: [
      [
        { name: "Priya Raman", address: "priya.raman@gmail.com" },
        52,
        "Hi Anna,\n\nI saw the senior product designer role. My CV and portfolio link are attached.\n\nPriya",
      ],
      [ME_JOBS, 50, "Thanks, Priya. We will read it this week and write back by Friday."],
    ],
  },
];

function demoMessages(now: number): MockEmailMessage[] {
  const uids = new Map<string, number>();
  const nextUid = (accountId: string, path: string) => {
    const key = `${accountId}\n${path}`;
    const uid = (uids.get(key) ?? 0) + 1;
    uids.set(key, uid);
    return uid;
  };
  const ordered = DEMO_THREADS.flatMap((thread) =>
    thread.messages.map((entry, index) => ({ thread, entry, index })),
  ).sort((left, right) => right.entry[1] - left.entry[1]);
  return ordered.map(({ thread, entry: [from, hoursAgo, text], index }) => {
    const account = thread.own ?? ME;
    const outgoing = from.address === account.address;
    const last = index === thread.messages.length - 1;
    const folderPath = outgoing && thread.folderPath !== "Archive" ? thread.sentPath : thread.folderPath;
    const firstIncoming = thread.messages.find(([person]) => person.address !== account.address);
    const counterpart = firstIncoming?.[0] ?? account;
    return {
      accountId: thread.accountId,
      threadId: thread.id,
      tagIds: [...(thread.tagIds ?? [])],
      ref: { folderPath, uid: nextUid(thread.accountId, folderPath) },
      from,
      to: [outgoing ? counterpart : account],
      cc: last && !outgoing ? [...(thread.cc ?? [])] : [],
      subject: thread.subject,
      at: new Date(now - hoursAgo * 3_600_000).toISOString(),
      text,
      truncated: false,
      unread: last && !outgoing && (thread.unread ?? false),
      starred: last && (thread.starred ?? false),
      outgoing,
      attachments: last && !outgoing ? [...(thread.attachments ?? [])] : [],
      ...(last && thread.html ? { html: thread.html } : {}),
      ...(last && thread.inline ? { inline: [...thread.inline] } : {}),
    };
  });
}

interface MockEmailPicture {
  id: string;
  type: EmailPictureType;
  data: string;
}

const DEMO_CARD_LOGO: MockEmailPicture = {
  id: "demo-card-logo",
  type: "image/png",
  data: demoCardLogoUrl.slice(demoCardLogoUrl.indexOf(",") + 1),
};

const DEMO_CARD: EmailSignatureCard = {
  color: "#1f6feb",
  logo: { id: DEMO_CARD_LOGO.id, width: 1600, height: 1600 },
  fullName: "Anna Kowalska",
  jobTitle: "Head of Operations",
  lines: ["Mobile: +48 600 100 200"],
  links: [{ label: "Schedule a meeting", url: "https://example.com/meet" }],
};

const JOBS = "jobs";

export function mockEmailTwoAccounts(now = Date.now()): MockEmailSeed {
  const demo = mockEmailDemo(now);
  const base = demo.accounts?.[0];
  if (!base) return demo;
  const account: EmailAccount = {
    ...base,
    id: JOBS,
    address: ME_JOBS.address,
    name: "Northwind Jobs",
    hue: 240,
    aliases: [],
    catchAll: false,
  };
  const folders = (demo.folders ?? []).map((entry) => ({ ...entry, accountId: JOBS }));
  const messages = (demo.messages ?? []).map((message) =>
    message.accountId === NORTHWIND && message.threadId === "priya-portfolio"
      ? { ...message, accountId: JOBS, unread: message.outgoing ? message.unread : true }
      : message,
  );
  return {
    ...demo,
    defaultAccountId: base.id,
    accounts: [...(demo.accounts ?? []), account],
    folders: [...(demo.folders ?? []), ...folders],
    messages,
  };
}

export function mockEmailWithoutNames(now = Date.now()): MockEmailSeed {
  const seed = mockEmailTwoAccounts(now);
  return { ...seed, accounts: (seed.accounts ?? []).map((account) => ({ ...account, name: "" })) };
}

export function mockEmailDemo(now = Date.now()): MockEmailSeed {
  return {
    enabled: true,
    accounts: demoAccounts(),
    folders: demoFolders(),
    tags: demoTags(),
    rules: demoRules(),
    domainRules: demoDomainRules(),
    messages: demoMessages(now),
    signatures: [
      { id: "signature-studio", name: "Studio", text: "Anna Kowalska\nNorthwind Studio", updatedAt: now },
      { id: "signature-short", name: "Short", text: "Anna", updatedAt: now },
      {
        id: "signature-card",
        name: "Card",
        text: signatureCardText(DEMO_CARD),
        updatedAt: now,
      },
    ],
    cards: [{ signatureId: "signature-card", card: DEMO_CARD }],
    pictures: [DEMO_CARD_LOGO],
    defaults: [{ accountId: NORTHWIND, signatureId: "signature-studio" }],
  };
}

function pictureSize(type: EmailPictureType, data: string): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = () => resolve(null);
    image.src = `data:${type};base64,${data}`;
  });
}

class MockEmailError extends Error {
  constructor() {
    super(sourceText("error.email.missing"));
  }
}

function isNoReply(address: string): boolean {
  return /^(no-?reply|do-?not-?reply|notifications?)@/iu.test(address);
}

function sameRef(left: EmailMessageRef, right: EmailMessageRef): boolean {
  return left.folderPath === right.folderPath && left.uid === right.uid;
}

function preview(text: string): string {
  const flat = text.replace(/\s+/gu, " ").trim();
  return flat.length > PREVIEW_LENGTH ? `${flat.slice(0, PREVIEW_LENGTH - 1)}…` : flat;
}

function detect(address: string): EmailDetectResult {
  const domain = address.slice(address.lastIndexOf("@") + 1).toLowerCase();
  if (domain === "gmail.com" || domain === "googlemail.com")
    return {
      providerId: "gmail",
      auth: "app-password",
      imap: { host: "imap.gmail.com", port: 993, security: "tls" },
      smtp: { host: "smtp.gmail.com", port: 465, security: "tls" },
      helpUrl: "https://support.google.com/accounts/answer/185833",
    };
  if (["outlook.com", "hotmail.com", "live.com"].includes(domain))
    return { providerId: "outlook", auth: "oauth-only", imap: null, smtp: null, helpUrl: null };
  return {
    providerId: null,
    auth: "password",
    imap: { host: `mail.${domain}`, port: 993, security: "tls" },
    smtp: { host: `mail.${domain}`, port: 465, security: "tls" },
    helpUrl: null,
  };
}

export function mockEmail(
  seed: MockEmailSeed,
  emit: (type: "email-changed" | "email-templates-changed") => void,
): OpenBotDesktopApi["email"] {
  let enabled = seed.enabled ?? false;
  let accounts: EmailAccount[] = structuredClone(seed.accounts ?? []);
  let defaultAccountId = seed.defaultAccountId ?? accounts[0]?.id ?? null;
  let folders: MockEmailFolder[] = structuredClone(seed.folders ?? []);
  let tags: EmailTag[] = structuredClone(seed.tags ?? []);
  let rules: EmailRule[] = structuredClone(seed.rules ?? []);
  let domainRules: EmailDomainRule[] = structuredClone(seed.domainRules ?? []);
  const order: EmailOrder = { tags: [], folders: [] };
  let messages: MockEmailMessage[] = structuredClone(seed.messages ?? []);
  let templates: EmailTemplate[] = structuredClone(seed.templates ?? []);
  let signatures: EmailSignature[] = structuredClone(seed.signatures ?? []);
  let defaults: EmailSignatureDefault[] = structuredClone(seed.defaults ?? []);
  let cards: EmailSignatureCardEntry[] = structuredClone(seed.cards ?? []);
  const pictures = new Map<string, { type: EmailPictureType; data: string }>(
    (seed.pictures ?? []).map((picture) => [picture.id, { type: picture.type, data: picture.data }]),
  );

  const failure = (error: EmailErrorCode): { ok: false; error: EmailErrorCode } => ({ ok: false, error });
  const findAccount = (accountId: string) => accounts.find((account) => account.id === accountId);
  const accountFolders = (accountId: string) => folders.filter((entry) => entry.accountId === accountId);
  const findFolder = (accountId: string, path: string) =>
    folders.find((entry) => entry.accountId === accountId && entry.path === path);
  const roleFolder = (accountId: string, ...roles: EmailFolderRole[]) =>
    roles.map((role) => accountFolders(accountId).find((entry) => entry.role === role)).find(Boolean);
  const addFolder = (entry: MockEmailFolder) => {
    folders.push(entry);
    return entry;
  };
  const findDraft = (accountId: string, ref: EmailMessageRef) =>
    messages.find((message) => message.accountId === accountId && message.draft === true && sameRef(message.ref, ref));
  const nextUid = (accountId: string, path: string) =>
    messages
      .filter((message) => message.accountId === accountId && message.ref.folderPath === path)
      .reduce((highest, message) => Math.max(highest, message.ref.uid), 0) + 1;
  const inListedFolder = (listed: MockEmailFolder, message: MockEmailMessage) => {
    if (listed.role !== "all") return message.ref.folderPath === listed.path;
    const role = findFolder(message.accountId, message.ref.folderPath)?.role;
    return role !== "trash" && role !== "junk";
  };
  const matching = (accountId: string, refs: readonly EmailMessageRef[]) =>
    messages.filter((message) => message.accountId === accountId && refs.some((ref) => sameRef(ref, message.ref)));
  const moveTo = (accountId: string, selected: readonly MockEmailMessage[], path: string): EmailMessageRef[] =>
    selected.map((message) => {
      message.ref = { folderPath: path, uid: nextUid(accountId, path) };
      return message.ref;
    });
  const changed = <A>(result: A): A => {
    emit("email-changed");
    return result;
  };
  const templatesChanged = <A>(result: A): A => {
    emit("email-templates-changed");
    return result;
  };
  const done = (id: string | null, refs: EmailMessageRef[] = []): EmailApplyResult => changed({ ok: true, id, refs });

  const overview = () => ({
    accounts: structuredClone(accounts),
    defaultAccountId,
    folders: folders.map((entry) => {
      const inFolder = messages.filter(
        (message) => message.accountId === entry.accountId && message.ref.folderPath === entry.path,
      );
      return {
        ...entry,
        unread: inFolder.filter((message) => message.unread).length,
        total: inFolder.length,
        icon: entry.icon ?? null,
      };
    }),
    tags: structuredClone(tags),
    rules: structuredClone(rules),
    domainRules: structuredClone(domainRules),
    order: structuredClone(order),
    sync: accounts.map(
      (account) =>
        seed.sync?.find((status) => status.accountId === account.id) ?? {
          accountId: account.id,
          loaded: 0,
          total: 0,
          retryAt: null,
        },
    ),
  });

  const summary = (inFolder: MockEmailMessage[], folderPath: string): EmailThreadSummary => {
    const [first] = inFolder;
    const thread = messages.filter(
      (message) => message.accountId === first?.accountId && message.threadId === first.threadId,
    );
    const latest = [...inFolder].sort((left, right) => Date.parse(right.at) - Date.parse(left.at))[0] ?? first;
    const sender = [...thread].reverse().find((message) => !message.outgoing) ?? latest;
    return {
      id: `${first?.accountId}:${first?.threadId}`,
      accountId: first?.accountId ?? "",
      folderPath,
      subject: latest?.subject ?? "",
      from: sender?.from ?? { name: "", address: "" },
      preview: preview(latest?.text ?? ""),
      at: latest?.at ?? new Date(0).toISOString(),
      unread: thread.some((message) => message.unread),
      starred: thread.some((message) => message.starred),
      attachments: thread.some((message) => message.attachments.length > 0),
      noReply: isNoReply(sender?.from.address ?? ""),
      tagIds: [...new Set(thread.flatMap((message) => message.tagIds))],
      count: thread.length,
      refs: thread.map((message) => ({ ...message.ref })),
    };
  };

  const applyChange = (change: EmailChange): EmailApplyResult => {
    switch (change.kind) {
      case "default-account":
        if (change.accountId !== null && !findAccount(change.accountId)) return failure("missing");
        defaultAccountId = change.accountId;
        return done(change.accountId);
      case "flags": {
        const selected = matching(change.accountId, change.refs);
        if (selected.length === 0) return failure("missing");
        for (const message of selected) {
          if (change.seen !== undefined) message.unread = !change.seen;
          if (change.flagged !== undefined) message.starred = change.flagged;
        }
        return done(
          null,
          selected.map((message) => ({ ...message.ref })),
        );
      }
      case "tags": {
        const selected = matching(change.accountId, change.refs);
        if (selected.length === 0 || change.add.some((id) => !tags.some((tag) => tag.id === id)))
          return failure("missing");
        for (const message of selected)
          message.tagIds = [...new Set([...message.tagIds, ...change.add])].filter((id) => !change.remove.includes(id));
        return done(
          null,
          selected.map((message) => ({ ...message.ref })),
        );
      }
      case "move": {
        const target = findFolder(change.accountId, change.to);
        const selected = matching(change.accountId, change.refs);
        if (!target?.selectable || selected.length === 0) return failure("missing");
        return done(null, moveTo(change.accountId, selected, target.path));
      }
      case "archive":
      case "trash": {
        const target =
          change.kind === "archive"
            ? roleFolder(change.accountId, "archive", "all")
            : roleFolder(change.accountId, "trash");
        const selected = matching(change.accountId, change.refs);
        if (!target || selected.length === 0) return failure("missing");
        const inTarget = selected.filter((message) => message.ref.folderPath === target.path);
        if (change.kind === "trash" && inTarget.length > 0)
          messages = messages.filter((message) => !inTarget.includes(message));
        return done(
          null,
          moveTo(
            change.accountId,
            selected.filter((message) => !inTarget.includes(message)),
            target.path,
          ),
        );
      }
      case "folder-create": {
        if (!findAccount(change.accountId)) return failure("missing");
        if (change.parentPath !== null && !findFolder(change.accountId, change.parentPath)) return failure("missing");
        const path = change.parentPath === null ? change.name : `${change.parentPath}/${change.name}`;
        if (findFolder(change.accountId, path)) return failure("duplicate");
        folders.push({
          accountId: change.accountId,
          path,
          name: change.name,
          parentPath: change.parentPath,
          role: null,
          selectable: true,
        });
        return done(path);
      }
      case "folder-rename": {
        const entry = findFolder(change.accountId, change.path);
        if (!entry) return failure("missing");
        const path = entry.parentPath === null ? change.name : `${entry.parentPath}/${change.name}`;
        if (findFolder(change.accountId, path)) return failure("duplicate");
        const renamed = (value: string) =>
          value === change.path || value.startsWith(`${change.path}/`) ? path + value.slice(change.path.length) : value;
        folders = folders.map((item) =>
          item.accountId !== change.accountId
            ? item
            : {
                ...item,
                path: renamed(item.path),
                parentPath: item.parentPath === null ? null : renamed(item.parentPath),
                name: item.path === change.path ? change.name : item.name,
              },
        );
        for (const message of messages)
          if (message.accountId === change.accountId)
            message.ref = { ...message.ref, folderPath: renamed(message.ref.folderPath) };
        rules = rules.map((rule) =>
          rule.accountId === change.accountId ? { ...rule, folderPath: renamed(rule.folderPath) } : rule,
        );
        domainRules = domainRules.map((rule) =>
          rule.accountId === change.accountId ? { ...rule, folderPath: renamed(rule.folderPath) } : rule,
        );
        order.folders = order.folders.map((place) =>
          place.accountId === change.accountId ? { ...place, path: renamed(place.path) } : place,
        );
        return done(path);
      }
      case "folder-icon": {
        const entry = findFolder(change.accountId, change.path);
        if (!entry) return failure("missing");
        entry.icon = change.icon;
        return done(null);
      }
      case "folder-read": {
        if (!findFolder(change.accountId, change.path)) return failure("missing");
        for (const message of messages)
          if (message.accountId === change.accountId && message.ref.folderPath === change.path) message.unread = false;
        return done(null);
      }
      case "folder-delete": {
        const entry = findFolder(change.accountId, change.path);
        if (!entry) return failure("missing");
        const removed = (value: string) => value === change.path || value.startsWith(`${change.path}/`);
        folders = folders.filter((item) => item.accountId !== change.accountId || !removed(item.path));
        messages = messages.filter(
          (message) => message.accountId !== change.accountId || !removed(message.ref.folderPath),
        );
        rules = rules.filter((rule) => rule.accountId !== change.accountId || !removed(rule.folderPath));
        domainRules = domainRules.filter((rule) => rule.accountId !== change.accountId || !removed(rule.folderPath));
        order.folders = order.folders.filter((place) => place.accountId !== change.accountId || !removed(place.path));
        return done(null);
      }
      case "tag-create": {
        const name = change.name.trim();
        if (tags.some((tag) => tag.name.toLowerCase() === name.toLowerCase())) return failure("duplicate");
        const id = crypto.randomUUID();
        tags.push({ id, name, hue: change.hue });
        return done(id);
      }
      case "tag-update": {
        const tag = tags.find((item) => item.id === change.tagId);
        if (!tag) return failure("missing");
        const name = change.name?.trim();
        if (
          name !== undefined &&
          tags.some((item) => item.id !== tag.id && item.name.toLowerCase() === name.toLowerCase())
        )
          return failure("duplicate");
        if (name !== undefined) tag.name = name;
        if (change.hue !== undefined) tag.hue = change.hue;
        return done(tag.id);
      }
      case "tag-delete": {
        if (!tags.some((tag) => tag.id === change.tagId)) return failure("missing");
        tags = tags.filter((tag) => tag.id !== change.tagId);
        order.tags = order.tags.filter((id) => id !== change.tagId);
        for (const message of messages) message.tagIds = message.tagIds.filter((id) => id !== change.tagId);
        return done(null);
      }
      case "tag-order":
        order.tags = change.tagIds.filter((id) => tags.some((tag) => tag.id === id));
        return done(null);
      case "folder-order":
        order.folders = [
          ...order.folders.filter((place) => place.accountId !== change.accountId),
          ...change.paths
            .filter((path) => findFolder(change.accountId, path))
            .map((path) => ({ accountId: change.accountId, path })),
        ];
        return done(null);
      case "rule-set": {
        if (!findAccount(change.accountId)) return failure("missing");
        const address = change.address.toLowerCase();
        rules = rules.filter((rule) => rule.accountId !== change.accountId || rule.address !== address);
        if (change.folderPath === null) return done(null);
        const target = findFolder(change.accountId, change.folderPath);
        if (!target?.selectable) return failure("missing");
        rules.push({ accountId: change.accountId, address, folderPath: target.path });
        const inbox = roleFolder(change.accountId, "inbox");
        const selected = messages.filter(
          (message) =>
            message.accountId === change.accountId &&
            message.ref.folderPath === inbox?.path &&
            message.from.address.toLowerCase() === address,
        );
        return done(null, moveTo(change.accountId, selected, target.path));
      }
      case "domain-rule-set": {
        if (!findAccount(change.accountId)) return failure("missing");
        const domain = change.domain.toLowerCase();
        domainRules = domainRules.filter((rule) => rule.accountId !== change.accountId || rule.domain !== domain);
        if (change.folderPath === null) return done(null);
        const target = findFolder(change.accountId, change.folderPath);
        if (!target?.selectable) return failure("missing");
        domainRules.push({ accountId: change.accountId, domain, folderPath: target.path });
        return done(null);
      }
    }
  };

  return {
    settings: async () => ({ enabled }),
    setSettings: async (input) => {
      if (input.enabled === enabled) return { enabled };
      enabled = input.enabled;
      return changed({ enabled });
    },
    overview: async () => overview(),
    detect: async (input) => detect(input.address),
    addAccount: async (input): Promise<EmailAccountResult> => {
      const address = input.address.toLowerCase();
      if (accounts.some((account) => account.address.toLowerCase() === address)) return failure("duplicate");
      const detected = detect(address);
      const account: EmailAccount = {
        id: crypto.randomUUID(),
        address: input.address,
        name: input.name,
        hue: ACCOUNT_HUES[accounts.length % ACCOUNT_HUES.length] ?? 155,
        username: input.username,
        imap: input.imap,
        smtp: input.smtp,
        providerId: detected.providerId,
        savesSent: detected.providerId !== "gmail",
        aliases: [],
        catchAll: false,
        state: "ok",
        errorCode: null,
      };
      accounts.push(account);
      folders.push(
        folder(account.id, "INBOX", "inbox"),
        folder(account.id, "Drafts", "drafts"),
        folder(account.id, "Sent", "sent"),
        folder(account.id, "Archive", "archive"),
        folder(account.id, "Trash", "trash"),
      );
      return changed({ ok: true, account: structuredClone(account) });
    },
    updateAccount: async (input): Promise<EmailAccountResult> => {
      const account = findAccount(input.accountId);
      if (!account) return failure("missing");
      if (input.name !== undefined) account.name = input.name;
      if (input.hue !== undefined) account.hue = input.hue;
      if (input.username !== undefined) account.username = input.username;
      if (input.imap !== undefined) account.imap = input.imap;
      if (input.smtp !== undefined) account.smtp = input.smtp;
      if (input.catchAll !== undefined) account.catchAll = input.catchAll;
      if (input.aliases !== undefined) {
        const primary = account.address.toLowerCase();
        account.aliases = input.aliases.filter((alias) => alias.toLowerCase() !== primary);
      }
      account.state = "ok";
      account.errorCode = null;
      return changed({ ok: true, account: structuredClone(account) });
    },
    removeAccount: async (input) => {
      if (!findAccount(input.accountId)) return failure("missing");
      accounts = accounts.filter((account) => account.id !== input.accountId);
      folders = folders.filter((entry) => entry.accountId !== input.accountId);
      messages = messages.filter((message) => message.accountId !== input.accountId);
      rules = rules.filter((rule) => rule.accountId !== input.accountId);
      domainRules = domainRules.filter((rule) => rule.accountId !== input.accountId);
      defaults = defaults.filter((entry) => entry.accountId !== input.accountId);
      return done(null);
    },
    list: async (input) => {
      const listed = findFolder(input.accountId, input.folderPath);
      if (!listed) throw new MockEmailError();
      const query = input.query?.trim().toLowerCase() ?? "";
      const inFolder = messages.filter(
        (message) =>
          message.accountId === input.accountId &&
          inListedFolder(listed, message) &&
          (input.before === undefined || message.ref.uid < input.before) &&
          (input.tagId === undefined || message.tagIds.includes(input.tagId)),
      );
      const groups = new Map<string, MockEmailMessage[]>();
      for (const message of inFolder) groups.set(message.threadId, [...(groups.get(message.threadId) ?? []), message]);
      const threads = [...groups.values()]
        .map((group) => summary(group, input.folderPath))
        .filter(
          (thread) =>
            query === "" ||
            [thread.subject, thread.from.name, thread.from.address, thread.preview].some((value) =>
              value.toLowerCase().includes(query),
            ),
        )
        .sort((left, right) => Date.parse(right.at) - Date.parse(left.at));
      const page = threads.slice(0, PAGE_SIZE);
      const uids = page.flatMap((thread) =>
        thread.refs.filter((ref) => ref.folderPath === input.folderPath).map((ref) => ref.uid),
      );
      return { threads: page, next: threads.length > PAGE_SIZE && uids.length > 0 ? Math.min(...uids) : null };
    },
    thread: async (input) => {
      const selected = matching(input.accountId, input.refs).filter(
        (message) => input.drafts === true || message.draft !== true,
      );
      if (selected.length === 0) throw new MockEmailError();
      return {
        messages: selected
          .sort((left, right) => Date.parse(left.at) - Date.parse(right.at))
          .map(({ accountId: _accountId, threadId: _threadId, tagIds: _tagIds, ...message }) =>
            structuredClone(message),
          ),
      };
    },
    apply: async (change) => applyChange(change),
    send: async (input) => {
      const account = findAccount(input.accountId);
      const sent = roleFolder(input.accountId, "sent");
      if (!account || !sent) return failure("missing");
      if (!canSendFromEmailAddress(account, input.from)) return failure("missing");
      const from = input.from.trim();
      const replyTo = input.replyTo;
      const original =
        replyTo === null
          ? undefined
          : messages.find((message) => message.accountId === account.id && sameRef(message.ref, replyTo));
      if (replyTo !== null && !original) return failure("missing");
      const draft = input.draft ? findDraft(account.id, input.draft) : undefined;
      if (draft) messages = messages.filter((message) => message !== draft);
      const person = (address: string): EmailPerson => ({ name: "", address });
      messages.push({
        accountId: account.id,
        threadId: original?.threadId ?? draft?.threadId ?? crypto.randomUUID(),
        tagIds: [],
        ref: { folderPath: sent.path, uid: nextUid(account.id, sent.path) },
        from: { name: account.name, address: from },
        to: input.to.map(person),
        cc: input.cc.map(person),
        ...(input.bcc?.length ? { bcc: input.bcc.map(person) } : {}),
        subject: input.subject,
        at: new Date().toISOString(),
        text: input.text,
        truncated: false,
        unread: false,
        starred: false,
        outgoing: true,
        attachments: [],
      });
      return changed({ ok: true });
    },
    saveDraft: async (input): Promise<EmailDraftResult> => {
      const account = findAccount(input.accountId);
      if (!account || !canSendFromEmailAddress(account, input.from)) return failure("missing");
      const drafts = roleFolder(account.id, "drafts") ?? addFolder(folder(account.id, "Drafts", "drafts"));
      const replaced = input.replaces ? findDraft(account.id, input.replaces) : undefined;
      if (input.replaces && !replaced) return failure("missing");
      const replyTo = input.replyTo;
      const original =
        replyTo === null
          ? undefined
          : messages.find((message) => message.accountId === account.id && sameRef(message.ref, replyTo));
      if (replaced) messages = messages.filter((message) => message !== replaced);
      const ref = { folderPath: drafts.path, uid: nextUid(account.id, drafts.path) };
      const person = (address: string): EmailPerson => ({ name: "", address });
      messages.push({
        accountId: account.id,
        threadId: replaced?.threadId ?? original?.threadId ?? crypto.randomUUID(),
        tagIds: [],
        ref,
        from: { name: account.name, address: input.from.trim() },
        to: input.to.map(person),
        cc: input.cc.map(person),
        ...(input.bcc?.length ? { bcc: input.bcc.map(person) } : {}),
        subject: input.subject,
        at: new Date().toISOString(),
        text: input.text,
        truncated: false,
        unread: false,
        starred: false,
        outgoing: true,
        draft: true,
        attachments: [],
      });
      return changed({ ok: true, ref });
    },
    deleteDraft: async (input) => {
      const draft = findDraft(input.accountId, input.ref);
      if (!draft) return failure("missing");
      messages = messages.filter((message) => message !== draft);
      return changed({ ok: true });
    },
    enhance: async (input) => ({ text: cleanedDictation(input.text) }),
    templates: async () => ({
      templates: structuredClone(templates),
      signatures: structuredClone(signatures),
      defaults: structuredClone(defaults),
    }),
    saveTemplate: async (input) => {
      const { id, ...fields } = input;
      if (id !== null && !templates.some((template) => template.id === id)) return failure("missing");
      if (id === null && templates.length >= EMAIL_TEMPLATE_LIMITS.templates) return failure("server");
      const template: EmailTemplate = { ...fields, id: id ?? crypto.randomUUID(), updatedAt: Date.now() };
      templates =
        id === null ? [...templates, template] : templates.map((entry) => (entry.id === id ? template : entry));
      return templatesChanged({ ok: true, template: structuredClone(template) });
    },
    removeTemplate: async (input) => {
      if (!templates.some((template) => template.id === input.id)) return failure("missing");
      templates = templates.filter((template) => template.id !== input.id);
      return templatesChanged({ ok: true });
    },
    saveSignature: async (input) => {
      const { id, ...fields } = input;
      if (id !== null && !signatures.some((signature) => signature.id === id)) return failure("missing");
      if (id === null && signatures.length >= EMAIL_TEMPLATE_LIMITS.signatures) return failure("server");
      const signature: EmailSignature = { ...fields, id: id ?? crypto.randomUUID(), updatedAt: Date.now() };
      signatures =
        id === null ? [...signatures, signature] : signatures.map((entry) => (entry.id === id ? signature : entry));
      cards = cards.filter((entry) => entry.signatureId !== signature.id);
      return templatesChanged({ ok: true, signature: structuredClone(signature) });
    },
    signatureCards: async () => ({ cards: structuredClone(cards) }),
    saveSignatureCard: async (input) => {
      const { id, name, card } = input;
      if (id !== null && !signatures.some((signature) => signature.id === id)) return failure("missing");
      if (id === null && signatures.length >= EMAIL_TEMPLATE_LIMITS.signatures) return failure("server");
      if (card.logo && !pictures.has(card.logo.id)) return failure("missing");
      const signature: EmailSignature = {
        id: id ?? crypto.randomUUID(),
        name,
        text: signatureCardText(card).slice(0, EMAIL_TEMPLATE_LIMITS.signature),
        updatedAt: Date.now(),
      };
      signatures =
        id === null ? [...signatures, signature] : signatures.map((entry) => (entry.id === id ? signature : entry));
      cards = [
        ...cards.filter((entry) => entry.signatureId !== signature.id),
        { signatureId: signature.id, card: structuredClone(card) },
      ];
      return templatesChanged({ ok: true, signature: structuredClone(signature) });
    },
    removeSignature: async (input) => {
      if (!signatures.some((signature) => signature.id === input.id)) return failure("missing");
      signatures = signatures.filter((signature) => signature.id !== input.id);
      defaults = defaults.filter((entry) => entry.signatureId !== input.id);
      cards = cards.filter((entry) => entry.signatureId !== input.id);
      return templatesChanged({ ok: true });
    },
    setDefaultSignature: async (input) => {
      const { signatureId } = input;
      if (!findAccount(input.accountId)) return failure("missing");
      if (signatureId !== null && !signatures.some((signature) => signature.id === signatureId))
        return failure("missing");
      const others = defaults.filter((entry) => entry.accountId !== input.accountId);
      defaults = signatureId === null ? others : [...others, { ...input }];
      return templatesChanged({ ok: true });
    },
    addPicture: async (input) => {
      const size = await pictureSize(input.type, input.data);
      if (!size) return { ok: false, error: EMAIL_PICTURE_ERROR };
      const id = crypto.randomUUID().replaceAll("-", "");
      pictures.set(id, { type: input.type, data: input.data });
      return { ok: true, picture: { id, ...size } };
    },
    picture: async (input) => {
      const stored = pictures.get(input.id);
      return stored ? { ok: true, ...stored } : failure("missing");
    },
    saveAttachment: async (input) => {
      await new Promise((resolve) => setTimeout(resolve, MODEL_REPLY_MS / 3));
      return matching(input.accountId, [input.ref]).some((message) =>
        message.attachments.some((attachment) => attachment.part === input.part),
      );
    },
    previewPdf: async (input) => {
      const found = matching(input.accountId, [input.ref]).some((message) =>
        message.attachments.some((file) => file.part === input.part && file.type === "application/pdf"),
      );
      return found ? URL.createObjectURL(new Blob([buildPdf()], { type: "application/pdf" })) : null;
    },
    inlinePicture: async (input) => {
      const found = matching(input.accountId, [input.ref]).some((message) =>
        message.inline?.some((part) => part.part === input.part),
      );
      if (!found) throw new Error(sourceText("error.email.missing"));
      return { ...DEMO_INLINE_PICTURE };
    },
    suggest: async (input) => {
      await new Promise((resolve) => setTimeout(resolve, MODEL_REPLY_MS));
      if (input.rewrite !== null) return { replies: [rewrittenDraft(input.rewrite, input.draft.trim())] };
      return { replies: suggestedReplies(input.instruction.trim()) };
    },
    messageLink: async (input) => {
      const [message] = matching(input.accountId, [input.ref]);
      return { messageId: message ? mockMessageId(message.threadId) : null };
    },
    locate: async (input) => {
      const group = messages.filter(
        (message) => message.accountId === input.accountId && mockMessageId(message.threadId) === input.messageId,
      );
      const first = group[0];
      return { thread: first ? summary(group, first.ref.folderPath) : null };
    },
  };
}

function mockMessageId(threadId: string): string {
  return `<${threadId}@preview.openbot.test>`;
}

const MODEL_REPLY_MS = 1_500;

function suggestedReplies(instruction: string): EmailSuggestedReply[] {
  if (instruction.length > 0)
    return [{ label: instruction.slice(0, 40), text: `Hi,\n\n${instruction}\n\nBest regards` }];
  return [
    { label: "Accept", text: "Hi,\n\nThat works for me. Thank you!\n\nBest regards" },
    { label: "Decline politely", text: "Hi,\n\nThank you for asking, but I cannot do it this time.\n\nBest regards" },
    { label: "Ask for details", text: "Hi,\n\nCan you send me a few more details first?\n\nBest regards" },
  ];
}

function rewrittenDraft(rewrite: EmailRewrite, draft: string): EmailSuggestedReply {
  const body = cleanedDictation(draft);
  if (rewrite === "shorter") return { label: "", text: body.split(/(?<=[.!?])\s+/u)[0] ?? body };
  if (rewrite === "friendlier") return { label: "", text: `Hi!\n\n${body}\n\nThanks so much!` };
  if (rewrite === "formal") return { label: "", text: `Dear colleague,\n\n${body}\n\nKind regards` };
  return { label: "", text: `Hi,\n\n${body}\n\nBest regards` };
}

const FILLER_WORDS = /\b(?:um+|uh+|erm|you know|like)\b,?\s*/giu;

function cleanedDictation(text: string): string {
  const plain = text.replace(FILLER_WORDS, "").replace(/\s+/gu, " ").trim();
  if (plain.length === 0) return text.trim();
  const sentence = plain.charAt(0).toUpperCase() + plain.slice(1);
  return /[.!?]$/u.test(sentence) ? sentence : `${sentence}.`;
}

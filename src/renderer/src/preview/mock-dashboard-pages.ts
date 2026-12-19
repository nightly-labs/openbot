import type {
  DashboardPageIcon,
  DashboardPageList,
  DashboardPageView,
  StorageDesktopApi,
} from "@openbot/contracts/ipc";
import { dashboardImportPrefix } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";

const MINUTE_MS = 60_000;
const ANSWER_MS = 1_500;

const fence = "```";

const NEEDS_YOU = [
  "Three items wait for you today. Invoice INV-2081 is 12 days late, and one candidate waits for an answer.",
  "",
  `${fence}stats`,
  "3 | Waiting for you | 1 is urgent | bad",
  "$18,420 | Open invoices | 12% less than last week | good",
  "14 | Replies sent | 6 more than Monday | good",
  "2 | Calls today | Next at 14:00",
  fence,
  "",
  "## Needs your OK",
  "",
  '- **Invoice INV-2081, Acme Corp.** $4,200, 12 days late. The client asks for 14 more days. [Send a reminder](action:remind-inv-2081) [Give 14 days](action:approve-inv-2081 "primary")',
  '- **Mina Park, senior designer.** Strong portfolio. The salary request is 8% above the band. [Decline](action:decline-mina-park) [Schedule a call](action:call-mina-park "primary")',
  '- **Reorder green coffee from Atlas Importers.** 20 bags, $4,180. [Skip](action:skip-atlas-reorder) [Approve](action:approve-atlas-reorder "primary")',
  "",
  "## Done this week",
  "",
  "- [x] Answered 46 customer emails",
  "- [x] Collected $5,140 from 3 late invoices",
  "- [x] Restocked 4 items in Square",
  "- [x] Booked Saturday's tasting, 12 RSVPs",
  "",
  "## This week",
  "",
  `${fence}chart`,
  "type: bar",
  "title: Replies per day",
  "day,Sent,Received",
  "Mon,8,12",
  "Tue,11,15",
  "Wed,9,10",
  "Thu,14,18",
  "Fri,6,9",
  fence,
  "",
  `${fence}chart`,
  "type: pie",
  "title: Inbox by label",
  "label,Emails",
  "Clients,42",
  "Hiring,18",
  "Billing,11",
  "Other,7",
  fence,
  "",
  "## Notes",
  "",
  "- The Stripe payout of **$6,210** arrives on Friday.",
  "- Two contracts expire this month: Northwind (Dec 19) and Globex (Dec 30).",
  "- [Open the billing sheet](https://example.com/billing)",
].join("\n");

const HIRING = [
  "Hiring is on plan for Q4. Two roles are open and one offer waits for an answer.",
  "",
  `${fence}stats`,
  "5 of 7 | Roles filled | On plan | good",
  "41 | Candidates in review",
  "18 days | Time to hire | 4 days slower | bad",
  fence,
  "",
  "## Open roles",
  "",
  "| Role | Stage | Candidates | Owner |",
  "| --- | --- | --- | --- |",
  "| Senior designer | Final call | 3 | Mina |",
  "| Backend engineer | Screening | 22 | Tom |",
  "| Support lead | Offer sent | 1 | Ana |",
  "",
  "## Backend engineer pipeline",
  "",
  `${fence}chart`,
  "type: funnel",
  "step,Candidates",
  "Applied,120",
  "Screened,48",
  "Interviewed,22",
  "Final call,6",
  "Offer,1",
  fence,
  "",
  "## Next steps",
  "",
  "Ana has the offer since Monday. She asks for one more day to answer.",
  "",
  '[Ask for more candidates](action:more-candidates) [Send the offer to Ana](action:send-offer-ana "primary")',
  "",
  "Two backend candidates wait for a second interview this week.",
].join("\n");

const TODAY_KO = [
  "오늘 확인할 일이 3개 있습니다. 결제 1건이 늦었고 답장 2개가 기다리고 있습니다.",
  "",
  `${fence}stats`,
  "3 | 확인할 일 | 1개 긴급 | bad",
  "₩2,480,000 | 미수금 | 지난주보다 12% 감소 | good",
  "14 | 보낸 답장 | 월요일보다 6개 많음 | good",
  fence,
  "",
  "## 결정이 필요한 일",
  "",
  '- **인보이스 INV-2081, 12일 연체.** 고객이 14일 연장을 요청했습니다. [독촉 메일 보내기](action:remind-inv-2081) [14일 연장](action:approve-inv-2081 "primary")',
  '- **김민아, 시니어 디자이너.** 희망 연봉이 기준보다 8% 높습니다. [거절](action:decline-mina) [통화 예약](action:call-mina "primary")',
  "",
  "## 이번 주",
  "",
  `${fence}chart`,
  "type: bar",
  "title: 요일별 답장",
  "요일,보냄,받음",
  "월,8,12",
  "화,11,15",
  "수,9,10",
  "목,14,18",
  "금,6,9",
  fence,
].join("\n");

const LAUNCH_HTML = [
  "<!doctype html>",
  '<html><head><meta charset="utf-8"><style>',
  "body{font:15px/1.5 system-ui,sans-serif;margin:0;padding:24px;background:transparent;color:CanvasText}",
  ".tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}",
  ".tile{border:1px solid color-mix(in srgb,CanvasText 15%,transparent);border-radius:12px;padding:14px}",
  ".tile b{display:block;font-size:26px}",
  ".bar{height:10px;border-radius:5px;background:#3b82f6}",
  "</style></head><body>",
  '<div class="tiles"><div class="tile"><b>12 of 15</b>Tasks done</div><div class="tile"><b>3</b>Open bugs</div><div class="tile"><b>Dec 18</b>Launch date</div></div>',
  '<h2>Progress</h2><div class="bar" style="width:80%"></div>',
  "<p>Select text in this page to ask about it.</p>",
  "</body></html>",
].join("\n");

function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * MINUTE_MS).toISOString();
}

function minutesAhead(minutes: number): string {
  return new Date(Date.now() + minutes * MINUTE_MS).toISOString();
}

export function mockDashboardPages(): DashboardPageView[] {
  return [
    {
      id: "needs-you",
      agentId: "chief",
      title: "Needs you",
      markdown: NEEDS_YOU,
      sources: ["Gmail", "Stripe", "Calendar"],
      nextRefreshAt: minutesAhead(95),
      updatedAt: minutesAgo(12),
    },
    {
      id: "q4-hiring",
      agentId: "research",
      title: "Q4 hiring plan",
      icon: "briefcase",
      markdown: HIRING,
      sources: ["Ashby"],
      updatedAt: minutesAgo(180),
    },
    {
      id: "launch-status",
      agentId: "chief",
      title: "Launch status",
      icon: "megaphone",
      html: LAUNCH_HTML,
      publishedAt: minutesAgo(40),
      publicUrl: "https://openbot.run/artifacts/launch-status-4k2m9x7q1d",
      publicOutdated: true,
      updatedAt: minutesAgo(30),
    },
  ];
}

export function mockDashboardPagesInKorean(): DashboardPageView[] {
  return [
    {
      id: "today-ko",
      agentId: "chief",
      title: "오늘의 할 일",
      markdown: TODAY_KO,
      sources: ["Gmail", "Stripe"],
      nextRefreshAt: minutesAhead(40),
      updatedAt: minutesAgo(5),
    },
  ];
}

function summary(page: DashboardPageView): DashboardPageList["pages"][number] {
  const { markdown: _markdown, html, ...rest } = page;
  return html === undefined ? rest : { ...rest, html: true };
}

function withIcon(page: DashboardPageView, icon: DashboardPageIcon | null): DashboardPageView {
  const { icon: _previous, ...rest } = page;
  return icon === null ? rest : { ...rest, icon };
}

function mockPublicUrl(pageId: string): string {
  return `https://openbot.run/artifacts/${pageId}-4k2m9x7q1d`;
}

function published(page: DashboardPageView, password: string | null | undefined): DashboardPageView {
  const { protected: wasProtected, publicOutdated: _publicOutdated, ...rest } = page;
  const shown = { ...rest, publicUrl: mockPublicUrl(page.id), publishedAt: new Date().toISOString() };
  const protectedPage = password === undefined ? wasProtected === true : password !== null;
  return protectedPage ? { ...shown, protected: true } : shown;
}

export function createMockDashboardPages(
  seed: readonly DashboardPageView[],
  onChanged: () => void,
): Pick<
  StorageDesktopApi,
  "listDashboardPages" | "getDashboardPage" | "changeDashboardPages" | "importDashboardPage"
> & {
  answer: (text: string) => void;
} {
  let pages = structuredClone([...seed]);
  let revision = 1;
  let mainPageId = pages[0]?.id;
  const list = (): DashboardPageList => {
    const shown: DashboardPageList = { revision, pages: pages.map(summary), canPublish: true };
    return mainPageId !== undefined && pages.some((page) => page.id === mainPageId) ? { ...shown, mainPageId } : shown;
  };
  return {
    listDashboardPages: async () => list(),
    importDashboardPage: async ({ agentId, revision: source, title, markdown }) => {
      const prefix = dashboardImportPrefix(source);
      const existing = pages.find((page) => page.agentId === agentId && page.id.startsWith(prefix));
      if (existing) return { pageId: existing.id };
      const pageId = prefix + crypto.randomUUID();
      pages.push({ id: pageId, title, markdown, agentId, updatedAt: new Date().toISOString() });
      revision += 1;
      onChanged();
      return { pageId };
    },
    getDashboardPage: async ({ pageId }) => structuredClone(pages.find((page) => page.id === pageId) ?? null),
    changeDashboardPages: async (action) => {
      if (action.type === "set-main") mainPageId = action.pageId;
      else if (action.type === "set-icon")
        pages = pages.map((page) => (page.id === action.pageId ? withIcon(page, action.icon) : page));
      else if (action.type === "publish") {
        const current = pages.find((page) => page.id === action.pageId);
        if (
          (action.expectedUpdatedAt !== undefined && current?.updatedAt !== action.expectedUpdatedAt) ||
          (action.expectedPublishedAt !== undefined && (current?.publishedAt ?? null) !== action.expectedPublishedAt)
        )
          throw new Error(sourceText("error.backend.dashboardPageChanged"));
        pages = pages.map((page) => (page.id === action.pageId ? published(page, action.password) : page));
      } else if (action.type === "unpublish")
        pages = pages.map((page) => {
          if (page.id !== action.pageId) return page;
          const {
            publicUrl: _publicUrl,
            publishedAt: _publishedAt,
            protected: _protected,
            publicOutdated: _outdated,
            ...rest
          } = page;
          return rest;
        });
      else pages = pages.filter((page) => page.id !== action.pageId);
      revision += 1;
      onChanged();
      return list();
    },
    answer: (text) => {
      const named = pages.filter((page) => text.includes(page.id));
      if (named.length === 0) return;
      window.setTimeout(() => {
        const updatedAt = new Date().toISOString();
        pages = pages.map((page) => (named.some((entry) => entry.id === page.id) ? { ...page, updatedAt } : page));
        revision += 1;
        onChanged();
      }, ANSWER_MS);
    },
  };
}

import {
  applyDashboardChange,
  type DashboardCard,
  type DashboardCardBody,
  type DashboardSnapshot,
  dashboardNearestSize,
  dashboardSizeFits,
  type StorageDesktopApi,
} from "@openbot/contracts/ipc";

const DAY_MS = 86_400_000;
const FIRST_DAY = Date.UTC(2026, 8, 7);
const UPDATED_AT = "2026-12-04T08:30:00.000Z";
const weeks = Array.from({ length: 12 }, (_, index) => index);

function isoDay(offset: number): string {
  return new Date(FIRST_DAY + offset * DAY_MS).toISOString().slice(0, 10);
}

function wave(seed: number, index: number, base: number, trend: number): number {
  return Math.round(base + trend * index + Math.sin(index * 1.3 + seed) * base * 0.08);
}

function chart(options: readonly string[], header: string, rows: readonly string[]): DashboardCardBody {
  return { kind: "chart", source: [...options, header, ...rows].join("\n") };
}

const RUNS = chart(
  ["type: line", "title: Weekly runs by agent"],
  "week,Chief,Research,Sales Outbound",
  weeks.map((week) => `${isoDay(week * 7)},${wave(1, week, 64, 3)},${wave(2, week, 38, 6)},${wave(3, week, 30, 0.2)}`),
);
const SPEND = chart(
  ["type: area", "title: Spend per week", "unit: USD"],
  "week,Spend",
  weeks.map((week) => `${isoDay(week * 7)},${wave(4, week, 18, 1.4)}`),
);
const MONTHLY_RUNS = chart(["type: bar", "title: Runs per month", "stacked: true"], "month,Routines,Chats,Channels", [
  "Jun,120,64,22",
  "Jul,138,71,30",
  "Aug,152,80,41",
  "Sep,171,77,48",
  "Oct,186,92,55",
  "Nov,204,99,63",
]);
const PROVIDER_ROWS = ["Claude,4820000", "Codex,3140000", "Gemini,960000", "Pi,410000"];
const TOKENS = chart(
  ["type: bar", "title: Tokens this month by provider", "horizontal: true"],
  "provider,Tokens",
  PROVIDER_ROWS,
);
const SHARE = chart(["type: pie", "title: Token share by provider"], "provider,Tokens", PROVIDER_ROWS);
const SCORES = chart(["type: radar", "title: Agent scores"], "metric,Chief,Research,Sales Outbound", [
  "Speed,8,6,7",
  "Quality,7,9,6",
  "Cost,6,5,9",
  "Tools,9,7,5",
  "Follow-up,7,6,8",
]);
const OUTBOUND = chart(["type: funnel", "title: Outbound emails"], "step,Leads", [
  "Found,1240",
  "Emailed,860",
  "Opened,412",
  "Replied,96",
  "Booked a call,31",
]);
const RUN_TIME = chart(
  ["type: scatter", "title: Run time and tokens"],
  "Seconds,Tokens,Agent",
  Array.from({ length: 18 }, (_, index) => {
    const agent = ["Chief", "Research", "Sales Outbound"][index % 3] ?? "Chief";
    const seconds = 40 + ((index * 53) % 420);
    return `${seconds},${Math.round(seconds * (22 + (index % 3) * 9) + ((index * 211) % 900))},${agent}`;
  }),
);
const DAILY_RUNS = chart(
  ["type: heatmap", "title: Runs per day"],
  "day,Runs",
  Array.from({ length: 84 }, (_, index) => `${isoDay(index)},${(index * 7 + (index % 5) * 3) % 13}`),
);
const TOKEN_FLOW = chart(["type: sankey", "title: Token flow"], "from,to,Tokens", [
  "Claude,Chief,2400000",
  "Claude,Research,1900000",
  "Codex,Research,1600000",
  "Codex,Sales Outbound,1200000",
  "Gemini,Sales Outbound,960000",
  "Pi,Chief,410000",
]);
const BUDGET = chart(["type: gauge", "title: Budget this month", "unit: USD"], "Spent,Limit", ["84.2,120"]);
const NEAR_PRICE = chart(
  ["type: candlestick", "title: NEAR price", "unit: USD"],
  "day,Open,High,Low,Close",
  Array.from({ length: 20 }, (_, index) => {
    const open = 2 + Math.sin(index * 0.6) * 0.3 + index * 0.02;
    const close = open + Math.sin(index * 1.7) * 0.12;
    const high = Math.max(open, close) + 0.08;
    const low = Math.min(open, close) - 0.07;
    return `${isoDay(index)},${open.toFixed(2)},${high.toFixed(2)},${low.toFixed(2)},${close.toFixed(2)}`;
  }),
);
const LAUNCH = chart(["type: gantt", "title: Launch plan"], "Task,Start,End,Team", [
  "Research,2026-11-02,2026-11-09,Research",
  "Write emails,2026-11-06,2026-11-16,Sales",
  "Build page,2026-11-09,2026-11-23,Product",
  "Test,2026-11-20,2026-11-27,Product",
  "Send,2026-11-27,2026-12-02,Sales",
]);

function card(
  id: string,
  agentId: string,
  title: string,
  body: DashboardCardBody,
  cols: number,
  rows: number,
  request?: string,
): DashboardCard {
  return { id, agentId, title, body, cols, rows, ...(request ? { request } : {}), updatedAt: UPDATED_AT };
}

export const MOCK_DASHBOARD: DashboardSnapshot = {
  revision: 1,
  cards: [
    {
      ...card(
        "runs-week",
        "chief",
        "Runs this week",
        {
          kind: "stat",
          value: "412",
          caption: "vs last week",
          change: { text: "18%", direction: "up", tone: "good" },
        },
        1,
        1,
      ),
      refresh: { everySeconds: 300 },
    },
    card(
      "spend-month",
      "chief",
      "Spend this month",
      {
        kind: "stat",
        value: "$84.20",
        caption: "Of a $120 budget",
        progress: { value: 84.2, max: 120, shape: "bar" },
      },
      1,
      1,
      "Show what we spent this month",
    ),
    card(
      "replies-trend",
      "sales",
      "Replies per day",
      {
        kind: "stat",
        value: "27",
        change: { text: "4 fewer", direction: "down", tone: "bad" },
        trend: [18, 22, 31, 29, 35, 33, 31, 27],
      },
      2,
      1,
      "Track replies each day",
    ),
    card(
      "tasks-done",
      "chief",
      "Tasks done",
      { kind: "stat", value: "68%", caption: "34 of 50", progress: { value: 34, max: 50, shape: "ring" } },
      1,
      1,
    ),
    card(
      "pipeline",
      "sales",
      "Pipeline",
      {
        kind: "numbers",
        items: [
          { value: "42", label: "Leads" },
          { value: "17", label: "Calls" },
          { value: "6", label: "Deals" },
          { value: "$18.4k", label: "Won" },
        ],
      },
      2,
      1,
    ),
    card(
      "sales-note",
      "sales",
      "Outbound today",
      {
        kind: "text",
        text: "Three leads replied today. **Two** want a call this week, and one asked for the [price list](https://openbot.run).",
      },
      2,
      1,
      "Keep a note of new replies",
    ),
    card("weekly-runs", "chief", "Weekly runs by agent", RUNS, 3, 2, "Chart how much each agent works"),
    { ...card("budget", "chief", "Budget this month", BUDGET, 1, 2), refresh: { everySeconds: 3600, failure: "exit" } },
    card("provider-tokens", "research", "Tokens by provider", TOKENS, 2, 2, "Compare token use by provider"),
    card("token-share", "chief", "Token share", SHARE, 2, 2),
    card("outbound", "sales", "Outbound emails", OUTBOUND, 2, 2, "Track the outbound funnel"),
    card("spend-week", "chief", "Spend per week", SPEND, 2, 2),
  ],
};

const USAGE_REQUEST = "지금 내가 오픈봇 사용하는 통계를 대시보드로 만들어줘";
const USAGE_DAYS = Array.from({ length: 30 }, (_, index) => index);
const DAILY_ACTIVITY = chart(
  ["type: line", "title: 하루 활동 추이"],
  "day,내 메시지,봇 작업",
  USAGE_DAYS.map((day) => `${isoDay(63 + day)},${wave(5, day, 30, 1.6)},${wave(6, day, 90, 12)}`),
);
const BUSIEST_AGENTS = chart(["type: bar", "title: 가장 바쁜 봇 TOP 8", "horizontal: true"], "봇,작업", [
  "PM봇,2610",
  "트윗마스터봇,720",
  "고도개발봇,700",
  "코드리뷰봇,340",
  "디자이너봇,285",
  "X 성장 코치,272",
  "게임아트봇,215",
  "게임개발자봇,150",
]);
const MODEL_TOKENS = chart(["type: pie", "title: 모델별 토큰 사용", "unit: M tokens"], "model,tokens", [
  "claude-opus-5-5,7893.7",
  "opencode-go/deepseek-v4,2814.8",
  "commandcode/deepseek-v4-pro,2297.5",
  "claude-sonnet-5-5,1349.3",
  "gemini-4-neon,878.2",
  "claude-fable-5-2,110.7",
]);
const ACTIVE_HOURS = chart(
  ["type: bar", "title: 내가 주로 쓰는 시간대"],
  "hour,메시지",
  Array.from(
    { length: 24 },
    (_, hour) => `${String(hour).padStart(2, "0")}시,${wave(hour, hour, 50, 0) + (hour >= 6 ? 30 : 0)}`,
  ),
);

export const MOCK_DASHBOARD_USAGE: DashboardSnapshot = {
  revision: 1,
  cards: [
    card(
      "usage-messages",
      "chief",
      "이번 달 내 메시지",
      { kind: "stat", value: "1263", caption: "최근 30일 내 메시지 · 봇 33개 사용" },
      1,
      1,
      USAGE_REQUEST,
    ),
    card("usage-daily", "chief", "하루 활동 추이", DAILY_ACTIVITY, 3, 2, USAGE_REQUEST),
    card("usage-agents", "chief", "가장 바쁜 봇 TOP 8", BUSIEST_AGENTS, 2, 2, USAGE_REQUEST),
    card("usage-models", "chief", "모델별 토큰 사용", MODEL_TOKENS, 2, 2, USAGE_REQUEST),
    card("usage-hours", "chief", "내가 주로 쓰는 시간대", ACTIVE_HOURS, 4, 2, USAGE_REQUEST),
  ],
};

const ALL_CHARTS: readonly [string, string, DashboardCardBody][] = [
  ["line", "chief", RUNS],
  ["area", "chief", SPEND],
  ["bar", "research", MONTHLY_RUNS],
  ["bar-horizontal", "research", TOKENS],
  ["pie", "chief", SHARE],
  ["radar", "research", SCORES],
  ["funnel", "sales", OUTBOUND],
  ["scatter", "research", RUN_TIME],
  ["heatmap", "chief", DAILY_RUNS],
  ["sankey", "research", TOKEN_FLOW],
  ["gauge", "chief", BUDGET],
  ["candlestick", "research", NEAR_PRICE],
  ["gantt", "chief", LAUNCH],
];

function chartTitle(body: DashboardCardBody): string {
  if (body.kind !== "chart") return "";
  return /^title: (.+)$/m.exec(body.source)?.[1] ?? "";
}

export const MOCK_DASHBOARD_ALL_CHARTS: DashboardSnapshot = {
  revision: 1,
  cards: ALL_CHARTS.map(([id, agentId, body]) => {
    const size = dashboardNearestSize(body, 2, 2) ?? { cols: 2, rows: 2 };
    return card(id, agentId, chartTitle(body), body, size.cols, size.rows);
  }),
};

const NUMBER_FORMS: readonly [string, string, DashboardCardBody][] = [
  ["plain", "Leads found", { kind: "stat", value: "1,240", caption: "Since Monday" }],
  [
    "change",
    "Runs this week",
    { kind: "stat", value: "412", caption: "vs last week", change: { text: "18%", direction: "up", tone: "good" } },
  ],
  [
    "long",
    "Revenue this year",
    {
      kind: "stat",
      value: "$1,284,930",
      caption: "Before tax",
      change: { text: "3.2%", direction: "down", tone: "bad" },
    },
  ],
  [
    "bar",
    "Spend this month",
    { kind: "stat", value: "$84.20", caption: "Of a $120 budget", progress: { value: 84.2, max: 120, shape: "bar" } },
  ],
  [
    "ring",
    "Tasks done",
    { kind: "stat", value: "68%", caption: "34 of 50", progress: { value: 34, max: 50, shape: "ring" } },
  ],
  [
    "trend",
    "Replies per day",
    {
      kind: "stat",
      value: "27",
      caption: "Last 8 days",
      change: { text: "4 fewer", direction: "down", tone: "bad" },
      trend: [18, 22, 31, 29, 35, 33, 31, 27],
    },
  ],
  [
    "pair",
    "Inbox",
    {
      kind: "numbers",
      items: [
        { value: "128", label: "Unread" },
        { value: "9", label: "Flagged" },
      ],
    },
  ],
  [
    "four",
    "Pipeline",
    {
      kind: "numbers",
      items: [
        { value: "42", label: "Leads" },
        { value: "17", label: "Calls" },
        { value: "6", label: "Deals" },
        { value: "$18.4k", label: "Won" },
      ],
    },
  ],
];

const NUMBER_FORM_SIZES: readonly [number, number][] = [
  [1, 1],
  [2, 1],
  [1, 2],
  [2, 2],
];

export const MOCK_DASHBOARD_NUMBER_FORMS: DashboardSnapshot = {
  revision: 1,
  cards: NUMBER_FORM_SIZES.flatMap(([cols, rows]) =>
    NUMBER_FORMS.filter(([, , body]) => dashboardSizeFits(body, cols, rows)).map(([id, title, body]) =>
      card(`${id}-${cols}x${rows}`, "chief", `${title} ${cols}×${rows}`, body, cols, rows),
    ),
  ),
};

export function createMockDashboard(
  seed: DashboardSnapshot,
  onChanged: (cards: number) => void,
): Pick<StorageDesktopApi, "getDashboard" | "changeDashboard"> {
  let dashboard = structuredClone(seed);
  return {
    getDashboard: async () => structuredClone(dashboard),
    changeDashboard: async (action) => {
      dashboard = applyDashboardChange(dashboard, action, new Date().toISOString());
      onChanged(dashboard.cards.length);
      return structuredClone(dashboard);
    },
  };
}

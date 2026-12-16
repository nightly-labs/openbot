import type { WidgetIconName } from "@openbot/contracts/custom-widget-design";
import type { IconShape } from "./icon-shape";
import {
  Activity,
  AlarmClock,
  ArrowDown,
  ArrowUp,
  Bell,
  BookOpen,
  BriefcaseBusiness,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  Check,
  Circle,
  CircleCheck,
  Clock3,
  Cloud,
  Code,
  CreditCard,
  Flame,
  Gift,
  GitMerge,
  GitPullRequest,
  Globe2,
  Heart,
  Info,
  Mail,
  MessageCircle,
  Moon,
  RefreshCw,
  Server,
  Sparkles,
  Star,
  Sun,
  TriangleAlert,
  UserRound,
  UsersRound,
  Zap,
} from "./icons";

export type { IconShape } from "./icon-shape";

const MOTION_ATTRIBUTES = new Set(["data-icon-motion", "class", "pathLength", "vector-effect", "stroke-dasharray"]);

function still(shapes: readonly IconShape[]): readonly IconShape[] {
  return shapes
    .filter(([, attributes]) => attributes.opacity !== "0")
    .map(([kind, attributes]) => [
      kind,
      Object.fromEntries(Object.entries(attributes).filter(([name]) => !MOTION_ATTRIBUTES.has(name))),
    ]);
}

function path(d: string): IconShape {
  return ["path", { d }];
}

function circle(cx: string, cy: string, r: string): IconShape {
  return ["circle", { cx, cy, r }];
}

function rect(x: string, y: string, width: string, height: string, rx: string): IconShape {
  return ["rect", { x, y, width, height, rx }];
}

const smallCloud = path("M6 12.5a3.5 3.5 0 0 1-1.2-6.8A5 5 0 0 1 14.75 6.25 3.1 3.1 0 0 1 14 12.5Z");
const chartAxis = path("M2.5 2.5V15a2.5 2.5 0 0 0 2.5 2.5h12.5");
const horizon = path("M2 16h16M5.5 16a4.5 4.5 0 0 1 9 0M2.5 11.5l1.5.9M17.5 11.5l-1.5.9");

export const WIDGET_ICON_SHAPES: Record<WidgetIconName, readonly IconShape[]> = {
  sun: still(Sun),
  moon: still(Moon),
  cloud: still(Cloud),
  "cloud-sun": [
    circle("7", "7", "2.75"),
    path("M7 1.5v1.25M1.5 7h1.25M3.1 3.1l.9.9M10.9 3.1l-.9.9M3.1 10.9l.9-.9"),
    path("M8 17.5a3.25 3.25 0 0 1-1-6.35A4.5 4.5 0 0 1 15.5 11a2.9 2.9 0 0 1-.5 6.5Z"),
  ],
  "cloud-moon": [
    path("M13 2.25a4.5 4.5 0 1 0 5 5 3.5 3.5 0 0 1-5-5Z"),
    path("M5 17.5a3.25 3.25 0 0 1-1-6.35A4.5 4.5 0 0 1 12.5 11a2.9 2.9 0 0 1-.5 6.5Z"),
  ],
  "cloud-rain": [smallCloud, path("M7 15l-1 2.5M10.5 15l-1 2.5M14 15l-1 2.5")],
  "cloud-drizzle": [smallCloud, path("M7 15.5v.1M10 17.5v.1M13 15.5v.1M8.5 18.5v.1M11.5 18.5v.1")],
  "cloud-snow": [smallCloud, path("M7 15.5v.1M10 15.5v.1M13 15.5v.1M8.5 18v.1M11.5 18v.1")],
  "cloud-lightning": [smallCloud, path("M10.5 12.5 8.5 15.5h3l-2 3")],
  "cloud-fog": [smallCloud, path("M4 15.5h12M6 18.25h8")],
  snowflake: [path("M10 2v16M3.07 6l13.86 8M3.07 14l13.86-8"), path("M7.5 3.5 10 5l2.5-1.5M7.5 16.5 10 15l2.5 1.5")],
  wind: [path("M2 7h9.5a2.5 2.5 0 1 0-2.5-2.5M2 10.5h13.5a2.5 2.5 0 1 1-2.5 2.5M2 14h6")],
  droplet: [path("M10 2.25s5.5 6 5.5 10a5.5 5.5 0 0 1-11 0c0-4 5.5-10 5.5-10Z")],
  thermometer: [path("M8 11.5V4.5a2 2 0 0 1 4 0v7a4 4 0 1 1-4 0Z"), path("M10 14.5V8")],
  umbrella: [path("M2 10a8 8 0 0 1 16 0Z"), path("M10 10v5.5a2 2 0 0 1-4 0M10 1.5V2")],
  sunrise: [horizon, path("M10 8V2m-2.5 2.5L10 2l2.5 2.5")],
  sunset: [horizon, path("M10 2v6m-2.5-2.5L10 8l2.5-2.5")],
  calendar: still(CalendarDays),
  clock: still(Clock3),
  timer: [circle("10", "11", "6.75"), path("M8 2h4M10 2v2.25M10 11V7.5M15.5 5l1.25-1.25")],
  alarm: still(AlarmClock),
  check: still(Check),
  "check-circle": still(CircleCheck),
  circle: still(Circle),
  star: still(Star),
  heart: still(Heart),
  flame: still(Flame),
  zap: still(Zap),
  bell: still(Bell),
  mail: still(Mail),
  message: still(MessageCircle),
  flag: [path("M4 18V2.5"), path("M4 3h11l-2.5 4 2.5 4H4")],
  "map-pin": [path("M10 18s6-5.5 6-10a6 6 0 0 0-12 0c0 4.5 6 10 6 10Z"), circle("10", "8", "2.25")],
  globe: still(Globe2),
  plane: [
    path(
      "M10 2c.9 0 1.5.9 1.5 2v4l6.5 3.5V13l-6.5-1.75V15l2 1.5V18L10 17l-3.5 1v-1.5l2-1.5v-3.75L2 13v-1.5L8.5 8V4c0-1.1.6-2 1.5-2Z",
    ),
  ],
  car: [
    path("M2.5 13v-2.5l2-4.5A2 2 0 0 1 6.3 5h7.4a2 2 0 0 1 1.8 1l2 4.5V13a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1Z"),
    path("M2.5 10.5h15M5 14v2.5M15 14v2.5"),
  ],
  home: [path("M2.5 9 10 2.5 17.5 9"), path("M4.5 7.5v8a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2v-8M8 17.5v-5h4v5")],
  briefcase: still(BriefcaseBusiness),
  book: still(BookOpen),
  music: [path("M7.5 15V3.5l9-1.5v11"), circle("5.25", "15", "2.25"), circle("14.25", "13", "2.25")],
  coffee: [
    path("M3 7h11v5.5a4.5 4.5 0 0 1-4.5 4.5h-2A4.5 4.5 0 0 1 3 12.5Z"),
    path("M14 8.5h1.25a2.25 2.25 0 0 1 0 4.5H14M6.5 2v2.5M10 2v2.5"),
  ],
  gift: still(Gift),
  cart: [path("M1.5 2.5h2.25l2 10h10l1.75-7H5"), circle("7", "16.5", "1.25"), circle("14.5", "16.5", "1.25")],
  dollar: [
    circle("10", "10", "8"),
    path("M12.5 7.25A2.5 2.5 0 0 0 10 6H9.5a2 2 0 0 0 0 4h1a2 2 0 0 1 0 4H10a2.5 2.5 0 0 1-2.5-1.25M10 4.5V6m0 8v1.5"),
  ],
  "credit-card": still(CreditCard),
  "chart-bar": still(ChartNoAxesColumnIncreasing),
  "chart-line": [chartAxis, path("M6 13l3.5-4 3 2.5L17 5")],
  "trending-up": [path("M2 14.5l5.5-5.5 3.5 3.5L18 5.5M13 5.5h5v5")],
  "trending-down": [path("M2 5.5l5.5 5.5 3.5-3.5 7 7M13 14.5h5v-5")],
  "arrow-up": still(ArrowUp),
  "arrow-down": still(ArrowDown),
  activity: still(Activity),
  target: [circle("10", "10", "8"), circle("10", "10", "4.75"), circle("10", "10", "1.5")],
  trophy: [
    path("M5.5 2.5h9v5a4.5 4.5 0 0 1-9 0Z"),
    path("M5.5 4h-2a.75.75 0 0 0-.75.75c0 2.25 1.25 3.75 3 4M14.5 4h2a.75.75 0 0 1 .75.75c0 2.25-1.25 3.75-3 4"),
    path("M10 12v3.5M6.5 17.5h7"),
  ],
  alert: still(TriangleAlert),
  info: still(Info),
  "git-merge": still(GitMerge),
  "git-pull-request": still(GitPullRequest),
  code: still(Code),
  server: still(Server),
  user: still(UserRound),
  users: still(UsersRound),
  leaf: [path("M3.5 16.5C3 9 7.5 3.5 17 3c.5 9.5-5 14-12.5 13.5Z"), path("M3.5 16.5 11 9")],
  dumbbell: [rect("4.5", "5", "2.5", "10", "1"), rect("13", "5", "2.5", "10", "1"), path("M7 10h6M2 8v4M18 8v4")],
  bed: [
    path("M2 4v13M18 17v-5a2 2 0 0 0-2-2H2M2 14h16"),
    path("M4.5 10V8A1.5 1.5 0 0 1 6 6.5h2A1.5 1.5 0 0 1 9.5 8v2"),
  ],
  sparkles: still(Sparkles),
  refresh: still(RefreshCw),
};

import type { IconShape } from "./icon-shape";
import { Circle, File, History, RotateCcw, Search } from "./icons";

function path(d: string): IconShape {
  return ["path", { d }];
}

function circle(cx: string, cy: string, r: string): IconShape {
  return ["circle", { cx, cy, r }];
}

const cog = [
  circle("15", "13", "2.5"),
  path("M15 9v1.5m0 5V17m-3.5-6 1.25.75m4.5 2.5 1.25.75m-7 0 1.25-.75m4.5-2.5L18.5 11"),
];
const slash = path("M2 2l16 16");
const bookmark = path("M4.25 17.75V5A2.75 2.75 0 0 1 7 2.25h6A2.75 2.75 0 0 1 15.75 5v12.75L10 14Z");
const calendar: IconShape[] = [
  ["rect", { x: "2.5", y: "4", width: "15", height: "13.5", rx: "3.5" }],
  path("M6 2v3m8-3v3M2.5 8h15"),
];
const mail = path(
  "M10.5 4.5h-6A2.5 2.5 0 0 0 2 7v6.5A2.5 2.5 0 0 0 4.5 16h11a2.5 2.5 0 0 0 2.5-2.5v-4M2.5 6l6 4.5a2.5 2.5 0 0 0 3 0L13 9.4",
);
const scan = path(
  "M2 6V4.5A2.5 2.5 0 0 1 4.5 2H6m8 0h1.5A2.5 2.5 0 0 1 18 4.5V6m0 8v1.5a2.5 2.5 0 0 1-2.5 2.5H14m-8 0H4.5A2.5 2.5 0 0 1 2 15.5V14",
);
const shield = path("M10 1.75C8 3 5.5 4 3 4.5v5c0 4.5 4.5 7.5 7 8.75 2.5-1.25 7-4.25 7-8.75v-5C14.5 4 12 3 10 1.75Z");
const user = [circle("7.5", "6", "3.75"), path("M1.75 17c0-3 2.25-4.75 5.75-4.75S13.25 14 13.25 17")];
const waves = path(
  "M5.75 5.75a6 6 0 0 0 0 8.5m8.5-8.5a6 6 0 0 1 0 8.5M4 4a8.5 8.5 0 0 0 0 12m12-12a8.5 8.5 0 0 1 0 12",
);

export const mobileIconShapes = {
  ArrowDownUp: [path("M6.5 2.5v15l-4-4M13.5 17.5v-15l4 4")],
  ArrowRightLeft: [path("M2.25 6.5h15.5m-3.5-3.5 3.5 3.5-3.5 3.5M17.75 13.5H2.25m3.5-3.5-3.5 3.5 3.5 3.5")],
  ArrowUpDown: [path("M6.5 17.5v-15l-4 4M13.5 2.5v15l4-4")],
  ArrowUpToLine: [path("M3 2.5h14M10 18V6m-5 5 5-5 5 5")],
  AudioWaveform: [path("M1.5 10h2l2-7 2.75 14.5 3.5-15L14.5 17l2-7h2")],
  BellRing: [
    path("M5 8.25a5 5 0 0 1 10 0c0 3.25 2 4.25 2 5.5 0 .75-.5 1-1.5 1h-11c-1 0-1.5-.25-1.5-1 0-1.25 2-2.25 2-5.5Z"),
    path("M8 17.25a3 3 0 0 0 4 0M1.75 7A9 9 0 0 1 4 2.5M16 2.5A9 9 0 0 1 18.25 7"),
  ],
  Bookmark: [bookmark],
  BookmarkPlus: [bookmark, path("M7.5 8h5M10 5.5v5")],
  BookmarkX: [bookmark, path("M8 6l4 4m0-4-4 4")],
  BrainCog: [
    path(
      "M9.5 5.25a3 3 0 0 0-6 0v.5a3.5 3.5 0 0 0-.75 5.5A4.5 4.5 0 0 0 4 16a3 3 0 0 0 5.5-1.5V5.25a3 3 0 0 1 6 0M3.5 5.75 5 7m1 5q3.5 0 3.5-3.5",
    ),
    ...cog,
  ],
  CalendarCheck: [...calendar, path("M7 12.5l2 2 4-4")],
  CalendarPlus: [...calendar, path("M7.75 12.75h4.5M10 10.5V15")],
  CalendarX2: [...calendar, path("M8 10.75l4 4m0-4-4 4")],
  CircleArrowUp: [...Circle, path("M10 14V6m-3.25 3.25L10 6l3.25 3.25")],
  CircleSlash: [...Circle, path("M4.5 15.5l11-11")],
  CircleStop: [...Circle, ["rect", { x: "7", y: "7", width: "6", height: "6", rx: "1.25" }]],
  ClipboardList: [
    ["rect", { x: "6.75", y: "2", width: "6.5", height: "3.5", rx: "1.5" }],
    path(
      "M6.5 3.75H6a2.5 2.5 0 0 0-2.5 2.5v9.25A2.5 2.5 0 0 0 6 18h8a2.5 2.5 0 0 0 2.5-2.5V6.25a2.5 2.5 0 0 0-2.5-2.5h-.5M7 9.5h.1m3 0h3m-6.1 4h.1m3 0h3",
    ),
  ],
  CodeXml: [path("M5.5 6 1.5 10l4 4M14.5 6l4 4-4 4M12 3 8 17")],
  Coins: [
    ["ellipse", { cx: "7.5", cy: "6", rx: "5.5", ry: "2.75" }],
    path("M2 6v7.5c0 1.5 2.5 2.75 5.5 2.75M2 9.75c0 1.5 2 2.5 4.75 2.75M13 6v1"),
    circle("13.75", "13.5", "4.5"),
  ],
  CornerDownRight: [path("M3 4v5a3 3 0 0 0 3 3h11m-4.5-4.5L17 12l-4.5 4.5")],
  CornerLeftUp: [path("M16 17h-5a3 3 0 0 1-3-3V3m-4.5 4.5L8 3l4.5 4.5")],
  CornerUpRight: [path("M3 16v-5a3 3 0 0 1 3-3h11m-4.5-4.5L17 8l-4.5 4.5")],
  Crop: [path("M5 1.75V12a3 3 0 0 0 3 3h10.25M1.75 5H12a3 3 0 0 1 3 3v10.25")],
  Crosshair: [circle("10", "10", "6.5"), path("M10 1.5v4m0 9v4M1.5 10h4m9 0h4M10 10h.1")],
  Delete: [
    path(
      "M1.5 10 6 4.75c.5-.5 1-.75 1.75-.75h8a2.5 2.5 0 0 1 2.5 2.5v7a2.5 2.5 0 0 1-2.5 2.5h-8c-.75 0-1.25-.25-1.75-.75ZM9.25 7.75l4.5 4.5m0-4.5-4.5 4.5",
    ),
  ],
  Dices: [
    ["rect", { x: "2", y: "7.5", width: "10.5", height: "10.5", rx: "2.75" }],
    path(
      "M7.5 4.75A2.75 2.75 0 0 1 10.25 2h5A2.75 2.75 0 0 1 18 4.75v5a2.75 2.75 0 0 1-2.75 2.75M5 10.5h.1m2.1 2.25h.1m2.1 2.25h.1M14.5 5.5h.1",
    ),
  ],
  EllipsisVertical: [
    ["circle", { cx: "10", cy: "4", r: "1.6", fill: "currentColor", stroke: "none" }],
    ["circle", { cx: "10", cy: "10", r: "1.6", fill: "currentColor", stroke: "none" }],
    ["circle", { cx: "10", cy: "16", r: "1.6", fill: "currentColor", stroke: "none" }],
  ],
  SmilePlus: [
    path("M17.75 9.5a7.75 7.75 0 1 1-8-7.25M7 8.5h.1m4.65 0h.1M7 12a3.5 3.5 0 0 0 6 0M15.5 1.5V7m-2.75-2.75h5.5"),
  ],
  FileCode: [...File, path("M8.25 10l-2 2.25 2 2.25m3.5-4.5 2 2.25-2 2.25")],
  FileImage: [...File, path("M3.75 15.5 7 12.25l2.25 2.25 3.5-3.5 3.5 3.5M7.5 8h.1")],
  FilePlay: [...File, path("M8 9.25v6L13 12.25Z")],
  FileSpreadsheet: [...File, path("M3.5 10.5h13m-13 3.75h13M10 10.5V18")],
  Files: [
    ["rect", { x: "6", y: "2", width: "11.5", height: "12.5", rx: "2.75" }],
    path("M2.5 6v9.25A2.75 2.75 0 0 0 5.25 18H13"),
  ],
  Fingerprint: [
    path(
      "M3.25 6.75a7.5 7.5 0 0 1 14.25 3c0 2-.25 3.75-.75 5M2.5 10q0 2.5-1 4M5 16q.75-2.5.75-6.25a4.25 4.25 0 1 1 8.5 0q0 5-1.5 7.5M10 9.25q0 5-1.5 8.75",
    ),
  ],
  FoldVertical: [path("M2.5 10h15M10 1.75v5.5m-3-3 3 3 3-3M10 18.25v-5.5m-3 3 3-3 3 3")],
  Forward: [path("M18 8.5 11 2.75V6C5.5 6 2 10.25 2 16.75 4.5 13 7 11 11 11v3.25Z")],
  GitBranch: [
    circle("4.5", "15.5", "2.25"),
    circle("15.5", "4.5", "2.25"),
    path("M4.5 2.25v11m11-6.5c0 5.25-8 2-9.75 6.75"),
  ],
  GitFork: [
    circle("4", "4.5", "2.25"),
    circle("16", "4.5", "2.25"),
    circle("10", "15.5", "2.25"),
    path("M4 6.75v.75a2.75 2.75 0 0 0 2.75 2.75h6.5A2.75 2.75 0 0 0 16 7.5v-.75M10 10.25v3"),
  ],
  Grab: [
    path(
      "M5.5 10V5.5a1.5 1.5 0 0 1 3 0V8m0-2.5V4a1.5 1.5 0 0 1 3 0v4m0-2.5a1.5 1.5 0 0 1 3 0v3.25m0-1.5a1.5 1.5 0 0 1 3 0V11a7 7 0 0 1-7 7H10q-3 .1-5-3l-2.75-4.25A1.5 1.5 0 0 1 4.5 9Z",
    ),
  ],
  House: [
    path(
      "M2.5 9a3 3 0 0 1 1.25-2.5l4.5-3.5a2.75 2.75 0 0 1 3.5 0l4.5 3.5A3 3 0 0 1 17.5 9v6a2.75 2.75 0 0 1-2.75 2.75H12v-4.5a2 2 0 0 0-4 0v4.5H5.25A2.75 2.75 0 0 1 2.5 15Z",
    ),
  ],
  ImageOff: [
    slash,
    path(
      "M7 2.25h7.5a3.25 3.25 0 0 1 3.25 3.25V13M3 4a3 3 0 0 0-.75 2v8.5a3.25 3.25 0 0 0 3.25 3.25h9q1 0 1.75-.5M3 16l4-4a2 2 0 0 1 3 0l1 1 1-1",
    ),
    circle("13.25", "6.75", "1.25"),
  ],
  ImagePlus: [
    path(
      "M10 2.25H5.5A3.25 3.25 0 0 0 2.25 5.5v9a3.25 3.25 0 0 0 3.25 3.25h9a3.25 3.25 0 0 0 3.25-3.25v-5M3 16l4-4a2 2 0 0 1 3 0l1 1 3-3a2 2 0 0 1 3 0l.75.75M15.5 1.5v6M12.5 4.5h6",
    ),
    circle("7", "7", "1.5"),
  ],
  Images: [
    ["rect", { x: "5.5", y: "2", width: "12.5", height: "12.5", rx: "2.75" }],
    path("M2 5.75v9.5A2.75 2.75 0 0 0 4.75 18h9.5M6.5 13.5l4-4 1.75 1.75L15.5 8l2.5 2.5M9.5 6h.1"),
  ],
  KeyboardOff: [
    slash,
    path(
      "M7.75 4h8a2.75 2.75 0 0 1 2.75 2.75v6M4 4a2.75 2.75 0 0 0-2.5 2.75v6.5A2.75 2.75 0 0 0 4.25 16H16M5 8h.1m6.4 0h.1m3.3 0h.1M7 12.5h3",
    ),
  ],
  Languages: [path("M2 5h10M7 2v3m2.75 0Q9 12 2.5 15M4.25 8Q5.75 11.5 9 13M10 18l4.25-10L18.5 18M11.5 14.5H17")],
  ListRestart: [path("M2 4h.1M6 4h11M2 9h.1M6 9h2M2 14h.1M6 14h1M10 12a4.25 4.25 0 1 1 .75 4M10 9v3h3")],
  LockKeyhole: [
    ["rect", { x: "3.5", y: "8.5", width: "13", height: "9.5", rx: "2.75" }],
    path("M6 8.5V6a4 4 0 0 1 8 0v2.5M10 13.5V15"),
    circle("10", "12.5", "1"),
  ],
  MailBadge: [mail, circle("15.75", "4.75", "2.5")],
  MailDot: [mail, ["circle", { cx: "15.75", cy: "4.75", r: "2", fill: "currentColor" }]],
  MailOpen: [
    path(
      "M2 8q0-1 .75-1.5L8.5 2.75a2.75 2.75 0 0 1 3 0l5.75 3.75Q18 7 18 8v7a2.75 2.75 0 0 1-2.75 2.75H4.75A2.75 2.75 0 0 1 2 15ZM2.5 7.5l6 4a2.75 2.75 0 0 0 3 0l6-4",
    ),
  ],
  MapPin: [path("M16.5 8.5c0 4.75-6.5 9.75-6.5 9.75s-6.5-5-6.5-9.75a6.5 6.5 0 1 1 13 0Z"), circle("10", "8.5", "2.25")],
  MapPinOff: [
    slash,
    path(
      "M4.75 4.75A6.5 6.5 0 0 0 3.5 8.5c0 4.75 6.5 9.75 6.5 9.75s2.25-1.75 4-4.25M7.25 2.5a6.5 6.5 0 0 1 9.25 6q0 1.25-.75 2.75M8 8a2.25 2.25 0 0 0 2.5 2.75",
    ),
  ],
  MessageCircleX: [
    path("M17 10a7.5 7.5 0 0 1-7.5 7.5A9 9 0 0 1 6 16.75L2 18l1.25-4A7.5 7.5 0 0 1 10 3M13 2l5 5m0-5-5 5"),
  ],
  Move: [
    path("M1.5 10h17M4 7.5 1.5 10 4 12.5m12-5 2.5 2.5-2.5 2.5M10 1.5v17M7.5 4 10 1.5 12.5 4m-5 12 2.5 2.5 2.5-2.5"),
  ],
  MoveDiagonal: [path("M3 17 17 3M3 11v6h6m2-14h6v6")],
  MoveDiagonal2: [path("M3 3l14 14M3 9V3h6m2 14h6v-6")],
  MoveHorizontal: [path("M1.75 10h16.5M6 5.75 1.75 10 6 14.25m8-8.5L18.25 10 14 14.25")],
  MoveVertical: [path("M10 1.75v16.5M5.75 6 10 1.75 14.25 6m-8.5 8L10 18.25 14.25 14")],
  Package: [path("M10 1.75 2.25 5.5v9L10 18.25l7.75-3.75v-9ZM2.25 5.5 10 9.25l7.75-3.75M10 9.25v9M6.25 3.75l7.5 3.5")],
  PackageSearch: [
    path("M17.75 8V5.5L10 1.75 2.25 5.5v9l6.5 3.25M2.25 5.5l7.25 3.75 8.25-3.75M9.5 9.25v1.25M16.25 16.25l2.25 2.25"),
    circle("13.75", "13.75", "3.25"),
  ],
  Phone: [
    path(
      "M3.75 2.5Q2 3 2 5c0 6 7 13 13 13q2 0 2.5-1.75l.5-2a1.5 1.5 0 0 0-.75-1.75L14 11a1.5 1.5 0 0 0-1.75.25L11 12.5A9.5 9.5 0 0 1 7.5 9l1.25-1.25A1.5 1.5 0 0 0 9 6L7.5 2.75A1.5 1.5 0 0 0 5.75 2Z",
    ),
  ],
  PlugZap: [
    path(
      "M4.5 3.5V8m5-4.5V8M2.25 8h9.5v2.25A4.75 4.75 0 0 1 7 15v3m0-3a4.75 4.75 0 0 1-4.75-4.75ZM17 1.75l-3.25 4.5h4.5L15 10.75",
    ),
  ],
  Pointer: [
    path(
      "M7 11V3.5a1.5 1.5 0 0 1 3 0v6-2a1.5 1.5 0 0 1 3 0v2.75V9a1.5 1.5 0 0 1 3 0v2.25V10.5a1.25 1.25 0 0 1 2.5 0V12q0 6-5.75 6h-2.5Q8 18 6.5 16.25l-4.25-5a1.5 1.5 0 0 1 2-2.25Z",
    ),
  ],
  Radio: [waves, circle("10", "10", "2.25")],
  RadioTower: [
    path(
      "M7 18l3-9 3 9m-5-3h4M6.25 4.5a4.75 4.75 0 0 0 0 6.25m7.5-6.25a4.75 4.75 0 0 1 0 6.25M4 2.25a8 8 0 0 0 0 10.75M16 2.25A8 8 0 0 1 16 13",
    ),
    circle("10", "7.5", "1.5"),
  ],
  RefreshCcw: [
    path(
      "M2 8c1-3.5 3.5-5.5 7.75-5.5 3 0 5.5 1.25 7 3.5M2 3.25V8h4.75M18 12c-1 3.5-3.5 5.5-7.75 5.5-3 0-5.5-1.25-7-3.5M18 16.75V12h-4.75",
    ),
  ],
  RotateCcwClock: History,
  RotateCcwKey: [...RotateCcw, circle("12", "8", "2.25"), path("M10.5 9.75 6.75 13.5M8 12.25l1.25 1.25")],
  RotateCw: [path("M18 8a7.75 7.75 0 1 0-.5 5M18 3.5V8h-4.5")],
  Scale: [
    path("M10 2v15.5m-4 0h8M3.25 5h13.5M4.5 5 1.5 12a3.5 3.5 0 0 0 6 0ZM1.5 12h6m8-7-3 7a3.5 3.5 0 0 0 6 0Zm-3 7h6"),
  ],
  ScanFace: [scan, path("M6.75 7v1m6.5-1v1M6.75 12a4 4 0 0 0 6.5 0")],
  ScanQrCode: [scan, path("M6 6h2.5v2.5H6Zm5.5 0H14v2.5h-2.5ZM6 11.5h2.5V14H6Zm5.5 0h.1M14 11.5V14h-2.5")],
  ScanText: [scan, path("M6 6.5h8M6 10h8m-8 3.5h5")],
  Share: [
    path(
      "M6 8H5a2.5 2.5 0 0 0-2.5 2.5v5A2.5 2.5 0 0 0 5 18h10a2.5 2.5 0 0 0 2.5-2.5v-5A2.5 2.5 0 0 0 15 8h-1M10 12.5V1.75M6.5 5.25 10 1.75l3.5 3.5",
    ),
  ],
  Shield: [shield],
  ShieldAlert: [shield, path("M10 6.5V10m0 3v.1")],
  SquareMenu: [
    ["rect", { x: "2.25", y: "2.25", width: "15.5", height: "15.5", rx: "3.25" }],
    path("M6 6.5h8M6 10h8m-8 3.5h8"),
  ],
  SquareMousePointer: [
    path(
      "M17.75 8V5.5a3.25 3.25 0 0 0-3.25-3.25h-9A3.25 3.25 0 0 0 2.25 5.5v9a3.25 3.25 0 0 0 3.25 3.25H8M8.25 8.25l10 3.5-4.75 1.75-1.75 4.75Zm5.25 5.25 4.25 4.25",
    ),
  ],
  SquarePen: [
    path(
      "M10 2.5H5.5a3 3 0 0 0-3 3v9a3 3 0 0 0 3 3h9a3 3 0 0 0 3-3V10M7 13l1-4 6.5-6.5a2.12 2.12 0 0 1 3 3L11 12Zm6.25-9.25 3 3",
    ),
  ],
  SwitchCamera: [
    path(
      "M2 7.75A2.75 2.75 0 0 1 4.75 5H6l1.75-2.5h4.5L14 5h1.25A2.75 2.75 0 0 1 18 7.75v6.5A2.75 2.75 0 0 1 15.25 17H4.75A2.75 2.75 0 0 1 2 14.25ZM6 9h8l-2-2m2 6H6l2 2",
    ),
  ],
  TextCursor: [path("M6 2.5h1a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H6m8-15h-1a3 3 0 0 0-3 3m0 9a3 3 0 0 0 3 3h1M7.5 10h5")],
  Ticket: [path("M2 4h16v3.5a2.5 2.5 0 0 0 0 5V16H2v-3.5a2.5 2.5 0 0 0 0-5ZM12 4v2m0 3v2m0 3v2")],
  UserMinus: [...user, path("M13.5 8.5h5")],
  UserRoundCog: [circle("7.5", "6", "3.75"), path("M1.75 17c0-3 2.25-4.75 5.75-4.75H9"), ...cog],
  UserX: [...user, path("M13.75 6.25l4.5 4.5m0-4.5-4.5 4.5")],
  Variable: [path("M4.25 3a13.5 13.5 0 0 0 0 14m11.5-14a13.5 13.5 0 0 1 0 14M6.5 7.5Q8.5 6 10 10t3.5 2.5m-7 0 7-5")],
  Vibrate: [
    ["rect", { x: "6", y: "2.5", width: "8", height: "15", rx: "2.5" }],
    path("M2 6.5 3 8l-1 2 1 2-1 1.5M18 6.5 17 8l1 2-1 2 1 1.5M9.5 14.5h1"),
  ],
  VideoOff: [
    slash,
    path(
      "M7.75 4.5h2.5A2.75 2.75 0 0 1 13 7.25v2.5M4 4.5a2.75 2.75 0 0 0-2.25 2.75v5.5a2.75 2.75 0 0 0 2.75 2.75h5.75q2.75 0 2.75-2.75M13 8l5-3v9l-2-1.25",
    ),
  ],
  Volume1: [path("M3.5 7h3l5-4v14l-5-4h-3ZM14.5 7a4.25 4.25 0 0 1 0 6")],
  ZapOff: [
    slash,
    path("M8.25 5.25 11.5 2l-.75 6.5H16a.75.75 0 0 1 .5 1.25L15 11.25M6.5 7 3.75 10a.8.8 0 0 0 .5 1.5h5L8.5 18l5-5"),
  ],
  ZoomIn: [...Search, path("M5.85 8.6h5.5M8.6 5.85v5.5")],
  ZoomOut: [...Search, path("M5.85 8.6h5.5")],
} satisfies Record<string, readonly IconShape[]>;

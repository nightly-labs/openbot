import type { IconShape } from "./icon-shape";

export type { IconShape } from "./icon-shape";

const activityLine = "M1.5 10h2.25L6 5.5l4 10.75L13.75 3.5 16 10h2.5";

export const Activity: readonly IconShape[] = [
  ["path", { d: activityLine }],
  [
    "path",
    {
      d: activityLine,
      "data-icon-motion": "trace",
      pathLength: "1",
      "stroke-dasharray": "0.001 1",
      "stroke-width": "3.75",
      opacity: "0",
    },
  ],
];
export const AlarmClock: readonly IconShape[] = [
  ["circle", { cx: "10", cy: "11", r: "6.75" }],
  ["path", { d: "M2 5l3-3m10 0 3 3M5 16l-1.5 2M15 16l1.5 2" }],
  ["path", { "data-icon-motion": "clock", d: "M10 7.5V11l2.25 1.5" }],
];
export const AppWindow: readonly IconShape[] = [
  ["rect", { x: "2", y: "3", width: "16", height: "14", rx: "3" }],
  ["path", { d: "M2 7.75h16" }],
  ["path", { "data-icon-motion": "indicator", d: "M5 5.5h.1" }],
  ["path", { "data-icon-motion": "indicator", d: "M7.5 5.5h.1" }],
];
export const Archive: readonly IconShape[] = [
  ["rect", { x: "2", y: "2.75", width: "16", height: "4", rx: "1.5" }],
  ["path", { d: "M3.5 7v7.5a2.75 2.75 0 0 0 2.75 2.75h7.5a2.75 2.75 0 0 0 2.75-2.75V7" }],
  ["path", { "data-icon-motion": "down", d: "M8 10.5h4" }],
];
export const ArchiveRestore: readonly IconShape[] = [
  ["rect", { x: "2", y: "2.75", width: "16", height: "4", rx: "1.5" }],
  ["path", { d: "M3.5 7v7.5a2.75 2.75 0 0 0 2.75 2.75h7.5a2.75 2.75 0 0 0 2.75-2.75V7" }],
  ["path", { "data-icon-motion": "up", d: "M10 15V9.5m-2.5 2.5L10 9.5l2.5 2.5" }],
];
export const ArrowBigUp: readonly IconShape[] = [
  ["path", { "data-icon-motion": "up", d: "M2 10l8-8 8 8h-4.5v7h-7v-7Z" }],
];
export const ArrowDown: readonly IconShape[] = [["path", { "data-icon-motion": "down", d: "M10 3v14m-6-6 6 6 6-6" }]];
export const ArrowDownWideNarrow: readonly IconShape[] = [
  ["path", { "data-icon-motion": "down", d: "M5 2.5v15m-3-3 3 3 3-3" }],
  ["path", { "data-icon-motion": "message", d: "M10 4h8" }],
  ["path", { "data-icon-motion": "message", d: "M10 8h6" }],
  ["path", { "data-icon-motion": "message", d: "M10 12h4" }],
];
export const ArrowLeft: readonly IconShape[] = [["path", { "data-icon-motion": "left", d: "M17 10H3m6-6-6 6 6 6" }]];
export const ArrowLeftToLine: readonly IconShape[] = [
  ["path", { d: "M3 3v14" }],
  ["path", { "data-icon-motion": "left", d: "M18 10H7m5-5-5 5 5 5" }],
];
export const ArrowLeftRight: readonly IconShape[] = [
  ["path", { "data-icon-motion": "right", d: "M2 6.5h15L13 2.5" }],
  ["path", { "data-icon-motion": "left", d: "M18 13.5H3l4 4" }],
];
export const ArrowRight: readonly IconShape[] = [["path", { "data-icon-motion": "right", d: "M3 10h14m-6-6 6 6-6 6" }]];
export const ArrowRightToLine: readonly IconShape[] = [
  ["path", { d: "M17 3v14" }],
  ["path", { "data-icon-motion": "right", d: "M2 10h11M8 5l5 5-5 5" }],
];
export const ArrowUp: readonly IconShape[] = [["path", { "data-icon-motion": "up", d: "M10 17V3m-6 6 6-6 6 6" }]];
export const ArrowUpRight: readonly IconShape[] = [
  ["path", { "data-icon-motion": "launch", d: "M4.5 15.5l11-11m-10 0h10v10" }],
];
export const ArrowUpToLine: readonly IconShape[] = [
  ["path", { d: "M3 3h14" }],
  ["path", { "data-icon-motion": "up", d: "M10 17V7m-5 5 5-5 5 5" }],
];
export const AtSign: readonly IconShape[] = [
  ["circle", { cx: "10", cy: "10", r: "3.5" }],
  [
    "path",
    { "data-icon-motion": "draw", pathLength: "1", d: "M13.5 6.5V12a2.25 2.25 0 0 0 4.5 0v-2a8 8 0 1 0-5.5 7.6" },
  ],
];
export const AudioLines: readonly IconShape[] = [
  ["path", { "data-icon-motion": "wave", d: "M2 8v4M18 8v4" }],
  ["path", { "data-icon-motion": "wave", d: "M6 4v12M14 6v8" }],
  ["path", { "data-icon-motion": "wave", d: "M10 2v16" }],
];
export const Ban: readonly IconShape[] = [
  ["circle", { cx: "10", cy: "10", r: "8" }],
  ["path", { "data-icon-motion": "draw", pathLength: "1", d: "M4.5 4.5l11 11" }],
];
export const Bell: readonly IconShape[] = [
  [
    "path",
    {
      "data-icon-motion": "ring",
      d: "M4.5 8a5.5 5.5 0 0 1 11 0c0 3.75 2 4.25 2 5.5 0 .75-.5 1.25-1.5 1.25H4c-1 0-1.5-.5-1.5-1.25 0-1.25 2-1.75 2-5.5Z",
    },
  ],
  ["path", { "data-icon-motion": "clapper", d: "M8 17.25a3 3 0 0 0 4 0" }],
];
export const BellOff: readonly IconShape[] = [
  [
    "path",
    {
      d: "M5 6.25C4.25 11.5 2.5 12 2.5 13.5c0 .75.5 1.25 1.5 1.25h10M8 3a5.5 5.5 0 0 1 7.5 5c0 1.5.25 2.25.75 3.25M8 17.25a3 3 0 0 0 4 0",
    },
  ],
  ["path", { "data-icon-motion": "draw", pathLength: "1", d: "M2 2l16 16" }],
];
export const Blocks: readonly IconShape[] = [
  ["rect", { x: "2", y: "3", width: "6", height: "6", rx: "1.75" }],
  ["rect", { x: "2", y: "11.5", width: "6", height: "6", rx: "1.75" }],
  ["rect", { x: "10.5", y: "11.5", width: "6", height: "6", rx: "1.75" }],
  ["path", { "data-icon-motion": "tilt", d: "M13 2l5 2-2 5-5-2Z" }],
];
export const Bold: readonly IconShape[] = [
  ["path", { "data-icon-motion": "bold", d: "M6 3h5a3.25 3.25 0 0 1 0 6.5H6Zm0 6.5h6a3.75 3.75 0 0 1 0 7.5H6Z" }],
];
export const BookMarked: readonly IconShape[] = [
  ["path", { d: "M17 17H5.5a2.5 2.5 0 1 1 0-5H17V2.5H6a3 3 0 0 0-3 3v9M16 12v5" }],
  ["path", { "data-icon-motion": "leaf", d: "M9 2.5v6l2-1.5 2 1.5v-6" }],
];
export const BookOpen: readonly IconShape[] = [
  ["path", { d: "M10 5C8 3.25 5 3 2 3.75V16c3-.75 6-.5 8 1.25 2-1.75 5-2 8-1.25V3.75C15 3 12 3.25 10 5Zm0 0v12" }],
  ["path", { "data-icon-motion": "turn-page", opacity: "0", d: "M10 5q3-2.75 7.5-2.25V15q-4.5-.5-7.5 2.25" }],
];
export const Bot: readonly IconShape[] = [
  ["path", { d: "M1 9v2m18-2v2" }],
  ["rect", { class: "icon-solid", x: "3", y: "4", width: "14", height: "12", rx: "4.5" }],
  ["path", { class: "icon-detail", "data-icon-motion": "blink", "stroke-width": "2.2", d: "M7 9.25v1.5m6-1.5v1.5" }],
];
export const Braces: readonly IconShape[] = [
  ["path", { "data-icon-motion": "right", d: "M7 2q-3 0-3 3v2q0 3-2.5 3Q4 10 4 13v2q0 3 3 3" }],
  ["path", { "data-icon-motion": "left", d: "M13 2q3 0 3 3v2q0 3 2.5 3Q16 10 16 13v2q0 3-3 3" }],
];
export const Brain: readonly IconShape[] = [
  [
    "path",
    {
      d: "M10 5a3 3 0 0 0-6 0v1a3 3 0 0 0-1 5 4 4 0 0 0 1.5 5A3 3 0 0 0 10 15V5a3 3 0 0 1 6 0v1a3 3 0 0 1 1 5 4 4 0 0 1-1.5 5A3 3 0 0 1 10 15M4 6l1.5 1M16 6l-1.5 1",
    },
  ],
  ["path", { "data-icon-motion": "draw", pathLength: "1", d: "M6.5 12q3.5 0 3.5-4 0 4 3.5 4" }],
];
export const BriefcaseBusiness: readonly IconShape[] = [
  ["path", { "data-icon-motion": "carry", d: "M7 6V4a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 13 4v2" }],
  ["rect", { class: "icon-solid", x: "2", y: "6", width: "16", height: "11", rx: "3" }],
  ["path", { class: "icon-detail", d: "M2.5 9.5Q10 13 17.5 9.5M10 11v1.5" }],
];
export const BringToFront: readonly IconShape[] = [
  ["rect", { "data-icon-motion": "grow", x: "2", y: "2", width: "11", height: "11", rx: "2.5" }],
  ["path", { "data-icon-motion": "fan", d: "M16 7a2.5 2.5 0 0 1 2 2.5v6a2.5 2.5 0 0 1-2.5 2.5h-6A2.5 2.5 0 0 1 7 16" }],
];
export const Bug: readonly IconShape[] = [
  ["path", { "data-icon-motion": "step-left", d: "M2 5l3.75 3.75M2 12h3M2 18l3.5-3" }],
  ["path", { "data-icon-motion": "step-right", d: "M18 5l-3.75 3.75M18 12h-3M18 18l-3.5-3" }],
  ["rect", { x: "5", y: "6.5", width: "10", height: "11.5", rx: "5" }],
  ["path", { d: "M7 7V5a3 3 0 0 1 6 0v2M10 12v6" }],
];
export const Building: readonly IconShape[] = [
  ["rect", { x: "4", y: "2", width: "12", height: "16", rx: "2.5" }],
  ["path", { d: "M7.75 6h.25m4 0h.25m-4.5 4H8m4 0h.25" }],
  ["path", { "data-icon-motion": "page-right", d: "M8 18v-4h4v4" }],
];
export const CalendarClock: readonly IconShape[] = [
  ["path", { d: "M8 17.5H5.5a3 3 0 0 1-3-3v-7A3.5 3.5 0 0 1 6 4h8a3.5 3.5 0 0 1 3.5 3.5M6.5 2v4m7-4v4m-11 2.5h8" }],
  ["circle", { cx: "14.25", cy: "14.25", r: "4" }],
  ["path", { "data-icon-motion": "clock", d: "M14.25 12v2.25l1.5.75" }],
];
export const CalendarDays: readonly IconShape[] = [
  [
    "rect",
    { "data-icon-motion": "leaf", class: "icon-solid", x: "2.5", y: "4", width: "15", height: "13.5", rx: "3.5" },
  ],
  ["path", { d: "M6 2v3m8-3v3" }],
  ["path", { class: "icon-detail", "data-icon-motion": "page", d: "M6 9h8m-8 4h4" }],
];
export const Camera: readonly IconShape[] = [
  [
    "path",
    {
      d: "M2 8a2.5 2.5 0 0 1 2.5-2.5H6L7.5 3h5L14 5.5h1.5A2.5 2.5 0 0 1 18 8v6.5a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 2 14.5Z",
    },
  ],
  ["circle", { "data-icon-motion": "zoom", cx: "10", cy: "11", r: "3.25" }],
];
export const ChartArea: readonly IconShape[] = [
  ["path", { d: "M2.5 2.5V15a2.5 2.5 0 0 0 2.5 2.5h12.5" }],
  ["path", { "data-icon-motion": "rise", d: "M6 13V9l3-3 3.5 3L17 4v9Z" }],
];
export const ChartNoAxesColumnIncreasing: readonly IconShape[] = [
  ["path", { "data-icon-motion": "bar", d: "M4 17V13" }],
  ["path", { "data-icon-motion": "bar", d: "M10 17V8" }],
  ["path", { "data-icon-motion": "bar", d: "M16 17V3" }],
];
export const Check: readonly IconShape[] = [
  ["path", { "data-icon-motion": "tick", pathLength: "1", d: "M3 10.25 7.5 14.75 17 5.25" }],
];
export const CheckCheck: readonly IconShape[] = [
  ["path", { "data-icon-motion": "tick", pathLength: "1", d: "M1.5 10.25l3.75 4 8-9" }],
  ["path", { "data-icon-motion": "tick", pathLength: "1", d: "M9 12.5l1.75 1.75 7.75-9" }],
];
export const ChevronDown: readonly IconShape[] = [
  ["path", { "data-icon-motion": "down", d: "M4.5 7.25 10 12.75l5.5-5.5" }],
];
export const ChevronLeft: readonly IconShape[] = [
  ["path", { "data-icon-motion": "left", d: "M12.75 4.5 7.25 10l5.5 5.5" }],
];
export const ChevronRight: readonly IconShape[] = [
  ["path", { "data-icon-motion": "right", d: "M7.25 4.5 12.75 10l-5.5 5.5" }],
];
export const ChevronUp: readonly IconShape[] = [
  ["path", { "data-icon-motion": "up", d: "M4.5 12.75 10 7.25l5.5 5.5" }],
];
export const ChevronsDownUp: readonly IconShape[] = [
  ["path", { "data-icon-motion": "down", d: "M6 3.5l4 4 4-4" }],
  ["path", { "data-icon-motion": "up", d: "M6 16.5l4-4 4 4" }],
];
export const ChevronsRight: readonly IconShape[] = [
  ["path", { "data-icon-motion": "right", d: "M4 5l5 5-5 5" }],
  ["path", { "data-icon-motion": "right", d: "M11 5l5 5-5 5" }],
];
export const ChevronsUpDown: readonly IconShape[] = [
  ["path", { "data-icon-motion": "up", d: "M6 7l4-4 4 4" }],
  ["path", { "data-icon-motion": "down", d: "M6 13l4 4 4-4" }],
];
export const Circle: readonly IconShape[] = [
  ["circle", { "data-icon-motion": "draw", pathLength: "1", cx: "10", cy: "10", r: "8" }],
];
export const CircleAlert: readonly IconShape[] = [
  ["circle", { cx: "10", cy: "10", r: "8" }],
  ["path", { d: "M10 6v4.5m0 3.5v.1" }],
];
export const CircleArrowDown: readonly IconShape[] = [
  ["circle", { cx: "10", cy: "10", r: "8" }],
  ["path", { "data-icon-motion": "down", d: "M10 6v8m-3.5-3.5L10 14l3.5-3.5" }],
];
export const CircleCheck: readonly IconShape[] = [
  ["circle", { cx: "10", cy: "10", r: "8" }],
  ["path", { d: "M6.5 10l2.25 2.25 4.75-5" }],
];
export const CircleDot: readonly IconShape[] = [
  ["circle", { cx: "10", cy: "10", r: "8" }],
  ["circle", { "data-icon-motion": "zoom", cx: "10", cy: "10", r: "3" }],
];
export const CircleFadingArrowUp: readonly IconShape[] = [
  ["path", { d: "M10 2a8 8 0 1 1-5.65 13.65M2.25 12v-.25M2.25 8v-.25M4.5 4.25l.25-.25" }],
  ["path", { "data-icon-motion": "up", d: "M10 14V6.5M6.5 10 10 6.5l3.5 3.5" }],
];
export const CirclePause: readonly IconShape[] = [
  ["circle", { cx: "10", cy: "10", r: "8" }],
  ["path", { "data-icon-motion": "bar", d: "M8 7v6" }],
  ["path", { "data-icon-motion": "bar", d: "M12 7v6" }],
];
export const CirclePlus: readonly IconShape[] = [
  ["circle", { cx: "10", cy: "10", r: "8" }],
  ["path", { "data-icon-motion": "grow", d: "M10 6.5v7M6.5 10h7" }],
];
const questionMark: readonly IconShape[] = [
  [
    "path",
    {
      "data-icon-motion": "question",
      pathLength: "1",
      d: "M7.4 7.3C7.62 6 8.66 5.3 10.1 5.3c1.58 0 2.67.9 2.67 2.27 0 2.16-2.77 2.04-2.77 3.63",
    },
  ],
  ["circle", { "data-icon-motion": "point", cx: "10", cy: "14.35", r: "1.1", fill: "currentColor", stroke: "none" }],
];

export const CircleQuestionMark: readonly IconShape[] = [
  ["circle", { class: "icon-solid", "data-icon-motion": "bulb", cx: "10", cy: "10", r: "8.15" }],
  ...questionMark,
];
export const CircleX: readonly IconShape[] = [
  ["circle", { cx: "10", cy: "10", r: "8" }],
  ["path", { "data-icon-motion": "shrink", d: "M7.5 7.5l5 5m0-5-5 5" }],
];
export const ClipboardPaste: readonly IconShape[] = [
  ["path", { d: "M7 4H5.5A2.5 2.5 0 0 0 3 6.5v9A2.5 2.5 0 0 0 5.5 18H8M13 4h1.5A2.5 2.5 0 0 1 17 6.5" }],
  ["rect", { x: "7", y: "2", width: "6", height: "4", rx: "1.5" }],
  ["rect", { "data-icon-motion": "lift", x: "10.5", y: "9", width: "7.5", height: "9", rx: "1.75" }],
];
export const Clock3: readonly IconShape[] = [
  ["circle", { cx: "10", cy: "10", r: "8" }],
  ["path", { "data-icon-motion": "clock", d: "M10 5.5V10l3 2" }],
];
export const Cloud: readonly IconShape[] = [
  ["path", { "data-icon-motion": "right", d: "M6 16a4 4 0 0 1-1.4-7.75A5.75 5.75 0 0 1 16 9a3.6 3.6 0 0 1-1 7Z" }],
];
export const Code: readonly IconShape[] = [
  ["path", { "data-icon-motion": "right", d: "M7 5 2 10l5 5" }],
  ["path", { "data-icon-motion": "left", d: "M13 5l5 5-5 5" }],
];
export const Command: readonly IconShape[] = [
  [
    "path",
    {
      "data-icon-motion": "turn",
      d: "M7 7V4.5a2.5 2.5 0 1 0-2.5 2.5h11A2.5 2.5 0 1 0 13 4.5v11a2.5 2.5 0 1 0 2.5-2.5h-11A2.5 2.5 0 1 0 7 15.5Z",
    },
  ],
];
export const Copy: readonly IconShape[] = [
  [
    "path",
    {
      "data-icon-motion": "fan",
      d: "M4 13H3.75A1.75 1.75 0 0 1 2 11.25V5a3 3 0 0 1 3-3h6.25A1.75 1.75 0 0 1 13 3.75V4",
    },
  ],
  ["rect", { "data-icon-motion": "copy", x: "6", y: "6", width: "12", height: "12", rx: "3" }],
];
export const CopyPlus: readonly IconShape[] = [
  ["path", { "data-icon-motion": "fan", d: "M4 13a2 2 0 0 1-2-2V5a3 3 0 0 1 3-3h6a2 2 0 0 1 2 2" }],
  ["rect", { x: "6", y: "6", width: "12", height: "12", rx: "3" }],
  ["path", { "data-icon-motion": "grow", d: "M12 9.5v5M9.5 12h5" }],
];
export const CornerDownLeft: readonly IconShape[] = [
  ["path", { "data-icon-motion": "return", d: "M17 4v5a3 3 0 0 1-3 3H3m4.5-4.5L3 12l4.5 4.5" }],
];
export const Cpu: readonly IconShape[] = [
  ["rect", { x: "4", y: "4", width: "12", height: "12", rx: "3" }],
  ["rect", { "data-icon-motion": "zoom", x: "8", y: "8", width: "4", height: "4", rx: "1" }],
  ["path", { d: "M7.5 2v2m5-2v2M7.5 16v2m5-2v2M2 7.5h2m-2 5h2m12-5h2m-2 5h2" }],
];
export const CreditCard: readonly IconShape[] = [
  ["rect", { x: "2", y: "3.5", width: "16", height: "13", rx: "3" }],
  ["path", { "data-icon-motion": "draw", pathLength: "1", d: "M2 8h16" }],
  ["path", { "data-icon-motion": "message", d: "M5.5 13h3" }],
];
export const Crown: readonly IconShape[] = [
  ["path", { "data-icon-motion": "up", d: "M2 5.5l4.5 3L10 3l3.5 5.5 4.5-3-1.75 9H3.75Z" }],
  ["path", { d: "M5 17.5h10" }],
];
export const DecimalsArrowRight: readonly IconShape[] = [
  ["path", { d: "M2 10h.1M5 5a2.5 2.5 0 0 1 5 0v3a2.5 2.5 0 0 1-5 0Zm8 0a2.5 2.5 0 0 1 5 0v3a2.5 2.5 0 0 1-5 0Z" }],
  ["path", { "data-icon-motion": "right", d: "M3 15.5h14m-3-3 3 3-3 3" }],
];
export const Download: readonly IconShape[] = [
  ["path", { "data-icon-motion": "drop", d: "M10 2v10.5m-4.25-4.25L10 12.5l4.25-4.25" }],
  ["path", { "data-icon-motion": "catch", d: "M2.5 13.5V15A2.5 2.5 0 0 0 5 17.5h10a2.5 2.5 0 0 0 2.5-2.5v-1.5" }],
];
export const Ellipsis: readonly IconShape[] = [
  ["circle", { "data-icon-motion": "hop", cx: "4", cy: "10", r: "1.6", fill: "currentColor", stroke: "none" }],
  ["circle", { "data-icon-motion": "hop", cx: "10", cy: "10", r: "1.6", fill: "currentColor", stroke: "none" }],
  ["circle", { "data-icon-motion": "hop", cx: "16", cy: "10", r: "1.6", fill: "currentColor", stroke: "none" }],
];
export const Eraser: readonly IconShape[] = [
  [
    "path",
    {
      "data-icon-motion": "right",
      d: "M8 17H6l-4-4a1.75 1.75 0 0 1 0-2.5l8-8a1.75 1.75 0 0 1 2.5 0l4.5 4.5a1.75 1.75 0 0 1 0 2.5L9.5 17ZM6 7l7 7",
    },
  ],
  ["path", { "data-icon-motion": "message", d: "M8 17h10" }],
];
export const ExternalLink: readonly IconShape[] = [
  ["path", { d: "M8 3H5a3 3 0 0 0-3 3v9a3 3 0 0 0 3 3h9a3 3 0 0 0 3-3v-3" }],
  ["path", { "data-icon-motion": "launch", d: "M10 10l7.5-7.5m-6.5 0h6.5V9" }],
];
export const Eye: readonly IconShape[] = [
  ["path", { d: "M1.5 10s2.75-6.25 8.5-6.25S18.5 10 18.5 10 15.75 16.25 10 16.25 1.5 10 1.5 10Z" }],
  ["circle", { "data-icon-motion": "look", cx: "10", cy: "10", r: "2.75" }],
];
export const EyeOff: readonly IconShape[] = [
  [
    "path",
    {
      d: "M5.25 5.25Q3 7 1.5 10s2.75 6.25 8.5 6.25q2.75 0 4.75-1.5M8.25 4Q15 2.5 18.5 10l-1.25 2M8 8a2.8 2.8 0 0 0 4 4",
    },
  ],
  ["path", { "data-icon-motion": "draw", pathLength: "1", d: "M2 2l16 16" }],
];
export const File: readonly IconShape[] = [
  [
    "path",
    { d: "M11 2H6a2.5 2.5 0 0 0-2.5 2.5v11A2.5 2.5 0 0 0 6 18h8a2.5 2.5 0 0 0 2.5-2.5v-8ZM11 2v3.5a2 2 0 0 0 2 2h3.5" },
  ],
  ["path", { "data-icon-motion": "sheet", d: "M7 10.5h6M7 13.5h4", opacity: "0" }],
];
export const FileDiff: readonly IconShape[] = [
  ["path", { d: "M11 2H6a2.5 2.5 0 0 0-2.5 2.5v11A2.5 2.5 0 0 0 6 18h8a2.5 2.5 0 0 0 2.5-2.5v-8ZM11 2v5.5h5.5" }],
  ["path", { "data-icon-motion": "grow", d: "M6.5 8h3m-1.5-1.5v3" }],
  ["path", { "data-icon-motion": "message", d: "M7 14h6" }],
];
export const FileInput: readonly IconShape[] = [
  ["path", { d: "M4 7V4.5A2.5 2.5 0 0 1 6.5 2H12l5 5v8.5a2.5 2.5 0 0 1-2.5 2.5h-8A2.5 2.5 0 0 1 4 15.5M12 2v5h5" }],
  ["path", { "data-icon-motion": "right", d: "M1.75 11.5H11m-3-3 3 3-3 3" }],
];
export const FilePen: readonly IconShape[] = [
  ["path", { d: "M8 18H6a2.5 2.5 0 0 1-2.5-2.5v-11A2.5 2.5 0 0 1 6 2h5l5 5v1M11 2v5h5" }],
  ["path", { "data-icon-motion": "write", d: "M10 15l5.5-5.5 2.5 2.5-5.5 5.5-3 .5Z" }],
];
export const FileText: readonly IconShape[] = [
  [
    "path",
    { d: "M11 2H6a2.5 2.5 0 0 0-2.5 2.5v11A2.5 2.5 0 0 0 6 18h8a2.5 2.5 0 0 0 2.5-2.5v-8ZM11 2v3.5a2 2 0 0 0 2 2h3.5" },
  ],
  ["path", { "data-icon-motion": "message", d: "M7 11h6m-6 3h4" }],
];
export const Film: readonly IconShape[] = [
  ["rect", { x: "2", y: "3", width: "16", height: "14", rx: "2.5" }],
  ["path", { d: "M6 3v14m8-14v14" }],
  ["path", { "data-icon-motion": "down", d: "M2 8h4m8 0h4M2 12h4m8 0h4" }],
];
export const Filter: readonly IconShape[] = [
  [
    "path",
    {
      "data-icon-motion": "lean",
      d: "M3 3.25h14a.75.75 0 0 1 .56 1.25L12 10.75v4.5l-4 2v-6.5L2.44 4.5A.75.75 0 0 1 3 3.25Z",
    },
  ],
];
export const Flame: readonly IconShape[] = [
  [
    "path",
    {
      "data-icon-motion": "flicker",
      d: "M8.75 2c5 2 4.75 6 4 7.5 2 0 2.5-1.5 2.75-2.5C20 14 15 18 10 18c-6 0-9-5.5-5-11q.25 2.5 2.5 3C10 8 10 5 8.75 2Z",
    },
  ],
];
export const FlaskConical: readonly IconShape[] = [
  ["path", { d: "M6.5 2.5h7m-6 0v5L2.75 15a1.75 1.75 0 0 0 1.5 2.75h11.5a1.75 1.75 0 0 0 1.5-2.75L12.5 7.5v-5" }],
  ["path", { "data-icon-motion": "lean", d: "M5.5 11h9" }],
  ["path", { "data-icon-motion": "letter", opacity: "0", d: "M8 14.5h.01M11.5 13h.01M10 8h.01" }],
];
export const Folder: readonly IconShape[] = [
  [
    "path",
    { "data-icon-motion": "sheet", opacity: "0", d: "M5 8V3.5A1.5 1.5 0 0 1 6.5 2h7A1.5 1.5 0 0 1 15 3.5V9M8 5h4" },
  ],
  [
    "path",
    {
      "data-icon-motion": "browse",
      d: "M2 6a3 3 0 0 1 3-3h2.5c1.75 0 2 2.25 3.75 2.25H15a3 3 0 0 1 3 3V14a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3Z",
    },
  ],
];
export const FolderInput: readonly IconShape[] = [
  ["path", { d: "M2 8V6a3 3 0 0 1 3-3h2.5c1.75 0 2 2.25 3.75 2.25H15a3 3 0 0 1 3 3V14a3 3 0 0 1-3 3H7" }],
  ["path", { "data-icon-motion": "right", d: "M1.5 12h9m-3-3 3 3-3 3" }],
];
export const FolderOpen: readonly IconShape[] = [
  ["path", { d: "M2 14V6a3 3 0 0 1 3-3h2.5c1.75 0 2 2.25 3.75 2.25h3.25A2.5 2.5 0 0 1 17 7.75V9" }],
  [
    "path",
    {
      "data-icon-motion": "close-folder",
      d: "M2.2 14.5l1.5-4A2.5 2.5 0 0 1 6 9h11a1.5 1.5 0 0 1 1.4 2l-1.6 4a3 3 0 0 1-2.8 2H4.25a2 2 0 0 1-2.05-2.5Z",
    },
  ],
];
export const FolderPlus: readonly IconShape[] = [
  ["path", { d: "M2 6a3 3 0 0 1 3-3h2.5c1.75 0 2 2.25 3.75 2.25H15a3 3 0 0 1 3 3V14a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3Z" }],
  ["path", { "data-icon-motion": "grow", d: "M10 8.5v5M7.5 11h5" }],
];
export const Folders: readonly IconShape[] = [
  [
    "path",
    { "data-icon-motion": "sheet", opacity: "0", d: "M7 7V3a1.5 1.5 0 0 1 1.5-1.5h6A1.5 1.5 0 0 1 16 3v5M10 4h3" },
  ],
  ["path", { "data-icon-motion": "stack", d: "M2 7.5V15a2.5 2.5 0 0 0 2.5 2.5H14" }],
  [
    "path",
    {
      class: "icon-solid",
      "data-icon-motion": "browse",
      d: "M5 5a2.5 2.5 0 0 1 2.5-2.5h2.25L12 5h3.5A2.5 2.5 0 0 1 18 7.5V12a2.5 2.5 0 0 1-2.5 2.5h-8A2.5 2.5 0 0 1 5 12Z",
    },
  ],
];
export const GalleryVerticalEnd: readonly IconShape[] = [
  ["rect", { "data-icon-motion": "down", x: "2", y: "8", width: "16", height: "10", rx: "2.75" }],
  ["path", { d: "M4 5h12M6 2h8" }],
];
export const Gauge: readonly IconShape[] = [
  ["path", { d: "M4 16a8 8 0 1 1 12 0Z" }],
  ["path", { "data-icon-motion": "needle", d: "M10 12l4-5" }],
];
export const Gift: readonly IconShape[] = [
  ["path", { d: "M3.5 10v5.5a2.5 2.5 0 0 0 2.5 2.5h8a2.5 2.5 0 0 0 2.5-2.5V10M10 18v-8" }],
  [
    "path",
    {
      "data-icon-motion": "unwrap",
      d: "M3.25 6h13.5A1.25 1.25 0 0 1 18 7.25v1.5A1.25 1.25 0 0 1 16.75 10H3.25A1.25 1.25 0 0 1 2 8.75v-1.5A1.25 1.25 0 0 1 3.25 6ZM10 10V6c0-6-7-5-5-1q.5 1 5 1c0-6 7-5 5-1q-.5 1-5 1",
    },
  ],
];
export const GitCommitHorizontal: readonly IconShape[] = [
  ["path", { d: "M2 10h4m8 0h4" }],
  ["circle", { "data-icon-motion": "beat", cx: "10", cy: "10", r: "4" }],
];
export const GitMerge: readonly IconShape[] = [
  ["circle", { "data-icon-motion": "relay", cx: "5", cy: "4", r: "2.25" }],
  ["circle", { "data-icon-motion": "relay", cx: "5", cy: "16", r: "2.25" }],
  ["circle", { "data-icon-motion": "relay", cx: "15", cy: "13", r: "2.25" }],
  ["path", { d: "M5 6.25v7.5" }],
  ["path", { "data-icon-motion": "draw", pathLength: "1", d: "M5 7q.5 6 7.75 6" }],
];
export const GitPullRequest: readonly IconShape[] = [
  ["circle", { "data-icon-motion": "relay", cx: "4.5", cy: "4.5", r: "2.25" }],
  ["circle", { "data-icon-motion": "relay", cx: "4.5", cy: "15.5", r: "2.25" }],
  ["circle", { "data-icon-motion": "relay", cx: "15.5", cy: "15.5", r: "2.25" }],
  ["path", { d: "M4.5 6.75v6.5" }],
  ["path", { "data-icon-motion": "draw", pathLength: "1", d: "M15.5 13.25V8a3.5 3.5 0 0 0-3.5-3.5h-2" }],
  ["path", { "data-icon-motion": "left", d: "M12.5 2L10 4.5 12.5 7" }],
];
export const Globe2: readonly IconShape[] = [
  ["circle", { cx: "10", cy: "10", r: "8" }],
  ["path", { d: "M2 10h16" }],
  ["path", { "data-icon-motion": "longitude", d: "M10 2c-4.5 3.7-4.5 12.3 0 16 4.5-3.7 4.5-12.3 0-16Z" }],
];
export const GripVertical: readonly IconShape[] = [
  ["path", { "data-icon-motion": "up", d: "M7 4h.3M7 10h.3M7 16h.3" }],
  ["path", { "data-icon-motion": "down", d: "M13 4h.3M13 10h.3M13 16h.3" }],
];
export const Group: readonly IconShape[] = [
  ["path", { d: "M2 6V2h4m8 0h4v4M2 14v4h4m8 0h4v-4" }],
  ["rect", { "data-icon-motion": "shrink", x: "5.5", y: "5.5", width: "6", height: "6", rx: "1.5" }],
  ["path", { "data-icon-motion": "shrink", d: "M14.5 9v5.5H9" }],
];
export const Hand: readonly IconShape[] = [
  [
    "path",
    {
      "data-icon-motion": "ring",
      d: "M5.5 10V5a1.5 1.5 0 0 1 3 0v3-5a1.5 1.5 0 0 1 3 0v5-4a1.5 1.5 0 0 1 3 0v5-2a1.5 1.5 0 0 1 3 0v5a6 6 0 0 1-6 6h-1c-4 0-5.5-3-8-6.5a1.5 1.5 0 0 1 2.25-2Z",
    },
  ],
];
export const HardDrive: readonly IconShape[] = [
  ["path", { d: "M2 12l2-7a2.5 2.5 0 0 1 2.5-2h7A2.5 2.5 0 0 1 16 5l2 7" }],
  ["rect", { x: "2", y: "10.5", width: "16", height: "6.5", rx: "2.5" }],
  ["path", { "data-icon-motion": "indicator", d: "M5.5 13.75h.1" }],
  ["path", { "data-icon-motion": "indicator", d: "M8.6 13.75h.1" }],
];
export const Hash: readonly IconShape[] = [
  ["path", { "data-icon-motion": "up", d: "M7.5 2 5 18" }],
  ["path", { "data-icon-motion": "down", d: "M15 2l-2.5 16" }],
  ["path", { "data-icon-motion": "right", d: "M2.5 7H18" }],
  ["path", { "data-icon-motion": "left", d: "M2 13h15.5" }],
];
export const Heart: readonly IconShape[] = [
  [
    "path",
    { "data-icon-motion": "beat", d: "M10 17S2 12.5 2 7.5a4.5 4.5 0 0 1 8-2.8 4.5 4.5 0 0 1 8 2.8c0 5-8 9.5-8 9.5Z" },
  ],
];
export const HeartPulse: readonly IconShape[] = [
  ["path", { d: "M4 12Q2 10 2 7.5a4.5 4.5 0 0 1 8-2.8 4.5 4.5 0 0 1 8 2.8c0 5-8 9.5-8 9.5l-2.25-1.5" }],
  ["path", { "data-icon-motion": "pulse", d: "M2 11h5l2-3 2 5 2-3h4" }],
];
export const Highlighter: readonly IconShape[] = [
  ["path", { "data-icon-motion": "write", d: "M11 2 4.5 8.5v3L3 13l4 4 1.5-1.5h3L18 9M6 7l7 7M4.5 14.5 2 17h5" }],
];
export const History: readonly IconShape[] = [
  ["path", { d: "M2 8a7.75 7.75 0 1 1 .5 5M2 3.5V8h4.5" }],
  ["path", { "data-icon-motion": "history", d: "M10 5.5V10l3 2" }],
];
export const Hourglass: readonly IconShape[] = [
  [
    "path",
    {
      "data-icon-motion": "turn",
      d: "M4 2h12M4 18h12M5 2v2.5C5 7.75 9 9 9 10s-4 2.25-4 5.5V18m10 0v-2.5c0-3.25-4-4.5-4-5.5s4-2.25 4-5.5V2",
    },
  ],
];
export const Image: readonly IconShape[] = [
  ["rect", { x: "2.25", y: "2.25", width: "15.5", height: "15.5", rx: "3.25" }],
  ["path", { d: "M3 16l4-4a2 2 0 0 1 3 0l1 1 3-3a2 2 0 0 1 3 0l.75.75" }],
  ["circle", { "data-icon-motion": "zoom", cx: "7", cy: "7", r: "1.5" }],
];
export const Inbox: readonly IconShape[] = [
  [
    "path",
    {
      d: "M2 11l2.5-6.25A2.75 2.75 0 0 1 7 3h6a2.75 2.75 0 0 1 2.5 1.75L18 11v3a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3ZM2 11h4.5a3.75 3.75 0 0 0 7 0H18",
    },
  ],
  ["path", { "data-icon-motion": "letter", d: "M10 5.75v4.75M7.75 8.25 10 10.5l2.25-2.25", opacity: "0" }],
];
export const Info: readonly IconShape[] = [
  ["circle", { cx: "10", cy: "10", r: "8.15" }],
  ["path", { "data-icon-motion": "draw", pathLength: "1", d: "M8.8 9.2H10v5" }],
  ["path", { "data-icon-motion": "grow", d: "M8.4 14.2h3.2" }],
  ["circle", { "data-icon-motion": "info-dot", cx: "10", cy: "5.9", r: "1.1", fill: "currentColor", stroke: "none" }],
];
export const KeyRound: readonly IconShape[] = [
  ["path", { "data-icon-motion": "turn-key", d: "M7.75 8.5A5.25 5.25 0 1 1 11.5 12L9 14.5H6.5V17H2v-3Z" }],
  ["path", { "data-icon-motion": "turn-key", d: "M13.75 6.25h.1" }],
];
export const KeySquare: readonly IconShape[] = [
  [
    "path",
    {
      "data-icon-motion": "turn-key",
      d: "M8 8.5V5.25A3.25 3.25 0 0 1 11.25 2h3.5A3.25 3.25 0 0 1 18 5.25v3.5A3.25 3.25 0 0 1 14.75 12H11.5L9 14.5H6.5V17H2v-3Z",
    },
  ],
  ["path", { "data-icon-motion": "turn-key", d: "M14 6h.1" }],
];
export const Keyboard: readonly IconShape[] = [
  ["rect", { x: "1.5", y: "4", width: "17", height: "12", rx: "2.75" }],
  ["path", { "data-icon-motion": "indicator", d: "M5 7.5h.1m-.1 2.5h.1" }],
  ["path", { "data-icon-motion": "indicator", d: "M8.3 7.5h.1m-.1 2.5h.1" }],
  ["path", { "data-icon-motion": "indicator", d: "M11.6 7.5h.1m-.1 2.5h.1" }],
  ["path", { "data-icon-motion": "indicator", d: "M14.9 7.5h.1m-.1 2.5h.1" }],
  ["path", { "data-icon-motion": "tap", d: "M7 13h6" }],
];
export const Laptop: readonly IconShape[] = [
  ["path", { "data-icon-motion": "rise", d: "M3.5 13V6A2.5 2.5 0 0 1 6 3.5h8A2.5 2.5 0 0 1 16.5 6v7" }],
  ["path", { d: "M2 13.5h16v.5a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 2 14Z" }],
];
export const Layers: readonly IconShape[] = [
  ["path", { "data-icon-motion": "up", d: "M2 6l7-3.5a2.3 2.3 0 0 1 2 0L18 6l-7 3.5a2.3 2.3 0 0 1-2 0Z" }],
  ["path", { d: "M2 10l7 3.5a2.3 2.3 0 0 0 2 0l7-3.5" }],
  ["path", { "data-icon-motion": "down", d: "M2 14l7 3.5a2.3 2.3 0 0 0 2 0l7-3.5" }],
];
export const LayoutDashboard: readonly IconShape[] = [
  ["rect", { "data-icon-motion": "panel", x: "2.5", y: "2.5", width: "6", height: "6", rx: "1.8" }],
  ["rect", { "data-icon-motion": "panel", x: "2.5", y: "11.5", width: "6", height: "6", rx: "1.8" }],
  ["rect", { "data-icon-motion": "panel", x: "11.5", y: "11.5", width: "6", height: "6", rx: "1.8" }],
  [
    "path",
    { "data-icon-motion": "twinkle", d: "M14.5 2q.55 2.95 3.5 3.5-2.95.55-3.5 3.5-.55-2.95-3.5-3.5 2.95-.55 3.5-3.5Z" },
  ],
];
export const LayoutGrid: readonly IconShape[] = [
  ["rect", { "data-icon-motion": "tile", x: "2.5", y: "2.5", width: "6", height: "6", rx: "1.8" }],
  ["rect", { "data-icon-motion": "tile", x: "11.5", y: "2.5", width: "6", height: "6", rx: "1.8" }],
  ["rect", { "data-icon-motion": "tile", x: "2.5", y: "11.5", width: "6", height: "6", rx: "1.8" }],
  ["rect", { "data-icon-motion": "tile", x: "11.5", y: "11.5", width: "6", height: "6", rx: "1.8" }],
];
export const LetterText: readonly IconShape[] = [
  ["path", { d: "M1.5 16 7 3l5.5 13M3.5 12h7" }],
  ["path", { "data-icon-motion": "message", d: "M13 6h5" }],
  ["path", { "data-icon-motion": "message", d: "M14 10h4" }],
  ["path", { "data-icon-motion": "message", d: "M15.5 14H18" }],
];
export const LifeBuoy: readonly IconShape[] = [
  ["circle", { cx: "10", cy: "10", r: "8" }],
  ["circle", { cx: "10", cy: "10", r: "3.25" }],
  [
    "path",
    {
      "data-icon-motion": "turn",
      d: "M4.5 4.5l3.25 3.25M12.25 12.25l3.25 3.25M4.5 15.5l3.25-3.25M12.25 7.75l3.25-3.25",
    },
  ],
];
export const Link2: readonly IconShape[] = [
  ["path", { "data-icon-motion": "land", d: "M8.75 12a4 4 0 0 1 0-5.65l3-3a4 4 0 0 1 5.65 5.65l-1.5 1.5" }],
  ["path", { "data-icon-motion": "launch", d: "M11.25 8a4 4 0 0 1 0 5.65l-3 3A4 4 0 0 1 2.6 11l1.5-1.5" }],
];
export const Link2Off: readonly IconShape[] = [
  ["path", { "data-icon-motion": "draw", pathLength: "1", d: "M2 2l16 16" }],
  ["path", { "data-icon-motion": "launch", d: "M9.5 5l2-2a4 4 0 0 1 5.65 5.65L15.5 10.5" }],
  ["path", { "data-icon-motion": "land", d: "M4.5 9.5l-1.75 1.75a4 4 0 0 0 5.65 5.65l2-2" }],
];
export const List: readonly IconShape[] = [
  ["path", { d: "M2.5 4h.1m-.1 6h.1m-.1 6h.1" }],
  ["path", { "data-icon-motion": "message", d: "M6.5 4h11" }],
  ["path", { "data-icon-motion": "message", d: "M6.5 10h11" }],
  ["path", { "data-icon-motion": "message", d: "M6.5 16h11" }],
];
export const ListChecks: readonly IconShape[] = [
  ["path", { "data-icon-motion": "tick", pathLength: "1", d: "M2 5l1.5 1.5 3-3" }],
  ["path", { "data-icon-motion": "tick", pathLength: "1", d: "M2 14l1.5 1.5 3-3" }],
  ["path", { d: "M10 5.5h8m-8 9h8" }],
];
export const loaderCirclePath = "M18 10a8 8 0 1 1-8-8";
export const LoaderCircle: readonly IconShape[] = [["path", { d: loaderCirclePath }]];
export const Lock: readonly IconShape[] = [
  ["rect", { x: "3.5", y: "8.5", width: "13", height: "9.5", rx: "2.75" }],
  ["path", { "data-icon-motion": "shackle", d: "M6 8.5V6a4 4 0 0 1 8 0v2.5" }],
  ["path", { d: "M10 12.25v2" }],
];
export const LockOpen: readonly IconShape[] = [
  ["rect", { x: "3.5", y: "8.5", width: "13", height: "9.5", rx: "2.75" }],
  ["path", { "data-icon-motion": "relock", d: "M6 8.5V6a4 4 0 0 1 8 0" }],
  ["path", { d: "M10 12.25v2" }],
];
export const LogIn: readonly IconShape[] = [
  ["path", { d: "M11 2.5h3.5a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H11" }],
  ["path", { "data-icon-motion": "right", d: "M2 10h10m-4-4 4 4-4 4" }],
];
export const LogOut: readonly IconShape[] = [
  ["path", { d: "M9 2.5H5.5a3 3 0 0 0-3 3v9a3 3 0 0 0 3 3H9" }],
  ["path", { "data-icon-motion": "right", d: "M8 10h10m-4-4 4 4-4 4" }],
];
export const Mail: readonly IconShape[] = [
  ["rect", { class: "icon-solid", x: "2", y: "4.5", width: "16", height: "11", rx: "2.5" }],
  [
    "path",
    {
      class: "icon-detail",
      "data-icon-motion": "flap",
      "vector-effect": "non-scaling-stroke",
      d: "m2.75 5.5 6 4.25a2.1 2.1 0 0 0 2.5 0L17.25 5.5",
    },
  ],
];
export const MapIcon: readonly IconShape[] = [
  ["path", { "data-icon-motion": "page-left", d: "M7 2.5 2 5v12.5L7 15" }],
  ["path", { d: "M7 2.5L13 5v12.5L7 15Z" }],
  ["path", { "data-icon-motion": "page-right", d: "M13 5l5-2.5V15l-5 2.5" }],
];
export const Maximize2: readonly IconShape[] = [
  ["path", { "data-icon-motion": "launch", d: "M11 3h6v6m-6 0 6-6" }],
  ["path", { "data-icon-motion": "land", d: "M9 17H3v-6m6 0-6 6" }],
];
export const Megaphone: readonly IconShape[] = [
  ["path", { "data-icon-motion": "announce", d: "M2 7.5h4L15 3v12.5L6 12H2ZM6 7.5V12l2 5.5H5L3.5 12" }],
  ["path", { "data-icon-motion": "sound", d: "M17.75 7.25q1.25 2 0 4" }],
];
export const MemoryStick: readonly IconShape[] = [
  ["path", { "data-icon-motion": "wave", d: "M6 8v2" }],
  ["path", { "data-icon-motion": "wave", d: "M10 8v2" }],
  ["path", { "data-icon-motion": "wave", d: "M14 8v2" }],
  ["rect", { x: "2", y: "4", width: "16", height: "10", rx: "2" }],
  ["path", { d: "M4 14v2m3-2v2m3-2v2m3-2v2m3-2v2" }],
];
export const MessageCircle: readonly IconShape[] = [
  [
    "path",
    {
      class: "icon-solid",
      d: "M10 2.5c4.9 0 8 3 8 7.25S14.9 17 10 17a10 10 0 0 1-3.75-.7L2.5 18l1-4A7 7 0 0 1 2 9.75C2 5.5 5.1 2.5 10 2.5Z",
    },
  ],
  ["path", { class: "icon-detail", "data-icon-motion": "reply-line", d: "M6.5 8h7" }],
  ["path", { class: "icon-detail", "data-icon-motion": "reply-line", d: "M6.5 11.5h4" }],
];
export const MessageCirclePlus: readonly IconShape[] = [
  ["path", { d: "M17 10a7.5 7.5 0 0 1-7.5 7.5A9 9 0 0 1 6 16.75L2 18l1.25-4A7.5 7.5 0 0 1 10 3" }],
  ["path", { "data-icon-motion": "grow", d: "M15.5 1.5v6M12.5 4.5h6" }],
];
export const MessageCircleQuestionMark: readonly IconShape[] = [
  [
    "path",
    {
      d: "M18 9.6c0 4.5-3.25 7.75-8 7.75q-2.15 0-3.7-.7L2.4 18l1.1-4.1A7.4 7.4 0 0 1 2 9.6C2 5.3 5.3 2 10 2s8 3.3 8 7.6Z",
    },
  ],
  ...questionMark,
];
export const MessageSquare: readonly IconShape[] = [
  ["path", { d: "M5.5 3h9A3.5 3.5 0 0 1 18 6.5V12a3.5 3.5 0 0 1-3.5 3.5H7L2 18V6.5A3.5 3.5 0 0 1 5.5 3Z" }],
  [
    "path",
    { "data-icon-motion": "typing", d: "M6 9.5h.01M10 9.5h.01M14 9.5h.01", opacity: "0", "stroke-width": "2.2" },
  ],
];
export const MessageSquareReply: readonly IconShape[] = [
  ["path", { d: "M2 8V5.5a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3V12a3 3 0 0 1-3 3h-3l-4 3" }],
  ["path", { "data-icon-motion": "left", d: "M5 10l-3 3 3 3M2 13h8" }],
];
export const MessageSquareText: readonly IconShape[] = [
  ["path", { d: "M5.5 3h9A3.5 3.5 0 0 1 18 6.5V12a3.5 3.5 0 0 1-3.5 3.5H7L2 18V6.5A3.5 3.5 0 0 1 5.5 3Z" }],
  ["path", { "data-icon-motion": "message", d: "M6.5 7.5h7m-7 3.5h4" }],
];
export const MessagesSquare: readonly IconShape[] = [
  [
    "path",
    {
      "data-icon-motion": "fan",
      d: "M4.5 2.5h7A2.5 2.5 0 0 1 14 5v4a2.5 2.5 0 0 1-2.5 2.5h-6L2 14V5a2.5 2.5 0 0 1 2.5-2.5Z",
    },
  ],
  ["path", { "data-icon-motion": "copy", d: "M17.5 7.5V18L14 15.5H8" }],
];
export const Mic: readonly IconShape[] = [
  ["rect", { "data-icon-motion": "voice", x: "6.75", y: "2", width: "6.5", height: "10", rx: "3.25" }],
  ["path", { d: "M3.5 9a6.5 6.5 0 0 0 13 0M10 15.5V18" }],
  ["path", { "data-icon-motion": "broadcast", opacity: "0", d: "M3 3.5q-1 1.5 0 3M17 3.5q1 1.5 0 3" }],
];
export const MicOff: readonly IconShape[] = [
  [
    "path",
    {
      d: "M6.75 6.75v2a3.25 3.25 0 0 0 5.5 2.35M8.5 2.5A3.25 3.25 0 0 1 13.25 5v2.5M3.5 9a6.5 6.5 0 0 0 11 4.75M16.5 9l-.25 1.75M10 15.5V18",
    },
  ],
  ["path", { "data-icon-motion": "draw", pathLength: "1", d: "M2 2l16 16" }],
];
export const Minimize2: readonly IconShape[] = [
  ["path", { "data-icon-motion": "retract", d: "M17 9h-6V3m0 6 6-6" }],
  ["path", { "data-icon-motion": "retract", d: "M3 11h6v6m0-6-6 6" }],
];
export const Minus: readonly IconShape[] = [["path", { "data-icon-motion": "shrink", d: "M3 10h14" }]];
export const Monitor: readonly IconShape[] = [
  ["rect", { "data-icon-motion": "rise", x: "2", y: "2.75", width: "16", height: "11.5", rx: "2.75" }],
  ["path", { d: "M10 14.25v3.25M6.5 17.5h7" }],
];
export const MonitorSmartphone: readonly IconShape[] = [
  [
    "path",
    {
      d: "M8.5 13H4.25A2.5 2.5 0 0 1 1.75 10.5V5.25a2.5 2.5 0 0 1 2.5-2.5H13a2.5 2.5 0 0 1 2.5 2.5M8 13v3.5m-3 0h3.75",
    },
  ],
  ["rect", { "data-icon-motion": "vibrate", x: "11.5", y: "7.5", width: "6.75", height: "10", rx: "1.75" }],
];
export const Moon: readonly IconShape[] = [
  ["path", { "data-icon-motion": "tilt", d: "M17.75 11.5A7.9 7.9 0 1 1 8.5 2.25a7 7 0 0 0 9.25 9.25Z" }],
  ["path", { "data-icon-motion": "glint", opacity: "0", d: "M14.75 2v5M12.25 4.5h5" }],
];
export const mousePointerPath = "M3 2.5l14 6-6 2.5L8.5 17Z";
export const MousePointer2: readonly IconShape[] = [["path", { "data-icon-motion": "tap", d: mousePointerPath }]];
export const MousePointerClick: readonly IconShape[] = [
  ["path", { "data-icon-motion": "tap", d: "M8 8l10 4-4.25 1.75L12 18Z" }],
  ["path", { "data-icon-motion": "grow", d: "M3 3l2 2M8 1.5v3M1.5 8h3M3 13l2-2M11 5l2-2" }],
];
export const Network: readonly IconShape[] = [
  ["rect", { "data-icon-motion": "relay", x: "7", y: "2", width: "6", height: "5", rx: "1.5" }],
  ["rect", { "data-icon-motion": "relay", x: "2", y: "13", width: "6", height: "5", rx: "1.5" }],
  ["rect", { "data-icon-motion": "relay", x: "12", y: "13", width: "6", height: "5", rx: "1.5" }],
  ["path", { d: "M10 7v3m-5 3v-3h10v3" }],
];
export const OctagonX: readonly IconShape[] = [
  ["path", { d: "M6.75 2h6.5L18 6.75v6.5L13.25 18h-6.5L2 13.25v-6.5ZM7.5 7.5l5 5m0-5-5 5" }],
];
export const Option: readonly IconShape[] = [
  ["path", { d: "M2 4h4l7 12h5" }],
  ["path", { "data-icon-motion": "tap", d: "M12 4h6" }],
];
export const Palette: readonly IconShape[] = [
  ["path", { d: "M10 2a8 8 0 0 0 0 16c3 0-.25-3.5 2-5 1.75-1.25 6 1.25 6-3a8 8 0 0 0-8-8Z" }],
  ["circle", { "data-icon-motion": "swatch", cx: "5.6", cy: "11.3", r: "1.05", fill: "currentColor", stroke: "none" }],
  ["circle", { "data-icon-motion": "swatch", cx: "6.55", cy: "7.1", r: "1.05", fill: "currentColor", stroke: "none" }],
  ["circle", { "data-icon-motion": "swatch", cx: "10.3", cy: "5.65", r: "1.05", fill: "currentColor", stroke: "none" }],
  ["circle", { "data-icon-motion": "swatch", cx: "14.05", cy: "8", r: "1.05", fill: "currentColor", stroke: "none" }],
];
export const PanelLeft: readonly IconShape[] = [
  ["rect", { x: "2", y: "3", width: "16", height: "14", rx: "3" }],
  ["path", { "data-icon-motion": "right", d: "M7.5 3v14" }],
];
export const PanelRight: readonly IconShape[] = [
  ["rect", { x: "2", y: "3", width: "16", height: "14", rx: "3" }],
  ["path", { "data-icon-motion": "left", d: "M12.5 3v14" }],
];
export const PanelTop: readonly IconShape[] = [
  ["rect", { x: "2", y: "3", width: "16", height: "14", rx: "3" }],
  ["path", { "data-icon-motion": "down", d: "M2 8h16" }],
];
export const Paperclip: readonly IconShape[] = [
  [
    "path",
    {
      "data-icon-motion": "draw",
      pathLength: "1",
      d: "M16.5 9l-7.25 7.25a4.25 4.25 0 0 1-6-6l7.5-7.5a3 3 0 0 1 4.25 4.25L8 14a1.5 1.5 0 0 1-2.1-2.1L12 5.75",
    },
  ],
];
export const Pause: readonly IconShape[] = [
  ["rect", { "data-icon-motion": "right", x: "4", y: "3", width: "4", height: "14", rx: "1.25" }],
  ["rect", { "data-icon-motion": "left", x: "12", y: "3", width: "4", height: "14", rx: "1.25" }],
];
export const Pencil: readonly IconShape[] = [
  [
    "path",
    {
      "data-icon-motion": "write",
      d: "M3 12.75 13.2 2.6a2 2 0 0 1 2.8 0L17.4 4a2 2 0 0 1 0 2.8L7.25 17 2 18ZM11.5 4.5l4 4",
    },
  ],
];
export const PencilLine: readonly IconShape[] = [
  ["path", { "data-icon-motion": "reply-line", d: "M10.5 17H18" }],
  ["path", { "data-icon-motion": "write", d: "M3 12 13 2a2 2 0 0 1 2.8 0L17 3.2a2 2 0 0 1 0 2.8L7 16l-5 1ZM11 4l4 4" }],
];
export const PictureInPicture2: readonly IconShape[] = [
  ["path", { d: "M8.5 17H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v2" }],
  ["rect", { "data-icon-motion": "grow", x: "10.5", y: "10.5", width: "7.5", height: "6.5", rx: "1.75" }],
];
export const Pin: readonly IconShape[] = [
  ["path", { "data-icon-motion": "land", d: "M8 5.5 13 2l5 5-3.5 5-1.5 4-9-9ZM8.5 11.5 2 18" }],
];
export const PinOff: readonly IconShape[] = [
  ["path", { d: "M2 2l16 16" }],
  ["path", { "data-icon-motion": "launch", d: "M8 5.5 13 2l5 5-3.5 5M5 7l-1 0 9 9 1-2m-5.5-2.5L2 18" }],
];
export const Pipette: readonly IconShape[] = [
  ["path", { d: "M12 7l-8.5 8.5L2 18l3.75-.75L15 8M9 5l6 6" }],
  ["path", { "data-icon-motion": "land", d: "M11 7l4-4a2 2 0 0 1 3 3l-4 4" }],
];
export const Play: readonly IconShape[] = [
  [
    "path",
    {
      "data-icon-motion": "right",
      d: "M4.5 4.25a1.5 1.5 0 0 1 2.25-1.3l9.75 5.75a1.5 1.5 0 0 1 0 2.6l-9.75 5.75a1.5 1.5 0 0 1-2.25-1.3Z",
    },
  ],
];
export const Plug: readonly IconShape[] = [
  ["path", { "data-icon-motion": "rise", d: "M6.5 2v4m7-4v4" }],
  ["path", { d: "M5 6h10v3a5 5 0 0 1-10 0ZM10 14v4" }],
];
export const Plus: readonly IconShape[] = [
  ["path", { "data-icon-motion": "grow", d: "M3 10h14" }],
  ["path", { "data-icon-motion": "grow", d: "M10 3v14" }],
];
export const Power: readonly IconShape[] = [
  ["path", { "data-icon-motion": "draw", pathLength: "1", d: "M5.5 4.5a7.5 7.5 0 1 0 9 0" }],
  ["path", { "data-icon-motion": "down", d: "M10 2v7" }],
];
export const Puzzle: readonly IconShape[] = [
  [
    "path",
    {
      "data-icon-motion": "fit",
      d: "M5 4.5h4a2.25 2.25 0 1 1 4.5 0h4v4a2.25 2.25 0 1 0 0 4.5v4H13a2.25 2.25 0 1 0-4.5 0H5v-4a2.25 2.25 0 1 1 0-4.5Z",
    },
  ],
];
export const Redo2: readonly IconShape[] = [
  ["path", { "data-icon-motion": "return", d: "M13 3l5 5-5 5M18 8H8a5 5 0 0 0-5 5v3" }],
];
export const RefreshCw: readonly IconShape[] = [
  [
    "path",
    {
      "data-icon-motion": "turn",
      d: "M2.5 8A7.75 7.75 0 0 1 17 6.5l.5 1.25M13 7.75h4.5v-4.5M17.5 12A7.75 7.75 0 0 1 3 13.5l-.5-1.25M7 12.25H2.5v4.5",
    },
  ],
];
export const Reload: readonly IconShape[] = [
  ["path", { "data-icon-motion": "turn", d: "M18 8a7.75 7.75 0 1 0-.5 5M18 3.5V8h-4.5" }],
];
export const Repeat: readonly IconShape[] = [
  ["path", { "data-icon-motion": "right", d: "M2.5 9V8a3 3 0 0 1 3-3H17l-3-3M17 5l-3 3" }],
  ["path", { "data-icon-motion": "left", d: "M17.5 11v1a3 3 0 0 1-3 3H3l3 3M3 15l3-3" }],
];
export const Reply: readonly IconShape[] = [
  ["path", { "data-icon-motion": "left", d: "M8 4 2 10l6 6v-3.5c4.5 0 7.5 1 10 4C17.5 10 14 7.5 8 7.5Z" }],
];
export const ReplyAll: readonly IconShape[] = [
  ["path", { d: "M6 4l-5 6 5 6" }],
  ["path", { "data-icon-motion": "left", d: "M11 5l-5 5 5 5v-3c3.5 0 5.75 1.5 7.5 4Q18 8.5 11 8Z" }],
];
export const RotateCcw: readonly IconShape[] = [
  ["path", { "data-icon-motion": "rewind", d: "M2 8a7.75 7.75 0 1 1 .5 5M2 3.5V8h4.5" }],
];
export const Rows2: readonly IconShape[] = [
  ["rect", { x: "2", y: "3", width: "16", height: "14", rx: "3" }],
  ["path", { "data-icon-motion": "scan", d: "M2 10h16" }],
];
export const Scan: readonly IconShape[] = [
  ["path", { d: "M2 7V5a3 3 0 0 1 3-3h2m6 0h2a3 3 0 0 1 3 3v2M2 13v2a3 3 0 0 0 3 3h2m6 0h2a3 3 0 0 0 3-3v-2" }],
  ["path", { "data-icon-motion": "scan", d: "M3 10h14", opacity: "0" }],
];
export const ScanLine: readonly IconShape[] = [
  ["path", { d: "M2 7V5a3 3 0 0 1 3-3h2m6 0h2a3 3 0 0 1 3 3v2M2 13v2a3 3 0 0 0 3 3h2m6 0h2a3 3 0 0 0 3-3v-2" }],
  ["path", { "data-icon-motion": "scan", d: "M2 10h16" }],
];
export const Scissors: readonly IconShape[] = [
  ["circle", { "data-icon-motion": "snip", cx: "5", cy: "5.5", r: "2.75" }],
  ["circle", { "data-icon-motion": "snip", cx: "5", cy: "14.5", r: "2.75" }],
  ["path", { "data-icon-motion": "snip", d: "M7.25 7.25 17 15" }],
  ["path", { "data-icon-motion": "snip", d: "M7.25 12.75 17 5" }],
];
export const Search: readonly IconShape[] = [
  ["circle", { cx: "8.6", cy: "8.6", r: "6.1" }],
  ["path", { d: "M13.25 13.25l4.25 4.25" }],
];
export const Send: readonly IconShape[] = [
  [
    "path",
    {
      "data-icon-motion": "fly",
      d: "M2.25 8.75 17 2.25a.6.6 0 0 1 .8.8L11.25 17.8a.6.6 0 0 1-1.1-.06L8 12l-5.75-2.15a.6.6 0 0 1 0-1.1ZM8 12l5-5",
    },
  ],
];
export const SendToBack: readonly IconShape[] = [
  ["path", { "data-icon-motion": "fan", d: "M4 13a2.5 2.5 0 0 1-2-2.5v-6A2.5 2.5 0 0 1 4.5 2h6A2.5 2.5 0 0 1 13 4" }],
  ["rect", { "data-icon-motion": "shrink", x: "7", y: "7", width: "11", height: "11", rx: "2.5" }],
];
export const Server: readonly IconShape[] = [
  ["rect", { x: "2", y: "2", width: "16", height: "6.5", rx: "2.25" }],
  ["rect", { x: "2", y: "11.5", width: "16", height: "6.5", rx: "2.25" }],
  ["path", { "data-icon-motion": "indicator", d: "M5.5 5.25h.5" }],
  ["path", { "data-icon-motion": "indicator", d: "M5.5 14.75h.5" }],
  ["path", { "data-icon-motion": "load", opacity: "0", d: "M10 5.25h4.5" }],
  ["path", { "data-icon-motion": "load", opacity: "0", d: "M10 14.75h4.5" }],
];
export const Settings: readonly IconShape[] = [
  [
    "path",
    {
      class: "icon-solid",
      d: "M8.51 3.72L9.05 1.65 10.95 1.65 11.49 3.72A6.45 6.45 0 0 1 13.38 4.51L15.23 3.42 16.58 4.77 15.49 6.62A6.45 6.45 0 0 1 16.28 8.51L18.35 9.05 18.35 10.95 16.28 11.49A6.45 6.45 0 0 1 15.49 13.38L16.58 15.23 15.23 16.58 13.38 15.49A6.45 6.45 0 0 1 11.49 16.28L10.95 18.35 9.05 18.35 8.51 16.28A6.45 6.45 0 0 1 6.62 15.49L4.77 16.58 3.42 15.23 4.51 13.38A6.45 6.45 0 0 1 3.72 11.49L1.65 10.95 1.65 9.05 3.72 8.51A6.45 6.45 0 0 1 4.51 6.62L3.42 4.77 4.77 3.42 6.62 4.51A6.45 6.45 0 0 1 8.51 3.72Z",
    },
  ],
  ["circle", { class: "icon-detail", cx: "10", cy: "10", r: "2.8" }],
];
export const Shapes: readonly IconShape[] = [
  ["path", { "data-icon-motion": "tile", d: "M10 2l4 6H6Z" }],
  ["circle", { "data-icon-motion": "tile", cx: "5.25", cy: "14.5", r: "3.25" }],
  ["rect", { "data-icon-motion": "tile", x: "11.5", y: "11.5", width: "6.25", height: "6.25", rx: "1.5" }],
];
export const Share2: readonly IconShape[] = [
  ["circle", { "data-icon-motion": "relay", cx: "4.5", cy: "10", r: "2.5" }],
  ["circle", { "data-icon-motion": "relay", cx: "15.5", cy: "4", r: "2.5" }],
  ["circle", { "data-icon-motion": "relay", cx: "15.5", cy: "16", r: "2.5" }],
  ["path", { d: "M6.75 8.75l6.5-3.5m-6.5 6 6.5 3.5" }],
];
export const ShieldCheck: readonly IconShape[] = [
  ["path", { d: "M10 1.75C8 3 5.5 4 3 4.5v5c0 4.5 4.5 7.5 7 8.75 2.5-1.25 7-4.25 7-8.75v-5C14.5 4 12 3 10 1.75Z" }],
  ["path", { "data-icon-motion": "tick", pathLength: "1", d: "M7 9.75l2 2 4-4" }],
];
export const Shuffle: readonly IconShape[] = [
  ["path", { "data-icon-motion": "draw", pathLength: "1", d: "M2 5h2.5c5.5 0 5.5 10 11 10H18" }],
  ["path", { d: "M15 12l3 3-3 3" }],
  ["path", { "data-icon-motion": "draw", pathLength: "1", d: "M2 15h2.5q2 0 3.5-2.25" }],
  ["path", { "data-icon-motion": "draw", pathLength: "1", d: "M12 7.25Q13.5 5 15.5 5H18" }],
  ["path", { d: "M15 8l3-3-3-3" }],
];
export const Signature: readonly IconShape[] = [
  ["path", { "data-icon-motion": "draw", pathLength: "1", d: "M2 16q9-6 9-11 0-3-2-2c-4 2-6 17 2 9 2-2 2 2 4 1l3-1" }],
  ["path", { "data-icon-motion": "reply-line", d: "M10 17h8" }],
];
export const SlidersHorizontal: readonly IconShape[] = [
  ["path", { "data-icon-motion": "track", d: "M2 5.5h16M18 14.5H2", "stroke-dasharray": "3 5 8 0" }],
  ["circle", { "data-icon-motion": "right", cx: "7.5", cy: "5.5", r: "2.5" }],
  ["circle", { "data-icon-motion": "left", cx: "12.5", cy: "14.5", r: "2.5" }],
];
export const Smartphone: readonly IconShape[] = [
  ["rect", { "data-icon-motion": "vibrate", x: "4.75", y: "1.75", width: "10.5", height: "16.5", rx: "2.75" }],
  ["path", { "data-icon-motion": "vibrate", d: "M9 15h2" }],
];
export const Smile: readonly IconShape[] = [
  ["circle", { cx: "10", cy: "10", r: "8" }],
  ["path", { "data-icon-motion": "peek", d: "M7 8h.1M13 8h.1M6.75 12a4 4 0 0 0 6.5 0" }],
];
export const Sparkles: readonly IconShape[] = [
  ["path", { "data-icon-motion": "glow", d: "M8 5q.75 5.25 6 6.25Q8.75 12.25 8 17.5q-1-5.25-6-6.25Q7 10.25 8 5Z" }],
  [
    "path",
    {
      "data-icon-motion": "spark",
      d: "M15 1.75q.5 2.75 3.25 3.25Q15.5 5.5 15 8.25 14.5 5.5 11.75 5 14.5 4.5 15 1.75Z",
    },
  ],
];
export const Split: readonly IconShape[] = [
  ["path", { "data-icon-motion": "draw", pathLength: "1", d: "M3 17c0-6 2-12 9-12h5" }],
  ["path", { d: "M14 2l3 3-3 3" }],
  ["path", { "data-icon-motion": "draw", pathLength: "1", d: "M5 10c1 3 4 5 7 5h5" }],
  ["path", { d: "M14 12l3 3-3 3" }],
];
export const Square: readonly IconShape[] = [
  ["rect", { "data-icon-motion": "draw", pathLength: "1", x: "2.5", y: "2.5", width: "15", height: "15", rx: "3.5" }],
];
export const SquareTerminal: readonly IconShape[] = [
  ["rect", { x: "2", y: "3", width: "16", height: "14", rx: "3" }],
  ["path", { "data-icon-motion": "right", d: "M5.5 7l3 3-3 3" }],
  ["path", { d: "M10.5 13h4" }],
];
export const Star: readonly IconShape[] = [
  [
    "path",
    { "data-icon-motion": "spark", d: "M10 2l2.5 5.1 5.7.85-4.1 4 .98 5.65L10 15l-5.08 2.6.98-5.65-4.1-4 5.7-.85Z" },
  ],
];
export const StarOff: readonly IconShape[] = [
  ["path", { "data-icon-motion": "draw", pathLength: "1", d: "M2 2l16 16" }],
  ["path", { d: "M8 6l2-4 2.5 5.1 5.7.85-3.75 3.75M5.5 7.5l-3.5.5 4 4-1 5.5 5-2.5 5 2.5-.5-3" }],
];
export const StickyNote: readonly IconShape[] = [
  ["path", { d: "M2.5 5.5a3 3 0 0 1 3-3h9a3 3 0 0 1 3 3v6l-6 6h-6a3 3 0 0 1-3-3Z" }],
  ["path", { "data-icon-motion": "peel", d: "M11.5 17.5V14a2.5 2.5 0 0 1 2.5-2.5h3.5" }],
];
export const Store: readonly IconShape[] = [
  ["path", { class: "icon-solid", d: "M3.3 8.5v6.25a2.5 2.5 0 0 0 2.5 2.5h8.4a2.5 2.5 0 0 0 2.5-2.5V8.5" }],
  [
    "path",
    {
      class: "icon-detail",
      "data-icon-motion": "door",
      d: "M7.8 17.25V13.5A1.25 1.25 0 0 1 9.05 12.25h1.9a1.25 1.25 0 0 1 1.25 1.25v3.75",
    },
  ],
  [
    "path",
    {
      "data-icon-motion": "awning",
      d: "M2 6.65 3.5 3.5a2 2 0 0 1 1.9-1.2h9.2a2 2 0 0 1 1.9 1.2L18 6.65a2.67 2.67 0 0 1-5.34 0 2.66 2.66 0 0 1-5.32 0A2.67 2.67 0 0 1 2 6.65Z",
    },
  ],
];
export const Sun: readonly IconShape[] = [
  ["circle", { "data-icon-motion": "glow", cx: "10", cy: "10", r: "4" }],
  [
    "path",
    {
      "data-icon-motion": "turn",
      d: "M10 1.5v1.75M10 16.75v1.75M1.5 10h1.75M16.75 10h1.75M4 4l1.25 1.25M14.75 14.75 16 16M4 16l1.25-1.25M14.75 5.25 16 4",
    },
  ],
];
export const Table2: readonly IconShape[] = [
  ["rect", { x: "2", y: "3", width: "16", height: "14", rx: "3" }],
  ["path", { d: "M2 8h16M2 12.5h16" }],
  ["path", { "data-icon-motion": "right", d: "M8 8v9" }],
];
export const Tag: readonly IconShape[] = [
  [
    "path",
    {
      "data-icon-motion": "ring",
      d: "M2.5 4.25c0-1 .75-1.75 1.75-1.75H10l7 7a2.2 2.2 0 0 1 0 3L12.5 17a2.2 2.2 0 0 1-3 0l-7-7Z",
    },
  ],
  ["circle", { "data-icon-motion": "ring", cx: "6.75", cy: "6.75", r: ".75" }],
];
export const TextAlignCenter: readonly IconShape[] = [
  ["path", { "data-icon-motion": "message", d: "M2.5 4h15" }],
  ["path", { "data-icon-motion": "message", d: "M5 8h10" }],
  ["path", { "data-icon-motion": "message", d: "M2.5 12h15" }],
  ["path", { "data-icon-motion": "message", d: "M5 16h10" }],
];
export const TextAlignEnd: readonly IconShape[] = [
  ["path", { "data-icon-motion": "message", d: "M2.5 4h15" }],
  ["path", { "data-icon-motion": "message", d: "M7.5 8h10" }],
  ["path", { "data-icon-motion": "message", d: "M2.5 12h15" }],
  ["path", { "data-icon-motion": "message", d: "M7.5 16h10" }],
];
export const TextAlignJustify: readonly IconShape[] = [
  ["path", { "data-icon-motion": "message", d: "M2.5 4h15" }],
  ["path", { "data-icon-motion": "message", d: "M2.5 8h15" }],
  ["path", { "data-icon-motion": "message", d: "M2.5 12h15" }],
  ["path", { "data-icon-motion": "message", d: "M2.5 16h15" }],
];
export const TextAlignStart: readonly IconShape[] = [
  ["path", { "data-icon-motion": "message", d: "M2.5 4h15" }],
  ["path", { "data-icon-motion": "message", d: "M2.5 8h10" }],
  ["path", { "data-icon-motion": "message", d: "M2.5 12h15" }],
  ["path", { "data-icon-motion": "message", d: "M2.5 16h10" }],
];
export const TextQuote: readonly IconShape[] = [
  ["path", { d: "M3 3v14" }],
  ["path", { "data-icon-motion": "message", d: "M7 5h11" }],
  ["path", { "data-icon-motion": "message", d: "M7 10h8" }],
  ["path", { "data-icon-motion": "message", d: "M7 15h6" }],
];
export const ToggleLeft: readonly IconShape[] = [
  ["rect", { x: "1.5", y: "5", width: "17", height: "10", rx: "5" }],
  ["circle", { "data-icon-motion": "switch", cx: "6.5", cy: "10", r: "2" }],
];
export const Trash2: readonly IconShape[] = [
  ["path", { "data-icon-motion": "lid", d: "M2.5 5.5h15M7 5V3.5A1.5 1.5 0 0 1 8.5 2h3A1.5 1.5 0 0 1 13 3.5V5" }],
  ["path", { d: "M4.25 6l.8 9.75A2.5 2.5 0 0 0 7.5 18h5a2.5 2.5 0 0 0 2.45-2.25l.8-9.75M8 9v5m4-5v5" }],
];
export const TriangleAlert: readonly IconShape[] = [
  [
    "path",
    { d: "M8.1 3.5a2.2 2.2 0 0 1 3.8 0l6.3 11A2.2 2.2 0 0 1 16.3 18H3.7a2.2 2.2 0 0 1-1.9-3.5ZM10 8v3.5m0 3v.1" },
  ],
];
export const Type: readonly IconShape[] = [
  ["path", { "data-icon-motion": "message", d: "M3 6V3h14v3" }],
  ["path", { "data-icon-motion": "draw", pathLength: "1", d: "M10 3v14" }],
  ["path", { "data-icon-motion": "message", d: "M7 17h6" }],
];
export const Undo2: readonly IconShape[] = [
  ["path", { "data-icon-motion": "return", d: "M7 3 2 8l5 5M2 8h10a5 5 0 0 1 5 5v3" }],
];
export const Ungroup: readonly IconShape[] = [
  ["rect", { "data-icon-motion": "beat", x: "2", y: "2", width: "7", height: "7", rx: "1.75" }],
  ["rect", { "data-icon-motion": "beat", x: "11", y: "11", width: "7", height: "7", rx: "1.75" }],
  ["path", { d: "M13 2h5v5M7 18H2v-5" }],
];
export const Upload: readonly IconShape[] = [
  ["path", { "data-icon-motion": "release", d: "M10 12.5V2m-4.25 4.25L10 2l4.25 4.25" }],
  ["path", { "data-icon-motion": "catch", d: "M2.5 13.5V15A2.5 2.5 0 0 0 5 17.5h10a2.5 2.5 0 0 0 2.5-2.5v-1.5" }],
];
export const UserCheck: readonly IconShape[] = [
  ["circle", { "data-icon-motion": "nod", cx: "7.5", cy: "6", r: "3.75" }],
  ["path", { d: "M1.75 17c0-3 2.25-4.75 5.75-4.75S13.25 14 13.25 17" }],
  ["path", { d: "M13 8.75l1.75 1.75 3.75-4" }],
];
export const UserPlus: readonly IconShape[] = [
  ["circle", { "data-icon-motion": "nod", cx: "7.5", cy: "6", r: "3.75" }],
  ["path", { d: "M1.75 17c0-3 2.25-4.75 5.75-4.75S13.25 14 13.25 17" }],
  ["path", { "data-icon-motion": "grow", d: "M16 6v5m-2.5-2.5h5" }],
];
export const UserRound: readonly IconShape[] = [
  ["circle", { "data-icon-motion": "nod", cx: "10", cy: "6", r: "4" }],
  ["path", { d: "M2.75 17.5c.25-4 3.5-5 7.25-5s7 1 7.25 5" }],
];
export const UserRoundPen: readonly IconShape[] = [
  ["circle", { cx: "8", cy: "6", r: "3.75" }],
  ["path", { d: "M2 17c0-3.5 2.5-5 6.5-5" }],
  ["path", { "data-icon-motion": "launch", d: "M11 15l5.5-5.5 2 2L13 17l-2.5.5Z" }],
];
export const UsersRound: readonly IconShape[] = [
  ["circle", { "data-icon-motion": "nod", cx: "7.5", cy: "6", r: "3.75" }],
  [
    "path",
    {
      d: "M1.75 17c0-3 2.25-4.75 5.75-4.75S13.25 14 13.25 17M14 2.75a3.75 3.75 0 0 1 0 7.25m1 2.5c2.25.75 3.25 2 3.25 4.5",
    },
  ],
];
export const Volume2: readonly IconShape[] = [
  ["path", { d: "M2 7h3l5-4v14l-5-4H2Z" }],
  ["path", { "data-icon-motion": "pulse", d: "M13 7a4.25 4.25 0 0 1 0 6M15.5 4a8.5 8.5 0 0 1 0 12" }],
];
export const VolumeX: readonly IconShape[] = [
  ["path", { d: "M2 7h3l5-4v14l-5-4H2Z" }],
  ["path", { "data-icon-motion": "turn", d: "M13.5 8l4.5 4.5m0-4.5L13.5 12.5" }],
];
export const Wallpaper: readonly IconShape[] = [
  ["rect", { x: "2", y: "3", width: "16", height: "14", rx: "3" }],
  ["path", { "data-icon-motion": "rise", d: "M2.5 15l4-4 3 3 4-5 4.5 5.5" }],
  ["circle", { "data-icon-motion": "zoom", cx: "7", cy: "7.25", r: "1.25" }],
];
export const WandSparkles: readonly IconShape[] = [
  ["path", { "data-icon-motion": "launch", d: "M2 15.5l10-10 2.5 2.5-10 10ZM9.5 8l2.5 2.5" }],
  ["path", { "data-icon-motion": "spark", d: "M6 1.75v4.5M3.75 4h4.5M16 12v4M14 14h4M16.5 2v2.5M15.25 3.25h2.5" }],
];
export const Waypoints: readonly IconShape[] = [
  ["circle", { "data-icon-motion": "relay", cx: "10", cy: "4", r: "2.25" }],
  ["circle", { "data-icon-motion": "relay", cx: "4", cy: "15", r: "2.25" }],
  ["circle", { "data-icon-motion": "relay", cx: "16", cy: "15", r: "2.25" }],
  ["circle", { "data-icon-motion": "beat", cx: "10", cy: "10.5", r: "2" }],
  ["path", { d: "M10 6.25V8.5M6 13.5l2.25-1.75m3.5 0L14 13.5" }],
];
export const Webhook: readonly IconShape[] = [
  ["path", { "data-icon-motion": "relay", d: "M8 8a3.5 3.5 0 1 1 5.5-3" }],
  ["path", { "data-icon-motion": "relay", d: "M9 14a3.5 3.5 0 1 1-5.5-3" }],
  ["path", { "data-icon-motion": "relay", d: "M13 11a3.5 3.5 0 1 1-.5 5.75" }],
  ["path", { d: "M10 5l-4.5 9M5.5 14h9M14.5 14l-3-6" }],
];
export const WifiOff: readonly IconShape[] = [
  ["path", { d: "M2 7q1.25-1.25 3-2m4-1q5.5-.25 9 3M5 10.5Q7 8.5 9 9m-1 4.5q2-2 4 0M10 17h.1" }],
  ["path", { "data-icon-motion": "draw", pathLength: "1", d: "M2 2l16 16" }],
];
export const Workflow: readonly IconShape[] = [
  ["circle", { class: "icon-solid", "data-icon-motion": "start", cx: "4.25", cy: "15.5", r: "2.25" }],
  ["path", { d: "M6.5 15.5h8.25a2.75 2.75 0 0 0 0-5.5h-9.5a2.75 2.75 0 0 1 0-5.5h9" }],
  [
    "path",
    {
      "data-icon-motion": "route",
      d: "M6.5 15.5h8.25a2.75 2.75 0 0 0 0-5.5h-9.5a2.75 2.75 0 0 1 0-5.5h9",
      pathLength: "1",
      "stroke-dasharray": "0.001 1",
      "stroke-width": "3.75",
      opacity: "0",
    },
  ],
  ["path", { "data-icon-motion": "arrow", d: "M12 4.5h4.75M14 1.75l2.75 2.75L14 7.25" }],
];
export const WrapText: readonly IconShape[] = [
  ["path", { d: "M2 4h16" }],
  ["path", { "data-icon-motion": "left", d: "M2 9h12a3 3 0 0 1 0 6H9m2.5-2.5L9 15l2.5 2.5" }],
  ["path", { "data-icon-motion": "reply-line", d: "M2 15h3" }],
];
export const X: readonly IconShape[] = [
  ["path", { "data-icon-motion": "shrink", d: "M4.5 4.5l11 11" }],
  ["path", { "data-icon-motion": "shrink", d: "M15.5 4.5l-11 11" }],
];
export const Zap: readonly IconShape[] = [
  [
    "path",
    {
      "data-icon-motion": "launch",
      d: "M11.5 2 3.6 10a.8.8 0 0 0 .58 1.35h5.15L8.5 18l7.9-8a.8.8 0 0 0-.58-1.35h-5.15Z",
    },
  ],
];

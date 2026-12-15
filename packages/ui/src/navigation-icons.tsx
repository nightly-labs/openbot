import * as shapes from "@openbot/brand/icons";
import { drawIcon, interfaceIcon } from "./interface-icon";

export const Bot = /*#__PURE__*/ interfaceIcon("bot", () => <g data-icon-motion="greet">{drawIcon(shapes.Bot)}</g>);

export const LayoutDashboard = /*#__PURE__*/ interfaceIcon("layout-dashboard", () => (
  <g class="icon-solid">{drawIcon(shapes.LayoutDashboard)}</g>
));

export const Workflow = /*#__PURE__*/ interfaceIcon("workflow", () => <g>{drawIcon(shapes.Workflow)}</g>);

export const MessageCircle = /*#__PURE__*/ interfaceIcon("message-circle", () => (
  <g>
    {drawIcon(shapes.MessageCircle)}
    <path
      class="icon-detail"
      data-icon-motion="typing"
      opacity="0"
      stroke-width="2.2"
      d="M6.5 10h.01M10 10h.01M13.5 10h.01"
    />
  </g>
));

export const CalendarDays = /*#__PURE__*/ interfaceIcon("calendar-days", () => drawIcon(shapes.CalendarDays));

export const Activity = /*#__PURE__*/ interfaceIcon("activity", () => (
  <g data-icon-motion="pulse">{drawIcon(shapes.Activity)}</g>
));

export const Folders = /*#__PURE__*/ interfaceIcon("folders", () => <g>{drawIcon(shapes.Folders)}</g>);

export const Sparkles = /*#__PURE__*/ interfaceIcon("sparkles", () => (
  <g class="icon-solid">{drawIcon(shapes.Sparkles)}</g>
));

export const BriefcaseBusiness = /*#__PURE__*/ interfaceIcon("briefcase-business", () => (
  <g data-icon-motion="pickup">{drawIcon(shapes.BriefcaseBusiness)}</g>
));

export const Mail = /*#__PURE__*/ interfaceIcon("mail", () => (
  <g data-icon-motion="envelope">
    <path
      data-icon-motion="letter"
      opacity="0"
      d="M5 4.5V1.25A1.25 1.25 0 0 1 6.25 0h7.5A1.25 1.25 0 0 1 15 1.25V4.5M8 2.25h4"
    />
    {drawIcon(shapes.Mail)}
  </g>
));

export const Ellipsis = /*#__PURE__*/ interfaceIcon("ellipsis", () => <g>{drawIcon(shapes.Ellipsis)}</g>);

export const Store = /*#__PURE__*/ interfaceIcon("store", () => drawIcon(shapes.Store));

export const CircleQuestionMark = /*#__PURE__*/ interfaceIcon("circle-question-mark", () => (
  <>
    {drawIcon(shapes.CircleQuestionMark)}
    <path data-icon-motion="filament" opacity="0" d="M8 15.65h4M10 13.25V9.5l-1.75-1.75M10 9.5l1.75-1.75" />
    <path data-icon-motion="rays" opacity="0" d="M1 8.25h1.25M3.3 2.25l1 1M16.7 2.25l-1 1M19 8.25h-1.25" />
  </>
));

export const Settings = /*#__PURE__*/ interfaceIcon("settings", () => (
  <g data-icon-motion="turn">{drawIcon(shapes.Settings)}</g>
));

import type { ScreenAskRect } from "@openbot/contracts/ipc";
import { type ScreenPoint, selectionBetween } from "./screen-targets";

export type ScreenTool = "arrow" | "box" | "pen" | "highlight" | "cover";

export interface ScreenMark {
  tool: ScreenTool;
  start: ScreenPoint;
  end: ScreenPoint;
  line: readonly ScreenPoint[];
  weight: number;
}

export function paintMarks(context: CanvasRenderingContext2D, area: ScreenAskRect, marks: readonly ScreenMark[]) {
  context.save();
  context.translate(-area.x, -area.y);
  context.lineCap = "round";
  context.lineJoin = "round";
  for (const { tool, start, end, line, weight } of marks) {
    if (tool === "cover") continue;
    const rect = selectionBetween(start, end);
    if (tool === "highlight") {
      context.fillStyle = "rgb(255 211 0 / 45%)";
      context.fillRect(rect.x, rect.y, rect.width, rect.height);
      continue;
    }
    context.beginPath();
    if (tool === "box") {
      context.roundRect(rect.x, rect.y, rect.width, rect.height, weight);
    } else {
      context.moveTo(start.x, start.y);
      for (const point of line) context.lineTo(point.x, point.y);
      context.lineTo(end.x, end.y);
      if (tool === "arrow") {
        const angle = Math.atan2(end.y - start.y, end.x - start.x);
        const length = Math.min(6 * weight, Math.hypot(rect.width, rect.height) * 0.45);
        for (const offset of [-0.5, 0.5]) {
          context.moveTo(end.x, end.y);
          context.lineTo(end.x - length * Math.cos(angle + offset), end.y - length * Math.sin(angle + offset));
        }
      }
    }
    context.strokeStyle = "rgb(255 255 255 / 90%)";
    context.lineWidth = weight * 1.65;
    context.stroke();
    context.strokeStyle = "rgb(240 47 67)";
    context.lineWidth = weight;
    context.stroke();
  }
  context.fillStyle = "black";
  for (const mark of marks) {
    if (mark.tool !== "cover") continue;
    const { x, y, width, height } = selectionBetween(mark.start, mark.end);
    context.fillRect(x, y, width, height);
  }
  context.restore();
}

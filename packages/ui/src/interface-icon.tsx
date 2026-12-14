import * as shapes from "@openbot/brand/icons";
import type { JSX } from "@solidjs/web";
import { omit } from "solid-js";

type IconProps = Pick<
  JSX.IntrinsicElements["svg"],
  "aria-label" | "aria-labelledby" | "aria-hidden" | "role" | "children" | "style" | "fill" | "stroke" | "ref"
> & {
  class?: string;
  size?: string | number;
  width?: string | number;
  height?: string | number;
  color?: string;
  strokeWidth?: string | number;
};

export function drawIcon(parts: readonly shapes.IconShape[]) {
  return parts.map(([tag, attrs]) => {
    if (tag === "path") return <path {...attrs} />;
    if (tag === "rect") return <rect {...attrs} />;
    if (tag === "circle") return <circle {...attrs} />;
    return <ellipse {...attrs} />;
  });
}

function trackIconMotion(event: AnimationEvent) {
  if (event.animationName !== "icon-pop" || event.target !== event.currentTarget) return;
  const icon = event.currentTarget;
  if (!(icon instanceof SVGSVGElement)) return;
  const started = event.type === "animationstart";
  icon.toggleAttribute("data-jiggling", started);
  if (started) {
    icon.addEventListener("animationend", trackIconMotion);
    icon.addEventListener("animationcancel", trackIconMotion);
  } else {
    icon.removeEventListener("animationend", trackIconMotion);
    icon.removeEventListener("animationcancel", trackIconMotion);
  }
}

function iconClass(name: string) {
  return `openbot-icon openbot-icon-${name} ui-glyph-20`;
}

export function interfaceIcon(name: string, draw: () => JSX.Element) {
  return function InterfaceIcon(props: IconProps) {
    const rest = omit(props, "aria-label", "class", "size", "width", "height", "strokeWidth", "color", "children");
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        class={`${iconClass(name)}${props.class ? ` ${props.class}` : ""}`}
        width={props.width ?? props.size ?? 24}
        height={props.height ?? props.size ?? 24}
        viewBox="0 0 20 20"
        stroke={props.color ?? "currentColor"}
        stroke-width={props.strokeWidth ?? 1.65}
        stroke-linecap="round"
        stroke-linejoin="round"
        fill="none"
        role="img"
        aria-label={props["aria-label"]}
        aria-hidden={props["aria-label"] || props["aria-labelledby"] || props.role ? undefined : "true"}
        onAnimationStart={trackIconMotion}
        {...rest}
      >
        {draw()}
        {props.children}
      </svg>
    );
  };
}

const referenceShapes = {
  "file-text": shapes.FileText,
  "text-quote": shapes.TextQuote,
  "app-window": shapes.AppWindow,
  blocks: shapes.Blocks,
  puzzle: shapes.Puzzle,
  split: shapes.Split,
};

export function createStaticIcon(name: keyof typeof referenceShapes) {
  const ns = "http://www.w3.org/2000/svg";
  const icon = document.createElementNS(ns, "svg");
  icon.setAttribute("class", iconClass(name));
  icon.setAttribute("viewBox", "0 0 20 20");
  icon.setAttribute("fill", "none");
  icon.setAttribute("stroke", "currentColor");
  icon.setAttribute("stroke-width", "1.65");
  icon.setAttribute("stroke-linecap", "round");
  icon.setAttribute("stroke-linejoin", "round");
  icon.setAttribute("aria-hidden", "true");
  for (const [tag, attrs] of referenceShapes[name]) {
    const part = document.createElementNS(ns, tag);
    for (const [attribute, value] of Object.entries(attrs)) part.setAttribute(attribute, value);
    icon.appendChild(part);
  }
  icon.addEventListener("animationstart", trackIconMotion);
  return icon;
}

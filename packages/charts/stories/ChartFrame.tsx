import type { JSX } from "@solidjs/web";
import "./chart-stories.css";

export function ChartFrame(props: { children: JSX.Element }) {
  return (
    <div class="openbot-chart-story">
      <div class="openbot-chart-story-single">{props.children}</div>
    </div>
  );
}

export function ChartCard(props: { title: string; wide?: boolean; children: JSX.Element }) {
  return (
    <section class={["openbot-chart-story-card", { "is-wide": props.wide === true }]}>
      <h2 class="openbot-chart-story-title">{props.title}</h2>
      {props.children}
    </section>
  );
}

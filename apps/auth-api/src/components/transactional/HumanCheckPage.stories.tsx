import { translateFor } from "@openbot/i18n";
import type { JSX } from "@solidjs/web";
import { createRootRoute, createRoute, createRouter, RouterContextProvider } from "@tanstack/solid-router";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import "../../styles.css";
import { siteText } from "../../lib/site-text";
import { SiteTextProvider } from "../landing/SiteText";
import { HumanCheckEmbedView, HumanCheckView } from "./HumanCheckPage";
import { humanCheckText } from "./page-text";

const rootRoute = createRootRoute();
rootRoute.addChildren([
  createRoute({ getParentRoute: () => rootRoute, path: "/" }),
  createRoute({ getParentRoute: () => rootRoute, path: "/news" }),
  createRoute({ getParentRoute: () => rootRoute, path: "/guides" }),
  createRoute({ getParentRoute: () => rootRoute, path: "/marketplace" }),
  createRoute({ getParentRoute: () => rootRoute, path: "/marketplace/apps" }),
  createRoute({ getParentRoute: () => rootRoute, path: "/download" }),
]);
const router = createRouter({ routeTree: rootRoute });

function WithRouter(props: { children: () => JSX.Element }) {
  return (
    <RouterContextProvider router={router}>
      {() => (
        <SiteTextProvider chrome={{ lang: "en", dir: "ltr", locale: "en", text: siteText(translateFor("en")) }}>
          {props.children()}
        </SiteTextProvider>
      )}
    </RouterContextProvider>
  );
}

const meta = {
  title: "Site/Human check page",
  component: HumanCheckView,
  args: {
    lang: "en",
    text: humanCheckText(translateFor("en")),
    step: "ready",
  },
  parameters: { layout: "fullscreen", a11y: { test: "error" } },
  render: (args) => <WithRouter>{() => <HumanCheckView {...args} />}</WithRouter>,
} satisfies Meta<typeof HumanCheckView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Challenge: Story = {};

export const Loading: Story = { args: { step: "loading" } };

export const Working: Story = { args: { step: "working" } };

export const Failed: Story = { args: { step: "failed" } };

export const Done: Story = { args: { step: "done" } };

export const Expired: Story = { args: { step: "expired" } };

export const Limit: Story = { args: { step: "limit" } };

export const Unavailable: Story = { args: { step: "unavailable" } };

const embedded: Pick<Story, "render" | "parameters"> = {
  parameters: { layout: "centered" },
  render: (args) => <HumanCheckEmbedView lang={args.lang} text={args.text} step={args.step} />,
};

export const EmbeddedLoading: Story = { ...embedded, args: { step: "loading" } };

export const EmbeddedWorking: Story = { ...embedded, args: { step: "working" } };

export const EmbeddedFailed: Story = { ...embedded, args: { step: "failed" } };

export const EmbeddedLimit: Story = { ...embedded, args: { step: "limit" } };

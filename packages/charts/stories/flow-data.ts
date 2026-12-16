import type { FunnelStage } from "../src/FunnelChart";
import type { SankeyData } from "../src/SankeyChart";
import type { SunburstNode } from "../src/SunburstChart";

export const onboardingFunnel: FunnelStage[] = [
  { label: "Signed up", value: 12_480 },
  { label: "Connected a provider", value: 8_930 },
  { label: "Created first agent", value: 6_210 },
  { label: "Ran first routine", value: 2_870 },
];

export const invitationFunnel: FunnelStage[] = [
  { label: "Invites sent", value: 3_400 },
  { label: "Invites opened", value: 2_610 },
  { label: "Joined the server", value: 1_820 },
  { label: "Sent a first message", value: 1_240 },
  { label: "Active after 7 days", value: 860 },
];

export const tokenFlow: SankeyData = {
  nodes: [
    { id: "claude", label: "Claude" },
    { id: "codex", label: "Codex" },
    { id: "gemini", label: "Gemini" },
    { id: "chief", label: "Chief of Staff" },
    { id: "researcher", label: "Researcher" },
    { id: "builder", label: "Builder" },
    { id: "browser", label: "Browser" },
    { id: "terminal", label: "Terminal" },
    { id: "other", label: "Other tools" },
  ],
  links: [
    { source: "claude", target: "chief", value: 4_200_000 },
    { source: "claude", target: "researcher", value: 2_600_000 },
    { source: "claude", target: "builder", value: 1_100_000 },
    { source: "codex", target: "builder", value: 3_900_000 },
    { source: "codex", target: "chief", value: 600_000 },
    { source: "gemini", target: "researcher", value: 1_800_000 },
    { source: "gemini", target: "chief", value: 700_000 },
    { source: "chief", target: "browser", value: 2_300_000 },
    { source: "chief", target: "terminal", value: 900_000 },
    { source: "chief", target: "other", value: 2_300_000 },
    { source: "researcher", target: "browser", value: 3_500_000 },
    { source: "researcher", target: "other", value: 900_000 },
    { source: "builder", target: "terminal", value: 4_100_000 },
    { source: "builder", target: "browser", value: 400_000 },
    { source: "builder", target: "other", value: 500_000 },
  ],
};

export const channelFlow: SankeyData = {
  nodes: [
    { id: "slack", label: "Slack" },
    { id: "telegram", label: "Telegram" },
    { id: "email", label: "Email" },
    { id: "answered", label: "Answered" },
    { id: "routine", label: "Started a routine" },
    { id: "handoff", label: "Handed to a member" },
  ],
  links: [
    { source: "slack", target: "answered", value: 1_840 },
    { source: "slack", target: "routine", value: 420 },
    { source: "slack", target: "handoff", value: 160 },
    { source: "telegram", target: "answered", value: 960 },
    { source: "telegram", target: "routine", value: 140 },
    { source: "email", target: "answered", value: 610 },
    { source: "email", target: "handoff", value: 290 },
    { source: "email", target: "routine", value: 80 },
  ],
};

export const workspaceDisk: SunburstNode = {
  name: "Workspace",
  children: [
    {
      name: "Agents",
      children: [
        {
          name: "Chief of Staff",
          children: [
            { name: "Memory", value: 46 },
            { name: "Attachments", value: 212 },
            { name: "Notes", value: 18 },
          ],
        },
        {
          name: "Researcher",
          children: [
            { name: "Sources", value: 164 },
            { name: "Memory", value: 38 },
          ],
        },
        {
          name: "Builder",
          children: [
            { name: "Repositories", value: 388 },
            { name: "Build cache", value: 142 },
          ],
        },
      ],
    },
    {
      name: "Library",
      children: [
        { name: "Images", value: 286 },
        { name: "Documents", value: 124 },
        { name: "Exports", value: 92 },
      ],
    },
    {
      name: "Browser data",
      children: [
        { name: "Cache", value: 318 },
        { name: "Sessions", value: 44 },
        { name: "Downloads", value: 136 },
      ],
    },
    {
      name: "Database",
      children: [
        { name: "openbot.db", value: 174 },
        { name: "Write-ahead log", value: 22 },
      ],
    },
    { name: "Logs", value: 58 },
  ],
};

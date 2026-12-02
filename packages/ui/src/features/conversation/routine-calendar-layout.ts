import type { AvatarHue } from "@openbot/contracts/ipc";

const HOURS_PER_DAY = 24;
export const MINUTES_PER_DAY = HOURS_PER_DAY * 60;
const DEFAULT_SLOT_MINUTES = 30;
const SOLO_SLOT_MINUTES = 40;
export const TIMELINE_HOURS: readonly number[] = Array.from({ length: HOURS_PER_DAY }, (_, hour) => hour);

const ROUTINE_CALENDAR_TONES = ["cobalt", "teal", "emerald", "amber", "berry", "gold"] as const;
export type RoutineCalendarTone = (typeof ROUTINE_CALENDAR_TONES)[number];

export interface TimelineInput<T> {
  id: string;
  startMinutes: number;
  value: T;
}

interface TimelineEventPlacement<T> {
  kind: "event";
  id: string;
  item: TimelineInput<T>;
  topMinutes: number;
  spanMinutes: number;
  column: number;
  columns: number;
}

interface TimelineOverflowPlacement<T> {
  kind: "overflow";
  id: string;
  items: TimelineInput<T>[];
  clusterItems: TimelineInput<T>[];
  topMinutes: number;
  spanMinutes: number;
  column: number;
  columns: number;
}

type TimelinePlacement<T> = TimelineEventPlacement<T> | TimelineOverflowPlacement<T>;

interface TimelineLayoutOptions {
  maxColumns: number;
  slotMinutes?: number;
  soloSlotMinutes?: number;
}

interface NormalizedEntry<T> {
  item: TimelineInput<T>;
  top: number;
  end: number;
}

interface LaneEntry<T> {
  entry: NormalizedEntry<T>;
  lane: number;
}

function stableHash(value: string): number {
  let hash = 2_166_136_261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }
  return hash >>> 0;
}

function toneFromHue(hue: AvatarHue): RoutineCalendarTone {
  switch (hue) {
    case 215:
    case 245:
      return "cobalt";
    case 185:
      return "teal";
    case 100:
    case 150:
      return "emerald";
    case 30:
      return "amber";
    case 55:
      return "gold";
    case 0:
    case 280:
    case 320:
      return "berry";
  }
}

export function routineCalendarTone(
  agent: { id: string; avatarHue?: AvatarHue | null } | undefined,
  fallbackId: string,
): RoutineCalendarTone {
  if (agent?.avatarHue !== undefined && agent.avatarHue !== null) {
    return toneFromHue(agent.avatarHue);
  }
  const seed = agent?.id ?? fallbackId;
  return ROUTINE_CALENDAR_TONES[stableHash(seed) % ROUTINE_CALENDAR_TONES.length] ?? "cobalt";
}

function clampStartMinutes(startMinutes: number): number {
  return Math.max(0, Math.min(MINUTES_PER_DAY - 1, startMinutes));
}

function groupClusters<T>(entries: readonly NormalizedEntry<T>[]): NormalizedEntry<T>[][] {
  const clusters: NormalizedEntry<T>[][] = [];
  let current: NormalizedEntry<T>[] = [];
  let clusterEnd = -1;
  for (const entry of entries) {
    if (current.length > 0 && entry.top < clusterEnd) {
      current.push(entry);
      clusterEnd = Math.max(clusterEnd, entry.end);
    } else {
      if (current.length > 0) clusters.push(current);
      current = [entry];
      clusterEnd = entry.end;
    }
  }
  if (current.length > 0) clusters.push(current);
  return clusters;
}

function assignLanes<T>(cluster: readonly NormalizedEntry<T>[]): { placed: LaneEntry<T>[]; laneCount: number } {
  const laneEnds: number[] = [];
  const placed: LaneEntry<T>[] = [];
  for (const entry of cluster) {
    let lane = laneEnds.findIndex((end) => end <= entry.top);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(entry.end);
    } else {
      laneEnds[lane] = entry.end;
    }
    placed.push({ entry, lane });
  }
  return { placed, laneCount: laneEnds.length };
}

export function layoutDayTimeline<T>(
  items: readonly TimelineInput<T>[],
  options: TimelineLayoutOptions,
): TimelinePlacement<T>[] {
  if (items.length === 0) return [];
  const slotMinutes = options.slotMinutes ?? DEFAULT_SLOT_MINUTES;
  const soloSlotMinutes = options.soloSlotMinutes ?? SOLO_SLOT_MINUTES;
  const maxColumns = Math.max(1, options.maxColumns);

  const normalized: NormalizedEntry<T>[] = items
    .map((item) => {
      const top = clampStartMinutes(item.startMinutes);
      return { item, top, end: top + slotMinutes };
    })
    .sort((left, right) => left.top - right.top || left.item.startMinutes - right.item.startMinutes);

  const clusters = groupClusters(normalized);
  const placements: TimelinePlacement<T>[] = [];

  for (let clusterIndex = 0; clusterIndex < clusters.length; clusterIndex += 1) {
    const cluster = clusters[clusterIndex];
    if (!cluster || cluster.length === 0) continue;
    const nextClusterTop = clusters[clusterIndex + 1]?.[0]?.top ?? MINUTES_PER_DAY + slotMinutes;
    const { placed, laneCount } = assignLanes(cluster);

    if (laneCount <= maxColumns) {
      for (const { entry, lane } of placed) {
        const available = nextClusterTop - entry.top - 4;
        const spanMinutes =
          cluster.length === 1 ? Math.min(soloSlotMinutes, Math.max(slotMinutes, available)) : slotMinutes;
        placements.push({
          kind: "event",
          id: entry.item.id,
          item: entry.item,
          topMinutes: entry.top,
          spanMinutes,
          column: lane,
          columns: laneCount,
        });
      }
      continue;
    }

    const overflowColumn = maxColumns - 1;
    const overflowEntries: NormalizedEntry<T>[] = [];
    for (const { entry, lane } of placed) {
      if (lane < overflowColumn) {
        placements.push({
          kind: "event",
          id: entry.item.id,
          item: entry.item,
          topMinutes: entry.top,
          spanMinutes: slotMinutes,
          column: lane,
          columns: maxColumns,
        });
      } else {
        overflowEntries.push(entry);
      }
    }

    const overflowGroups = groupClusters(overflowEntries);
    for (const group of overflowGroups) {
      const first = group[0];
      if (!first) continue;
      if (group.length === 1) {
        placements.push({
          kind: "event",
          id: first.item.id,
          item: first.item,
          topMinutes: first.top,
          spanMinutes: slotMinutes,
          column: overflowColumn,
          columns: maxColumns,
        });
        continue;
      }
      const groupStart = first.top;
      const groupEnd = group.reduce((max, candidate) => Math.max(max, candidate.end), first.end);
      const related = cluster
        .filter((candidate) => candidate.top < groupEnd && candidate.end > groupStart)
        .map((candidate) => candidate.item);
      placements.push({
        kind: "overflow",
        id: `overflow-${first.item.id}`,
        items: group.map((candidate) => candidate.item),
        clusterItems: related.length > 0 ? related : group.map((candidate) => candidate.item),
        topMinutes: groupStart,
        spanMinutes: slotMinutes,
        column: overflowColumn,
        columns: maxColumns,
      });
    }
  }

  return placements;
}

export function initialTimelineFocusMinutes(
  entriesMinutes: readonly number[],
  nowMinutes: number,
  showsToday: boolean,
): number {
  if (showsToday) {
    return Math.max(0, Math.min(MINUTES_PER_DAY, nowMinutes));
  }
  if (entriesMinutes.length === 0) return 8 * 60;
  const daytime = entriesMinutes.filter((minutes) => minutes >= 6 * 60);
  const source = daytime.length > 0 ? daytime : entriesMinutes;
  const earliest = source.reduce((min, minutes) => Math.min(min, minutes), MINUTES_PER_DAY);
  return Math.max(0, earliest - 60);
}

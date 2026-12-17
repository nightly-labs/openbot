import type { ThreadReadingPlace, ThreadReadingPlaces } from "@openbot/ui/features/conversation/threads/thread-types";

const KEPT_PLACES = 200;

export interface ChatReadingPlace {
  rowId: string;
  offset: number;
  newestMessageId: string | null;
}

function createReadingPlaces<Place>() {
  const places = new Map<string, Place>();
  return {
    read: (key: string): Place | undefined => places.get(key),
    write(key: string, place: Place | undefined): void {
      places.delete(key);
      if (place === undefined) return;
      places.set(key, place);
      const oldest = places.size > KEPT_PLACES ? places.keys().next().value : undefined;
      if (oldest !== undefined) places.delete(oldest);
    },
  };
}

const threadPlaces = createReadingPlaces<ThreadReadingPlace>();

export const chatReadingPlaces = createReadingPlaces<ChatReadingPlace>();

export function threadReadingPlaces(serverId: string): ThreadReadingPlaces {
  return {
    read: (taskId) => threadPlaces.read(`${serverId}:${taskId}`),
    write: (taskId, place) => threadPlaces.write(`${serverId}:${taskId}`, place),
  };
}

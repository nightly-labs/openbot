import type {
  AttachmentDownloadProgress,
  AttachmentSummary,
  FileAction,
  OpenAttachmentInput,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import type { AttachmentDownloadState, AttachmentDownloads } from "@openbot/ui/features/conversation/AttachmentCards";
import { normalizeMessage } from "@openbot/user-errors/reference";
import { createStore, onCleanup } from "solid-js";

export interface AttachmentDownloadCalls {
  open(input: OpenAttachmentInput): Promise<void>;
  stop?: ((attachmentId: string) => Promise<void>) | undefined;
  subscribe?: ((listener: (progress: AttachmentDownloadProgress) => void) => () => void) | undefined;
}

interface TrackedDownload {
  state: AttachmentDownloadState;
  action: FileAction;
}

const LOCAL_SERVER_ID = "local";

const NO_APP_OPENED_FILE = sourceText("error.attachment.noApp");

function downloadKey(serverId: string, attachmentId: string): string {
  return JSON.stringify([serverId, attachmentId]);
}

export function createAttachmentDownloads<Target>(options: {
  serverId: () => string;
  calls: () => AttachmentDownloadCalls;
  target: () => Target;
  onError: (error: unknown, target: Target) => void;
}): {
  downloads: AttachmentDownloads;
  open(attachment: AttachmentSummary, action: FileAction, onError?: (error: unknown) => void): Promise<void>;
} {
  const [tracked, setTracked] = createStore<Record<string, TrackedDownload>>({});
  const running = new Map<string, Promise<void>>();
  const initial = options.calls();
  const unsubscribe = initial.subscribe?.((progress) => {
    const key = downloadKey(progress.serverId, progress.attachmentId);
    setTracked((draft) => {
      const state = draft[key]?.state;
      if (state?.phase !== "downloading") return;
      state.received = progress.received;
      state.total = progress.total;
    });
  });
  onCleanup(() => unsubscribe?.());

  function open(attachment: AttachmentSummary, action: FileAction, onError?: (error: unknown) => void): Promise<void> {
    const serverId = options.serverId();
    const calls = options.calls();
    const target = options.target();
    const key = downloadKey(serverId, attachment.id);
    const current = tracked[key];
    if (current?.state.phase === "downloading" && current.action === action)
      return running.get(key) ?? Promise.resolve();
    const shows =
      serverId !== LOCAL_SERVER_ID && calls.subscribe !== undefined && current?.state.phase !== "downloading";
    if (shows) {
      setTracked((draft) => {
        draft[key] = { action, state: { phase: "downloading", received: 0, total: attachment.size } };
      });
    }
    const request = calls
      .open({ attachmentId: attachment.id, action, ...(shows ? { size: attachment.size } : {}) })
      .then(
        () => {
          if (!shows) return;
          setTracked((draft) => {
            delete draft[key];
          });
        },
        (error: unknown) => {
          if (shows)
            setTracked((draft) => {
              if (normalizeMessage(error) === NO_APP_OPENED_FILE) {
                delete draft[key];
                return;
              }
              const entry = draft[key];
              if (entry) entry.state = { phase: "failed" };
              else draft[key] = { action, state: { phase: "failed" } };
            });
          if (onError) onError(error);
          else options.onError(error, target);
        },
      );
    if (!shows) return request;
    running.set(key, request);
    void request.then(() => {
      if (running.get(key) === request) running.delete(key);
    });
    return request;
  }

  const downloads: AttachmentDownloads = {
    state: (attachmentId) => tracked[downloadKey(options.serverId(), attachmentId)]?.state,
    stop: initial.stop
      ? (attachment) => {
          void options
            .calls()
            .stop?.(attachment.id)
            .catch((error: unknown) => options.onError(error, options.target()));
        }
      : undefined,
    retry: (attachment) =>
      open(attachment, tracked[downloadKey(options.serverId(), attachment.id)]?.action ?? "download"),
  };

  return { downloads, open };
}

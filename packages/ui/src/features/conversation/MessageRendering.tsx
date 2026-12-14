import { fileReferenceName } from "@openbot/brand/file-reference";
import { attachmentMimeTypeForName, playableMediaKind } from "@openbot/contracts/attachment-files";
import { removeAttachmentReferences } from "@openbot/contracts/attachment-references";
import type { AttachmentSummary, InstalledSkill, MessageReaction } from "@openbot/contracts/ipc";
import { canPreviewAttachment, MESSAGE_REACTIONS, MORE_MESSAGE_REACTIONS } from "@openbot/contracts/ipc";
import { markdownImageName } from "@openbot/contracts/markdown-preview-text";
import { parseSelectionInstruction } from "@openbot/contracts/selection-instruction";
import {
  AudioLines,
  type BubbleVariant,
  Button,
  ChevronRight,
  CircleDot,
  ConfirmDialog,
  ContextMenu,
  DropdownMenu,
  Hash,
  Info,
  LoaderCircle,
  Pin,
  PinOff,
  Trash2,
  Wallpaper,
} from "@openbot/ui";
import { prefersReducedMotion } from "@openbot/ui/utils";
import type { JSX } from "@solidjs/web";
import {
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  For,
  Match,
  onCleanup,
  Show,
  Switch,
  untrack,
} from "solid-js";
import type { AgentMessage, AgentProfile } from "../../data";
import { useText } from "../../text";
import {
  AttachmentCards,
  type AttachmentDownloads,
  type AttachmentMediaSource,
  isLargePictureWithoutCopy,
  thumbnailLimitFor,
} from "./AttachmentCards";
import { CodeBlock } from "./CodeBlock";
import { CodePreview } from "./CodePreview";
import { ComparisonTable } from "./ComparisonTable";
import {
  BranchIcon,
  CheckIcon,
  CopyIcon,
  MoreIcon,
  PlusIcon,
  ReactionIcon,
  ReplyIcon,
  StopIcon,
} from "./ConversationIcons";
import { useCodePreviewKind } from "./chat-chart-view";
import { createSmoothHeightResize } from "./createSmoothHeightResize";
import { DataTable, type MessageContentBlock, messageContentBlocks, reuseUnchangedBlocks } from "./DataTable";
import { messageFileReferences } from "./FileReference";
import { ImageGeneration } from "./ImageGeneration";
import {
  type ImageCopies,
  ImageGallery,
  ImageLightbox,
  type ImageLightboxOpening,
  isLightboxImage,
} from "./ImageLightbox";
import { IMAGE_LOAD_RETRY_DELAYS_MS } from "./image-load-retry";
import {
  MarkdownInlineText,
  MarkdownMessageText,
  type MessageImageFile,
  messageImageFiles,
} from "./MarkdownMessageText";
import { emptyEndedAnswerLabel } from "./new-message-tally";
import { ReplyQuote } from "./ReplyQuote";
import { ResultWave } from "./ResultWave";
import { type MediaStep, mediaTransition } from "./result-waves";
import {
  nextStreamingReveal,
  type StreamingRevealChunk,
  StreamingRevealContext,
  sameStreamingTailOffsets,
  streamingTrailReach,
} from "./streamingReveal";
import { VideoGeneration } from "./VideoGeneration";

let lastContentBlocks: { body: string; streaming: boolean; blocks: MessageContentBlock[] } | undefined;

function sharedContentBlocks(body: string, streaming: boolean): MessageContentBlock[] {
  if (lastContentBlocks?.body !== body || lastContentBlocks.streaming !== streaming) {
    lastContentBlocks = { body, streaming, blocks: messageContentBlocks(body, streaming) };
  }
  return lastContentBlocks.blocks;
}

const LONG_MESSAGE_CHARACTERS = 20_000;
const MEDIA_ARRIVAL_MS = 4000;
const MESSAGE_PREVIEW_CHARACTERS = 3_000;
const expandedLongMessages = new Set<string>();

function messagePreview(text: string): string {
  const lineEnd = text.lastIndexOf("\n", MESSAGE_PREVIEW_CHARACTERS);
  let end = lineEnd > MESSAGE_PREVIEW_CHARACTERS / 2 ? lineEnd : MESSAGE_PREVIEW_CHARACTERS;
  const last = text.charCodeAt(end - 1);
  if (last >= 0xd800 && last <= 0xdbff) end -= 1;
  return text.slice(0, end).trimEnd();
}

export function conversationBubbleVariant(message: AgentMessage): BubbleVariant {
  if (message.author === "you") return "secondary";
  if (message.imageGeneration || message.videoGeneration || (!message.body.trim() && message.attachments?.length))
    return "ghost";
  return "muted";
}

function cssDurationMs(style: CSSStyleDeclaration, property: string, fallback: number): number {
  const value = style.getPropertyValue(property).trim();
  if (!value) return fallback;
  const amount = Number.parseFloat(value);
  if (!Number.isFinite(amount)) return fallback;
  return value.endsWith("s") && !value.endsWith("ms") ? amount * 1000 : amount;
}

function streamingTimings() {
  const style = getComputedStyle(document.documentElement);
  return {
    stepMs: Math.max(16, cssDurationMs(style, "--stream-gap", 40)),
    fadeMs: cssDurationMs(style, "--stream-fade", 300),
    catchUpMs: cssDurationMs(style, "--stream-catch-up", 400),
  };
}

function createStreamingBody(message: () => AgentMessage, animate?: boolean) {
  const initialMessage = untrack(message);
  const animateInitialText =
    untrack(() => initialMessage.author === "agent" && (animate ?? initialMessage.animate) === true) &&
    !prefersReducedMotion();
  let targetBody = untrack(() => initialMessage.body);
  let targetStreaming = untrack(() => initialMessage.author === "agent" && initialMessage.streaming === true);
  let shownId = untrack(() => initialMessage.id);
  let shownBody = animateInitialText ? "" : targetBody;
  const [buffer, setBuffer] = createSignal({ id: shownId, text: shownBody });
  const [trail, setTrail] = createSignal<StreamingRevealChunk[]>([]);
  const [animateTail, setAnimateTail] = createSignal(false);
  const [smoothHeight, setSmoothHeight] = createSignal(targetStreaming || animateInitialText);
  let smoothingActive = targetStreaming || animateInitialText;
  let smoothingSettled = !smoothingActive;
  let timings: ReturnType<typeof streamingTimings> | undefined;
  const timing = () => {
    timings ??= streamingTimings();
    return timings;
  };
  let revealBudget = 0;
  let revealTimer: number | undefined;
  let smoothHeightTimer: number | undefined;

  const showBody = (next: string) => {
    shownBody = next;
    setBuffer({ id: shownId, text: next });
  };
  const clearRevealTimer = () => {
    if (revealTimer === undefined) return;
    window.clearTimeout(revealTimer);
    revealTimer = undefined;
  };
  const keepHeightSmoothingActive = () => {
    if (smoothHeightTimer !== undefined) window.clearTimeout(smoothHeightTimer);
    smoothHeightTimer = undefined;
    smoothingSettled = false;
    setSmoothHeight(true);
  };
  const settleHeightSmoothing = () => {
    if (smoothingSettled) return;
    if (smoothHeightTimer !== undefined) window.clearTimeout(smoothHeightTimer);
    smoothHeightTimer = window.setTimeout(
      () => {
        smoothHeightTimer = undefined;
        smoothingSettled = true;
        setSmoothHeight(false);
        setAnimateTail(false);
        setTrail([]);
      },
      Math.max(timing().stepMs * 2, timing().fadeMs),
    );
  };
  const revealStep = () => {
    const { stepMs, fadeMs, catchUpMs } = timing();
    const step = nextStreamingReveal({
      shownLength: shownBody.length,
      target: targetBody,
      streaming: targetStreaming,
      budget: revealBudget,
      stepMs,
      catchUpMs,
    });
    revealBudget = step.budget;
    if (step.length <= shownBody.length) return false;
    const now = performance.now();
    setTrail((steps) => [
      ...steps.filter((chunk) => now - chunk.revealedAt < fadeMs),
      { length: step.length - shownBody.length, revealedAt: now },
    ]);
    smoothingSettled = false;
    setAnimateTail(true);
    showBody(targetBody.slice(0, step.length));
    return true;
  };
  const scheduleReveal = () => {
    if (revealTimer !== undefined) return;
    revealTimer = window.setTimeout(() => {
      revealTimer = undefined;
      const advanced = revealStep();
      if (shownBody !== targetBody) {
        if (advanced || revealBudget < 0) scheduleReveal();
      } else if (!targetStreaming) {
        smoothingActive = false;
        settleHeightSmoothing();
      }
    }, timing().stepMs);
  };

  createEffect(
    () => ({
      id: message().id,
      body: message().body,
      streaming: message().author === "agent" && message().streaming === true,
    }),
    ({ id, body: nextBody, streaming }) => {
      const replaced = id !== shownId;
      shownId = id;
      targetBody = nextBody;
      targetStreaming = streaming;
      if (streaming) {
        smoothingActive = true;
        keepHeightSmoothingActive();
      }
      if (replaced || prefersReducedMotion() || !nextBody.startsWith(shownBody) || (!streaming && !smoothingActive)) {
        clearRevealTimer();
        revealBudget = 0;
        setAnimateTail(false);
        setTrail([]);
        showBody(nextBody);
        smoothingActive = false;
        settleHeightSmoothing();
        return;
      }
      if (shownBody !== nextBody) {
        scheduleReveal();
      } else if (!streaming) {
        smoothingActive = false;
        settleHeightSmoothing();
      }
    },
  );
  onCleanup(() => {
    clearRevealTimer();
    if (smoothHeightTimer !== undefined) window.clearTimeout(smoothHeightTimer);
  });
  const body = createMemo(() => {
    const current = message();
    const shown = buffer();
    return shown.id === current.id && current.body.startsWith(shown.text) ? shown.text : current.body;
  });
  const revealing = createMemo(() => message().streaming === true || body() !== message().body);
  return { animateTail, body, smoothHeight, revealing, trail };
}

function textBlockTailOffsets(body: string, blocks: readonly MessageContentBlock[], reach: number) {
  let cursor = 0;
  return blocks.map((block) => {
    if (block.type !== "text") return undefined;
    const start = body.indexOf(block.text, cursor);
    if (start < 0) return undefined;
    cursor = start + block.text.length;
    const after = body.length - cursor;
    return after < reach ? after : undefined;
  });
}

const comparisonTableContent = (block: MessageContentBlock) => (block.type === "comparison-table" ? block : undefined);
const dataTableContent = (block: MessageContentBlock) => (block.type === "table" ? block : undefined);
const codeContent = (block: MessageContentBlock) => (block.type === "code" ? block : undefined);
const textContent = (block: MessageContentBlock) => (block.type === "text" ? block : undefined);
const imageFileKeys = (files: readonly MessageImageFile[]) =>
  files.map((file) => `${file.kind}:${file.path}`).join("\n");

const fileImageId = (file: MessageImageFile) => `file:${file.kind}:${file.path}`;

function fileImage(file: MessageImageFile, url: string): AttachmentSummary {
  return {
    id: fileImageId(file),
    name: fileReferenceName(file.path),
    size: 0,
    kind: "image",
    mimeType: "image/*",
    previewKind: "image",
    previewUrl: url,
  };
}

export function MessageBody(props: {
  animate?: boolean | undefined;
  message: AgentMessage;
  referencedMessage?: AgentMessage | undefined;
  referencedAuthorName?: string | undefined;
  onOpenReference?: (() => void) | undefined;
  referenceState?: "loading" | "unavailable" | undefined;
  agents: AgentProfile[];
  skills?: InstalledSkill[] | undefined;
  onSelectAgent: (agentId: string) => void;
  onOpenLink: (url: string) => void;
  onPreview: (attachment: AttachmentSummary) => void;
  onAttachmentAction: (attachment: AttachmentSummary, action: "open" | "reveal" | "download") => void;
  onOpenSharedFile?: ((path: string, asWritten?: string) => void) | undefined;
  onOpenWorkspaceFile?: ((path: string, asWritten?: string) => void) | undefined;
  onOpenQuote?: ((messageId: string, text: string) => void) | undefined;
  onOpenTag?: ((kind: "tab" | "thread" | "dashboard", id: string) => void) | undefined;
  onDownload?: ((attachment: AttachmentSummary) => void) | undefined;
  mediaSource?: AttachmentMediaSource | undefined;
  imageCopies?: ImageCopies | undefined;
  downloads?: AttachmentDownloads | undefined;
  frame?: ((content: JSX.Element, imagesOnly: () => boolean) => JSX.Element) | undefined;
  loadImageFile?: ((file: MessageImageFile) => Promise<string | null>) | undefined;
  onDownloadImageFile?: ((file: MessageImageFile) => void) | undefined;
  macWindowControls?: boolean | undefined;
  showFull?: boolean | undefined;
  open?: boolean | undefined;
  remoteContent?: boolean | undefined;
}) {
  const { t } = useText();
  const codePreviewKind = useCodePreviewKind();
  const streamingBody = createStreamingBody(
    () => props.message,
    untrack(() => props.animate),
  );
  const streamedBody = streamingBody.body;
  const generationStep = () => imageGenerationStatus(props.message.streaming, props.message.status);
  const [mediaLate, setMediaLate] = createSignal(untrack(generationStep) !== "generating");
  const awaitingMedia = () => generationStep() === "completed" && !props.message.attachments?.length && !mediaLate();
  createEffect(awaitingMedia, (waiting) => {
    if (!waiting) return;
    const timer = setTimeout(() => setMediaLate(true), MEDIA_ARRIVAL_MS);
    return () => clearTimeout(timer);
  });
  const mediaStep = (): MediaStep => (awaitingMedia() ? "generating" : generationStep());
  const mediaEnterFrom = untrack(() => (props.animate === true ? "generating" : undefined));
  const referenceOpens = () => Boolean(props.onOpenReference);
  const referenceTextId = `message-reply-${createUniqueId()}`;
  const selectionInstruction = createMemo(() =>
    props.message.author === "you" && props.message.replyToMessageId
      ? parseSelectionInstruction(props.message.body)
      : null,
  );
  const fullText = () =>
    props.message.author === "agent" ? streamedBody() : (selectionInstruction()?.instruction ?? props.message.body);
  const longMessage = createMemo(
    () => props.message.streaming !== true && !streamingBody.revealing() && fullText().length > LONG_MESSAGE_CHARACTERS,
  );
  untrack(() => {
    if (props.message.streaming === true || streamingBody.revealing()) expandedLongMessages.add(props.message.id);
  });
  const [expanded, setExpanded] = createSignal(() => {
    if (props.open === true) expandedLongMessages.add(props.message.id);
    return expandedLongMessages.has(props.message.id);
  });
  const toggleExpanded = () => {
    const next = !expanded();
    if (next) expandedLongMessages.add(props.message.id);
    else expandedLongMessages.delete(props.message.id);
    setExpanded(next);
  };
  const generatedImageShown = createMemo(() => {
    if (!props.message.imageGeneration) return false;
    const attachment = props.message.attachments?.[0];
    return (
      !attachment ||
      Boolean(attachment.previewUrl) ||
      imageGenerationStatus(props.message.streaming, props.message.status) !== "completed"
    );
  });
  const generatedVideoShown = createMemo(() => {
    if (!props.message.videoGeneration) return false;
    const attachment = props.message.attachments?.[0];
    if (
      !attachment ||
      attachment.previewUrl ||
      imageGenerationStatus(props.message.streaming, props.message.status) !== "completed"
    )
      return true;
    const source = props.mediaSource;
    return Boolean(source && attachment.size <= source.mediaLimit);
  });
  const referencedAttachmentIds = createMemo(
    () =>
      new Set(
        messageFileReferences(props.message.body, props.message.attachments ?? [])
          .filter((reference) => reference.kind === "attachment")
          .map((reference) => reference.attachment.id),
      ),
  );
  const imageSource = createMemo(() => props.imageCopies?.mediaSource ?? props.mediaSource);
  const mediaImages = new Map<string, AttachmentSummary>();
  const sentImages = new Map<string, AttachmentSummary>();
  const shownAttachments = createMemo<AttachmentSummary[]>((previous = []) =>
    (props.message.attachments ?? []).map((attachment, index) => {
      if (attachment.previewUrl || attachment.previewKind !== "image") return attachment;
      const url = imageSource()?.url(attachment.id);
      if (!url) {
        const sent = sentImages.get(attachment.id);
        if (sent) return sent;
        const before = previous[index];
        if (
          !before?.previewUrl ||
          before.id === attachment.id ||
          before.name !== attachment.name ||
          before.size !== attachment.size
        )
          return attachment;
        const shown = { ...attachment, previewUrl: before.previewUrl };
        sentImages.set(attachment.id, shown);
        return shown;
      }
      const key = `${attachment.id}\0${url}`;
      const known = mediaImages.get(key);
      if (known) return known;
      const shown = { ...attachment, previewUrl: url };
      mediaImages.set(key, shown);
      return shown;
    }),
  );
  const namedImageFiles = createMemo(
    () => {
      if (props.message.author !== "agent" || props.message.streaming || !props.loadImageFile) return [];
      const referencedIds = referencedAttachmentIds();
      const attached = new Set(
        (props.message.attachments ?? [])
          .filter((attachment) => !referencedIds.has(attachment.id))
          .map((attachment) => attachment.name),
      );
      const texts = messageContentBlocks(props.message.body, false).flatMap((block) =>
        block.type === "text" ? [block.text] : [],
      );
      return messageImageFiles(texts).filter((file) => !attached.has(fileReferenceName(file.path)));
    },
    { equals: (previous, next) => imageFileKeys(previous) === imageFileKeys(next) },
  );
  const [fileImages, setFileImages] = createSignal<AttachmentSummary[]>([]);
  const [settledImageFiles, setSettledImageFiles] = createSignal<readonly MessageImageFile[] | null>(null);
  createEffect(
    () => ({ files: namedImageFiles(), load: untrack(() => props.loadImageFile) }),
    ({ files, load }) => {
      let current = true;
      if (!load || files.length === 0) {
        setFileImages([]);
        return;
      }
      void Promise.all(
        files.map((file) =>
          load(file).then(
            (url) => (url ? fileImage(file, url) : null),
            () => null,
          ),
        ),
      ).then((images) => {
        if (!current) return;
        setFileImages(images.filter((image) => image !== null));
        setSettledImageFiles(files);
      });
      return () => {
        current = false;
      };
    },
  );
  const namedImageFilesSettled = () => namedImageFiles().length === 0 || settledImageFiles() === namedImageFiles();
  const isPlayableMedia = (attachment: AttachmentSummary) =>
    playableMediaKind(attachment.mimeType || attachmentMimeTypeForName(attachment.name)) !== null;
  const isRevealedAgentImage = (attachment: AttachmentSummary) =>
    props.message.author === "agent" && referencedAttachmentIds().has(attachment.id) && !isPlayableMedia(attachment);
  const showsReferencedImage = (attachment: AttachmentSummary) =>
    attachment.kind === "image" &&
    (props.message.author === "you" ||
      (!props.message.streaming &&
        namedImageFilesSettled() &&
        !fileImages().some((image) => image.name === attachment.name)));
  const standaloneAttachments = createMemo(() => {
    const referencedIds = referencedAttachmentIds();
    const generatedAttachmentId =
      generatedImageShown() || generatedVideoShown() ? props.message.attachments?.[0]?.id : undefined;
    return shownAttachments().filter(
      (attachment) =>
        (!referencedIds.has(attachment.id) || showsReferencedImage(attachment) || isPlayableMedia(attachment)) &&
        attachment.id !== generatedAttachmentId,
    );
  });
  const [unloadedImages, setUnloadedImages] = createSignal<ReadonlySet<string>>(new Set());
  const [shownLargePictures, setShownLargePictures] = createSignal<ReadonlySet<string>>(new Set());
  const waitsForPictureClick = (attachment: AttachmentSummary) =>
    isLargePictureWithoutCopy(attachment) && !shownLargePictures().has(attachment.id);
  const showLargePicture = (attachment: AttachmentSummary) =>
    setShownLargePictures((current) => new Set(current).add(attachment.id));
  const loadLimit = (attachment: AttachmentSummary) =>
    props.message.imageGeneration && props.message.attachments?.[0]?.id === attachment.id ? "generated" : "thumbnail";
  const arrivingImage = (attachment: AttachmentSummary) => {
    const source = imageSource();
    return (
      source !== undefined &&
      attachment.previewKind === "image" &&
      !attachment.previewUrl &&
      attachment.size <=
        (loadLimit(attachment) === "generated" ? source.generatedImageLimit : thumbnailLimitFor(source, attachment)) &&
      !unloadedImages().has(attachment.id)
    );
  };
  const standaloneImageAttachments = createMemo(() => {
    const attachments = standaloneAttachments().filter((attachment) => !waitsForPictureClick(attachment));
    const images = attachments.filter(isLightboxImage);
    const arriving = attachments.filter(arrivingImage);
    return images.length + arriving.length === 1 ? [...images, ...arriving] : images;
  });
  const standaloneFileAttachments = createMemo(() => {
    const images = new Set(standaloneImageAttachments());
    return standaloneAttachments().filter(
      (attachment) =>
        !images.has(attachment) && (!isRevealedAgentImage(attachment) || waitsForPictureClick(attachment)),
    );
  });
  const loadedImages = new Set<string>();
  const loadingImages = new Set<string>();
  let loadingSource: AttachmentMediaSource | undefined;
  const loadRetryTimers = new Set<ReturnType<typeof setTimeout>>();
  onCleanup(() => {
    for (const timer of loadRetryTimers) clearTimeout(timer);
    loadRetryTimers.clear();
  });
  const loadArrivingImage = (
    source: AttachmentMediaSource,
    attachment: AttachmentSummary,
    limit: ReturnType<typeof loadLimit>,
    attempt = 0,
  ): Promise<boolean | null> =>
    source
      .load(attachment, limit)
      .catch(() => false)
      .then((shown) => {
        const delay = IMAGE_LOAD_RETRY_DELAYS_MS[attempt];
        if (shown || delay === undefined) return shown;
        return new Promise<boolean | null>((resolve) => {
          const timer = setTimeout(() => {
            loadRetryTimers.delete(timer);
            resolve(loadingSource === source ? loadArrivingImage(source, attachment, limit, attempt + 1) : null);
          }, delay);
          loadRetryTimers.add(timer);
        });
      });
  createEffect(
    () => ({
      source: imageSource(),
      arriving: standaloneImageAttachments()
        .filter((attachment) => !attachment.previewUrl)
        .map((attachment) => ({ attachment, limit: loadLimit(attachment) }) as const),
    }),
    ({ source, arriving }) => {
      if (source !== loadingSource) {
        loadingImages.clear();
        loadingSource = source;
      }
      const unloaded = (attachment: AttachmentSummary) =>
        setUnloadedImages((current) => new Set(current).add(attachment.id));
      for (const { attachment, limit } of arriving) {
        if (loadedImages.has(attachment.id)) {
          unloaded(attachment);
          continue;
        }
        if (!source) continue;
        const loading = `${attachment.id}:${limit}`;
        if (loadingImages.has(loading)) continue;
        loadingImages.add(loading);
        void loadArrivingImage(source, attachment, limit)
          .then((shown) => {
            if (shown) loadedImages.add(attachment.id);
            else if (shown === false) unloaded(attachment);
          })
          .finally(() => {
            if (loadingSource === source) loadingImages.delete(loading);
          });
      }
    },
  );
  const contentBlocks = createMemo<MessageContentBlock[]>((previous) => {
    const folded = longMessage() && !expanded() && props.showFull !== true;
    const text = folded ? messagePreview(fullText()) : fullText();
    return reuseUnchangedBlocks(
      previous ?? [],
      props.message.author !== "agent"
        ? [{ type: "text", text }]
        : // The preview stays out of the shared cache, which holds the full body.
          folded
          ? messageContentBlocks(text, false)
          : sharedContentBlocks(text, streamingBody.revealing()),
    );
  });
  const textTailAfter = createMemo(
    () =>
      streamingBody.animateTail()
        ? textBlockTailOffsets(streamedBody(), contentBlocks(), streamingTrailReach(streamingBody.trail()))
        : [],
    { equals: sameStreamingTailOffsets },
  );
  const lastTextBlockIndex = createMemo(() => {
    const blocks = contentBlocks();
    for (let index = blocks.length - 1; index >= 0; index -= 1) {
      if (blocks[index]?.type === "text") return index;
    }
    return -1;
  });
  let messageContentResize: HTMLDivElement | undefined;
  let mediaBefore: HTMLDivElement | undefined;
  let messageContent: HTMLDivElement | undefined;
  createSmoothHeightResize({
    container: () => messageContentResize,
    content: () => messageContent,
    enabled: () => props.message.author === "agent" && streamingBody.smoothHeight(),
  });
  const namedImageFile = (image: AttachmentSummary) => namedImageFiles().find((file) => fileImageId(file) === image.id);
  const downloadImage = (image: AttachmentSummary) => {
    const file = namedImageFile(image);
    if (file) props.onDownloadImageFile?.(file);
    else props.onDownload?.(image);
  };
  const [lightbox, setLightbox] = createSignal<
    (ImageLightboxOpening & { markdown?: boolean; copies?: boolean }) | null
  >(null);
  const lightboxImages = createMemo(() =>
    shownAttachments().filter((attachment) => isLightboxImage(attachment) && !waitsForPictureClick(attachment)),
  );
  const openAttachment = (attachment: AttachmentSummary, origin?: HTMLElement, fromGallery = false) => {
    if (isLightboxImage(attachment)) {
      const named = fileImages().some((image) => image.id === attachment.id);
      const siblings = named ? fileImages() : lightboxImages();
      const images = siblings.some((image) => image.id === attachment.id) ? siblings : [attachment];
      setLightbox({
        images,
        index: images.findIndex((image) => image.id === attachment.id),
        origin,
        markdown: named,
        copies: !named && (fromGallery || props.imageCopies?.mediaSource !== undefined),
      });
    } else if (canPreviewAttachment(attachment)) {
      props.onPreview(attachment);
    } else {
      props.onAttachmentAction(attachment, "open");
    }
  };
  let markdownImages = new Map<string, HTMLElement>();
  const openMarkdownImage = (origin: HTMLImageElement) => {
    const pictures = [
      ...(messageContent?.querySelectorAll<HTMLImageElement>(".message-markdown-image-button img") ?? []),
    ];
    markdownImages = new Map();
    const images = pictures.map((picture, position): AttachmentSummary => {
      const id = `markdown-image:${position}`;
      if (picture.parentElement) markdownImages.set(id, picture.parentElement);
      return {
        id,
        name: markdownImageName(picture.alt, picture.src),
        size: 0,
        kind: "image",
        mimeType: "image/*",
        previewKind: "image",
        previewUrl: picture.src,
      };
    });
    const index = pictures.indexOf(origin);
    if (index < 0) return;
    setLightbox({ images, index, origin: origin.parentElement ?? undefined, markdown: true });
  };
  const imageThumbnail = (attachment: AttachmentSummary) =>
    markdownImages.get(attachment.id) ??
    messageContentResize?.parentElement?.querySelector<HTMLElement>(
      `[data-attachment-id="${CSS.escape(attachment.id)}"]`,
    ) ??
    mediaBefore?.querySelector<HTMLElement>(`[data-attachment-id="${CSS.escape(attachment.id)}"]`) ??
    undefined;
  const renderMarkdownInline = (body: string) => (
    <MarkdownInlineText
      body={body}
      agents={props.agents}
      skills={props.skills}
      attachments={props.message.attachments}
      citations={props.message.citations}
      onSelectAgent={props.onSelectAgent}
      onOpenLink={props.onOpenLink}
      onOpenAttachment={openAttachment}
      onOpenImage={openMarkdownImage}
      onOpenSharedFile={props.onOpenSharedFile}
      onOpenWorkspaceFile={props.onOpenWorkspaceFile}
      onOpenQuote={props.onOpenQuote}
      onOpenTag={props.onOpenTag}
      remoteContent={props.remoteContent}
    />
  );

  const imageBlock = () => (
    <Switch>
      <Match when={standaloneImageAttachments().length > 1}>
        <ImageGallery
          images={standaloneImageAttachments()}
          onOpen={(attachment, origin) => openAttachment(attachment, origin, true)}
          onDownload={props.onDownload}
          copies={props.imageCopies}
        />
      </Match>
      <Match when={standaloneImageAttachments().length === 1}>
        <div class="message-image-attachments">
          <For each={standaloneImageAttachments()} keyed={false}>
            {(attachment) => (
              <ImageGeneration
                presentation="attachment"
                status="completed"
                prompt={attachment().name}
                aspectRatio="square"
                attachment={attachment()}
                copyUrl={props.imageCopies?.copyUrl(attachment())}
                loading={!attachment().previewUrl}
                onPreview={openAttachment}
                onDownload={props.onDownload}
              />
            )}
          </For>
        </div>
      </Match>
    </Switch>
  );
  const lightboxBlock = () => (
    <Show when={lightbox()}>
      {(opening) => (
        <ImageLightbox
          opening={opening()}
          thumbnail={imageThumbnail}
          onDownload={downloadImage}
          canDownload={(image) =>
            namedImageFile(image)
              ? Boolean(props.onDownloadImageFile)
              : !opening().markdown && Boolean(props.onDownload)
          }
          macWindowControls={props.macWindowControls}
          copies={opening().copies ? props.imageCopies : undefined}
          onClose={() => setLightbox(null)}
        />
      )}
    </Show>
  );
  const body = (withImages: boolean) => (
    <>
      <Show when={props.message.kind === "error" && props.message.status}>
        {(status) => <p class="message-error-label">{status()}</p>}
      </Show>
      <Show when={emptyEndedAnswerLabel(props.message)}>
        {(label) => <p class="message-ended-label">{t(label())}</p>}
      </Show>
      <Show when={props.referencedMessage}>
        {(referenced) => (
          <div
            class="message-reply-context"
            data-opens={referenceOpens() ? "" : undefined}
            data-loading={props.referenceState === "loading" ? "" : undefined}
            data-unavailable={props.referenceState === "unavailable" ? "" : undefined}
          >
            <Show when={referenceOpens()}>
              <Button
                variant="ghost"
                type="button"
                class="message-reply-open"
                aria-label={t("chat.reply.showOriginal")}
                aria-describedby={referenceTextId}
                aria-busy={props.referenceState === "loading" ? "true" : undefined}
                data-cuelume-tap="navigate"
                onClick={() => props.onOpenReference?.()}
              />
            </Show>
            <span inert={referenceOpens() ? true : undefined}>
              {props.referencedAuthorName ??
                (referenced().author === "you" ? t("chat.message.you") : t("chat.message.agentFallback"))}
            </span>
            <ReplyQuote
              id={referenceTextId}
              body={referenced().body || t("chat.message.attachment")}
              agents={props.agents}
              skills={props.skills}
              attachments={referenced().attachments}
              citations={referenced().citations}
            />
            <Show when={props.referenceState === "loading"}>
              <LoaderCircle class="message-reply-loading" aria-hidden="true" />
            </Show>
          </div>
        )}
      </Show>
      <Show when={props.referenceState === "unavailable"}>
        <p class="message-reply-unavailable" role={props.referencedMessage ? "status" : undefined}>
          <Info class="message-reply-unavailable-icon" aria-hidden="true" />
          {t("chat.reply.originalUnavailable")}
        </p>
      </Show>
      <div class="message-content-resize" ref={(element) => (messageContentResize = element)}>
        <div class="message-content-blocks" ref={(element) => (messageContent = element)}>
          <StreamingRevealContext value={streamingBody.trail}>
            <Show when={props.message.author === "agent" ? streamedBody() : props.message.body}>
              <For each={contentBlocks()} keyed={false}>
                {(block, index) => (
                  <Switch>
                    <Match when={comparisonTableContent(block())}>
                      {(table) => (
                        <ComparisonTable
                          table={table()}
                          renderCell={renderMarkdownInline}
                          selectionMessageId={props.message.streaming !== true ? props.message.id : undefined}
                        />
                      )}
                    </Match>
                    <Match when={dataTableContent(block())}>
                      {(table) => (
                        <DataTable
                          table={table()}
                          renderCell={renderMarkdownInline}
                          selectionMessageId={props.message.streaming !== true ? props.message.id : undefined}
                        />
                      )}
                    </Match>
                    <Match when={codeContent(block())}>
                      {(code) => (
                        <div
                          data-selection-message-id={props.message.streaming !== true ? props.message.id : undefined}
                        >
                          <Show
                            when={codePreviewKind(code().language)}
                            fallback={
                              <CodeBlock
                                block={code()}
                                streaming={streamingBody.revealing() && index === contentBlocks().length - 1}
                              />
                            }
                          >
                            {(preview) => (
                              <CodePreview
                                block={code()}
                                kind={preview()}
                                streaming={streamingBody.revealing() && index === contentBlocks().length - 1}
                                onOpenLink={props.onOpenLink}
                                remoteContent={props.remoteContent}
                              />
                            )}
                          </Show>
                        </div>
                      )}
                    </Match>
                    <Match when={textContent(block())}>
                      {(text) => (
                        <div
                          class={`message-copy message-markdown${streamingBody.animateTail() ? " t-stream" : ""}`}
                          data-selection-message-id={props.message.streaming !== true ? props.message.id : undefined}
                        >
                          <MarkdownMessageText
                            body={text().text}
                            agents={props.agents}
                            skills={props.skills}
                            attachments={props.message.attachments}
                            citations={props.message.citations}
                            onSelectAgent={props.onSelectAgent}
                            onOpenLink={props.onOpenLink}
                            onOpenAttachment={openAttachment}
                            onOpenImage={openMarkdownImage}
                            onOpenSharedFile={props.onOpenSharedFile}
                            onOpenWorkspaceFile={props.onOpenWorkspaceFile}
                            onOpenQuote={props.onOpenQuote}
                            onOpenTag={props.onOpenTag}
                            showCitationFooter={index === lastTextBlockIndex()}
                            streaming={streamingBody.revealing() && index === contentBlocks().length - 1}
                            streamingTailAfter={textTailAfter()[index]}
                            remoteContent={props.remoteContent}
                          />
                        </div>
                      )}
                    </Match>
                  </Switch>
                )}
              </For>
              <Show when={longMessage() && props.showFull !== true}>
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  class="message-show-full"
                  aria-expanded={expanded() ? "true" : "false"}
                  onClick={toggleExpanded}
                >
                  {expanded() ? t("chat.message.showLess") : t("chat.message.showFull")}
                </Button>
              </Show>
              <Show when={selectionInstruction()}>
                {(selection) => <blockquote class="message-selection-quote">{selection().quote}</blockquote>}
              </Show>
            </Show>
          </StreamingRevealContext>
        </div>
      </div>
      <Show when={generatedImageShown() && props.message.imageGeneration}>
        {(imageGeneration) => (
          <ResultWave
            media
            step={mediaStep()}
            enterFrom={mediaEnterFrom}
            transition={mediaTransition}
            render={(step) => (
              <ImageGeneration
                status={step()}
                prompt={imageGeneration().prompt}
                resolution={imageGeneration().resolution}
                aspectRatio={imageGeneration().aspectRatio}
                attachment={mediaAttachment(step(), props.message.attachments)}
                error={mediaError(step(), imageGeneration().error)}
                onPreview={openAttachment}
                onDownload={props.onDownload}
              />
            )}
          />
        )}
      </Show>
      <Show when={generatedVideoShown() && props.message.videoGeneration}>
        {(videoGeneration) => (
          <ResultWave
            media
            step={mediaStep()}
            enterFrom={mediaEnterFrom}
            transition={mediaTransition}
            render={(step) => (
              <VideoGeneration
                status={step()}
                prompt={videoGeneration().prompt}
                aspectRatio={videoGeneration().aspectRatio}
                durationSeconds={videoGeneration().durationSeconds}
                resolution={videoGeneration().resolution}
                attachment={mediaAttachment(step(), props.message.attachments)}
                error={mediaError(step(), videoGeneration().error)}
                mediaSource={props.mediaSource}
                onOpen={(attachment) => openAttachment(attachment)}
                onDownload={props.onDownload}
              />
            )}
          />
        )}
      </Show>
      {withImages ? imageBlock() : undefined}
      <Switch>
        <Match when={fileImages().length > 1}>
          <ImageGallery images={fileImages()} onOpen={openAttachment} />
        </Match>
        <Match when={fileImages()[0]}>
          {(image) => (
            <div class="message-image-attachments">
              <ImageGeneration
                presentation="attachment"
                status="completed"
                prompt={image().name}
                aspectRatio="square"
                attachment={image()}
                onPreview={openAttachment}
                onDownload={props.onDownloadImageFile ? downloadImage : undefined}
              />
            </div>
          )}
        </Match>
      </Switch>
      <Show when={standaloneFileAttachments().length > 0}>
        <div class="message-attachments-group">
          <AttachmentCards
            attachments={standaloneFileAttachments()}
            mediaSource={imageSource()}
            downloads={props.downloads}
            onPreview={openAttachment}
            onAction={props.onAttachmentAction}
            onShowPicture={showLargePicture}
          />
        </div>
      </Show>
    </>
  );
  const imagesOnly = () =>
    !standaloneImageAttachments()
      .reduce((body, image) => removeAttachmentReferences(body, image.id), props.message.body)
      .trim() &&
    !props.referencedMessage &&
    props.referenceState !== "unavailable" &&
    !(props.message.kind === "error" && props.message.status) &&
    standaloneFileAttachments().length === 0 &&
    fileImages().length === 0;

  return (
    <Show
      when={props.frame}
      fallback={
        <>
          {body(true)}
          {lightboxBlock()}
        </>
      }
    >
      {(frame) => (
        <>
          <Show when={standaloneImageAttachments().length > 0}>
            <div class="message-media-before" ref={(element) => (mediaBefore = element)}>
              {imageBlock()}
            </div>
          </Show>
          {untrack(() => frame()(body(false), () => imagesOnly() && standaloneImageAttachments().length > 0))}
          {lightboxBlock()}
        </>
      )}
    </Show>
  );
}

function mediaAttachment(step: MediaStep, attachments: readonly AttachmentSummary[] | undefined) {
  return step === "generating" ? undefined : attachments?.[0];
}

function mediaError(step: MediaStep, error: string | undefined) {
  return step === "generating" ? undefined : error;
}

function imageGenerationStatus(streaming: boolean | undefined, status: string | undefined): MediaStep {
  if (streaming || status === "streaming") return "generating";
  if (status === "Failed" || status === "failed") return "failed";
  if (status === "Stopped" || status === "interrupted") return "interrupted";
  return "completed";
}

export function MessageActions(props: {
  message: AgentMessage;
  authorName?: string | undefined;
  reactions?: boolean;
  pickerOpen: boolean;
  expandedEmoji: boolean;
  onTogglePicker: () => void;
  onExpandEmoji: () => void;
  onReact: (emoji: MessageReaction | null) => void;
  onReply?: (() => void) | undefined;
  onCopy?: (() => void) | undefined;
  copied?: boolean | undefined;
  readAloud?: { reading: boolean; onToggle: () => void } | undefined;
  onBranch?: (() => void) | undefined;
  branchDisabled?: boolean | undefined;
  menu?: (() => JSX.Element) | undefined;
}) {
  const { t } = useText();
  const [menuOpen, setMenuOpen] = createSignal(false);
  const authorName = () => props.authorName ?? t("chat.message.agentFallback");
  return (
    <div
      class={["message-actions", { "message-actions-open": props.pickerOpen || menuOpen() }]}
      role="toolbar"
      aria-label={
        props.message.author === "you" ? t("chat.actions.userLabel") : t("chat.actions.label", { name: authorName() })
      }
    >
      <Show when={props.onCopy}>
        {(onCopy) => (
          <Button
            variant="ghost"
            type="button"
            class="message-action-button"
            aria-label={props.copied ? t("common.copied") : t("common.copy")}
            onClick={() => onCopy()()}
          >
            {props.copied ? <CheckIcon /> : <CopyIcon />}
          </Button>
        )}
      </Show>
      <Show when={props.readAloud}>
        {(readAloud) => (
          <Button
            variant="ghost"
            type="button"
            class="message-action-button"
            aria-label={readAloud().reading ? t("chat.actions.stopReading") : t("chat.actions.readAloud")}
            onClick={() => readAloud().onToggle()}
          >
            {readAloud().reading ? <StopIcon /> : <AudioLines aria-hidden="true" />}
          </Button>
        )}
      </Show>
      <Show when={props.reactions !== false}>
        <div class="message-action-popover-anchor">
          <DropdownMenu.Root
            open={props.pickerOpen}
            onOpenChange={props.onTogglePicker}
            placement="bottom-start"
            gutter={6}
            modal={false}
          >
            <DropdownMenu.Trigger class="message-action-button" aria-label={t("chat.actions.addReaction")}>
              <ReactionIcon />
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                class="reaction-picker"
                data-menu-layout="grid"
                aria-label={t("chat.actions.chooseReaction")}
                aria-hidden={props.pickerOpen ? undefined : "true"}
              >
                <div class="reaction-picker-row">
                  <DropdownMenu.RadioGroup class="reaction-picker-options" value={props.message.reaction ?? ""}>
                    <For each={MESSAGE_REACTIONS}>
                      {(emoji) => (
                        <DropdownMenu.RadioItem
                          value={emoji}
                          aria-label={t("chat.actions.react", { emoji })}
                          onSelect={() => props.onReact(props.message.reaction === emoji ? null : emoji)}
                        >
                          {emoji}
                        </DropdownMenu.RadioItem>
                      )}
                    </For>
                  </DropdownMenu.RadioGroup>
                  <DropdownMenu.Item
                    class="reaction-more-button"
                    aria-label={t("chat.actions.moreEmoji")}
                    closeOnSelect={false}
                    onSelect={props.onExpandEmoji}
                  >
                    <PlusIcon />
                  </DropdownMenu.Item>
                </div>
                <Show when={props.expandedEmoji}>
                  <div class="reaction-picker-row reaction-picker-more">
                    <DropdownMenu.RadioGroup class="reaction-picker-options" value={props.message.reaction ?? ""}>
                      <For each={MORE_MESSAGE_REACTIONS}>
                        {(emoji) => (
                          <DropdownMenu.RadioItem
                            value={emoji}
                            aria-label={t("chat.actions.react", { emoji })}
                            onSelect={() => props.onReact(props.message.reaction === emoji ? null : emoji)}
                          >
                            {emoji}
                          </DropdownMenu.RadioItem>
                        )}
                      </For>
                    </DropdownMenu.RadioGroup>
                  </div>
                </Show>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>
      </Show>
      <Show when={props.onReply}>
        <Button
          variant="ghost"
          type="button"
          class="message-action-button"
          aria-label={
            props.message.author === "you"
              ? t("chat.actions.replyUser")
              : t("chat.actions.reply", { name: authorName() })
          }
          onClick={props.onReply}
        >
          <ReplyIcon />
        </Button>
      </Show>
      <Show when={props.onBranch}>
        {(onBranch) => (
          <Button
            variant="ghost"
            type="button"
            class="message-action-button"
            aria-label={t("chat.actions.branch")}
            disabled={props.branchDisabled === true}
            onClick={() => onBranch()()}
          >
            <BranchIcon />
          </Button>
        )}
      </Show>
      <Show when={props.menu}>
        {(menu) => (
          <div class="message-action-popover-anchor">
            <DropdownMenu.Root open={menuOpen()} onOpenChange={setMenuOpen} placement="bottom-start" gutter={6}>
              <DropdownMenu.Trigger class="message-action-button" aria-label={t("chat.actions.more")}>
                <MoreIcon />
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content aria-label={t("chat.actions.more")}>{menu()()}</DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          </div>
        )}
      </Show>
    </div>
  );
}

export interface MessageMenuItemsProps {
  message: AgentMessage;
  reactions?: boolean;
  onReact: (emoji: MessageReaction | null) => void;
  onReply?: (() => void) | undefined;
  onCopy: () => void;
  readAloud?: { reading: boolean; onToggle: () => void } | undefined;
  onMarkUnread?: (() => void) | undefined;
  onBranch?: (() => void) | undefined;
  branchDisabled?: boolean | undefined;
  sendToChannel?: { channels: { id: string; name: string }[]; onSend: (channelId: string) => void } | undefined;
  pin?: { pinned: boolean; onToggle: () => void } | undefined;
  onUseAsBackdrop?: (() => void) | undefined;
  onDelete?: (() => void) | undefined;
}

export function MessageMenuItems(props: MessageMenuItemsProps) {
  const { t } = useText();
  const react = (emoji: MessageReaction) => props.onReact(props.message.reaction === emoji ? null : emoji);
  const sendToChannel = () => (props.sendToChannel?.channels.length ? props.sendToChannel : undefined);
  return (
    <>
      <Show when={props.onReply}>
        {(onReply) => (
          <ContextMenu.Item onSelectAfterClose={onReply()}>
            <ReplyIcon />
            <span>{t("chat.menu.reply")}</span>
          </ContextMenu.Item>
        )}
      </Show>
      <ContextMenu.Item onSelect={props.onCopy}>
        <CopyIcon />
        <span>{t("chat.menu.copy")}</span>
      </ContextMenu.Item>
      <Show when={props.reactions !== false}>
        <ContextMenu.Sub>
          <ContextMenu.SubTrigger>
            <ReactionIcon />
            <span>{t("chat.menu.react")}</span>
            <ChevronRight class="ui-menu-trailing" aria-hidden="true" />
          </ContextMenu.SubTrigger>
          <ContextMenu.Portal>
            <ContextMenu.SubContent
              class="ui-action-menu reaction-picker"
              data-menu-layout="grid"
              aria-label={t("chat.actions.chooseReaction")}
            >
              <For each={[MESSAGE_REACTIONS, MORE_MESSAGE_REACTIONS]}>
                {(row, index) => (
                  <div class={["reaction-picker-row", { "reaction-picker-more": index() > 0 }]}>
                    <ContextMenu.RadioGroup class="reaction-picker-options" value={props.message.reaction ?? ""}>
                      <For each={row}>
                        {(emoji) => (
                          <ContextMenu.RadioItem
                            value={emoji}
                            closeOnSelect
                            aria-label={t("chat.actions.react", { emoji })}
                            onSelect={() => react(emoji)}
                          >
                            {emoji}
                          </ContextMenu.RadioItem>
                        )}
                      </For>
                    </ContextMenu.RadioGroup>
                  </div>
                )}
              </For>
            </ContextMenu.SubContent>
          </ContextMenu.Portal>
        </ContextMenu.Sub>
      </Show>
      <Show when={props.readAloud}>
        {(readAloud) => (
          <ContextMenu.Item onSelect={() => readAloud().onToggle()}>
            {readAloud().reading ? <StopIcon /> : <AudioLines aria-hidden="true" />}
            <span>{readAloud().reading ? t("chat.actions.stopReading") : t("chat.actions.readAloud")}</span>
          </ContextMenu.Item>
        )}
      </Show>
      <Show when={sendToChannel()}>
        {(sendToChannel) => (
          <ContextMenu.Sub>
            <ContextMenu.SubTrigger>
              <Hash aria-hidden="true" />
              <span>{t("chat.menu.sendToChannel")}</span>
              <ChevronRight class="ui-menu-trailing" aria-hidden="true" />
            </ContextMenu.SubTrigger>
            <ContextMenu.Portal>
              <ContextMenu.SubContent class="ui-action-menu" aria-label={t("chat.menu.chooseChannel")}>
                <For each={sendToChannel().channels}>
                  {(channel) => (
                    <ContextMenu.Item onSelectAfterClose={() => sendToChannel().onSend(channel.id)}>
                      <Hash aria-hidden="true" />
                      <span>{channel.name}</span>
                    </ContextMenu.Item>
                  )}
                </For>
              </ContextMenu.SubContent>
            </ContextMenu.Portal>
          </ContextMenu.Sub>
        )}
      </Show>
      <Show when={props.onUseAsBackdrop}>
        {(onUseAsBackdrop) => (
          <ContextMenu.Item onSelectAfterClose={onUseAsBackdrop()}>
            <Wallpaper aria-hidden="true" />
            <span>{t("chat.menu.useAsBackdrop")}</span>
          </ContextMenu.Item>
        )}
      </Show>
      <Show when={props.onBranch || props.onMarkUnread || props.pin}>
        <ContextMenu.Separator />
      </Show>
      <Show when={props.pin}>
        {(pin) => (
          <ContextMenu.Item onSelect={() => pin().onToggle()}>
            {pin().pinned ? <PinOff aria-hidden="true" /> : <Pin aria-hidden="true" />}
            <span>{pin().pinned ? t("chat.menu.unpin") : t("chat.menu.pin")}</span>
          </ContextMenu.Item>
        )}
      </Show>
      <Show when={props.onBranch}>
        {(onBranch) => (
          <ContextMenu.Item disabled={props.branchDisabled === true} onSelectAfterClose={onBranch()}>
            <BranchIcon />
            <span>{t("chat.menu.branch")}</span>
          </ContextMenu.Item>
        )}
      </Show>
      <Show when={props.onMarkUnread}>
        {(onMarkUnread) => (
          <ContextMenu.Item onSelect={onMarkUnread()}>
            <CircleDot aria-hidden="true" />
            <span>{t("chat.menu.markUnread")}</span>
          </ContextMenu.Item>
        )}
      </Show>
      <Show when={props.onDelete}>
        {(onDelete) => (
          <>
            <ContextMenu.Separator />
            <ContextMenu.Item class="ui-action-menu-danger" textValue="" onSelectAfterClose={onDelete()}>
              <Trash2 aria-hidden="true" />
              <span>{t("chat.menu.delete")}</span>
            </ContextMenu.Item>
          </>
        )}
      </Show>
    </>
  );
}

export function MessageMenu(
  props: MessageMenuItemsProps & {
    authorName?: string | undefined;
  },
) {
  const { t } = useText();
  const authorName = () => props.authorName ?? t("chat.message.agentFallback");
  return (
    <ContextMenu.Content
      aria-label={
        props.message.author === "you" ? t("chat.actions.userLabel") : t("chat.actions.label", { name: authorName() })
      }
    >
      <MessageMenuItems {...props} />
    </ContextMenu.Content>
  );
}

export function DeleteMessageDialog(props: {
  messageId: string | null;
  onDelete: (messageId: string) => Promise<void>;
  onClose: () => void;
}) {
  const { t, errorMessage } = useText();
  const [error, setError] = createSignal<string | undefined>();
  const close = () => {
    setError(undefined);
    props.onClose();
  };
  const confirm = async () => {
    const messageId = props.messageId;
    if (messageId === null) return;
    setError(undefined);
    try {
      await props.onDelete(messageId);
      close();
    } catch (failure) {
      setError(errorMessage(failure, t("chat.errorStatus.deleteMessage")));
    }
  };
  return (
    <ConfirmDialog
      open={props.messageId !== null}
      onCancel={close}
      onConfirm={confirm}
      title={t("chat.deleteMessage.title")}
      description={t("chat.deleteMessage.body")}
      confirmLabel={t("common.delete")}
      pendingLabel={t("chat.deleteMessage.pending")}
      error={error()}
      initialFocus="cancel"
    />
  );
}

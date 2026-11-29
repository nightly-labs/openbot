import "@openbot/brand/tokens.css";
import "@openbot/brand/tokens-light.css";
import "@openbot/ui/features/conversation/conversation.css";
import { type AppAppearancePreference, selectedThemePalette } from "@openbot/contracts/app-appearance";
import FilePreviewPanel from "@openbot/ui/features/conversation/FilePreviewPanel";
import { render } from "@solidjs/web";
import { createSignal, Show } from "solid-js";
import { syncColorScheme } from "../../src/renderer/src/color-scheme";
import { htmlAttachmentPageUrl, htmlFilePageHtml } from "../../src/renderer/src/features/conversation/chat-visual-url";
import { applyThemePalette } from "../../src/renderer/src/theme-palette";
import { authorPreviewHtml, previewHtml, previewMime, previewName } from "./fixture";

const bytes = new TextEncoder().encode(previewHtml);
const preview = { name: previewName, mimeType: previewMime, size: bytes.length, previewKind: "text", bytes } as const;
const authorBytes = new TextEncoder().encode(authorPreviewHtml);
const authorPreview = { ...preview, bytes: authorBytes, size: authorBytes.length };
const sources = {
  workspace: new URL(location.href).searchParams.get("workspace"),
  local: htmlAttachmentPageUrl({ mimeType: previewMime, previewUrl: "openbot-attachment://file/test" }),
  remote: htmlAttachmentPageUrl({ mimeType: previewMime, previewUrl: "openbot-remote-attachment://server/test" }),
  web: null,
  "web-author": null,
};
type Source = keyof typeof sources;

let preference: AppAppearancePreference | undefined;
const scheme = syncColorScheme(
  () => (preference && selectedThemePalette(preference)?.scheme) ?? preference?.appearance ?? "system",
);
const [source, setSource] = createSignal<Source>("workspace");
const noop = () => undefined;

render(
  () => (
    <Show when={source()} keyed>
      {(current) => (
        <FilePreviewPanel
          preview={current === "web-author" ? authorPreview : preview}
          pageUrl={sources[current]}
          pageHtml={
            current === "web" || current === "web-author"
              ? htmlFilePageHtml(null, current === "web-author" ? authorPreview : preview)
              : undefined
          }
          agents={[]}
          maxWidth={() => 680}
          readWidth={() => 600}
          readWrapLines={() => false}
          onResizeEnd={noop}
          onResetWidth={noop}
          onWrapLinesChange={noop}
          onWidthChange={noop}
          onOpenLink={noop}
          onOpenSharedFile={noop}
          onOpenExternally={noop}
          onClose={noop}
        />
      )}
    </Show>
  ),
  document.body,
);

Object.assign(window, {
  changePreviewAppearance(next: AppAppearancePreference) {
    preference = next;
    applyThemePalette(selectedThemePalette(next));
    scheme.refresh();
  },
  openPreview: setSource,
});

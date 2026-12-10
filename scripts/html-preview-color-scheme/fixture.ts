import { CHAT_VISUAL_HOST_CONTEXT_CHANGED } from "@openbot/contracts/chat-visual";

export const previewHtml = `<!doctype html><html><head><style>
  body { padding: 24px }
  button { color: light-dark(rgb(40, 80, 100), rgb(240, 210, 110)) }
  #sample { color: rgb(40, 80, 100); background: rgb(236, 243, 250) }
  @media (prefers-color-scheme: dark) {
    #sample { color: rgb(240, 210, 110); background: rgb(36, 48, 64) }
  }
</style></head><body><p id="sample">HTML preview color scheme</p><button type="button">Count: 0</button>
<script>
  let count = 0;
  const button = document.querySelector("button");
  document.body.dataset.initialForeground = getComputedStyle(document.body).color;
  button.onclick = () => { button.textContent = "Count: " + ++count; };
  addEventListener("message", (event) => {
    if (event.source === parent && event.data?.method === "${CHAT_VISUAL_HOST_CONTEXT_CHANGED}") {
      document.body.dataset.hostTheme = event.data.params.theme;
    }
  });
</script></body></html>`;

export const previewName = "colors.html";
export const previewMime = "text/html";
export const authorPreviewHtml = previewHtml.replace("<style>", "<style>html { color-scheme: dark; }");

import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/window";

export const messages = {
  "window.localHostTitle": "OpenBot – Host cục bộ",
  "window.localClientTitle": "OpenBot – Máy khách cục bộ",
  "window.computerUsePermissionTitle": "Bật Điều khiển máy tính",
  "window.rendererStoppedTitle": "OpenBot đã ngừng hoạt động",
  "window.rendererStoppedBody":
    "Cửa sổ đã dừng nhiều lần. Các cuộc trò chuyện của bạn đã được lưu, và các agent vẫn tiếp tục làm việc.",
  "window.rendererStoppedReload": "Tải lại",
} as const satisfies PartialTranslation<typeof source>;

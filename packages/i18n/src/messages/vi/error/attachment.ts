import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/attachment";

export const messages = {
  "error.attachment.notFound": "Không tìm thấy tệp đính kèm.",
  "error.attachment.fileTooLarge": "Có tệp vượt quá giới hạn 100 MB.",
  "error.attachment.namedFileTooLarge": "{name} vượt quá giới hạn 100 MB.",
  "error.attachment.emptyFile": "{name} trống hoặc OpenBot không thể đọc. Hãy lưu lại tệp, rồi đính kèm lại.",
  "error.attachment.totalTooLarge": "Tổng dung lượng tệp đính kèm vượt quá giới hạn 250 MB.",
  "error.attachment.unavailable": "Tệp này không còn khả dụng.",
  "error.attachment.noApp":
    "Không có ứng dụng nào trên máy tính này mở được tệp này. Hãy tải tệp xuống, rồi mở từ trình quản lý tệp.",
  "error.attachment.tooMany": "Chọn tối đa {limit} tệp.",
  "error.attachment.mediaUnsupported":
    "Máy chủ này không hỗ trợ tệp đính kèm MP3 hoặc MOV. Hãy cập nhật OpenBot trên host rồi thử lại.",
  "error.attachment.emlUnsupported":
    "Máy chủ này không hỗ trợ tệp đính kèm EML. Hãy cập nhật OpenBot trên host rồi thử lại.",
  "error.attachment.zipUnsupported":
    "Máy chủ này không hỗ trợ tệp đính kèm ZIP. Hãy cập nhật OpenBot trên host rồi thử lại.",
  "error.attachment.mp4Unsupported":
    "Máy chủ này không hỗ trợ tệp đính kèm MP4. Hãy cập nhật OpenBot trên host rồi thử lại.",
  "error.attachment.svgUnsupported":
    "Máy chủ này không hỗ trợ tệp đính kèm SVG. Hãy cập nhật OpenBot trên host rồi thử lại.",
  "error.attachment.previewTooLarge": "Tệp vượt quá giới hạn 100 MB.",
} as const satisfies PartialTranslation<typeof source>;

import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/email";

export const messages = {
  "error.email.serverTooOld": "Máy chủ này không hỗ trợ Email. Hãy cập nhật OpenBot trên máy tính chạy máy chủ.",
  "error.email.tooLargeToSend": "Email này quá lớn để gửi tới ứng dụng khách này.",
  "error.email.auth": "Máy chủ thư không chấp nhận tên người dùng và mật khẩu này.",
  "error.email.appPassword":
    "Nhà cung cấp này cần mật khẩu ứng dụng, không phải mật khẩu thông thường của bạn. Hãy tạo mật khẩu ứng dụng trong cài đặt tài khoản và dùng mật khẩu đó tại đây.",
  "error.email.oauthOnly":
    "Nhà cung cấp này chỉ chấp nhận phương thức đăng nhập riêng, không chấp nhận mật khẩu. OpenBot chưa thể kết nối tới nhà cung cấp này.",
  "error.email.network":
    "OpenBot không thể kết nối tới máy chủ thư. Hãy kiểm tra tên máy chủ, cổng và kết nối internet.",
  "error.email.tls": "Máy chủ thư không cung cấp kết nối bảo mật hợp lệ. Hãy kiểm tra tên máy chủ và cài đặt bảo mật.",
  "error.email.timeout": "Máy chủ thư không phản hồi kịp. Hãy thử lại.",
  "error.email.server": "Máy chủ thư đã từ chối yêu cầu. Hãy thử lại sau.",
  "error.email.keywords": "Máy chủ thư này không thể lưu thẻ trên thư.",
  "error.email.duplicate": "Mục này đã tồn tại.",
  "error.email.missing": "Mục này không còn tồn tại. Hãy tải lại thư.",
  "error.email.tooLarge": "Các tệp quá lớn. Hãy gửi ít tệp hơn hoặc tệp nhỏ hơn.",
  "error.email.filesGone": "Các tệp đính kèm không còn trên máy chủ. Hãy gỡ rồi đính kèm lại.",
  "error.email.secretStorage": "OpenBot không thể lưu mật khẩu thư trên máy tính này.",
  "error.email.saveFailed": "OpenBot không thể lưu cài đặt email trên máy tính này.",
  "error.email.noReply": "Mô hình không viết thư trả lời. Hãy thử lại.",
} as const satisfies PartialTranslation<typeof source>;

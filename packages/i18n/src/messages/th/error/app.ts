import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/app";

export const messages = {
  "error.app.externalLinkProtocol": "เปิดได้เฉพาะลิงก์ HTTP(S) ในเบราว์เซอร์ภายนอก",
  "error.app.notificationsUnsupported": "ระบบนี้ไม่รองรับการแจ้งเตือนบนเดสก์ท็อป",
  "error.app.notificationSettingsMissing": "ระบบนี้ไม่มีหน้าการตั้งค่าการแจ้งเตือน",
  "error.app.notReady": "OpenBot ยังไม่พร้อม",
  "error.app.macSecureStorageUnavailable": "ที่เก็บข้อมูลที่ปลอดภัยของ macOS ใช้งานไม่ได้",
  "error.app.secretStorageUnavailable": "ที่เก็บข้อมูลลับของระบบใช้งานไม่ได้",
  "error.app.remoteIdentityUnavailable": "ไม่มีข้อมูลตัวตนของโฮสต์ระยะไกล",
  "error.app.iceServersMissing": "Remote Signal ยังไม่ได้ส่งเซิร์ฟเวอร์ ICE มา",
  "error.app.finishLocalTest": "ทำการทดสอบในเครื่องให้เสร็จก่อนสลับจอแสดงผล",
  "error.app.windowBlockedBySecuritySoftware":
    "ซอฟต์แวร์ความปลอดภัยในคอมพิวเตอร์เครื่องนี้อาจหยุดหน้าต่าง OpenBot ไว้ ในซอฟต์แวร์ความปลอดภัย เช่น Kaspersky ให้เพิ่ม OpenBot.exe เป็นแอปพลิเคชันที่เชื่อถือได้ จากนั้นเริ่ม OpenBot อีกครั้ง",
} as const satisfies PartialTranslation<typeof source>;

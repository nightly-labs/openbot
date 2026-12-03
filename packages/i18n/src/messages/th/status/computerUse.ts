import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/computerUse";

export const messages = {
  "status.computerUse.driverNotStarted": "ไดรเวอร์ควบคุมคอมพิวเตอร์ไม่ได้เริ่มทำงาน {reason}",
  "status.computerUse.driverStoppedBeforeAnswer": "ไดรเวอร์ควบคุมคอมพิวเตอร์หยุดทำงานก่อนตอบกลับ",
  "status.computerUse.driverNoAnswer": "ไดรเวอร์ควบคุมคอมพิวเตอร์ไม่ตอบกลับ {reason}",
  "status.computerUse.driverStopped": "ไดรเวอร์ควบคุมคอมพิวเตอร์หยุดทำงาน",
  "status.computerUse.unsupported": "ควบคุมคอมพิวเตอร์ใช้ได้บน macOS, Windows และ Linux",
  "status.computerUse.driverMissing": "OpenBot บิลด์นี้ไม่มีไดรเวอร์ควบคุมคอมพิวเตอร์",
  "status.computerUse.inputRefused":
    "บนเดสก์ท็อปนี้ OpenBot ไม่สามารถพิมพ์หรือคลิกในแอปอื่น สำหรับงานบนเว็บไซต์ ให้ขอให้เอเจนต์ใช้เบราว์เซอร์ OpenBot",
  "status.computerUse.progressActing": "กำลังใช้แอปบนคอมพิวเตอร์นี้…",
  "status.computerUse.progressDeciding": "กำลังตัดสินใจขั้นตอนถัดไปในแอป…",
  "status.computerUse.restartedSendMessage": "ควบคุมคอมพิวเตอร์เริ่มใหม่แล้ว หากต้องการทำต่อ ให้ส่งข้อความหลังจากเอเจนต์หยุด",
} as const satisfies PartialTranslation<typeof source>;

import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/email";

export const messages = {
  "error.email.serverTooOld": "เซิร์ฟเวอร์นี้ไม่รองรับอีเมล อัปเดต OpenBot บนคอมพิวเตอร์ที่รันเซิร์ฟเวอร์",
  "error.email.tooLargeToSend": "อีเมลนี้มีขนาดใหญ่เกินกว่าจะส่งไปยังไคลเอนต์นี้",
  "error.email.auth": "เซิร์ฟเวอร์อีเมลไม่ยอมรับชื่อผู้ใช้และรหัสผ่านนี้",
  "error.email.appPassword": "ผู้ให้บริการนี้ต้องใช้รหัสผ่านแอป ไม่ใช่รหัสผ่านปกติของคุณ สร้างรหัสผ่านแอปในการตั้งค่าบัญชีของคุณแล้วใช้ที่นี่",
  "error.email.oauthOnly": "ผู้ให้บริการนี้รับเฉพาะการลงชื่อเข้าใช้ของตัวเอง ไม่รับรหัสผ่าน OpenBot ยังเชื่อมต่อกับผู้ให้บริการนี้ไม่ได้",
  "error.email.network": "OpenBot เชื่อมต่อกับเซิร์ฟเวอร์อีเมลไม่ได้ ตรวจสอบชื่อเซิร์ฟเวอร์ พอร์ต และการเชื่อมต่ออินเทอร์เน็ต",
  "error.email.tls": "เซิร์ฟเวอร์อีเมลไม่ได้ให้การเชื่อมต่อที่ปลอดภัยที่ถูกต้อง ตรวจสอบชื่อเซิร์ฟเวอร์และการตั้งค่าความปลอดภัย",
  "error.email.timeout": "เซิร์ฟเวอร์อีเมลไม่ตอบกลับภายในเวลาที่กำหนด ลองอีกครั้ง",
  "error.email.server": "เซิร์ฟเวอร์อีเมลปฏิเสธคำขอ ลองอีกครั้งในภายหลัง",
  "error.email.keywords": "เซิร์ฟเวอร์อีเมลนี้เก็บแท็กบนข้อความไม่ได้",
  "error.email.duplicate": "มีรายการนี้อยู่แล้ว",
  "error.email.missing": "รายการนี้ไม่มีอยู่แล้ว โหลดอีเมลอีกครั้ง",
  "error.email.tooLarge": "ไฟล์มีขนาดใหญ่เกินไป ส่งไฟล์ให้น้อยลงหรือเล็กลง",
  "error.email.filesGone": "ไฟล์ที่แนบไว้ไม่อยู่บนเซิร์ฟเวอร์แล้ว ลบออกแล้วแนบใหม่อีกครั้ง",
  "error.email.secretStorage": "OpenBot บันทึกรหัสผ่านอีเมลบนคอมพิวเตอร์นี้ไม่ได้",
  "error.email.saveFailed": "OpenBot บันทึกการตั้งค่าอีเมลบนคอมพิวเตอร์นี้ไม่ได้",
  "error.email.noReply": "โมเดลไม่ได้เขียนคำตอบ ลองอีกครั้ง",
} as const satisfies PartialTranslation<typeof source>;

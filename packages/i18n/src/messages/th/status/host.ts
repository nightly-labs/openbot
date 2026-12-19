import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/host";

export const messages = {
  "status.host.sessionRecovery":
    "OpenBot อ่านเซสชันที่บันทึกไว้ไม่ได้ พวงกุญแจเดิมอาจถูกล็อกหรือหายไป ให้กู้คืนการเข้าถึงพวงกุญแจเดิมและเริ่มเซิร์ฟเวอร์ใหม่ก่อนลงชื่อเข้าใช้อีกครั้งหรือรีเซ็ตห้องนิรภัย",
  "status.host.registered": "ลงทะเบียน OpenBot นี้สำหรับการเข้าถึงผ่าน WebRTC แล้ว",
  "status.host.keyRotated": "คีย์เซิร์ฟเวอร์เปลี่ยนแล้ว อุปกรณ์ที่จับคู่ไว้ยังคงจับคู่อยู่",
  "status.host.identityUpdated": "อัปเดตข้อมูลประจำตัวของเซิร์ฟเวอร์แล้ว",
  "status.host.starting": "กำลังเริ่มโฮสต์ WebRTC…",
  "status.host.ready": "OpenBot นี้พร้อมรับการเชื่อมต่อ WebRTC แล้ว",
  "status.host.readyEmailSubject": "เซิร์ฟเวอร์ OpenBot ของคุณพร้อมแล้ว",
  "status.host.readyEmailTitle": "เซิร์ฟเวอร์ของคุณพร้อมแล้ว",
  "status.host.readyEmailInstructions": "ลงชื่อเข้าใช้ OpenBot ด้วยอีเมลนี้ จากนั้นเลือก {name} จากรายการเซิร์ฟเวอร์ของคุณ",
  "status.host.readyEmailOpen": "ไปที่ OpenBot",
  "status.host.readyEmailHelp": "หากต้องการความช่วยเหลือ โปรดตอบกลับอีเมลนี้",
  "status.host.readyEmailFooter": "คุณได้รับอีเมลนี้เนื่องจากคุณสั่งซื้อเซิร์ฟเวอร์แบบกำหนดเอง",
  "status.host.signalLost": "ขณะนี้อุปกรณ์อื่นเข้าถึง OpenBot นี้ไม่ได้ ระบบกำลังเชื่อมต่ออีกครั้ง",
  "status.host.stopping": "กำลังทำให้ OpenBot นี้เป็นแบบส่วนตัว…",
  "status.host.private": "OpenBot นี้เป็นแบบส่วนตัว",
  "status.host.removed": "OpenBot นี้ถูกนำออกจากบัญชีของคุณแล้ว เผยแพร่อีกครั้งเพื่อแชร์",
} as const satisfies PartialTranslation<typeof source>;

import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/share";

export const messages = {
  "mobile.share.signInTitle": "ลงชื่อเข้าใช้เพื่อแชร์",
  "mobile.share.signInDescription": "สแกนคิวอาร์โค้ดใน OpenBot บนคอมพิวเตอร์ของคุณ จากนั้นเลือกเอเจนต์หรือช่องที่จะได้รับสิ่งที่คุณแชร์",
  "mobile.share.reading": "กำลังอ่านสิ่งที่คุณแชร์…",
  "mobile.share.readFailedTitle": "อ่านสิ่งที่แชร์ไม่ได้",
  "mobile.share.readFailed": "OpenBot อ่านสิ่งที่คุณแชร์ไม่ได้ แชร์อีกครั้ง",
  "mobile.share.content": "สิ่งที่จะแชร์",
  "mobile.share.footer": "แชทจะเปิดขึ้นพร้อมเนื้อหานี้ในช่องข้อความ จะไม่มีการส่งจนกว่าคุณจะกดส่ง",
  "mobile.share.sendFooter": "OpenBot จะส่งเนื้อหานี้ แล้วเปิดแชท",
  "mobile.share.lastUsed": "ใช้ล่าสุด",
  "mobile.share.noAgents": "ไม่มีเอเจนต์หรือช่อง",
  "mobile.share.chooseAgent": "เลือกแชท",
  "mobile.share.action": "แชร์กับ {name}",
  "mobile.share.extension.send": "ส่ง",
  "mobile.share.extension.footer": "OpenBot จะส่งเนื้อหานี้ทันที โดยไม่เปิดแอป",
  "mobile.share.extension.message": "เพิ่มข้อความ",
  "mobile.share.extension.sending": "กำลังส่งถึง {name}…",
  "mobile.share.extension.sent": "ส่งถึง {name} แล้ว",
  "mobile.share.extension.failed": "OpenBot ส่งเนื้อหานี้ไม่ได้ เปิดแอปเพื่อส่งจากที่นั่น",
  "mobile.share.extension.unconfirmed": "เซิร์ฟเวอร์ไม่ได้ยืนยันข้อความ ตรวจสอบในแชทก่อนส่งอีกครั้ง",
  "mobile.share.extension.openApp": "เปิด OpenBot",
} as const satisfies PartialTranslation<typeof source>;

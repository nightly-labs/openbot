import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/widget";

export const messages = {
  "mobile.widget.needsYou.title": "รอคุณอยู่",
  "mobile.widget.needsYou.inline": "รอคุณ: {number}",
  "mobile.widget.needsYou.clear": "เรียบร้อยทั้งหมด",
  "mobile.widget.needsYou.clearDetail": "ตอนนี้ไม่มีเอเจนต์ที่รอคุณ",
  "mobile.widget.state.approval": "อนุมัติ",
  "mobile.widget.state.question": "คำถาม",
  "mobile.widget.state.takeover": "เบราว์เซอร์",
  "mobile.widget.state.working": "กำลังทำงาน",
  "mobile.widget.state.idle": "ว่าง",
  "mobile.widget.updated": "อัปเดต {time}",
  "mobile.widget.agents.title": "เอเจนต์",
  "mobile.widget.agents.empty": "ยังไม่มีเอเจนต์ เพิ่มเอเจนต์ใน OpenBot",
  "mobile.widget.agents.first": "เอเจนต์ที่ปักหมุดรายการแรก",
  "mobile.widget.agents.waiting": "รอคุณ: {names}",
  "mobile.widget.chats.title": "แชทล่าสุด",
  "mobile.widget.chats.noReply": "ยังไม่มีคำตอบ",
  "mobile.widget.routines.title": "งานประจำ",
  "mobile.widget.routines.next": "งานประจำถัดไป",
  "mobile.widget.routines.empty": "ไม่มีงานประจำที่ตั้งเวลาไว้",
  "mobile.widget.routines.failed": "การรันครั้งล่าสุดไม่สำเร็จ: {name}",
  "mobile.widget.locked.title": "OpenBot ถูกล็อก",
  "mobile.widget.locked.detail": "เปิด OpenBot และปลดล็อกเพื่อดูเอเจนต์ของคุณ",
  "mobile.widget.signedOut.title": "ลงชื่อเข้าใช้ OpenBot",
  "mobile.widget.signedOut.detail": "ลงชื่อเข้าใช้เพื่อดูเอเจนต์ของคุณที่นี่",
} as const satisfies PartialTranslation<typeof source>;

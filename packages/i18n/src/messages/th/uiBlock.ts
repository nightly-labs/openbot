import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/uiBlock";

export const messages = {
  "uiBlock.status.answered": "ตอบแล้ว",
  "uiBlock.status.waiting": "รอคุณอยู่",
  "uiBlock.outcome.expired": "ไม่มีคำตอบภายในเวลาที่กำหนด",
  "uiBlock.outcome.closed": "ปิดโดยไม่มีคำตอบ",
  "uiBlock.outcome.autoAnswered": "{outcome} (ไม่มีใครตอบภายในเวลา)",
  "uiBlock.confirm.holdHint": "กดปุ่มค้างไว้เพื่อยืนยัน หรือกดเพื่อยืนยันในขั้นตอนที่สอง",
  "uiBlock.confirm.prompt": "ยืนยัน: {action} หรือไม่",
  "uiBlock.confirm.accept": "ยืนยัน",
  "uiBlock.confirm.autoActionLabel": "{action} · {seconds} วินาที",
  "uiBlock.confirm.autoActionClock": "{action} · {time}",
  "uiBlock.confirm.previewLabel": "ตัวอย่าง",
  "uiBlock.confirm.showFullPreview": "แสดงทั้งหมด",
  "uiBlock.confirm.hideFullPreview": "แสดงน้อยลง",
  "uiBlock.choice.submit": "ส่ง",
  "uiBlock.choice.shortcutHint": "กด {first} ถึง {last} เพื่อเลือก",
  "uiBlock.quick.label": "ตอบกลับด่วน",
  "uiBlock.form.submit": "ส่ง",
  "uiBlock.form.required": "ต้องกรอกช่องนี้",
  "uiBlock.form.choose": "เลือกตัวเลือก",
  "uiBlock.form.notSet": "ไม่ได้ตั้งค่า",
  "uiBlock.form.invalid": "คำตอบบางข้อไม่ถูกต้อง ตรวจสอบแล้วลองอีกครั้ง",
  "uiBlock.form.hiddenValue": "ซ่อนอยู่",
  "uiBlock.skip": "ข้าม",
  "uiBlock.error.answerFailed": "ส่งคำตอบไม่สำเร็จ ลองอีกครั้ง",
} as const satisfies PartialTranslation<typeof source>;

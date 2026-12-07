import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/shared";

export const messages = {
  "mobile.shared.crop.choose": "เลือก",
  "mobile.shared.crop.label": "ครอบตัดรูปภาพ",
  "mobile.shared.crop.hint": "ลากเพื่อย้ายรูปภาพ บีบนิ้วเพื่อปรับขนาด",
  "mobile.shared.splash.loading": "กำลังโหลดบัญชี",
  "mobile.shared.photo.openFailed": "ไม่สามารถเปิดรูปภาพนี้ได้ ลองอีกครั้ง",
  "mobile.shared.photo.tooLarge": "OpenBot ไม่สามารถลดขนาดรูปภาพนี้ให้เล็กพอได้ เลือกรูปภาพที่เรียบง่ายกว่านี้",
  "mobile.shared.filePicker.busy":
    "ตัวเลือกไฟล์ยังไม่ว่าง ปิดตัวเลือกไฟล์ที่เปิดอยู่แล้วลองอีกครั้ง หากยังเกิดขึ้นอีก ให้ปิด OpenBot ให้หมดแล้วเปิดใหม่",
  "mobile.shared.save.changes": "บันทึกการเปลี่ยนแปลง",
} as const satisfies PartialTranslation<typeof source>;

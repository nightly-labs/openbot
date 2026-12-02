import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/sharedTable";

export const messages = {
  "sharedTable.title": "ตาราง",
  "sharedTable.description": "สิ่งที่เอเจนต์เก็บไว้ระหว่างงาน พร้อมเอเจนต์ที่เริ่มบันทึกแต่ละชุด",
  "sharedTable.close": "ปิดตาราง",
  "sharedTable.loading": "กำลังโหลดตาราง…",
  "sharedTable.empty": "ยังไม่มีตาราง เอเจนต์จะสร้างตารางเองเมื่องานต้องเก็บบันทึกไว้ระหว่างรอบ และเอเจนต์ทุกตัวใช้ตารางนั้นได้",
  "sharedTable.loadFailed": "โหลดตารางไม่สำเร็จ",
  "sharedTable.deleteFailed": "ลบรายการนี้ไม่สำเร็จ",
  "sharedTable.madeOutside": "สร้างนอก OpenBot · เอเจนต์ใดก็ลบได้",
  "sharedTable.keptBy": "เก็บโดย {name}",
  "sharedTable.keptByDeleted": "เก็บโดยเอเจนต์ที่ไม่มีอยู่แล้ว",
  "sharedTable.deleteName": "ลบ {name}",
  "sharedTable.confirmDelete": "ลบรายการนี้สำหรับเอเจนต์ทุกตัวไหม บันทึกจะกู้คืนไม่ได้",
  "sharedTable.notCounted": "ไม่ได้นับ",
  "sharedTable.records": { other: "{count} บันทึก" },
} as const satisfies PartialTranslation<typeof source>;

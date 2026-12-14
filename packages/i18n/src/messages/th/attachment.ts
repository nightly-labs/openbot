import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/attachment";

export const messages = {
  "attachment.openFile": "เปิดไฟล์",
  "attachment.preview": "แสดงตัวอย่าง {name}",
  "attachment.notFound": "ไม่พบไฟล์",
  "attachment.download": "ดาวน์โหลด {name}",
  "attachment.downloadProgress": "{received} จาก {total}",
  "attachment.stopDownload": "หยุดดาวน์โหลด {name}, {percent}%",
  "attachment.downloadFailed": "ดาวน์โหลดไม่สำเร็จ",
  "attachment.retryDownload": "ลองดาวน์โหลด {name} อีกครั้ง",
  "attachment.open": "เปิด {name}",
  "attachment.loadMedia": "เล่น {name}",
  "attachment.showPicture": "แสดง {name}",
  "attachment.previewUnavailable": "ไม่สามารถแสดงตัวอย่างได้",
  "attachment.error.preview": "ไม่สามารถแสดงตัวอย่าง {name} ได้ ลองอีกครั้ง",
  "attachment.error.download": "ไม่สามารถดาวน์โหลดไฟล์แนบได้ ลองอีกครั้ง",
  "attachment.error.open": "ไม่สามารถเปิดหรือบันทึกไฟล์แนบนี้ได้ ลองอีกครั้ง",
  "attachment.error.openFile": "ไม่สามารถเปิดไฟล์นี้ได้ ลองอีกครั้ง",
  "attachment.error.fileFallback": "ไฟล์",
  "attachment.error.fileNotFound": "ไม่พบ “{name}” ที่ตำแหน่งนี้ ไฟล์อาจถูกย้ายหรือลบไปแล้ว",
  "attachment.error.linkBesideOriginal":
    "ลิงก์นี้อ้างอิงจากตำแหน่งของไฟล์ต้นฉบับ แต่ไฟล์แนบไม่ได้เก็บโฟลเดอร์ของไฟล์นั้นไว้ ขอให้เอเจนต์ส่งไฟล์ที่ลิงก์ไว้มาด้วย หรือเปิดไฟล์ต้นฉบับจากโฟลเดอร์ของเอเจนต์",
  "attachment.error.previewFile": "ไม่สามารถแสดงตัวอย่าง “{name}” ได้ ลองอีกครั้ง",
} as const satisfies PartialTranslation<typeof source>;

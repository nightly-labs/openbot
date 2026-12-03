import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/plugin";

export const messages = {
  "plugin.link.website": "เว็บไซต์",
  "plugin.link.privacyPolicy": "นโยบายความเป็นส่วนตัว",
  "plugin.link.terms": "ข้อกำหนดการให้บริการ",
  "plugin.copyLink": "คัดลอกลิงก์",
  "plugin.askPrompt": "ถาม {name}: {prompt}",
  "plugin.section.skills": "สกิล",
  "plugin.section.information": "ข้อมูล",
  "plugin.info.developer": "ผู้พัฒนา",
  "plugin.info.category": "หมวดหมู่",
  "plugin.info.version": "เวอร์ชัน",
  "plugin.uninstallDialog.title": "ยกเลิกการเชื่อมต่อ {name} ไหม",
  "plugin.uninstallDialog.description":
    "การดำเนินการนี้จะลบสิ่งที่ {name} ติดตั้งไว้บนคอมพิวเตอร์เครื่องนี้ ส่วนอื่นบนโฮสต์นี้หรือเอเจนต์นี้จะไม่เปลี่ยนแปลง",
  "plugin.uninstallDialog.confirm": "ยกเลิกการเชื่อมต่อ",
  "plugin.uninstallDialog.appsLabel": "แอปที่จะลบ {number} รายการ",
  "plugin.uninstallDialog.appsTitle": "แอปที่ลบออกจากโฮสต์นี้",
  "plugin.uninstallDialog.appsNote": "เครื่องมือของแอปเหล่านี้จะใช้ไม่ได้อีก และ OpenBot จะลืมข้อมูลการลงชื่อเข้าใช้ที่เก็บไว้ให้แอปเหล่านี้",
  "plugin.uninstallDialog.skillsLabel": "สกิลที่จะลบ {number} รายการ",
  "plugin.uninstallDialog.skillsTitle": "สกิลที่ลบออกจาก {agentName}",
} as const satisfies PartialTranslation<typeof source>;

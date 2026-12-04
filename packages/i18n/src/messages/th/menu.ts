import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/menu";

export const messages = {
  "menu.stopAllAgents": "หยุดเอเจนต์ทั้งหมด",
  "menu.checkForUpdates": "ตรวจหาอัปเดต…",
  "menu.preferences": "การตั้งค่า…",
  "menu.actualSize": "ขนาดจริง",
  "menu.zoomIn": "ขยาย",
  "menu.zoomOut": "ย่อ",
  "menu.closeDeveloperTools": "ปิดเครื่องมือนักพัฒนา",
  "menu.copyLink": "คัดลอกลิงก์",
  "menu.copyImage": "คัดลอกรูปภาพ",
  "menu.quit": "ออกจาก OpenBot",
  "menu.quitConfirmTitle": "ออกจาก OpenBot ไหม",
  "menu.quitConfirmBody": "เอเจนต์และงานประจำจะหยุดทำงานจนกว่าคุณจะเปิด OpenBot อีกครั้ง",
  "menu.quitConfirm": "ออก",
  "menu.quitHint": "กด ⌘Q ค้างไว้หรือกดสองครั้งเพื่อออก",
  "menu.closeWorkingTitle": { other: "เอเจนต์ {count} ตัวยังทำงานอยู่" },
  "menu.closeWorkingBody":
    "หากคุณออกจาก OpenBot เอเจนต์จะหยุดทำงาน ให้ OpenBot ทำงานต่อเพื่อให้เอเจนต์ทำงานเสร็จ หากต้องการแสดงหน้าต่างอีกครั้ง ให้เปิด OpenBot",
  "menu.closeKeepRunning": "ให้ทำงานต่อ",
  "menu.closeChoiceTitle": "ให้ OpenBot ทำงานต่อหลังจากปิดหน้าต่างไหม",
  "menu.closeChoiceBody":
    "เอเจนต์ งานประจำ และการเข้าถึงระยะไกลจะทำงานต่อ และไอคอน OpenBot ในถาดระบบจะเปิดหน้าต่างอีกครั้ง ถ้าคุณออก สิ่งเหล่านี้จะหยุดจนกว่าคุณจะเปิด OpenBot อีกครั้ง คุณเปลี่ยนได้ภายหลังใน การตั้งค่า > การทำงานของแอป",
  "menu.trayOpen": "เปิด OpenBot",
  "menu.trayQuit": "ออกจาก OpenBot",
  "menu.trayTooltip": "OpenBot",
  "menu.hideDynamicIsland": "ซ่อน Dynamic Island",
  "menu.undo": "เลิกทำ",
  "menu.redo": "ทำซ้ำ",
  "menu.cut": "ตัด",
  "menu.copy": "คัดลอก",
  "menu.paste": "วาง",
  "menu.pasteAndMatchStyle": "วางและจับคู่ลักษณะ",
  "menu.delete": "ลบ",
  "menu.selectAll": "เลือกทั้งหมด",
} as const satisfies PartialTranslation<typeof source>;

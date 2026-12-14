import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/site";

export const messages = {
  "status.site.protectedTitle": "หน้าที่ป้องกันไว้",
  "status.site.passwordPrompt": "หน้านี้ต้องใช้รหัสผ่าน",
  "status.site.passwordLabel": "รหัสผ่านของหน้า",
  "status.site.open": "เปิด",
  "status.site.wrongPassword": "รหัสผ่านไม่ถูกต้อง",
  "status.site.unsupported": "เบราว์เซอร์นี้เปิดหน้านี้ไม่ได้",
  "status.site.showPassword": "แสดงรหัสผ่าน",
  "status.site.hidePassword": "ซ่อนรหัสผ่าน",
  "status.site.encryptedNote": "หน้านี้ถูกเข้ารหัส เปิดได้ด้วยรหัสผ่านเท่านั้น",
  "status.site.publishDashboard": "เผยแพร่ “{title}” เวอร์ชันล่าสุดให้ทุกคนที่มีลิงก์หรือไม่",
  "status.site.publishLockedDashboard": "เผยแพร่ “{title}” เวอร์ชันล่าสุดโดยใช้รหัสผ่านหรือไม่",
  "status.site.stopDashboard": "หยุดเผยแพร่ “{title}” หรือไม่",
  "status.site.deleteDashboard": "ลบ “{title}” สำหรับสมาชิกทุกคนหรือไม่ คุณไม่สามารถเลิกทำการดำเนินการนี้ได้",
} as const satisfies PartialTranslation<typeof source>;

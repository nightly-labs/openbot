import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/dialog";

export const messages = {
  "dialog.chooseSiteDirectory": "เลือกไดเรกทอรีของเว็บไซต์แบบสแตติก",
  "dialog.chooseAgentFolder": "เลือกโฟลเดอร์สำหรับ {agent}",
  "dialog.chooseChannelFolder": "เลือกโฟลเดอร์สำหรับ {channel}",
  "dialog.chooseAgentExclusion": "เลือกโฟลเดอร์ที่ {agent} ต้องไม่เปลี่ยนแปลง",
  "dialog.chooseSkill": "เลือกโฟลเดอร์สกิลหรือ ZIP",
  "dialog.filter.skillPackages": "แพ็กเกจสกิล",
  "dialog.filter.images": "รูปภาพ",
  "dialog.filter.supportedFiles": "ไฟล์ที่รองรับ",
  "dialog.filter.attachment": "ไฟล์แนบ",
  "dialog.filter.zipArchive": "ไฟล์เก็บถาวร ZIP",
  "dialog.filter.jsonDocument": "เอกสาร JSON",
  "dialog.chooseAgentExport": "เลือกไฟล์ส่งออกของเอเจนต์",
  "dialog.chooseHermesFolder": "เลือกโฟลเดอร์ Hermes",
  "dialog.filter.agentExports": "ไฟล์ส่งออกของเอเจนต์",
  "dialog.chooseVaultCsv": "เลือกไฟล์ส่งออกรหัสผ่าน",
  "dialog.filter.csv": "ไฟล์ CSV",
  "dialog.saveExportSkill": "บันทึกสกิลส่งออก",
  "dialog.saveTransfer": "บันทึกไฟล์ย้ายข้อมูล",
  "dialog.chooseTransfer": "เลือกไฟล์ย้ายข้อมูล",
  "dialog.filter.transfer": "ไฟล์ย้ายข้อมูล OpenBot",
  "dialog.saveWorkflow": "บันทึกไฟล์เวิร์กโฟลว์",
  "dialog.filter.workflow": "ไฟล์เวิร์กโฟลว์ OpenBot",
  "dialog.chooseExternalLinkApp": "เลือกเบราว์เซอร์",
  "dialog.filter.applications": "แอปพลิเคชัน",
} as const satisfies PartialTranslation<typeof source>;

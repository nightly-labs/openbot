import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/vault";

export const messages = {
  "error.vault.unavailable": "คอมพิวเตอร์เครื่องนี้ไม่มีที่เก็บข้อมูลลับ ห้องนิรภัยจึงบันทึกรายการไม่ได้",
  "error.vault.unreadable": "อ่านไฟล์ห้องนิรภัยไม่ได้ รีเซ็ตห้องนิรภัยเพื่อใช้งานอีกครั้ง",
  "error.vault.tooLarge": "ห้องนิรภัยเต็มแล้ว ลบบางรายการ แล้วลองอีกครั้ง",
  "error.vault.itemMissing": "รายการนี้ไม่อยู่ในห้องนิรภัยแล้ว",
  "error.vault.valueTooLong": "ค่ายาวเกินไป",
  "error.vault.websiteInvalid": "ป้อนที่อยู่เว็บไซต์แบบ HTTP หรือ HTTPS",
  "error.vault.passwordRequired": "ป้อนรหัสผ่าน",
  "error.vault.twoStepKeyInvalid": "นี่ไม่ใช่คีย์ยืนยันสองขั้นตอน ป้อนคีย์ตั้งค่าหรือลิงก์ otpauth:// ของเว็บไซต์",
  "error.vault.cardNumberInvalid": "ป้อนหมายเลขบัตรที่ถูกต้อง",
  "error.vault.securityCodeInvalid": "ป้อนรหัสความปลอดภัย 3 หรือ 4 หลัก",
  "error.vault.expiryInvalid": "ป้อนเดือนและปีที่หมดอายุที่ถูกต้อง",
  "error.vault.contactEmpty": "ป้อนชื่อ ที่อยู่ หมายเลขโทรศัพท์ หรือที่อยู่อีเมล",
  "error.vault.contactMissing": "ผู้ติดต่อสำหรับการเรียกเก็บเงินไม่อยู่ในห้องนิรภัยแล้ว",
  "error.vault.apiKeyRequired": "ป้อน API key",
  "error.vault.apiKeyNameInvalid": "ป้อนชื่อตัวแปรที่ใช้ตัวพิมพ์ใหญ่ A–Z ตัวเลข และ _ โดยขึ้นต้นด้วยตัวอักษร เช่น OPENAI_API_KEY",
  "error.vault.apiKeyNameTaken": "ห้องนิรภัยมี API key ที่ใช้ชื่อตัวแปรนี้อยู่แล้ว",
  "error.vault.apiKeyAgentTaken": "เอเจนต์ที่คุณเลือกมี API key ที่ใช้ชื่อตัวแปรนี้อยู่แล้ว",
  "error.vault.agentsRequired": "เลือกเอเจนต์อย่างน้อยหนึ่งตัว",
  "error.vault.csvInvalid": "ไฟล์นี้ไม่ใช่ไฟล์ส่งออกรหัสผ่านในรูปแบบ CSV",
  "error.vault.csvTooLarge": "ไฟล์ CSV ใหญ่เกินไป",
  "error.vault.csvRowTooLarge":
    "มีรายการหนึ่งในไฟล์ CSV ที่ใหญ่กว่า {size} KB ลบบันทึกของรายการนั้น หรือลบรายการนั้นออกจากไฟล์ แล้วนำเข้าไฟล์อีกครั้ง",
  "error.vault.csvPartlyImported": {
    other:
      "{reason} ห้องนิรภัยนำเข้าข้อมูลเข้าสู่ระบบ {count} รายการก่อนเกิดข้อผิดพลาดนี้ นำเข้าไฟล์อีกครั้งเพื่อเพิ่มข้อมูลเข้าสู่ระบบที่เหลือ ห้องนิรภัยจะข้ามข้อมูลเข้าสู่ระบบที่มีอยู่แล้ว",
  },
} as const satisfies PartialTranslation<typeof source>;

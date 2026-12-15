import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/computerUse";

export const messages = {
  "error.computerUse.noAppToDrag": "OpenBot รุ่นนี้ไม่มีแอปพลิเคชันให้ลาก",
  "error.computerUse.helpWindowChanged": "หน้าต่างช่วยเหลือเรื่องสิทธิ์เปลี่ยนไปก่อนเริ่มลาก",
  "error.computerUse.noAppToShow": "OpenBot รุ่นนี้ไม่มีแอปพลิเคชันให้แสดง",
  "error.computerUse.noDriver": "คอมพิวเตอร์เครื่องนี้ไม่มีไดรเวอร์ควบคุมคอมพิวเตอร์",
  "error.computerUse.socketPathTooLong":
    "เส้นทางซ็อกเก็ตของการควบคุมคอมพิวเตอร์ยาว {length} อักขระ แต่ระบบนี้อนุญาต {limit} อักขระ",
  "error.computerUse.socketDirectoryNotDirectory": "ไดเรกทอรีซ็อกเก็ตของการควบคุมคอมพิวเตอร์ {path} ไม่ใช่ไดเรกทอรี",
  "error.computerUse.socketDirectoryOtherOwner": "ไดเรกทอรีซ็อกเก็ตของการควบคุมคอมพิวเตอร์ {path} เป็นของผู้ใช้อื่น",
  "error.computerUse.socketDirectoryShared": "ไดเรกทอรีซ็อกเก็ตของการควบคุมคอมพิวเตอร์ {path} เปิดให้ผู้ใช้อื่นเข้าถึงได้",
  "error.computerUse.socketNotReady": "ไม่ได้รับการเชื่อมต่อภายใน {seconds} วินาที {reason}",
  "error.computerUse.stoppedByUser": "ผู้ใช้หยุดการควบคุมคอมพิวเตอร์ของเอเจนต์นี้แล้ว อย่าใช้การควบคุมคอมพิวเตอร์อีกในรอบนี้",
  "error.computerUse.pressUnconfirmed":
    "{detail} แอปไม่ได้ยืนยันการกดนี้ จึงอาจมีผลไปแล้ว ก่อนกดอีกครั้ง ให้อ่านหน้าต่างและตรวจสอบผลลัพธ์ เช่น คิวการพิมพ์",
} as const satisfies PartialTranslation<typeof source>;

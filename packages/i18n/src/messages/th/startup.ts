import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/startup";

export const messages = {
  "startup.failedTitle": "ไม่สามารถเริ่ม OpenBot ได้",
  "startup.failedBody": "{message}\n\nข้อมูลในเครื่องของคุณไม่ได้ถูกรีเซ็ตหรือเขียนทับ ดูขั้นตอนการกู้คืนได้ในคู่มือแก้ไขปัญหา",
  "startup.archiveChangedTitle": "ไฟล์ของ OpenBot ถูกเปลี่ยนแปลง",
  "startup.archiveChangedBody":
    "โปรแกรมอื่นได้เปลี่ยนไฟล์ app.asar ของ OpenBot ตอนนี้ OpenBot ยังทำงานอยู่ แต่จะเปิดไม่ได้หลังจากคุณออกจากแอป\n\nหากต้องการซ่อมแซม OpenBot ให้ติดตั้งใหม่ ข้อมูลในเครื่องของคุณจะยังอยู่",
  "startup.archiveChangedDownload": "ดาวน์โหลด OpenBot",
  "startup.filesDamagedBody":
    "ไฟล์บางไฟล์ของ OpenBot เสียหายหรือหายไป\n\nหากต้องการซ่อมแซม OpenBot ให้ติดตั้งใหม่ ข้อมูลในเครื่องของคุณจะยังอยู่",
  "startup.newerDataUpdatingTitle": "กำลังอัปเดต OpenBot",
  "startup.newerDataUpdatingBody":
    "OpenBot เวอร์ชันที่ใหม่กว่าได้บันทึกข้อมูลของคุณไว้ OpenBot จะติดตั้งเวอร์ชันล่าสุดแล้วเปิดอีกครั้ง\n\nข้อมูลในเครื่องของคุณไม่ได้ถูกรีเซ็ตหรือเขียนทับ",
  "startup.newerDataTitle": "ติดตั้ง OpenBot เวอร์ชันล่าสุด",
  "startup.newerDataBody":
    "OpenBot เวอร์ชันที่ใหม่กว่าได้บันทึกข้อมูลของคุณไว้ และเวอร์ชันนี้ ({version}) เปิดข้อมูลนั้นไม่ได้ ติดตั้งเวอร์ชันล่าสุดเพื่อเปิดข้อมูลของคุณ\n\nข้อมูลในเครื่องของคุณไม่ได้ถูกรีเซ็ตหรือเขียนทับ",
  "startup.newerDataDownload": "ดาวน์โหลด OpenBot",
  "startup.newerDataGuide": "เปิดคู่มือ",
  "startup.newerDataQuit": "ออก",
  "startup.newerDataLoopTitle": "OpenBot เวอร์ชันล่าสุดเปิดไม่สำเร็จ",
  "startup.newerDataLoopBody":
    "OpenBot เวอร์ชันที่ใหม่กว่าได้บันทึกข้อมูลของคุณไว้ และเวอร์ชันนี้ ({version}) เปิดข้อมูลนั้นไม่ได้ OpenBot {loopVersion} หยุดทำงานก่อนเปิดเสร็จหลายครั้งติดต่อกัน จึงจะไม่ติดตั้งซ้ำอีก\n\nติดตั้งเวอร์ชันที่ใหม่กว่า {loopVersion} เมื่อมีให้ใช้ หากต้องการความช่วยเหลือ ให้เปิดคู่มือ\n\nข้อมูลในเครื่องของคุณไม่ได้ถูกรีเซ็ตหรือเขียนทับ",
  "startup.newerDataReleases": "แสดงรุ่นที่เผยแพร่",
  "startup.recoveryWindowTitle": "การกู้คืน OpenBot",
  "startup.recoveryTitle": "OpenBot เปิดไม่สำเร็จ",
  "startup.recoveryBody": {
    other: "OpenBot {version} หยุดทำงานก่อนเปิดเสร็จ {count} ครั้งติดต่อกัน ข้อมูลในเครื่องของคุณไม่ได้ถูกรีเซ็ตหรือเขียนทับ",
  },
  "startup.recoveryHint":
    "ลองอีกครั้ง หรือติดตั้งเวอร์ชันล่าสุดที่เคยเปิดได้ หากต้องการความช่วยเหลือ ให้ส่งออกข้อมูลวินิจฉัยแล้วส่งไฟล์มาพร้อมรายงานของคุณ",
  "startup.recoveryHintLatest":
    "OpenBot ไม่พบเวอร์ชันก่อนหน้าที่เปิดข้อมูลของคุณได้ ลองอีกครั้ง หรือติดตั้งเวอร์ชันล่าสุด หากต้องการความช่วยเหลือ ให้ส่งออกข้อมูลวินิจฉัยแล้วส่งไฟล์มาพร้อมรายงานของคุณ",
  "startup.recoveryRetry": "ลองอีกครั้ง",
  "startup.recoveryPreviousVersion": "ดาวน์โหลดเวอร์ชันก่อนหน้า",
  "startup.recoveryLatestVersion": "ดาวน์โหลดเวอร์ชันล่าสุด",
  "startup.recoveryExportDiagnostics": "ส่งออกข้อมูลวินิจฉัย",
  "startup.recoveryOpenDataFolder": "เปิดโฟลเดอร์ข้อมูล",
  "startup.recoveryQuit": "ออก",
  "startup.recoveryDiagnosticsSaved": "บันทึกไฟล์ข้อมูลวินิจฉัยแล้ว",
  "startup.recoveryActionFailed": "OpenBot ไม่สามารถดำเนินการนี้ได้",
  "startup.databaseCheckTitle": "กำลังตรวจสอบฐานข้อมูล",
  "startup.databaseCheckBody":
    "ครั้งก่อน OpenBot ปิดไม่ถูกต้อง จึงตรวจสอบข้อมูลของคุณก่อนเปิด หากฐานข้อมูลมีขนาดใหญ่ อาจใช้เวลาสองสามนาที",
} as const satisfies PartialTranslation<typeof source>;

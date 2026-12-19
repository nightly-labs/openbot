import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/marketplace";

export const messages = {
  "error.marketplace.timezoneInvalid": "เขตเวลาในเครื่องไม่ถูกต้อง",
  "error.marketplace.installedAgentMissing": "ไม่มีเอเจนต์ที่ติดตั้งไว้แล้ว",
  "error.marketplace.differentListing": "เอเจนต์ในเครื่องนี้ติดตั้งจากเอเจนต์อื่นในมาร์เก็ตเพลส",
  "error.marketplace.marketplaceAvatarInvalid": "รูปประจำตัวของเอเจนต์ในมาร์เก็ตเพลสไม่ถูกต้อง",
  "error.marketplace.shareCardInvalid": "การ์ดแชร์ไม่ถูกต้อง",
  "error.marketplace.cannotPublish": "ไม่สามารถเผยแพร่เอเจนต์นี้ได้",
  "error.marketplace.templateName": { other: "ตั้งชื่อเอเจนต์นี้ให้มีความยาว 1 ถึง {count} อักขระ" },
  "error.marketplace.templateRole": { other: "บทบาทยาวเกิน {count} อักขระ โปรดทำให้สั้นลง" },
  "error.marketplace.templateNoInstructions": "เพิ่มคำสั่งให้เอเจนต์นี้ก่อนเผยแพร่",
  "error.marketplace.templateInstructions": { other: "คำสั่งยาวเกิน {count} อักขระ โปรดทำให้สั้นลง" },
  "error.marketplace.templateAvatar": "รูปประจำตัวของเอเจนต์นี้ไม่ถูกต้อง เลือกใหม่ในการตั้งค่าเอเจนต์",
  "error.marketplace.templateSkills": { other: "เอเจนต์เผยแพร่สกิลได้สูงสุด {count} รายการ นำบางรายการออก" },
  "error.marketplace.templateLocalSkills": { other: "เอเจนต์เผยแพร่สกิลในเครื่องได้สูงสุด {count} รายการ นำบางรายการออก" },
  "error.marketplace.templateSkill": "ไม่สามารถเผยแพร่สกิล “{name}” ได้ ตรวจสอบชื่อและ SKILL.md ของสกิล",
  "error.marketplace.templateRoutines": { other: "เอเจนต์เผยแพร่งานประจำได้สูงสุด {count} รายการ นำบางรายการออก" },
  "error.marketplace.templateRoutine": { other: "งานประจำ “{name}” ต้องมีชื่อยาวไม่เกิน {count} อักขระและมีคำสั่ง" },
  "error.marketplace.templateRoutineNoName": "ไม่มีชื่อ",
  "error.marketplace.templateTooLarge": "เอเจนต์นี้ใหญ่เกินกว่าจะเผยแพร่ได้ ทำให้คำสั่ง สกิล หรืองานประจำสั้นลง",
  "error.marketplace.linkInvalid": "ลิงก์เอเจนต์ไม่ถูกต้อง",
  "error.marketplace.changedSinceOpened": "เอเจนต์นี้เปลี่ยนแปลงหลังจากที่คุณเปิด เปิดลิงก์อีกครั้งเพื่อตรวจทานเวอร์ชันใหม่",
  "error.marketplace.avatarInvalid": "รูปประจำตัวของเอเจนต์ไม่ถูกต้อง",
  "error.marketplace.secretInName": "นำข้อมูลลับหรืออีเมลออกจากชื่อก่อนเผยแพร่",
  "error.marketplace.secretInTitle": "นำข้อมูลลับหรืออีเมลออกจากหัวข้อก่อนเผยแพร่",
  "error.marketplace.secretInInstructions": "นำข้อมูลลับหรืออีเมลออกจากคำสั่งก่อนเผยแพร่",
  "error.marketplace.secretInRoutine": "นำข้อมูลลับหรืออีเมลออกจากงานประจำ “{name}” ก่อนเผยแพร่",
  "error.marketplace.secretInSkill": "นำข้อมูลลับหรืออีเมลออกจากสกิล “{name}” ก่อนเผยแพร่",
  "error.marketplace.savedSecretInName":
    "คำในชื่อเป็นหรือมีรหัสผ่านหรือข้อมูลลับอื่นที่ OpenBot เก็บไว้ เปลี่ยนคำนั้นหรือข้อมูลลับนั้น แล้วเผยแพร่อีกครั้ง",
  "error.marketplace.savedSecretInTitle":
    "คำในหัวข้อเป็นหรือมีรหัสผ่านหรือข้อมูลลับอื่นที่ OpenBot เก็บไว้ เปลี่ยนคำนั้นหรือข้อมูลลับนั้น แล้วเผยแพร่อีกครั้ง",
  "error.marketplace.savedSecretInInstructions":
    "คำในคำสั่งเป็นหรือมีรหัสผ่านหรือข้อมูลลับอื่นที่ OpenBot เก็บไว้ เปลี่ยนคำนั้นหรือข้อมูลลับนั้น แล้วเผยแพร่อีกครั้ง",
  "error.marketplace.savedSecretInRoutine":
    "คำในงานประจำ “{name}”เป็นหรือมีรหัสผ่านหรือข้อมูลลับอื่นที่ OpenBot เก็บไว้ เปลี่ยนคำนั้นหรือข้อมูลลับนั้น แล้วเผยแพร่อีกครั้ง",
  "error.marketplace.savedSecretInSkill":
    "คำในสกิล “{name}”เป็นหรือมีรหัสผ่านหรือข้อมูลลับอื่นที่ OpenBot เก็บไว้ เปลี่ยนคำนั้นหรือข้อมูลลับนั้น แล้วเผยแพร่อีกครั้ง",
  "error.marketplace.submissionInvalid": "ตรวจสอบข้อมูลที่ส่งแล้วลองอีกครั้ง",
  "error.marketplace.submissionPrivate": "นำข้อมูลลับและที่อยู่อีเมลออกก่อนส่ง",
  "error.marketplace.submissionConflict": "รีเฟรชรายการที่ส่งก่อนแก้ไขอีกครั้ง",
  "error.marketplace.submissionVersion": "ป้อนเวอร์ชันที่สูงกว่าเวอร์ชันที่เผยแพร่",
  "error.marketplace.listingLimit": "คุณส่งได้ไม่เกิน 5 รายการต่อประเภท หากต้องการส่งเวอร์ชันใหม่ ให้เปิดรายการที่เคยส่งไว้",
  "error.marketplace.submissionLimit": "คุณส่งครบจำนวนที่กำหนดแล้ว โปรดลองอีกครั้งภายหลัง",
  "error.marketplace.submissionUnavailable": "บริการตรวจสอบไม่พร้อมใช้งาน โปรดลองอีกครั้งภายหลัง",
  "error.marketplace.catalogLoadFailed": "โหลดมาร์เก็ตเพลสไม่สำเร็จ ลองอีกครั้ง",
  "error.marketplace.templateUnreadable": "ไม่สามารถอ่านเอเจนต์ที่แชร์นี้ได้ เจ้าของอาจนำออกแล้ว",
} as const satisfies PartialTranslation<typeof source>;

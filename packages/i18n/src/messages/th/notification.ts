import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/notification";

export const messages = {
  "notification.needsInput": "ต้องการข้อมูลจากคุณ",
  "notification.needsApproval": "ต้องการการอนุมัติจากคุณ",
  "notification.needsBrowserStep": "ต้องการให้คุณทำขั้นตอนในเบราว์เซอร์ให้เสร็จ",
  "notification.waitsForSignIn": "รอการลงชื่อเข้าใช้ {provider}",
  "notification.needsApprovalFor": "ต้องการการอนุมัติจากคุณ: {action}",
  "notification.finished": "ทำงานเสร็จแล้ว",
  "notification.workflowApproval": "มีขั้นตอนที่รอการอนุมัติจากคุณ",
  "notification.workflowOutput": "เวิร์กโฟลว์มีผลลัพธ์ใหม่",
  "notification.failed": "หยุดทำงานเนื่องจากข้อผิดพลาด",
  "notification.subagentFailed": "เอเจนต์ย่อยหยุดทำงานเนื่องจากข้อผิดพลาด",
  "notification.subagentFailedFor": "เอเจนต์ย่อยหยุดทำงานเนื่องจากข้อผิดพลาด: {task}",
  "notification.routineFailed": "งานประจำหยุดทำงานเนื่องจากข้อผิดพลาด",
  "notification.routineFailedFor": "งานประจำหยุดทำงานเนื่องจากข้อผิดพลาด: {routine}",
  "notification.channelTitle": "{agent} ใน {channel}",
  "notification.channelMessage": "ส่งข้อความแล้ว",
  "notification.usageLimit.title": "บัญชี {provider} ถึงขีดจำกัดแล้ว",
  "notification.usageLimit.body": {
    other: "มี {count} เอเจนต์ที่รออยู่ OpenBot จะลองอีกครั้งในภายหลัง",
  },
  "notification.usageLimit.bodyResets": {
    other: "มี {count} เอเจนต์ที่รออยู่ รีเซ็ต {reset}",
  },
  "notification.machineAlert.disk": "{server}: ดิสก์เต็ม {percent}",
  "notification.machineAlert.memory": "{server}: ใช้หน่วยความจำ {percent}",
  "notification.machineAlert.cpu": "{server}: CPU ทำงาน {percent}",
  "notification.machineAlert.body": "ค่าเกินระดับแจ้งเตือน {level} แล้ว ดูที่ การตั้งค่าเซิร์ฟเวอร์ > พื้นที่จัดเก็บ",
  "notification.test": "การแจ้งเตือนทำงานได้ปกติ",
  "notification.welcome": "OpenBot จะแจ้งคุณที่นี่เมื่อเอเจนต์ต้องการคุณ",
  "notification.toast.region": "การแจ้งเตือน",
  "notification.toast.close": "ปิดการแจ้งเตือน",
} as const satisfies PartialTranslation<typeof source>;

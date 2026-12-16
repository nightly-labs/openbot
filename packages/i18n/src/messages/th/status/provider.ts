import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/provider";

export const messages = {
  "status.provider.downloadStopped": "การดาวน์โหลดหยุดลง ลองอีกครั้ง",
  "status.provider.downloadFailed": "ดาวน์โหลดไม่สำเร็จ ลองอีกครั้ง",
  "status.provider.updateWaiting": "การอัปเดตจะเริ่มเมื่อรอบปัจจุบันสิ้นสุด",
  "status.provider.confirmContinue": "ดำเนินการต่อ",
  "status.provider.confirmCancel": "ยกเลิก",
  "status.provider.retryUnreachable": "{provider} ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์ของตน ลองใหม่ครั้งที่ {attempt} จาก {maxAttempts}",
  "status.provider.retryServerError": "เซิร์ฟเวอร์ของ {provider} ไม่ว่างหรือมีข้อผิดพลาด ลองใหม่ครั้งที่ {attempt} จาก {maxAttempts}",
  "status.provider.retryUnreachableAgain": "{provider} ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์ของตน กำลังลองอีกครั้ง",
  "status.provider.retryServerErrorAgain": "เซิร์ฟเวอร์ของ {provider} ไม่ว่างหรือมีข้อผิดพลาด {provider} กำลังลองอีกครั้ง",
  "status.provider.retryEmptyAnswer": "โมเดลส่งคำตอบว่างให้ {provider} ลองใหม่ครั้งที่ {attempt} จาก {maxAttempts}",
  "status.provider.retryEmptyAnswerAgain": "โมเดลส่งคำตอบว่างให้ {provider} จึงกำลังลองอีกครั้ง",
  "status.provider.modelRetryUnreachable": "{provider} ไม่สามารถเชื่อมต่อกับผู้ให้บริการโมเดล กำลังลองอีกครั้ง: ครั้งที่ {attempt}",
  "status.provider.modelRetryServerError": "ผู้ให้บริการโมเดลไม่ว่างหรือมีข้อผิดพลาด {provider} กำลังลองอีกครั้ง: ครั้งที่ {attempt}",
  "status.provider.modelRetryOutOfMemory":
    "เซิร์ฟเวอร์โมเดลมีหน่วยความจำไม่พอสำหรับแชทนี้ {provider} กำลังลองอีกครั้ง: ครั้งที่ {attempt} แชทใหม่ใช้หน่วยความจำน้อยกว่า",
  "status.provider.modelRetryRateLimited": "ผู้ให้บริการโมเดลจำกัดจำนวนคำขอ {provider} กำลังลองอีกครั้ง: ครั้งที่ {attempt}",
  "status.provider.endpointRetryNotFound": "OpenBot ไม่พบ {host} ซึ่งเป็นที่อยู่ของ “{provider}” กำลังลองอีกครั้ง: ครั้งที่ {attempt}",
  "status.provider.endpointRetryRefused": "“{provider}” ที่ {host} ไม่ยอมรับการเชื่อมต่อ OpenBot กำลังลองอีกครั้ง: ครั้งที่ {attempt}",
  "status.provider.endpointRetryCertificate":
    "ใบรับรองความปลอดภัยของ “{provider}” ที่ {host} ไม่น่าเชื่อถือ OpenBot กำลังลองอีกครั้ง: ครั้งที่ {attempt}",
  "status.provider.endpointRetryUnreachable":
    "OpenBot เชื่อมต่อกับ “{provider}” ที่ {host} ไม่ได้ กำลังลองอีกครั้ง: ครั้งที่ {attempt}",
  "status.provider.modelRetryRecovered": "ผู้ให้บริการโมเดลตอบกลับอีกครั้งแล้ว",
  "status.provider.modelAttemptRetried": "โมเดลหยุดก่อนทำงานเสร็จ {provider} ลองอีกครั้งแล้ว",
  "status.provider.retryRecovered": "{provider} ได้รับคำตอบจากเซิร์ฟเวอร์ของตนอีกครั้งแล้ว",
  "status.provider.claudeFastModeNeedsUsageCredits":
    "Claude ตอบด้วยความเร็วมาตรฐาน โหมดเร็วกับการสมัครสมาชิก Claude ใช้เครดิตการใช้งาน เปิดเครดิตนี้ในบัญชี Claude ของคุณ",
  "status.provider.claudeFastModeNotOnPlan": "Claude ตอบด้วยความเร็วมาตรฐาน แพ็กเกจ Claude ของคุณไม่มีโหมดเร็ว",
  "status.provider.claudeFastModeNotFirstParty":
    "Claude ตอบด้วยความเร็วมาตรฐาน โหมดเร็วใช้ได้เฉพาะกับ Anthropic API key หรือการสมัครสมาชิก Claude เท่านั้น ไม่ใช่กับ Bedrock, Vertex, Foundry หรือเกตเวย์",
  "status.provider.claudeFastModeModelNotAllowed": "Claude ตอบด้วยความเร็วมาตรฐาน โมเดลนี้ใช้โหมดเร็วกับบัญชีของคุณไม่ได้",
  "status.provider.claudeFastModeTurnedOff":
    "Claude ตอบด้วยความเร็วมาตรฐาน โหมดเร็วถูกปิดในการตั้งค่า Claude Code หรือโดยองค์กรของคุณ",
  "status.provider.claudeFastModeUnavailable": "Claude ตอบด้วยความเร็วมาตรฐาน Claude Code ไม่สามารถใช้โหมดเร็วในรอบนี้",
  "status.provider.claudeOwnApiKey":
    "Claude Code ถูกตั้งค่าให้ใช้ Anthropic API key Anthropic จะเรียกเก็บเงินแต่ละคำขอจากเครดิต API ของคีย์ ไม่ใช่จากแพ็กเกจ Claude ของคุณ หากต้องการใช้แพ็กเกจ ให้นำคีย์ออกจากการตั้งค่า Claude Code หรือตัวแปรสภาพแวดล้อม แล้วรีสตาร์ต OpenBot",
  "status.provider.accountRemovesAfterTurn": "OpenBot จะนำบัญชีนี้ออกเมื่อรอบที่กำลังทำงานสิ้นสุด จากนั้นเอเจนต์ของบัญชีนี้จะใช้บัญชีอื่น",
} as const satisfies PartialTranslation<typeof source>;

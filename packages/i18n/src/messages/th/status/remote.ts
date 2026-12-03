import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/remote";

export const messages = {
  "status.remote.setupMacOnly": "การตั้งค่าสิทธิ์ใช้ได้บน macOS",
  "status.remote.setupInstallHost": "ติดตั้งส่วนโฮสต์ของรีโมตเดสก์ท็อป แล้วตรวจสอบอีกครั้ง",
  "status.remote.setupUpdateRuntime": "อัปเดตรันไทม์ของรีโมตเดสก์ท็อปเพื่อตรวจสอบสิทธิ์ของ macOS",
  "status.remote.setupCheckFailed": "Sunshine ตรวจสอบสิทธิ์ไม่สำเร็จ ตรวจสอบเซสชันของโฮสต์ แล้วลองอีกครั้ง",
  "status.remote.setupServiceFailed": "ไม่สามารถเริ่มบริการรีโมตเดสก์ท็อปได้ ตรวจสอบว่าผู้ใช้ macOS นี้มีเซสชัน GUI ที่ใช้งานอยู่",
  "status.remote.connectingSunshine": "กำลังเชื่อมต่อผ่าน Sunshine…",
  "status.remote.switchingMonitor": "กำลังสลับจอภาพที่แชร์…",
  "status.remote.controlConnected": "เชื่อมต่อการควบคุมระยะไกลแล้ว",
  "status.remote.controlFailed": "การควบคุมระยะไกลล้มเหลว",
  "status.remote.stagePreferences": "กำลังโหลดค่ากำหนดแชทในเครื่อง: {reason}",
  "status.remote.stageConnection": "กำลังเชื่อมต่อกับเดสก์ท็อป: {reason}",
  "status.remote.stageCompatibility": "กำลังตรวจสอบความเข้ากันได้ของเดสก์ท็อป: {reason}",
  "status.remote.stageAgents": "กำลังโหลดเอเจนต์: {reason}",
  "status.remote.stageReads": "กำลังโหลดสถานะการอ่าน: {reason}",
  "status.remote.suspendedDetail": "อัปเดต OpenBot Mobile หรือแอปเดสก์ท็อปก่อนเชื่อมต่อ\n{detail}",
  "status.remote.cooldownDetail": "เชื่อมต่อไม่สำเร็จหลังลอง {limit} ครั้ง จะลองใหม่ใน {minutes}:{seconds}\n{detail}",
  "status.remote.cooldown": "เชื่อมต่อไม่สำเร็จหลังลอง {limit} ครั้ง จะลองใหม่ใน {minutes}:{seconds}",
  "status.remote.connectionLostDetail": { other: "การเชื่อมต่อขาดหาย จะลองใหม่ใน {count} วินาที\n{detail}" },
  "status.remote.connectionLost": { other: "การเชื่อมต่อขาดหาย จะลองใหม่ใน {count} วินาที" },
  "status.remote.attemptFailedDetail": { other: "การเชื่อมต่อไม่สำเร็จ จะลองใหม่ใน {count} วินาที\n{detail}" },
  "status.remote.attemptFailed": { other: "การเชื่อมต่อไม่สำเร็จ จะลองใหม่ใน {count} วินาที" },
  "status.remote.reconnectingDetail": { other: "กำลังเชื่อมต่อใหม่ {attempt}/{count}\n{detail}" },
  "status.remote.reconnecting": { other: "กำลังเชื่อมต่อใหม่ {attempt}/{count}" },
  "status.remote.messageCut": "[ข้อความนี้ส่วนขนาด {size} MB ไม่แสดงบนอุปกรณ์นี้ เปิดในคอมพิวเตอร์ที่รันเซิร์ฟเวอร์เพื่ออ่านทั้งหมด]",
} as const satisfies PartialTranslation<typeof source>;

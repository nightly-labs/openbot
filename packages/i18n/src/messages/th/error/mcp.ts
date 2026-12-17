import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/mcp";

export const messages = {
  "error.mcp.redirectByName": "ไม่สามารถเข้าถึงที่อยู่นี้ด้วยชื่อได้",
  "error.mcp.redirectNotSignIn": "ที่อยู่นี้ไม่ได้เป็นส่วนหนึ่งของการลงชื่อเข้าใช้",
  "error.mcp.redirectRefused": "การลงชื่อเข้าใช้ถูกปฏิเสธ กลับไปที่ OpenBot แล้วลองอีกครั้ง",
  "error.mcp.redirectNoSignIn": "การลงชื่อเข้าใช้นี้ไม่ทำงานแล้ว กลับไปที่ OpenBot แล้วเริ่มลงชื่อเข้าใช้อีกครั้ง",
  "error.mcp.redirectNotWaiting":
    "OpenBot บนคอมพิวเตอร์เครื่องนี้ไม่ได้รอการลงชื่อเข้าใช้นี้ หากคุณเริ่มการลงชื่อเข้าใช้ในเว็บแอป OpenBot ในแอปบนโทรศัพท์ หรือบนคอมพิวเตอร์เครื่องอื่น ให้คัดลอกที่อยู่เต็มของหน้านี้จากแถบที่อยู่ แล้ววางในหน้าต่างลงชื่อเข้าใช้ที่นั่น หากคุณเริ่มบนคอมพิวเตอร์เครื่องนี้ การลงชื่อเข้าใช้นั้นสิ้นสุดแล้วหรือถูกแทนที่ด้วยการลงชื่อเข้าใช้ที่ใหม่กว่า ให้กลับไปที่ OpenBot แล้วเริ่มลงชื่อเข้าใช้อีกครั้ง",
  "error.mcp.redirectSignedIn": "OpenBot ลงชื่อเข้าใช้แล้ว ปิดหน้าต่างนี้ได้",
  "error.mcp.redirectNotSaved": "การลงชื่อเข้าใช้ไม่เสร็จสิ้น กลับไปที่ OpenBot เพื่อดูสาเหตุ",
  "error.mcp.signInFileUnreadable": "ไม่สามารถอ่านไฟล์การลงชื่อเข้าใช้ MCP ได้",
  "error.mcp.signInFileTooLarge": "ไฟล์การลงชื่อเข้าใช้ MCP ใหญ่เกินไป",
  "error.mcp.unsupported": "เซิร์ฟเวอร์นี้ไม่รองรับเซิร์ฟเวอร์ MCP",
  "error.mcp.signInOnHost": "การลงชื่อเข้าใช้เซิร์ฟเวอร์ MCP ใช้ได้เฉพาะใน OpenBot บนคอมพิวเตอร์โฮสต์",
  "error.mcp.signInPageOnServer": "หน้าลงชื่อเข้าใช้นี้เปิดได้เฉพาะบนเซิร์ฟเวอร์ ขอให้เจ้าของหรือผู้ดูแลเซิร์ฟเวอร์ลงชื่อเข้าใช้",
  "error.mcp.signInPageOnServerSwitch": "หน้าลงชื่อเข้าใช้นี้เปิดได้เฉพาะบนเซิร์ฟเวอร์ สลับไปที่เซิร์ฟเวอร์นี้ แล้วเลือกลงชื่อเข้าใช้อีกครั้ง",
  "error.mcp.signInAppUnsupported": "เซิร์ฟเวอร์นี้ไม่รองรับแอปลงชื่อเข้าใช้ อัปเดต OpenBot บนโฮสต์",
  "error.mcp.redirectRelayed": "OpenBot ส่งการลงชื่อเข้าใช้ไปยังเซิร์ฟเวอร์แล้ว ปิดหน้าต่างนี้ได้",
  "error.mcp.relayEnded": "การลงชื่อเข้าใช้นี้สิ้นสุดแล้ว เริ่มใหม่อีกครั้ง",
  "error.mcp.signInLinkNotReady": "หน้าลงชื่อเข้าใช้ยังไม่เปิด ลองอีกครั้งในอีกสักครู่",
  "error.mcp.relayNoState": "หน้าลงชื่อเข้าใช้ของเซิร์ฟเวอร์ไม่ได้ป้องกันที่อยู่สำหรับกลับ OpenBot จึงไม่เปิดหน้านี้บนคอมพิวเตอร์เครื่องนี้",
  "error.mcp.relayAddressInvalid": "นี่ไม่ใช่ที่อยู่ตอนท้ายของการลงชื่อเข้าใช้นี้ คัดลอกที่อยู่แบบเต็มจากเบราว์เซอร์",
} as const satisfies PartialTranslation<typeof source>;

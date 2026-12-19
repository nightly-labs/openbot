import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/provider";

export const messages = {
  "error.provider.mcpConfig":
    "OpenBot ไม่สามารถลงทะเบียนเซิร์ฟเวอร์ MCP ในการกำหนดค่า Codex ได้ ตรวจสอบว่า config.toml ของ Codex ถูกต้องและเขียนได้ แล้วรีสตาร์ต OpenBot",
  "error.provider.computerUseConfig":
    "OpenBot ไม่สามารถลงทะเบียนควบคุมคอมพิวเตอร์ในการกำหนดค่า Codex ได้ ตรวจสอบว่า config.toml ของ Codex ถูกต้องและเขียนได้ แล้วรีสตาร์ต OpenBot หากต้องการทำงานต่อโดยไม่ใช้ควบคุมคอมพิวเตอร์ ให้ปิดในการตั้งค่าเพื่อนร่วมทีม",
  "error.provider.codexUnresponsive": "Codex หยุดตอบสนอง OpenBot จึงปิดโปรเซสของ Codex",
  "error.provider.acpUnresponsive": "{provider} ไม่ตอบกลับภายในเวลาที่กำหนด OpenBot จึงปิดโปรเซสของ {provider}",
  "error.provider.acpSignInLost": "{provider} สูญเสียการลงชื่อเข้าใช้ OpenBot จึงปิดโปรเซส ส่งข้อความอีกครั้ง",
  "error.provider.acpRefusedUntilRestart": "{provider} ปฏิเสธข้อความ OpenBot จึงปิดโปรเซส ส่งข้อความอีกครั้ง",
  "error.provider.acpServerLost": "{provider} ขาดการเชื่อมต่อ ส่งข้อความอีกครั้ง",
  "error.provider.acpServerLostEnded": "{provider} ขาดการเชื่อมต่อ OpenBot จึงปิดโปรเซส",
  "error.provider.acpSettingsTimedOut": "{provider} ไม่ตอบกลับภายในเวลาที่กำหนด ลองอีกครั้งในอีกสักครู่",
  "error.provider.acpPlanUsedUp": "{provider} แจ้งว่าแพ็กเกจของคุณใช้หมดแล้ว เลือกโมเดลอื่น หรืออัปเกรดแพ็กเกจ {provider}",
  "error.provider.acpMcpNotLoaded":
    "{provider} ไม่ได้โหลดเครื่องมือของ OpenBot เอเจนต์นี้จึงใช้เครื่องมือเหล่านั้นหรือติดต่อเพื่อนร่วมทีมไม่ได้ นโยบายทีมของ {provider} อาจบล็อกเซิร์ฟเวอร์ MCP ภายในเครื่อง ขอให้ผู้ดูแลทีมอนุญาต แล้วลองอีกครั้ง",
  "error.provider.acpToolsNotLoaded":
    "{provider} ทำงานกับข้อความนี้โดยไม่มีเครื่องมือของ OpenBot เอเจนต์จึงติดต่อเพื่อนร่วมทีม ใช้เบราว์เซอร์ หรือแนบไฟล์ไม่ได้ ลองอีกครั้ง",
  "error.provider.acpOwnMcpServerFailed":
    "{provider} ไม่สามารถเริ่มเซิร์ฟเวอร์ MCP {name} ได้ การตอบกลับจึงหยุด เซิร์ฟเวอร์นี้อยู่ในการตั้งค่า {provider} ของคุณเอง ไม่ได้อยู่ใน OpenBot นำเซิร์ฟเวอร์ออกหรือซ่อมแซมที่นั่น แล้วเริ่มแชทใหม่",
  "error.provider.endpointsReadOnly":
    "เอนด์พอยต์ที่บันทึกไว้ถูกเขียนโดย OpenBot เวอร์ชันที่ใหม่กว่า หรืออ่านไฟล์ไม่ได้ อัปเดต OpenBot เพื่อเปลี่ยนแปลง",
  "error.provider.endpointNoSecureStorage":
    "คอมพิวเตอร์เครื่องนี้ไม่มีที่เก็บข้อมูลที่ปลอดภัย จึงบันทึก API key หรือเฮดเดอร์ไม่ได้ นำออก หรือใช้เอนด์พอยต์ที่ไม่ต้องใช้ข้อมูลรับรอง",
  "error.provider.endpointDuplicate": "มีเอนด์พอยต์ที่ใช้ ID ผู้ให้บริการนี้บันทึกไว้แล้ว นำออกก่อน หรือใช้ ID อื่น",
  "error.provider.endpointNotSaved": "ยังไม่ได้บันทึกเอนด์พอยต์นี้ รีเฟรชรายการแล้วลองอีกครั้ง",
  "error.provider.endpointKeyForNewAddress":
    "ที่อยู่มีโฮสต์หรือพอร์ตใหม่ ป้อน API key และเฮดเดอร์อีกครั้ง เพื่อไม่ให้ค่าที่บันทึกไว้ถูกส่งไปยังที่อยู่ใหม่",
  "error.provider.endpointSecretUnreadable":
    "คอมพิวเตอร์เครื่องนี้อ่าน API key และเฮดเดอร์ที่บันทึกไว้ไม่ได้ ป้อน API key และเฮดเดอร์อีกครั้งเพื่อไม่ให้ข้อมูลใดสูญหาย",
  "error.provider.discoveryTimeout": "{host} ไม่ตอบกลับภายในเวลาที่กำหนด",
  "error.provider.discoveryUnreachable": "OpenBot ไม่สามารถเชื่อมต่อ {host} ได้",
  "error.provider.discoveryRedirect": "{host} ส่งการเปลี่ยนเส้นทางกลับมา ป้อนที่อยู่สุดท้ายของเซิร์ฟเวอร์",
  "error.provider.discoveryRefused": "{host} ปฏิเสธคำขอ ตรวจสอบ API key และเฮดเดอร์",
  "error.provider.discoveryHttp": "{host} ตอบกลับด้วย HTTP {status}",
  "error.provider.discoveryTooLarge": "รายการโมเดลจาก {host} ใหญ่เกินไป",
  "error.provider.discoveryInvalid": "{host} ไม่ได้ส่งรายการโมเดลที่เข้ากันได้กับ OpenAI",
  "error.provider.detectionSettingsReadOnly":
    "การตั้งค่าการตรวจหาถูกเขียนโดย OpenBot เวอร์ชันที่ใหม่กว่า หรืออ่านไฟล์ไม่ได้ อัปเดต OpenBot เพื่อเปลี่ยนแปลง",
  "error.provider.detectionEntryInvalid":
    "ที่อยู่ต้องเป็น URL แบบ http:// หรือ https:// ที่ไม่มีรหัสผ่าน และโฟลเดอร์ต้องเป็นพาธแบบสมบูรณ์",
  "error.provider.detectionEntriesTooMany": "มีที่อยู่หรือโฟลเดอร์มากเกินไป",
  "error.provider.credentialFileUnreadable": "อ่านไฟล์ข้อมูลรับรองของผู้ให้บริการไม่ได้",
  "error.provider.credentialFileTooLarge": "ไฟล์ข้อมูลรับรองของผู้ให้บริการใหญ่เกินไป",
  "error.provider.environmentNameInvalid": "{name} ไม่ใช่ชื่อตัวแปรที่ถูกต้อง ใช้ตัวอักษร ตัวเลข และ _ และห้ามขึ้นต้นด้วยตัวเลข",
  "error.provider.environmentNameReserved": "OpenBot ตั้งค่า {name} ให้ผู้ให้บริการนี้แล้ว นำตัวแปรนี้ออก",
  "error.provider.environmentNameDuplicate": "{name} อยู่ในรายการมากกว่าหนึ่งครั้ง",
  "error.provider.environmentValueTooLong": "ค่าของ {name} ยาวเกินไป",
  "error.provider.environmentTooMany": "ผู้ให้บริการมีตัวแปรได้สูงสุด {limit} ตัว",
  "error.provider.environmentSecretsTooLarge": "ค่าที่เป็นความลับรวมกันยาวเกินไป บันทึกค่าที่สั้นลงหรือจำนวนน้อยลง",
  "error.provider.archiveSpecialFile": "ไฟล์บีบอัดของรันไทม์มีลิงก์หรือไฟล์พิเศษ",
  "error.provider.archiveUnsafePath": "ไฟล์บีบอัดของรันไทม์มีพาธที่ไม่ปลอดภัย",
  "error.provider.runtimeSpecialFile": "รันไทม์มีลิงก์หรือไฟล์พิเศษ",
  "error.provider.codexArchivePath": "ไฟล์บีบอัดของ Codex มีพาธที่ไม่คาดคิด",
  "error.provider.codexVersionUnexpected": "เวอร์ชันรันไทม์ของ Codex ไม่เป็นไปตามที่คาดไว้",
  "error.provider.claudeArchivePath": "ไฟล์บีบอัดของ Claude มีพาธที่ไม่คาดคิด",
  "error.provider.claudePackageMismatch": "แพ็กเกจ Claude ไม่ตรงกับแค็ตตาล็อกรันไทม์",
  "error.provider.claudeChecksum": "checksum ของรันไทม์ Claude ไม่ตรงกัน",
  "error.provider.claudeLicenseChecksum": "checksum ของสัญญาอนุญาต Claude ไม่ตรงกัน",
  "error.provider.opencodeArchivePath": "ไฟล์บีบอัดของ OpenCode มีพาธที่ไม่คาดคิด",
  "error.provider.opencodePackageMismatch": "แพ็กเกจ OpenCode ไม่ตรงกับแค็ตตาล็อกรันไทม์",
  "error.provider.opencodeChecksum": "checksum ของรันไทม์ OpenCode ไม่ตรงกัน",
  "error.provider.opencodeLicenseChecksum": "checksum ของสัญญาอนุญาต OpenCode ไม่ตรงกัน",
  "error.provider.grokChecksum": "checksum ของรันไทม์ Grok ไม่ตรงกัน",
  "error.provider.grokLicenseChecksum": "checksum ของสัญญาอนุญาต Grok ไม่ตรงกัน",
  "error.provider.grokNoticesChecksum": "checksum ของประกาศ Grok ไม่ตรงกัน",
  "error.provider.bunArchivePath": "ไฟล์บีบอัดของ Bun มีพาธที่ไม่คาดคิด",
  "error.provider.bunPackageMismatch": "แพ็กเกจ Bun ไม่ตรงกับแค็ตตาล็อกรันไทม์",
  "error.provider.bunChecksum": "checksum ของรันไทม์ Bun ไม่ตรงกัน",
  "error.provider.bunLicenseChecksum": "checksum ของสัญญาอนุญาต Bun ไม่ตรงกัน",
  "error.provider.bunxDamaged": "ตัวเรียกใช้ของตัวจัดการแพ็กเกจ Bun หายไปหรือเสียหาย",
  "error.provider.releaseSourcesUnreachable": "OpenBot ไม่สามารถเชื่อมต่อแหล่งรีลีสของผู้ให้บริการได้ ตรวจสอบการเชื่อมต่อแล้วลองอีกครั้ง",
  "error.provider.runtimesUnsupported": "รันไทม์ของผู้ให้บริการไม่พร้อมใช้งานบนแพลตฟอร์มนี้",
  "error.provider.closing": "OpenBot กำลังปิด",
  "error.provider.removeWhileOn": "ปิดผู้ให้บริการก่อนนำไฟล์ที่ดาวน์โหลดออก",
  "error.provider.removeWhileDownloading": "รอให้การดาวน์โหลดเสร็จ แล้วจึงนำออก",
  "error.provider.removeIncomplete": "มีโปรแกรมใช้ไฟล์บางไฟล์ของ CLI นี้อยู่ ปิดโปรแกรมนั้น แล้วลองอีกครั้ง",
  "error.provider.removeDownloadsFailed": "นำ CLI ที่ดาวน์โหลดของ {providers} ออกไม่สำเร็จ",
  "error.provider.cliOverride": "นำการกำหนดพาธ CLI โดยตรงออกก่อนอัปเดตใน OpenBot",
  "error.provider.runtimeUpdateIncomplete": "การอัปเดตรันไทม์ไม่เสร็จสมบูรณ์",
  "error.provider.downloadHttp": "ดาวน์โหลดรันไทม์ไม่สำเร็จ HTTP {status}",
  "error.provider.downloadNoData": "การดาวน์โหลดรันไทม์ไม่ได้ส่งข้อมูลกลับมา",
  "error.provider.downloadStalled": "การดาวน์โหลดหยุดเพราะไม่มีข้อมูลเข้ามาหนึ่งนาที ตรวจสอบการเชื่อมต่ออินเทอร์เน็ต แล้วลองอีกครั้ง",
  "error.provider.downloadUnreachable": "ไฟล์รันไทม์ดาวน์โหลดไม่สำเร็จ ตรวจสอบการเชื่อมต่ออินเทอร์เน็ต แล้วลองอีกครั้ง",
  "error.provider.downloadSize": "ไฟล์รันไทม์ที่ดาวน์โหลดมีขนาดไม่เป็นไปตามที่คาดไว้",
  "error.provider.downloadIntegrity": "ไฟล์รันไทม์ที่ดาวน์โหลดไม่ผ่านการตรวจสอบความสมบูรณ์",
  "error.provider.runtimeReplacing": "ติดตั้งรันไทม์ไม่ได้เพราะอินสแตนซ์อื่นกำลังแทนที่รันไทม์อยู่",
  "error.provider.runtimeFilesInUse": "ติดตั้งรันไทม์ไม่ได้เพราะโปรแกรมอื่นเปิดไฟล์ของรันไทม์อยู่ ปิดโปรแกรมนั้นแล้วลองอีกครั้ง",
  "error.provider.runtimeInstallFailed":
    "ดาวน์โหลดเสร็จแล้ว แต่ OpenBot ติดตั้งไฟล์ไม่ได้ ซอฟต์แวร์ป้องกันไวรัสหรือโปรแกรมอื่นอาจบล็อกไฟล์ ลองอีกครั้ง",
  "error.provider.runtimeSetupFailed": "OpenBot ตั้งค่าไม่เสร็จ ลองอีกครั้ง",
  "error.provider.metadataHttp": "ดาวน์โหลดเมทาดาทาของรันไทม์ไม่สำเร็จ HTTP {status}",
  "error.provider.metadataIntegrity": "เมทาดาทาของรันไทม์ไม่ผ่านการตรวจสอบความสมบูรณ์",
  "error.provider.diskSpace": "พื้นที่ดิสก์ว่างไม่เพียงพอสำหรับผู้ให้บริการนี้",
  "error.provider.unexpectedVersion": "รันไทม์ของผู้ให้บริการส่งเวอร์ชันที่ไม่คาดคิดกลับมา",
  "error.provider.metadataNoData": "การดาวน์โหลดเมทาดาทาของรันไทม์ไม่ได้ส่งข้อมูลกลับมา",
  "error.provider.metadataTooLarge": "เมทาดาทาของรันไทม์ใหญ่เกินไป",
  "error.provider.requestFailed": "OpenBot ดาวน์โหลด {url} ไม่สำเร็จ {reason}",
  "error.provider.installRecordMismatch": "บันทึกการติดตั้งรันไทม์ไม่ตรงกัน",
  "error.provider.runtimeChecksum": "checksum ของรันไทม์ผู้ให้บริการไม่ตรงกัน",
  "error.provider.codexReleaseShape": "รีลีสของ Codex มีโครงสร้างที่ไม่คาดคิด",
  "error.provider.codexReleaseNoDownload": "รีลีสของ Codex ไม่มีไฟล์ดาวน์โหลดที่ตรวจสอบได้สำหรับคอมพิวเตอร์เครื่องนี้",
  "error.provider.claudeReleaseShape": "รีลีสของ Claude มีโครงสร้างที่ไม่คาดคิด",
  "error.provider.grokReleaseVersion": "รีลีสของ Grok มีเวอร์ชันที่ไม่คาดคิด",
  "error.provider.blockedListShape": "รายการเวอร์ชันที่ถูกบล็อกมีโครงสร้างที่ไม่คาดคิด",
  "error.provider.releaseNoDownload": "รีลีสของ {name} ไม่มีไฟล์ดาวน์โหลดที่ตรวจสอบได้",
  "error.provider.releaseSizeUnknown": "ไม่ทราบขนาดของไฟล์ดาวน์โหลดรีลีส",
  "error.provider.releaseMetadataNotObject": "เมทาดาทาของรีลีสไม่ใช่ออบเจ็กต์ JSON",
  "error.provider.releaseCheckHttp": "การตรวจสอบรีลีสล้มเหลว HTTP {status}",
  "error.provider.releaseMetadataTooLarge": "เมทาดาทาของรีลีสใหญ่เกินไป",
  "error.provider.idInvalid": "ID ผู้ให้บริการต้องประกอบด้วยตัวอักษรพิมพ์เล็ก ตัวเลข `-` หรือ `_`",
  "error.provider.baseUrlInvalid": "Base URL ไม่ใช่ URL",
  "error.provider.baseUrlProtocol": "Base URL ต้องขึ้นต้นด้วย http:// หรือ https://",
  "error.provider.baseUrlCredentials": "Base URL ต้องไม่มีชื่อผู้ใช้หรือรหัสผ่าน ใส่ข้อมูลรับรองไว้ในเฮดเดอร์",
  "error.provider.modelsRequired": "ต้องมีโมเดลอย่างน้อยหนึ่งโมเดล",
  "error.provider.modelsTooMany": "มีโมเดลมากเกินไป",
  "error.provider.modelIdCharacter": "ID โมเดลมีอักขระที่ใช้ไม่ได้",
  "error.provider.modelIdDuplicate": "มีสองโมเดลที่ใช้ ID เดียวกัน",
  "error.provider.contextWindowInvalid": "หน้าต่างบริบทของโมเดลต้องเป็นจำนวนเต็มของโทเค็นตั้งแต่ {min} ถึง {max}",
  "error.provider.maxOutputInvalid": "เอาต์พุตสูงสุดของโมเดลต้องเป็นจำนวนเต็มของโทเค็นตั้งแต่ {min} ถึง {max}",
  "error.provider.maxOutputAboveWindow": "เอาต์พุตสูงสุดของโมเดลต้องน้อยกว่าหน้าต่างบริบทของโมเดล",
  "error.provider.reasoningEffortsInvalid": "ระดับการใช้เหตุผลของโมเดลไม่ถูกต้อง",
  "error.provider.inputsInvalid": "ประเภทอินพุตของโมเดลไม่ถูกต้อง",
  "error.provider.headersTooMany": "มีเฮดเดอร์มากเกินไป",
  "error.provider.headerNameCharacter": "ชื่อเฮดเดอร์มีอักขระที่ HTTP ไม่อนุญาต",
  "error.provider.headerNameTooLong": "ชื่อเฮดเดอร์ยาวเกินไป",
  "error.provider.headerNameDuplicate": "มีสองเฮดเดอร์ที่ใช้ชื่อเดียวกัน",
  "error.provider.headerValueInvalid": "ค่าเฮดเดอร์หายไปหรือยาวเกินไป",
  "error.provider.headerValueMissing": "เฮดเดอร์ {name} ต้องมีค่า",
  "error.provider.apiKeyTooLong": "API key ยาวเกินไป",
  "error.provider.localOnly": "เปลี่ยนผู้ให้บริการได้เฉพาะบนคอมพิวเตอร์ที่รันเอเจนต์เท่านั้น",
  "error.provider.keyRequired": "ต้องมีคีย์ของผู้ให้บริการ",
  "error.provider.keyTooLong": "คีย์ของผู้ให้บริการยาวเกินไป",
  "error.provider.keyInvalidCharacters": "คีย์ของผู้ให้บริการมีช่องว่างหรืออักขระที่คีย์ไม่สามารถมีได้",
  "error.provider.noModel": "ผู้ให้บริการที่เลือกไม่มีโมเดลที่ใช้ได้",
  "error.provider.noModelNamed": "{provider} ไม่มีโมเดลที่ใช้ได้",
  "error.provider.acpModelsNotLoaded": "{provider} โหลดโมเดลไม่สำเร็จ ส่งข้อความอีกครั้ง",
  "error.provider.acpNoModels": "ACP CLI ไม่ได้ประกาศโมเดล ACP ใดเลย OpenBot จะไม่เดาโมเดลสำรอง",
  "error.provider.endpointRemoveBusy": "รอให้รอบที่ทำงานอยู่และคิวเสร็จก่อนนำเอนด์พอยต์นี้ออก",
  "error.provider.codexOutdated": "Codex CLI {version} เก่าเกินไป OpenBot ต้องใช้เวอร์ชัน 0.156.0 ขึ้นไป",
  "error.provider.codexNotStarted": "พบ Codex CLI แต่เริ่มทำงานไม่ได้",
  "error.provider.codexNotStartedHint": "พบ Codex CLI แต่เริ่มทำงานไม่ได้ รัน `codex --version` ในเทอร์มินัลใหม่",
  "error.provider.codexManagedNotStarted": "ดาวน์โหลด ChatGPT แล้วแต่เริ่มทำงานไม่ได้ ดาวน์โหลดอีกครั้งใน OpenBot",
  "error.provider.codexMissing": "ยังไม่ได้ดาวน์โหลด ChatGPT ดาวน์โหลดใน OpenBot เพื่อดำเนินการต่อ",
  "error.provider.claudeOutdated": "Claude Code {version} เก่าเกินไป OpenBot ต้องใช้เวอร์ชัน 2.1.232 ขึ้นไป",
  "error.provider.claudeNotStarted": "พบ Claude CLI แต่เริ่มทำงานไม่ได้",
  "error.provider.claudeNotStartedHint": "พบ Claude CLI แต่เริ่มทำงานไม่ได้ รัน `claude --version` ในเทอร์มินัลใหม่",
  "error.provider.claudeManagedNotStarted": "ดาวน์โหลด Claude แล้วแต่เริ่มทำงานไม่ได้ ดาวน์โหลดอีกครั้งใน OpenBot",
  "error.provider.claudeMissing": "ยังไม่ได้ดาวน์โหลด Claude ดาวน์โหลดใน OpenBot เพื่อดำเนินการต่อ",
  "error.provider.grokOutdated": "Grok CLI {version} เก่าเกินไป OpenBot ต้องใช้เวอร์ชัน 1.0.5 ขึ้นไป",
  "error.provider.grokNotStarted": "พบ Grok CLI แต่เริ่มทำงานไม่ได้",
  "error.provider.grokNotStartedHint": "พบ Grok CLI แต่เริ่มทำงานไม่ได้ รัน `grok --version` ในเทอร์มินัลใหม่",
  "error.provider.grokMissing": "ยังไม่ได้ดาวน์โหลด Grok ดาวน์โหลดใน OpenBot เพื่อดำเนินการต่อ",
  "error.provider.opencodeNotStarted": "OpenCode เริ่มทำงานไม่ได้ รัน `opencode --version` ในเทอร์มินัล",
  "error.provider.opencodeMissing": "ยังไม่ได้ดาวน์โหลด OpenCode ดาวน์โหลดใน OpenBot เพื่อดำเนินการต่อ",
  "error.provider.codexVersionUnreadable": "อ่านเวอร์ชันของ Codex CLI ไม่ได้",
  "error.provider.claudeVersionUnreadable": "อ่านเวอร์ชันของ Claude CLI ไม่ได้",
  "error.provider.grokVersionUnreadable": "อ่านเวอร์ชันของ Grok CLI ไม่ได้",
  "error.provider.opencodeVersionUnreadable": "อ่านเวอร์ชันของ OpenCode CLI ไม่ได้",
  "error.provider.bunVersionUnreadable": "อ่านเวอร์ชันของรันไทม์ Bun ไม่ได้",
  "error.provider.connectBeforeProfile": "เชื่อมต่อผู้ให้บริการที่เลือกก่อนสร้างโปรไฟล์",
  "error.provider.cliNotReady": "{provider} CLI ยังไม่พร้อมหรือยังไม่ได้ลงชื่อเข้าใช้",
  "error.provider.cliTimedOut": "{provider} ไม่ตอบกลับภายในเวลาที่กำหนด คอมพิวเตอร์อาจทำงานหนักอยู่ OpenBot จะลองอีกครั้ง",
  "error.provider.cliTimedOutRefresh":
    "{provider} ไม่ตอบกลับภายในเวลาที่กำหนด คอมพิวเตอร์อาจทำงานหนักอยู่ รีเฟรชผู้ให้บริการเพื่อลองอีกครั้ง",
  "error.provider.stoppedBeforeStart": "{provider} หยุดก่อนข้อความนี้จะเริ่ม ส่งข้อความอีกครั้ง",
  "error.provider.sessionStartTimedOut":
    "{provider} ไม่ได้เปิดแชทใหม่ภายในเวลาที่กำหนด ข้อความนี้จึงไม่ได้เริ่ม บนคอมพิวเตอร์ที่รัน OpenBot ให้เปิด “ผู้ให้บริการ” เลือก {provider} แล้วคลิก “รีสตาร์ต” จากนั้นลองอีกครั้ง",
  "error.provider.sessionResumeTimedOut":
    "{provider} ไม่ได้เปิดแชทนี้ภายในเวลาที่กำหนด ข้อความนี้จึงไม่ได้เริ่ม บนคอมพิวเตอร์ที่รัน OpenBot ให้เปิด “ผู้ให้บริการ” เลือก {provider} แล้วคลิก “รีสตาร์ต” จากนั้นลองอีกครั้ง",
  "error.provider.acpSessionOpenTimedOut": "{provider} ไม่ได้เปิดแชทนี้ภายในเวลาที่กำหนด ข้อความนี้จึงไม่ได้เริ่ม ส่งข้อความอีกครั้ง",
  "error.provider.serviceUnreachable":
    "{provider} เชื่อมต่อบริการของตัวเองไม่ได้ ตรวจสอบการเชื่อมต่ออินเทอร์เน็ต OpenBot จะลองอีกครั้ง",
  "error.provider.serviceUnreachableRefresh":
    "{provider} เชื่อมต่อบริการของตัวเองไม่ได้ ตรวจสอบการเชื่อมต่ออินเทอร์เน็ต แล้วรีเฟรชผู้ให้บริการ",
  "error.provider.serviceUnreachableTryAgain":
    "{provider} เชื่อมต่อบริการของตัวเองไม่ได้ ตรวจสอบการเชื่อมต่ออินเทอร์เน็ต แล้วลองอีกครั้ง",
  "error.provider.acpStartTimedOut": "{provider} เริ่มทำงานไม่เสร็จภายใน {seconds} s คอมพิวเตอร์อาจทำงานหนักอยู่",
  "error.provider.acpModelsTimedOut": "{provider} ไม่ได้แสดงรายการโมเดลภายใน {seconds} s คอมพิวเตอร์อาจทำงานหนักอยู่",
  "error.provider.startStopped": "{provider} เริ่มทำงานไม่สำเร็จหลายครั้งติดต่อกัน OpenBot จึงหยุดลอง รีเฟรชผู้ให้บริการเพื่อลองอีกครั้ง",
  "error.provider.startPaused":
    "{provider} เริ่มทำงานไม่สำเร็จหลายครั้งติดต่อกัน OpenBot จะลองอีกครั้งเมื่อมีข้อความหรืองานประจำถัดไป หากต้องการลองตอนนี้ ให้รีเฟรชผู้ให้บริการ",
  "error.provider.tempDiskSpace": "{provider} ต้องมีพื้นที่ดิสก์ว่างอย่างน้อย 1 GB จึงจะเริ่มทำงานได้ เพิ่มพื้นที่ว่าง แล้วรีเฟรชผู้ให้บริการ",
  "error.provider.noCodeSignIn": "{provider} ลงชื่อเข้าใช้ด้วยรหัสไม่ได้",
  "error.provider.codeLoginNoLink": "ผู้ให้บริการไม่ได้แสดงลิงก์ลงชื่อเข้าใช้ ลองอีกครั้ง",
  "error.provider.hostSignInEnded": "{provider} ลงชื่อเข้าใช้ไม่เสร็จ ลองอีกครั้ง",
  "error.provider.codeLoginNotWaiting": "ไม่มีการลงชื่อเข้าใช้ที่รอรหัสอยู่ เริ่มลงชื่อเข้าใช้อีกครั้ง",
  "error.provider.codeLoginBadCode": "วางรหัสที่หน้าลงชื่อเข้าใช้แสดง",
  "error.provider.codeLoginRefused": "ผู้ให้บริการไม่ยอมรับรหัส เริ่มลงชื่อเข้าใช้อีกครั้ง",
  "error.provider.codeLoginUnsupported":
    "เซิร์ฟเวอร์นี้ลงชื่อเข้าใช้ด้วยรหัสที่วางไม่ได้ ลงชื่อเข้าใช้บนคอมพิวเตอร์เซิร์ฟเวอร์ในเบราว์เซอร์ของเครื่องนั้น",
  "error.provider.claudeLoginNotSaved":
    "Claude บันทึกการลงชื่อเข้าใช้บน Mac ไม่ได้ รีสตาร์ต Mac ที่รัน OpenBot แล้วเชื่อมต่อ Claude อีกครั้ง",
  "error.provider.cliBusyRetry": "{provider} CLI กำลังทำงานในรอบหนึ่งอยู่ รอให้เสร็จ แล้วลองอีกครั้ง",
  "error.provider.cliSigningIn": "{provider} CLI กำลังลงชื่อเข้าใช้ ลงชื่อเข้าใช้ให้เสร็จหรือยกเลิก แล้วอัปเดต",
  "error.provider.cliBusyUpdate": "{provider} CLI กำลังทำงานในรอบหนึ่งอยู่ รอให้เสร็จ แล้วอัปเดต",
  "error.provider.cliSelectFailed": "OpenBot ไม่สามารถเลือก CLI ที่จัดการโดย OpenBot ซึ่งติดตั้งไว้ได้",
  "error.provider.noAuthenticatedAccount": "{provider} ไม่ได้ส่งบัญชีที่ยืนยันตัวตนแล้วกลับมา",
  "error.provider.codexModelProvider":
    "Codex บนคอมพิวเตอร์เครื่องนี้ใช้ผู้ให้บริการโมเดลอื่น และผู้ให้บริการนั้นไม่ใช้การลงชื่อเข้าใช้ ChatGPT หรือ OpenAI API key ตอนนี้เอเจนต์ ChatGPT ใช้ผู้ให้บริการนั้นได้ หากต้องการใช้บัญชี ChatGPT ของคุณ ให้ตั้งผู้ให้บริการโมเดลของ Codex กลับเป็น OpenAI",
  "error.provider.signInExpired": "การลงชื่อเข้าใช้ {provider} ของคุณหมดอายุ ลงชื่อเข้าใช้อีกครั้งเพื่อดำเนินการต่อ",
  "error.provider.cliActivateFailed": "OpenBot ไม่สามารถเปิดใช้งาน CLI ที่จัดการโดย OpenBot ได้",
  "error.provider.noMainlandChinaSignIn": "{provider} ไม่มีการลงชื่อเข้าใช้สำหรับจีนแผ่นดินใหญ่",
  "error.provider.cliNewVersionNotStarted": "เวอร์ชันใหม่เริ่มทำงานไม่ได้",
  "error.provider.cliBusyReconnect": "{provider} CLI กำลังทำงานในรอบหนึ่งอยู่ รอให้เสร็จ แล้วเชื่อมต่ออีกครั้ง",
  "error.provider.cliBusySignOut": "{provider} CLI กำลังทำงานในรอบหนึ่งอยู่ รอให้เสร็จ แล้วยกเลิกการเชื่อมต่อ",
  "error.provider.opencodeCredentialsRejected":
    "ผู้ให้บริการโมเดลปฏิเสธ API key แก้ไขคีย์ OpenCode ในการตั้งค่า หรือคีย์ของผู้ให้บริการด้วย `opencode auth login` จากนั้นลองอีกครั้งหรือเลือกโมเดลอื่น\n{detail}",
  "error.provider.opencodeAuthRequired":
    "OpenCode ไม่มีการลงชื่อเข้าใช้สำหรับผู้ให้บริการโมเดล “{provider}” เลือกโมเดลที่มีป้าย Free หรือเชื่อมต่อผู้ให้บริการ: วางคีย์ OpenCode Go ในการตั้งค่า OpenCode หรือรัน `opencode auth login` ในเทอร์มินัล จากนั้นลองอีกครั้ง",
  "error.provider.opencodeAuthRequiredUnknown":
    "OpenCode ไม่มีการลงชื่อเข้าใช้สำหรับผู้ให้บริการของโมเดลนี้ เลือกโมเดลที่มีป้าย Free หรือเชื่อมต่อผู้ให้บริการ: วางคีย์ OpenCode Go ในการตั้งค่า OpenCode หรือรัน `opencode auth login` ในเทอร์มินัล จากนั้นลองอีกครั้ง",
  "error.provider.opencodeProviderRefused":
    "ผู้ให้บริการโมเดล “{provider}” ปฏิเสธคำขอ OpenCode มีคีย์สำหรับผู้ให้บริการนี้แล้ว สาเหตุจึงอาจเป็นเครือข่ายของคุณ: ผู้ให้บริการบางรายบล็อก VPN พร็อกซี หรือบางประเทศ ปิด VPN หรือใช้เครือข่ายอื่น แล้วลองอีกครั้ง หากข้อผิดพลาดยังเกิดอยู่ คีย์อาจไม่ถูกต้อง: รัน `opencode auth login` ในเทอร์มินัลแล้วป้อนคีย์อีกครั้ง",
  "error.provider.opencodeProviderKeyRefused":
    "ผู้ให้บริการโมเดล “{provider}” ปฏิเสธ API key ที่ OpenCode มีสำหรับผู้ให้บริการนี้ รัน `opencode auth login` ในเทอร์มินัลแล้วป้อนคีย์ที่ถูกต้องสำหรับผู้ให้บริการนี้ แล้วลองอีกครั้ง",
  "error.provider.opencodeFreeModelRefused":
    "OpenCode ปฏิเสธโมเดลฟรีนี้ โมเดลฟรีบางตัวใช้ไม่ได้ในทุกประเทศ เลือกโมเดลอื่นที่มีป้าย Free หรือวางคีย์ OpenCode Go ในการตั้งค่า OpenCode แล้วเลือกโมเดล OpenCode Go",
  "error.provider.customEndpointKeyRefused":
    "เอนด์พอยต์ “{provider}” ปฏิเสธ API key หรือเฮดเดอร์ ป้อนอีกครั้งใน การตั้งค่าเซิร์ฟเวอร์ → ผู้ให้บริการ แล้วลองอีกครั้ง",
  "error.provider.customEndpointAccessRefused":
    "เอนด์พอยต์ “{provider}” ปฏิเสธคำขอ API key หรือเฮดเดอร์อาจไม่ถูกต้อง หรือบัญชีของเอนด์พอยต์ใช้โมเดลนี้ไม่ได้ ตรวจสอบใน การตั้งค่าเซิร์ฟเวอร์ → ผู้ให้บริการ หรือเลือกโมเดลอื่น จากนั้นลองอีกครั้ง",
  "error.provider.customEndpointKeyMissing":
    "เอนด์พอยต์ “{provider}” ต้องใช้ API key เพิ่มคีย์ใน การตั้งค่าเซิร์ฟเวอร์ → ผู้ให้บริการ แล้วลองอีกครั้ง",
  "error.provider.customEndpointEffortRefused":
    "เอนด์พอยต์ “{provider}” ปฏิเสธระดับการใช้เหตุผลของโมเดลนี้ ใน การตั้งค่าเซิร์ฟเวอร์ → ผู้ให้บริการ ให้แก้ไข “{provider}” ในส่วน “ระดับ” ให้เก็บเฉพาะระดับที่โมเดลนี้รองรับ หรือเลือก “ไม่ใช้เหตุผล” จากนั้นลองอีกครั้ง",
  "error.provider.customEndpointNotFound":
    "OpenBot ไม่พบ {host} ซึ่งเป็นที่อยู่ของเอนด์พอยต์ “{provider}” ตรวจสอบ URL ฐาน ใน การตั้งค่าเซิร์ฟเวอร์ → ผู้ให้บริการ หากที่อยู่ถูกต้อง ให้ตรวจสอบการเชื่อมต่อเครือข่ายของคอมพิวเตอร์ที่เรียกใช้ OpenBot แล้วลองอีกครั้ง\n{detail}",
  "error.provider.customEndpointRefused":
    "เอนด์พอยต์ “{provider}” ที่ {host} ไม่ยอมรับการเชื่อมต่อ หรือปิดการเชื่อมต่อ ตรวจสอบว่าเซิร์ฟเวอร์ของเอนด์พอยต์ทำงานอยู่ และไม่มีไฟร์วอลล์หรือพร็อกซีบล็อกไว้ แล้วลองอีกครั้ง\n{detail}",
  "error.provider.customEndpointCertificate":
    "คอมพิวเตอร์ที่เรียกใช้ OpenBot ไม่เชื่อถือใบรับรองความปลอดภัยของเอนด์พอยต์ “{provider}” ที่ {host} ใน การตั้งค่าเซิร์ฟเวอร์ → ผู้ให้บริการ ให้ใช้ที่อยู่ที่มีใบรับรองที่เชื่อถือได้ หรือเพิ่มใบรับรองลงในคอมพิวเตอร์เครื่องนั้น แล้วลองอีกครั้ง\n{detail}",
  "error.provider.customEndpointUnreachable":
    "OpenBot เชื่อมต่อกับเอนด์พอยต์ “{provider}” ที่ {host} ไม่ได้ ตรวจสอบ URL ฐาน ใน การตั้งค่าเซิร์ฟเวอร์ → ผู้ให้บริการ และการเชื่อมต่อเครือข่ายของคอมพิวเตอร์ที่เรียกใช้ OpenBot แล้วลองอีกครั้ง\n{detail}",
  "error.provider.opencodeKeyExpired":
    "API key ของ OpenCode หมดอายุ สร้างคีย์ใหม่ใน OpenCode Console วางในการตั้งค่า OpenCode แล้วลองอีกครั้ง",
  "error.provider.opencodeKeyRefused":
    "OpenCode Go ปฏิเสธ API key ที่บันทึกไว้ คีย์อาจหมดอายุ สร้างคีย์ใหม่ใน OpenCode Console วางในการตั้งค่า OpenCode แล้วลองอีกครั้ง",
  "error.provider.opencodeOwnGoKeyRefused":
    "OpenCode ไม่ได้ใช้คีย์ที่คุณบันทึกไว้ใน OpenBot แต่ใช้คีย์ OpenCode Go อีกคีย์ที่ OpenCode เก็บไว้เอง และ OpenCode Go ปฏิเสธคีย์นั้น หากต้องการนำคีย์นั้นออก ให้รัน `opencode auth logout opencode-go` ในเทอร์มินัลบนคอมพิวเตอร์ที่รันเอเจนต์ แล้วเลือกคีย์ จากนั้นลองอีกครั้ง",
  "error.provider.opencodeGoRequestRefused":
    "OpenCode Go ปฏิเสธคำขอ API key ใหม่แก้ปัญหานี้ไม่ได้ แพ็กเกจ OpenCode Go ของคุณอาจไม่ได้ใช้งานอยู่ หรือ OpenCode Go อาจบล็อกเครือข่ายของคุณ: บางบริการบล็อก VPN พร็อกซี หรือบางประเทศ ตรวจสอบว่าแพ็กเกจของคุณใช้งานอยู่ใน OpenCode Console หรือปิด VPN แล้วลองอีกครั้ง คุณยังเลือกโมเดลอื่นได้ด้วย",
  "error.provider.opencodeServiceFailure":
    "OpenCode ทำรอบนี้ไม่เสร็จเพราะบริการภายในเครื่องล้มเหลว ลองอีกครั้ง หากข้อผิดพลาดยังเกิดอยู่ ให้เชื่อมต่อ OpenCode อีกครั้งในการตั้งค่า",
  "error.provider.opencodeStorageFailure":
    "OpenCode บันทึกรอบนี้ลงในพื้นที่จัดเก็บของตัวเองไม่ได้ รอบนี้จึงหยุดลง ส่งข้อความอีกครั้ง หากเกิดขึ้นบ่อย ให้เอเจนต์ OpenCode ทำงานพร้อมกันน้อยลง และตรวจสอบว่าดิสก์มีพื้นที่ว่าง",
  "error.provider.opencodeEventTooLarge":
    "OpenCode หยุดทำงานเพราะเอเจนต์เปิดไฟล์ที่ใหญ่เกินไปสำหรับ OpenCode ทำให้งานของเอเจนต์ OpenCode ทั้งหมดหยุดพร้อมกัน ส่งข้อความอีกครั้ง และบอกเอเจนต์ไม่ให้เปิดไฟล์ที่ใหญ่กว่าประมาณ 7 MB",
  "error.provider.opencodeStillStarting": "OpenCode โหลดไม่เสร็จภายในเวลาที่กำหนด OpenBot จะลองอีกครั้ง",
  "error.provider.opencodeRateLimited":
    "ผู้ให้บริการโมเดลปฏิเสธคำขอเพราะเกินขีดจำกัดอัตรา รอสักครู่หรือเลือกโมเดลอื่น แล้วลองอีกครั้ง\n{detail}",
  "error.provider.opencodeBilling":
    "ผู้ให้บริการโมเดลปฏิเสธคำขอเพราะปัญหาการเรียกเก็บเงินของบัญชี การรอไม่ช่วยแก้ปัญหานี้ เพิ่มวิธีชำระเงินหรือเติมเงินในบัญชีผู้ให้บริการ หรือเลือกโมเดลอื่น\n{detail}",
  "error.provider.opencodeInvalidUpload":
    "ผู้ให้บริการโมเดลของ OpenCode รายงานว่าคำขออัปโหลดไม่ถูกต้อง เลือกโมเดลอื่นแล้วดำเนินการต่อ ตรวจสอบงานประจำที่บันทึกไว้ก่อนสร้างใหม่อีกครั้ง\n{detail}",
  "error.provider.opencodeUnreadableContent":
    "โมเดลนี้อ่านไฟล์หรือรูปภาพในแชทนี้ไม่ได้ OpenBot เริ่มเซสชัน OpenCode ใหม่พร้อมประวัติแชท ส่งข้อความอีกครั้งโดยไม่มีไฟล์ หรือเลือกโมเดลที่อ่านไฟล์ได้ หากคุณเพิ่มโมเดลนี้ในผู้ให้บริการแบบกำหนดเอง ให้ล้าง “รูปภาพ” ที่ “รองรับ” ในการตั้งค่าของโมเดล",
  "error.provider.opencodeOutOfMemory":
    "เซิร์ฟเวอร์โมเดลมีหน่วยความจำไม่พอสำหรับแชทนี้ เริ่มแชทใหม่ หรือโหลดโมเดลด้วยความยาวบริบทที่สั้นลง แล้วป้อนหน้าต่างบริบทเดียวกันในการตั้งค่าผู้ให้บริการของโมเดลใน OpenBot",
  "error.provider.opencodeContextTooSmall":
    "แชทนี้ยาวเกินหน้าต่างบริบทของโมเดล ใน Ollama หรือ LM Studio ให้โหลดโมเดลด้วยความยาวบริบทที่มากขึ้น แล้วป้อนหน้าต่างบริบทเดียวกันในการตั้งค่าผู้ให้บริการของโมเดลใน OpenBot หรือเลือกโมเดลที่ใหญ่กว่า",
  "error.provider.opencodeTokensPerMinuteTooSmall":
    "แพ็กเกจของผู้ให้บริการโมเดลรับได้เพียง {limit} โทเค็นต่อนาที ข้อความนี้ต้องใช้ {requested} โทเค็น เพราะมีคำสั่งและเครื่องมือของเอเจนต์รวมอยู่ด้วย การรอหรือส่งข้อความที่สั้นลงไม่ช่วยแก้ปัญหานี้ เลือกโมเดลอื่น หรือเลือกแพ็กเกจที่ใหญ่ขึ้นในบัญชีผู้ให้บริการ",
  "error.provider.opencodeFreeLimit":
    "โมเดล OpenCode ฟรีถึงขีดจำกัดการใช้งานแล้ว โมเดลฟรีทั้งหมดใช้ขีดจำกัดนี้ร่วมกัน หากต้องการทำต่อ ให้วางคีย์ OpenCode Go ในการตั้งค่า OpenCode หรือเลือกโมเดลจากผู้ให้บริการอื่น",
  "error.provider.opencodeProviderFailed":
    "ผู้ให้บริการโมเดลเกิดข้อผิดพลาดฝั่งของตน การเชื่อมต่อของคุณไม่ใช่สาเหตุ ลองอีกครั้งภายหลังหรือเลือกโมเดลอื่น\n{detail}",
  "error.provider.opencodeModelUnavailable": "คุณใช้โมเดลนี้ไม่ได้ เลือกโมเดลอื่นให้เอเจนต์นี้\n{detail}",
  "error.provider.opencodeIncompleteReply": "คำตอบของโมเดลถูกตัดหรือไม่ถูกต้อง ส่งข้อความอีกครั้ง หรือเลือกโมเดลอื่น\n{detail}",
  "error.provider.opencodeOutputLimit":
    "คำตอบของโมเดลยาวเกินขีดจำกัดเอาต์พุตสามครั้ง รอบนี้จึงหยุด เลือกระดับที่ต่ำลงหรือโมเดลอื่น แล้วส่งข้อความอีกครั้ง",
  "error.provider.opencodeOutputLimitEndpoint":
    "คำตอบของโมเดลยาวเกินขีดจำกัดเอาต์พุตสามครั้ง รอบนี้จึงหยุด ในการตั้งค่า ให้เปิด “ผู้ให้บริการแบบกำหนดเอง” คลิก “แก้ไข” ที่เอนด์พอยต์นี้ แล้วตั้ง “เอาต์พุตสูงสุด” ที่มากขึ้นให้โมเดลนี้ หรือเลือกระดับที่ต่ำลงหรือโมเดลอื่น",
  "error.provider.opencodeReasoningOverlap":
    "OpenCode อ่านการใช้เหตุผลของโมเดลนี้ที่ระดับนี้ไม่ได้ เลือกระดับที่ต่ำลงหรือโมเดลอื่น แล้วส่งข้อความอีกครั้ง",
  "error.provider.opencodeModelNotServed": "ตอนนี้ผู้ให้บริการโมเดลไม่ได้ให้บริการโมเดลนี้แก่บัญชีของคุณ เลือกโมเดลอื่น แล้วส่งข้อความอีกครั้ง",
  "error.provider.opencodeSafetyBlocked":
    "ผู้ให้บริการโมเดลบล็อกข้อความนี้ตามกฎความปลอดภัย ส่งคำขออีกครั้งด้วยถ้อยคำอื่น หากข้อความถัดไปยังถูกบล็อก ให้เริ่มแชทใหม่หรือเลือกโมเดลอื่น",
  "error.provider.opencodeNetwork":
    "OpenCode ไม่สามารถเชื่อมต่อผู้ให้บริการโมเดลได้ ตรวจสอบการเชื่อมต่อเครือข่ายของคอมพิวเตอร์ที่รัน OpenBot แล้วลองอีกครั้ง\n{detail}",
  "error.provider.codexStateBusy": "ChatGPT ยังเตรียมประวัติภายในเครื่องหลังจากการเริ่มครั้งก่อนอยู่ รอสักครู่ แล้วลองอีกครั้ง",
  "error.provider.codexWorkspaceMissing":
    "{provider} ไม่ยอมรับเวิร์กสเปซที่คุณเลือก ลงชื่อเข้าใช้อีกครั้งและเลือกบัญชีส่วนตัวหรือเวิร์กสเปซอื่น",
  "error.provider.codexThreadInUse":
    "แอป Codex อื่นเปิดแชทนี้อยู่ เช่น แอปเดสก์ท็อป Codex, Codex CLI หรือส่วนขยาย IDE มีเพียงแอปเดียวเท่านั้นที่เขียนแชท Codex ได้ในแต่ละครั้ง ปิดแชทในแอปนั้น แล้วส่งข้อความอีกครั้ง",
  "error.provider.realtimeLimitZero":
    "Linux หยุดผู้ให้บริการเพราะ OpenBot มีขีดจำกัด CPU แบบเรียลไทม์เป็น 0 ขีดจำกัดนี้มาจากระบบของคุณ ติดตั้งและเริ่ม rtkit (`rtkit-daemon`) รัน `systemctl --user restart xdg-desktop-portal` แล้วรีสตาร์ต OpenBot การรีสตาร์ต xdg-desktop-portal อย่างเดียวไม่ช่วยหากไม่มี rtkit",
  "error.provider.cpuUnsupported": "โปรเซสเซอร์ของคอมพิวเตอร์เครื่องนี้รันผู้ให้บริการนี้ไม่ได้ ใช้ผู้ให้บริการอื่น",
  "error.provider.largeMemoryPages":
    "ผู้ให้บริการนี้รันบนเคอร์เนล Linux นี้ไม่ได้ เพราะเคอร์เนลใช้หน้าหน่วยความจำที่ใหญ่กว่า 4 KiB เช่นบน Raspberry Pi 5 หรือ Asahi Linux ใช้เคอร์เนลที่มีหน้าขนาด 4 KiB หรือผู้ให้บริการอื่น",
  "error.provider.ipv6Missing":
    "ผู้ให้บริการนี้ต้องใช้ IPv6 และ IPv6 ปิดอยู่บนคอมพิวเตอร์เครื่องนี้ เปิด IPv6 แล้วลองอีกครั้ง บน WSL ให้นำ ipv6.disable=1 ออกจาก .wslconfig แล้วรัน wsl --shutdown",
  "error.provider.windowsBlocked":
    "การตั้งค่าความปลอดภัยของ Windows เช่น Smart App Control หยุดไม่ให้ผู้ให้บริการนี้เริ่มทำงาน ใช้ผู้ให้บริการอื่น",
  "error.provider.opencodeDatabaseNewer":
    "OpenCode เปิดฐานข้อมูลไม่ได้เพราะ OpenCode เวอร์ชันที่ใหม่กว่าเปลี่ยนฐานข้อมูลไปแล้ว อัปเดต OpenCode เป็นเวอร์ชัน 2 ขึ้นไป แล้วลองอีกครั้ง",
  "error.provider.grokDefaultModelNotAllowed":
    "Grok ไม่เริ่มทำงานเพราะการตั้งค่า allowed_models ในการกำหนดค่าไม่มีโมเดลเริ่มต้น เพิ่มโมเดลเริ่มต้นใน allowed_models หรือนำ allowed_models ออก แล้วลองอีกครั้ง",
  "error.provider.opencodeNoAnswer": "โมเดล OpenCode จบรอบโดยไม่มีคำตอบ ลองอีกครั้ง หรือเลือกโมเดลอื่น",
  "error.provider.opencodeReasoningWithoutAnswer":
    "โมเดล OpenCode จบรอบหลังจากใช้เหตุผลโดยไม่มีคำตอบ ลองอีกครั้ง หรือเลือกโมเดลอื่น",
  "error.provider.opencodeToolCallsAsText": "โมเดล OpenCode เขียนการกระทำเป็นข้อความและไม่ได้ทำจริง ลองอีกครั้ง หรือเลือกโมเดลอื่น",
  "error.provider.acpNoAnswer": "{provider} จบรอบโดยไม่มีคำตอบ ส่งข้อความอีกครั้ง หรือเริ่มแชทใหม่",
  "error.provider.teammateResultsNoAnswer": "{provider} ได้รับผลลัพธ์จากเพื่อนร่วมทีมแล้วจบรอบโดยไม่มีคำตอบ ขอให้เอเจนต์ทำต่อ",
  "error.provider.noAnswerAfterSteps":
    "{provider} ทำไปบางขั้นตอนแล้วจบรอบโดยไม่มีคำตอบ ถามเอเจนต์ว่าทำอะไรไปแล้วก่อนส่งคำขอเดิมอีกครั้ง",
  "error.provider.stepsWithoutAnswer": "{provider} ทำไปบางขั้นตอนแต่ไม่ได้ตอบ ถามเอเจนต์ว่าทำอะไรไปแล้วก่อนลองอีกครั้ง",
  "error.provider.acpRefusedNoReason": "{provider} หยุดโดยไม่มีคำตอบ ส่งข้อความอีกครั้ง",
  "error.provider.channelNoAnswer":
    "{provider} จบรอบโดยไม่มีคำตอบ ในช่อง ให้คลิก “ทำต่อ” เพื่อรันงานอีกครั้ง หรือ “มอบหมายใหม่” เพื่อส่งให้สมาชิกคนอื่น",
  "error.provider.acpProcessStopped": "{provider} หยุดก่อนที่จะตอบ ส่งข้อความอีกครั้ง",
  "error.provider.acpProcessStoppedWithOutput": "{provider} หยุดก่อนที่จะตอบ ส่งข้อความอีกครั้ง เขียนว่า: {detail}",
  "error.provider.lowMemoryStopped":
    "{provider} หยุดทำงานขณะที่เซิร์ฟเวอร์นี้มีหน่วยความจำเหลือน้อย ให้เอเจนต์ทำงานพร้อมกันน้อยลง แล้วส่งข้อความอีกครั้ง",
  "error.provider.lowMemoryStoppedHosted":
    "{provider} หยุดทำงานขณะที่เซิร์ฟเวอร์นี้มีหน่วยความจำเหลือน้อย ให้เอเจนต์ทำงานพร้อมกันน้อยลง แล้วส่งข้อความอีกครั้ง แพ็กเกจที่ใหญ่กว่าจะให้หน่วยความจำแก่เซิร์ฟเวอร์มากขึ้น",
  "error.provider.chatgptPageFailed": "OpenBot ไม่สามารถเปิดหน้าการเชื่อมต่อ ChatGPT ได้",
  "error.provider.noneReady": "ยังไม่มีผู้ให้บริการเอเจนต์ที่พร้อมใช้งาน",
  "error.provider.claudeTurnActive": "รอให้รอบของ Claude ที่ทำงานอยู่เสร็จก่อนรีเฟรชบริบท",
  "error.provider.codexLoginRequired": "Codex ต้องลงชื่อเข้าใช้ด้วยการสมัครสมาชิก ChatGPT รัน `codex login`",
  "error.provider.cliUpdateFailed": "OpenBot ไม่สามารถอัปเดต {provider} CLI ได้ {reason}",
  "error.provider.tryAgain": "ลองอีกครั้ง",
  "error.provider.noAgentProcess": "{provider} ไม่มีโปรเซสที่ทำงานอยู่สำหรับเอเจนต์นี้",
  "error.provider.stoppedBeforeAgentProcess": "{provider} หยุดก่อนที่โปรเซสของเอเจนต์จะเริ่ม",
  "error.provider.archiveUnreadable": "อ่านไฟล์บีบอัดของรันไทม์ไม่ได้ หรือใช้รูปแบบที่ไม่รองรับ",
  "error.provider.antigravityMissing": "ยังไม่ได้ดาวน์โหลด Gemini ดาวน์โหลดใน OpenBot เพื่อดำเนินการต่อ",
  "error.provider.antigravityNotStarted": "พบเซิร์ฟเวอร์ Gemini แต่อ่านเวอร์ชันไม่ได้",
  "error.provider.antigravityOverrideInvalid":
    "เซิร์ฟเวอร์ Gemini ใน OPENBOT_ANTIGRAVITY_PATH หายไปหรือเรียกใช้ไม่ได้ แก้ไขพาธหรือนำตัวแปรออก แล้วรีสตาร์ต OpenBot",
  "error.provider.antigravityVersionUnreadable": "อ่านเวอร์ชันของเซิร์ฟเวอร์ Gemini ไม่ได้",
  "error.provider.antigravitySignIn": "ลงชื่อเข้าใช้ด้วย Google เพื่อใช้ Gemini",
  "error.provider.antigravityModelAtCapacity":
    "ตอนนี้ Google ไม่มีความจุว่างสำหรับโมเดล Gemini นี้ โควตาของแพ็กเกจคุณไม่ใช่สาเหตุ ลองอีกครั้งในอีกสักครู่ หรือเลือกโมเดลอื่น\n{detail}",
  "error.provider.antigravityRateLimited":
    "Gemini ปฏิเสธคำขอเพราะถึงขีดจำกัดอัตราหรือโควตาของแพ็กเกจแล้ว รอสักครู่หรือเลือกโมเดลอื่น แล้วลองอีกครั้ง\n{detail}",
  "error.provider.antigravityQuotaReached":
    "Google แจ้งว่าถึงขีดจำกัดการใช้งาน Gemini แล้ว ขีดจำกัดนี้อาจเป็นของโมเดลเดียว หน้าการใช้งานของแพ็กเกจจึงอาจแสดงว่ายังเหลืออีก เลือกโมเดล Gemini อื่น หรือรอให้รีเซ็ต\n{detail}",
  "error.provider.antigravityQuotaLocked":
    "Google หยุดกลุ่มโมเดลในแพ็กเกจของคุณจนกว่าขีดจำกัดจะรีเซ็ต โมเดล Gemini อื่นอาจมีขีดจำกัดเดียวกัน รอให้รีเซ็ต หรือเลือกโมเดลจากผู้ให้บริการอื่น\n{detail}",
  "error.provider.antigravityModelUnavailable": "ตอนนี้ Gemini ใช้โมเดลนี้ไม่ได้ เลือกโมเดลอื่น แล้วลองอีกครั้ง\n{detail}",
  "error.provider.antigravityServiceFailure": "บริการ Gemini ของ Google ทำคำขอไม่เสร็จ ลองอีกครั้งในอีกสักครู่\n{detail}",
  "error.provider.antigravitySignInRefused":
    "Google ไม่ยอมรับการลงชื่อเข้าใช้ Gemini สำหรับคำขอนี้ ส่งข้อความอีกครั้ง หากข้อผิดพลาดยังเกิดอยู่ ให้เชื่อมต่อ Gemini อีกครั้งในการตั้งค่า\n{detail}",
  "error.provider.antigravityToolFormatRefused":
    "Gemini อ่านรูปแบบอินพุตของเครื่องมือจากแอปหนึ่งของคุณไม่ได้ เอเจนต์นี้จึงไม่ได้ตอบ ใน มาร์เก็ตเพลส → แอป ให้ปิดทีละแอปแล้วส่งข้อความอีกครั้ง หรือเลือกโมเดลจากผู้ให้บริการอื่น",
  "error.provider.antigravityRequestRejected":
    "Gemini ปฏิเสธคำขอนี้ เลือกโมเดลอื่น แล้วส่งข้อความอีกครั้ง หากยังไม่สำเร็จ ให้เริ่มแชทใหม่\n{detail}",
  "error.provider.antigravityNetwork": "Gemini ขาดการเชื่อมต่อกับ Google ส่งข้อความอีกครั้ง ({cause})",
  "error.provider.antigravitySessionRejected":
    "Gemini ปฏิเสธคำขอนี้โดยไม่บอกสาเหตุ รายการในประวัติแชทอาจเป็นสาเหตุ เช่น รูปภาพที่เอเจนต์เปิด OpenBot เริ่มเซสชัน Gemini ใหม่พร้อมประวัติแชท ลองอีกครั้ง หากข้อผิดพลาดยังเกิดอยู่ ให้เลือกโมเดลอื่น",
  "error.provider.antigravityHistoryUnreadable":
    "Gemini อ่านประวัติที่บันทึกไว้ของแชทนี้ไม่ได้ OpenBot เริ่มเซสชัน Gemini ใหม่พร้อมประวัติแชท ส่งข้อความอีกครั้ง",
  "error.provider.antigravityStoppedInNewSession":
    "Gemini หยุดก่อนตอบ แม้ในเซสชัน Gemini ใหม่ โปรแกรมที่ Gemini เปิดบนคอมพิวเตอร์ที่รันเอเจนต์นี้อาจเป็นสาเหตุ เลือกโมเดลหรือผู้ให้บริการอื่น แล้วส่งข้อความอีกครั้ง",
  "error.provider.acpTurnStuck":
    "{provider} ไม่ได้จบรอบก่อนหน้า จึงไม่ยอมรับข้อความนี้ OpenBot เริ่มเซสชัน {provider} ใหม่พร้อมประวัติแชท ส่งข้อความอีกครั้ง",
  "error.provider.antigravityLicenseRefused":
    "Google แจ้งว่าบัญชีของคุณไม่มีสิทธิ์การใช้งานโมเดลนี้ เลือกโมเดลอื่น แล้วส่งข้อความอีกครั้ง\n{detail}",
  "error.provider.antigravityLocationUnsupported":
    "Google ไม่อนุญาตให้ Gemini ทำงานจากตำแหน่งเครือข่ายของคอมพิวเตอร์ที่รันเอเจนต์นี้ ใช้ Gemini บนคอมพิวเตอร์เครื่องอื่น หรือเลือกผู้ให้บริการอื่นให้เอเจนต์นี้\n{detail}",
  "error.provider.antigravityTurnStopped": "Gemini หยุดเพราะเกิดข้อผิดพลาด ส่งข้อความอีกครั้ง หากหยุดอีก ให้เลือกโมเดลหรือผู้ให้บริการอื่น",
  "error.provider.antigravityConnectionLost": "Gemini ขาดการเชื่อมต่อกับเอเจนต์และหยุดทำงาน ส่งข้อความเพื่อดำเนินการต่อ",
  "error.provider.grokServiceFailure": "บริการ Grok ไม่ว่างหรือเกิดข้อผิดพลาด ลองอีกครั้งในอีกสักครู่ หรือเลือกโมเดลอื่น",
  "error.provider.grokConnectionFailed": "Grok เชื่อมต่อบริการไม่ได้ ตรวจสอบการเชื่อมต่ออินเทอร์เน็ต แล้วส่งข้อความอีกครั้ง",
  "error.provider.grokRefused": "โมเดล Grok ปฏิเสธคำขอนี้ เปลี่ยนคำขอ หรือเลือกโมเดลอื่นให้เอเจนต์นี้ แล้วลองอีกครั้ง\n{detail}",
  "error.provider.antigravityRemoteWindowsSignIn":
    "บนโฮสต์ Windows นั้น Gemini จะเปิดหน้า Google บนโฮสต์เอง เชื่อมต่อ Gemini บนคอมพิวเตอร์โฮสต์",
  "error.provider.cursorArchivePath": "ไฟล์บีบอัดของ Cursor มีไฟล์ที่ไม่คาดคิด",
  "error.provider.cursorChecksum": "checksum ของรันไทม์ Cursor ไม่ตรงกัน",
  "error.provider.cursorReleaseShape": "รีลีสของ Cursor มีโครงสร้างที่ไม่คาดคิด",
  "error.provider.cursorMissing": "ยังไม่ได้ดาวน์โหลด Cursor ดาวน์โหลดใน OpenBot เพื่อดำเนินการต่อ",
  "error.provider.cursorNotStarted": "พบเอเจนต์ Cursor แต่อ่านเวอร์ชันไม่ได้",
  "error.provider.cursorVersionUnreadable": "อ่านเวอร์ชันของเอเจนต์ Cursor ไม่ได้",
  "error.provider.cursorSignIn": "ลงชื่อเข้าใช้ด้วย Cursor หรือตั้งค่า CURSOR_API_KEY เพื่อใช้ Cursor",
  "error.provider.cursorSignInUnusable":
    "Cursor เชื่อมต่อเซิร์ฟเวอร์ด้วยการลงชื่อเข้าใช้ของคุณไม่ได้ ตรวจสอบการเชื่อมต่ออินเทอร์เน็ต แล้วลงชื่อเข้าใช้ Cursor อีกครั้ง",
  "error.provider.copilotAccountRefused":
    "GitHub ไม่อนุญาตให้บัญชีนี้ใช้ Copilot CLI การลงชื่อเข้าใช้อีกครั้งไม่ช่วยแก้ปัญหา ขอให้ผู้ดูแลระบบองค์กร GitHub ของคุณเปิดนโยบาย Copilot CLI หรือตรวจสอบแผน Copilot ของคุณ",
  "error.provider.cursorNoModels":
    "Cursor ไม่ได้ส่งรายการโมเดลมา เลือก “เชื่อมต่อ” เพื่อลงชื่อเข้าใช้ Cursor อีกครั้ง หากข้อความนี้ยังอยู่ ให้ตรวจสอบว่าแพ็กเกจ Cursor ของคุณมีโมเดล",
  "error.provider.geminiNoModels":
    "Gemini ไม่ได้ส่งรายการโมเดลมา เลือก “เชื่อมต่อ” เพื่อลงชื่อเข้าใช้ด้วย Google อีกครั้ง หากข้อความนี้ยังอยู่ ให้ตรวจสอบว่าบัญชี Google ของคุณใช้ Gemini ได้",
  "error.provider.clineArchivePath": "ไฟล์บีบอัดของ Cline มีพาธที่ไม่คาดคิด",
  "error.provider.clinePackageMismatch": "แพ็กเกจ Cline ไม่ตรงกับแค็ตตาล็อกรันไทม์",
  "error.provider.clineChecksum": "checksum ของรันไทม์ Cline ไม่ตรงกัน",
  "error.provider.clineLicenseChecksum": "checksum ของสัญญาอนุญาต Cline ไม่ตรงกัน",
  "error.provider.clineMissing": "ยังไม่ได้ดาวน์โหลด Cline ดาวน์โหลดใน OpenBot เพื่อดำเนินการต่อ",
  "error.provider.clineOutdated": "Cline CLI {version} เก่าเกินไป OpenBot ต้องใช้เวอร์ชัน 3.0.68 ขึ้นไป",
  "error.provider.clineNotStarted": "Cline เริ่มทำงานไม่ได้ รัน `cline --version` ในเทอร์มินัล",
  "error.provider.clineVersionUnreadable": "อ่านเวอร์ชันของ Cline CLI ไม่ได้",
  "error.provider.clineSignIn": "ลงชื่อเข้าใช้ด้วย Cline หรือตั้งค่า CLINE_API_KEY เพื่อใช้ Cline",
  "error.provider.kimiArchivePath": "ไฟล์บีบอัดของ Kimi มีพาธที่ไม่คาดคิด",
  "error.provider.kimiChecksum": "checksum ของรันไทม์ Kimi ไม่ตรงกัน",
  "error.provider.kimiLicenseChecksum": "checksum ของสัญญาอนุญาต Kimi ไม่ตรงกัน",
  "error.provider.kimiMissing": "ยังไม่ได้ดาวน์โหลด Kimi ดาวน์โหลดใน OpenBot เพื่อดำเนินการต่อ",
  "error.provider.kimiOutdated": "Kimi CLI {version} เก่าเกินไป OpenBot ต้องใช้เวอร์ชัน 1.52.0 ขึ้นไป",
  "error.provider.kimiNotStarted": "Kimi เริ่มทำงานไม่ได้ รัน `kimi --version` ในเทอร์มินัล",
  "error.provider.kimiVersionUnreadable": "อ่านเวอร์ชันของ Kimi CLI ไม่ได้",
  "error.provider.kimiSignIn": "ลงชื่อเข้าใช้ด้วย Kimi Code เพื่อใช้ Kimi",
  "error.provider.kimiAccessDenied": "Kimi ปฏิเสธการเข้าถึง (HTTP 403) ตรวจสอบว่าแพ็กเกจของคุณมี Kimi Code และโมเดลที่เลือกหรือไม่",
  "error.provider.kimiRejectedRequest": "Kimi ปฏิเสธคำขอ (HTTP {status}) ตรวจสอบโมเดล ไฟล์ และแอปที่เชื่อมต่อก่อนลองอีกครั้ง",
  "error.provider.devinSignIn": "ลงชื่อเข้าใช้ด้วย Devin เพื่อใช้ Devin",
  "error.provider.copilotSignIn": "ลงชื่อเข้าใช้ด้วย GitHub หรือตั้งค่า COPILOT_GITHUB_TOKEN เพื่อใช้ GitHub Copilot",
  "error.provider.mistralSignIn": "ลงชื่อเข้าใช้ด้วย Mistral หรือตั้งค่า MISTRAL_API_KEY เพื่อใช้ Mistral",
  "error.provider.hermesMissing": "ยังไม่ได้ติดตั้ง Hermes Agent ติดตั้งแล้วลองอีกครั้ง",
  "error.provider.hermesNotStarted": "Hermes Agent เริ่มทำงานไม่ได้ รัน `hermes --version` ในเทอร์มินัล",
  "error.provider.hermesVersionUnreadable": "อ่านเวอร์ชันของ Hermes Agent ไม่ได้",
  "error.provider.hermesSignIn": "ลงชื่อเข้าใช้ด้วย Nous Portal หรือรัน `hermes setup` ในเทอร์มินัล เพื่อใช้ Hermes",
  "error.provider.hermesImageRejected": "โมเดลใช้รูปภาพในแชตนี้ไม่ได้ ส่งรูปภาพที่เล็กลงหรือใช้ไฟล์อื่น",
  "error.provider.hermesRequestInvalid": "โมเดลปฏิเสธรูปแบบคำขอของ Hermes เริ่มแชตใหม่หรือเลือกโมเดลอื่น",
  "error.provider.hermesTurnFailed":
    "Hermes ทำรอบนี้ไม่เสร็จ หากคำตอบระบุสาเหตุ ให้ทำตามนั้น หากไม่ระบุ เซิร์ฟเวอร์ MCP ของเอเจนต์นี้อาจใช้งานไม่ได้: ตรวจสอบใน มาร์เก็ตเพลส → แอป แล้วส่งข้อความอีกครั้ง",
  "error.provider.hermesProviderFailed":
    "Hermes ทำรอบนี้ไม่เสร็จเพราะผู้ให้บริการโมเดลส่งข้อผิดพลาดกลับมา ทำตามข้อความของผู้ให้บริการด้านล่าง หรือเลือกโมเดลอื่นให้เอเจนต์นี้ แล้วส่งข้อความอีกครั้ง\n{detail}",
  "error.provider.hermesRefused":
    "Hermes ปฏิเสธข้อความนี้ก่อนเริ่มทำงาน ส่งอีกครั้ง หาก Hermes ปฏิเสธทุกข้อความ ให้รีสตาร์ต OpenBot บนคอมพิวเตอร์ที่รันเอเจนต์นี้",
  "error.provider.hermesConnectionLost":
    "Hermes ขาดการเชื่อมต่อระหว่างข้อความนี้ จึงไม่ทราบว่างานเสร็จหรือไม่ ตรวจสอบว่าเอเจนต์ทำอะไรไปแล้วก่อนส่งข้อความอีกครั้ง",
  "error.provider.hermesModelSwitchFailed":
    "Hermes เปลี่ยนไปใช้โมเดลนั้นไม่ได้ ตรวจสอบชื่อโมเดลและชื่อผู้ให้บริการในข้อความ หรือเลือกโมเดลสำหรับเอเจนต์นี้ในตัวเลือกโมเดล",
  "error.provider.copilotThinkingRejected":
    "GitHub Copilot ใช้โมเดลนี้ไม่ได้: โมเดลไม่ยอมรับการตั้งค่าการคิด เลือกโมเดลอื่นให้เอเจนต์นี้ แล้วส่งข้อความอีกครั้ง",
  "error.provider.copilotAnswerIncomplete": "โมเดลหยุดก่อนตอบเสร็จ ส่งข้อความอีกครั้ง หรือเลือกโมเดลอื่นให้เอเจนต์นี้",
  "error.provider.usageLimitReached": "บัญชีถึงขีดจำกัดการใช้งานแล้ว",
  "error.provider.claudeContextFull": "แชทนี้ยาวเกินไปสำหรับ Claude OpenBot เริ่มเซสชัน Claude Code ใหม่พร้อมประวัติแชท ลองอีกครั้ง",
  "error.provider.codexContextFull":
    "แชทนี้ยาวเกินไปสำหรับ {provider} OpenBot เริ่มเซสชัน {provider} ใหม่พร้อมประวัติแชทล่าสุดแล้ว ส่งข้อความของคุณอีกครั้ง หากข้อความนี้ปรากฏอีก ให้เปิดการตั้งค่าของเอเจนต์และเริ่มแชทใหม่",
  "error.provider.codexContextRestarted":
    "แชทนี้ยาวเกินไปสำหรับ {provider} OpenBot เริ่มเซสชัน {provider} ใหม่พร้อมประวัติแชทล่าสุดและส่งข้อความของคุณอีกครั้งแล้ว",
  "error.provider.claudeApiKeyNoCredit":
    "ยอดเครดิตของ Anthropic API key ต่ำเกินไป แพ็กเกจ Claude ไม่ได้จ่ายค่าคำขอที่ใช้ API key เพิ่มเครดิตใน Anthropic Console หรือลงชื่อเข้าใช้ Claude ในการตั้งค่าแล้วเลือกบัญชี Claude ในเมนูโมเดลของเอเจนต์",
  "error.provider.claudeAccountNoCredit":
    "ยอดเครดิตของบัญชี Claude ต่ำเกินไป คำขอบางอย่าง เช่น โหมดเร็ว ใช้เครดิตการใช้งานแม้แพ็กเกจ Claude ของคุณยังมีการใช้งานเหลืออยู่ เพิ่มเครดิตการใช้งานในบัญชี Claude หรือเลือกโมเดลอื่นในเมนูโมเดลของเอเจนต์",
  "error.provider.claudeExternalApiKeyRefused":
    "Claude Code ใช้คีย์ API ของ Anthropic ที่ไม่ถูกต้องแทนแพ็กเกจ Claude ของคุณ ลบคีย์นี้ออกจากการตั้งค่า Claude Code หรือตัวแปรสภาพแวดล้อม แล้วรีสตาร์ต OpenBot",
  "error.provider.claudeCustomEndpointBilling":
    "Claude Code ส่งคำขอไปยัง {host} ไม่ใช่ Anthropic: การตั้งค่า Claude Code หรือตัวแปรสภาพแวดล้อมกำหนดที่อยู่ API นี้ {host} ปฏิเสธคำขอเพราะยอดเงินในบัญชี ไม่ใช่เพราะแพ็กเกจ Claude ของคุณ เติมเงินในบัญชี {host} หรือเลือกโมเดลอื่นในเมนูโมเดลของเอเจนต์\n{detail}",
  "error.provider.claudeServiceBlocked":
    "บริการของ Claude บล็อกคำขอนี้ โดยปกติเป็นปัญหาชั่วคราวฝั่ง Claude ไม่ใช่ปัญหาของบัญชีคุณ ส่งข้อความอีกครั้งในอีกสักครู่",
  "error.provider.foreignReasoning":
    "{provider} ไม่ยอมรับการใช้เหตุผลก่อนหน้าในแชทนี้ เพราะบัญชีหรือ API key อื่นเป็นผู้รับ OpenBot เริ่มเซสชัน {provider} ใหม่พร้อมประวัติแชท ลองอีกครั้ง",
  "error.provider.blankHistoryText":
    "โมเดลไม่ยอมรับแชทนี้ เพราะประวัติที่บันทึกไว้มีข้อความว่าง OpenBot เริ่มเซสชัน {provider} ใหม่พร้อมประวัติแชท ลองอีกครั้ง",
  "error.provider.codexHistoryItemMissing":
    "Codex ทำแชทนี้ต่อไม่ได้ เพราะรายการหนึ่งในประวัติที่บันทึกไว้หายไป OpenBot เริ่มเซสชัน Codex ใหม่พร้อมประวัติแชท ลองอีกครั้ง",
  "error.provider.codexRequestRefused":
    "{provider} ปฏิเสธคำขอสำหรับแชทนี้โดยไม่บอกสาเหตุ อาจเกิดขึ้นในแชทยาวที่มีรูปภาพจำนวนมาก OpenBot เริ่มเซสชัน {provider} ใหม่พร้อมประวัติแชท ลองอีกครั้ง",
  "error.provider.codexSafetyBlocked":
    "{provider} บล็อกข้อความนี้ตามกฎความปลอดภัย: {reason} ตอนนี้เอเจนต์ไม่เห็นข้อความนี้ จึงไม่บล็อกข้อความถัดไปของคุณ ส่งคำขออีกครั้งด้วยถ้อยคำอื่น",
  "error.provider.codexSafetyBlockedKept":
    "{provider} บล็อกข้อความนี้ตามกฎความปลอดภัย: {reason} หาก {provider} บล็อกข้อความถัดไปของคุณด้วย ให้เริ่มแชทใหม่",
  "error.provider.claudeSafetyBlocked":
    "{provider} บล็อกข้อความนี้ตามกฎความปลอดภัย ตอนนี้เอเจนต์ไม่เห็นข้อความนี้ จึงไม่บล็อกข้อความถัดไปของคุณ ส่งคำขออีกครั้งด้วยถ้อยคำอื่น",
  "error.provider.claudeSafetyBlockedKept":
    "{provider} บล็อกข้อความนี้ตามกฎความปลอดภัย หาก {provider} บล็อกข้อความถัดไปของคุณด้วย ให้เริ่มแชทใหม่",
  "error.provider.codexAudioRefused":
    "โมเดลนี้ฟังเสียงไม่ได้ จึงไม่ยอมรับเสียงในแชทนี้ OpenBot เริ่มเซสชัน Codex ใหม่พร้อมประวัติแชท หากต้องการทำต่อ ให้ส่งคำขออีกครั้งและขอให้เอเจนต์ทำงานโดยไม่ใช้เสียง หากต้องการตรวจสอบเสียง ให้เลือกโมเดลที่ฟังเสียงได้ในเมนูโมเดลของเอเจนต์",
  "error.provider.codexAudioUnreadable":
    "โมเดลอ่านเสียงในแชทนี้ไม่ได้ OpenBot เริ่มเซสชัน Codex ใหม่พร้อมประวัติแชท ลองอีกครั้ง หากคุณส่งไฟล์เสียง ให้ส่งไฟล์อื่น",
  "error.provider.codexAccountSettingsUnreadable":
    "Codex โหลดการตั้งค่าบัญชี ChatGPT ของคุณไม่ได้ เอเจนต์จึงหยุด ลองอีกครั้ง หากหยุดอีก ให้เลือก “เชื่อมต่ออีกครั้ง” สำหรับ ChatGPT ใน การตั้งค่าเซิร์ฟเวอร์ → ผู้ให้บริการ",
  "error.provider.imageTooSmall":
    "โมเดลไม่ยอมรับรูปภาพในแชทนี้เพราะรูปภาพเล็กเกินไป OpenBot เริ่มเซสชัน {provider} ใหม่พร้อมประวัติแชท ลองอีกครั้ง",
  "error.provider.imageTooLarge":
    "โมเดลไม่ยอมรับรูปภาพในแชทนี้เพราะรูปภาพใหญ่เกินไป OpenBot เริ่มเซสชัน {provider} ใหม่พร้อมประวัติแชท ลองอีกครั้ง",
  "error.provider.imageCountLimit":
    "โมเดลไม่ยอมรับแชทนี้เพราะมีรูปภาพมากเกินไป OpenBot เริ่มเซสชัน {provider} ใหม่พร้อมประวัติแชท ลองอีกครั้ง",
  "error.provider.imageCountLimitRepeated":
    "โมเดลไม่ยอมรับแชทนี้อีกครั้ง: มีรูปภาพมากเกินไป งานหนึ่งเปิดรูปภาพมากกว่าที่โมเดลนี้รองรับ เซสชันใหม่จึงไม่ช่วย เลือก “แชทใหม่” แล้วขอให้เอเจนต์เปิดรูปภาพน้อยลงในแต่ละขั้นตอน หรือเลือกโมเดลที่รองรับรูปภาพได้มากกว่า",
  "error.provider.imageUnreadable":
    "โมเดลอ่านรูปภาพในแชทนี้ไม่ได้ OpenBot เริ่มเซสชัน {provider} ใหม่พร้อมประวัติแชท ลองอีกครั้ง หากคุณส่งรูปภาพ ให้ส่งรูปอื่น",
  "error.provider.requestTooLarge":
    "แชทนี้ใหญ่เกินกว่าจะส่งไปยังโมเดล รูปภาพในแชทมักเป็นสาเหตุ OpenBot เริ่มเซสชัน {provider} ใหม่พร้อมประวัติแชท ลองอีกครั้ง",
  "error.provider.opencodeSessionRejected":
    "OpenCode ปฏิเสธคำขอโดยไม่บอกสาเหตุ อาจเกิดขึ้นในแชทยาวหรือหลังเปลี่ยนโมเดล OpenBot เริ่มเซสชัน OpenCode ใหม่พร้อมประวัติแชท ลองอีกครั้ง หากข้อผิดพลาดยังเกิดอยู่ ให้เลือกโมเดลอื่นหรือระดับที่ต่ำลง",
  "error.provider.opencodeInputRefused":
    "โมเดลปฏิเสธเนื้อหาของแชทนี้โดยไม่บอกสาเหตุ ไฟล์ในแชท เช่น PDF หรือรูปภาพ อาจเป็นสาเหตุ OpenBot เริ่มเซสชัน OpenCode ใหม่พร้อมประวัติแชท ส่งข้อความอีกครั้งโดยไม่มีไฟล์ หรือเลือกโมเดลอื่น",
  "error.provider.opencodeCompactionFailed":
    "โมเดลสรุปแชทยาวนี้เพื่อเพิ่มพื้นที่ในหน้าต่างบริบทไม่ได้ OpenBot เริ่มเซสชัน OpenCode ใหม่พร้อมประวัติแชท ลองอีกครั้ง หากข้อผิดพลาดยังเกิดอยู่ ให้เลือกโมเดลที่เก่งกว่า",
  "error.provider.museMcpStartupFault":
    "Muse เริ่มเซิร์ฟเวอร์ MCP ไม่ได้และบล็อก MCP ในเซสชันนี้ OpenBot เริ่มเซสชัน Muse ใหม่พร้อมประวัติแชท ลองอีกครั้ง หากข้อผิดพลาดยังเกิดอยู่ ให้ปิดควบคุมคอมพิวเตอร์หรือเซิร์ฟเวอร์ MCP ที่ล้มเหลวสำหรับเอเจนต์นี้",
  "error.provider.claudeSessionMissing":
    "Claude Code ไม่พบเซสชันที่บันทึกไว้ของแชทนี้ OpenBot เริ่มเซสชัน Claude Code ใหม่พร้อมประวัติแชท ลองอีกครั้ง",
  "error.provider.claudeMcpHistoryRefused":
    "โมเดลอ่านการเรียกใช้เครื่องมือก่อนหน้าในแชทนี้ไม่ได้ OpenBot เริ่มเซสชัน Claude Code ใหม่พร้อมประวัติแชทแล้ว ลองอีกครั้ง หากยังเกิดข้อผิดพลาด ให้เลือกโมเดลอื่น",
  "error.provider.opencodeSessionMissing":
    "OpenCode ไม่พบเซสชันที่บันทึกไว้ของแชทนี้ OpenBot เริ่มเซสชัน OpenCode ใหม่พร้อมประวัติแชท ลองอีกครั้ง",
  "error.provider.sessionTurnLimit":
    "บริการโมเดลอนุญาตจำนวนรอบที่กำหนดในหนึ่งเซสชันเท่านั้น และแชทนี้ถึงขีดจำกัดแล้ว OpenBot เริ่มเซสชัน {provider} ใหม่พร้อมประวัติแชท ลองอีกครั้ง",
  "error.provider.grokSignIn": "รัน `grok login` หรือตั้งค่า XAI_API_KEY เพื่อใช้ Grok",
  "error.provider.acpSignInNoStart": "ผู้ให้บริการไม่เริ่มทำงาน จึงเริ่มลงชื่อเข้าใช้ไม่ได้ ลองอีกครั้ง หรือรีสตาร์ต OpenBot",
  "error.provider.acpSignInTimedOut": "การลงชื่อเข้าใช้หมดเวลา",
  "error.provider.acpSignInStopped": "การลงชื่อเข้าใช้หยุดก่อนเสร็จสมบูรณ์",
  "error.provider.geminiNoBrowserUseCode":
    "คอมพิวเตอร์เครื่องนี้ไม่มีเบราว์เซอร์สำหรับลงชื่อเข้าใช้ Google เลือก “ลงชื่อเข้าใช้ด้วยรหัส” เปิดลิงก์บนอุปกรณ์ใดก็ได้ แล้ววางรหัส",
  "error.provider.geminiOtherDeviceUseCode":
    "Gemini แสดงหน้าลงชื่อเข้าใช้ได้เฉพาะบนคอมพิวเตอร์ที่เรียกใช้ Gemini เท่านั้น เลือก “ลงชื่อเข้าใช้ด้วยรหัส” เปิดลิงก์บนอุปกรณ์ใดก็ได้ แล้ววางรหัส",
  "error.provider.geminiOtherDeviceAccount":
    "Gemini แสดงหน้าลงชื่อเข้าใช้ได้เฉพาะบนคอมพิวเตอร์ที่เรียกใช้ Gemini เท่านั้น เลือก “เพิ่มบัญชีด้วยรหัส” เปิดลิงก์บนอุปกรณ์ใดก็ได้ แล้ววางรหัส",
  "error.provider.geminiBrowserUnavailable":
    "Gemini เปิดหน้าลงชื่อเข้าใช้ไม่ได้ ติดตั้งเบราว์เซอร์และ xdg-utils แล้วเชื่อมต่อจากเซสชันเดสก์ท็อปบนโฮสต์นี้ เซิร์ฟเวอร์ที่ไม่มีเดสก์ท็อปลงชื่อเข้าใช้แบบนี้ให้เสร็จไม่ได้",
  "error.provider.geminiBrowserOpenFailed":
    "Gemini เปิดหน้าลงชื่อเข้าใช้ในเบราว์เซอร์ของคุณไม่ได้ ตรวจสอบเบราว์เซอร์เริ่มต้น แล้วเชื่อมต่ออีกครั้ง",
  "error.provider.acpSignInFailed": "ลงชื่อเข้าใช้ไม่สำเร็จ",
  "error.provider.acpSignInFailedReason": "ลงชื่อเข้าใช้ไม่สำเร็จ: {reason}",
  "error.provider.acpSignInNetwork":
    "การลงชื่อเข้าใช้เชื่อมต่อเซิร์ฟเวอร์ของผู้ให้บริการไม่ได้ ตรวจสอบการเชื่อมต่อเครือข่ายและการตั้งค่า DNS ของคอมพิวเตอร์ที่รัน OpenBot แล้วลองอีกครั้ง",
  "error.provider.acpSignOutFailed": "ออกจากระบบไม่สำเร็จ",
  "error.provider.acpSignOutFailedReason": "ออกจากระบบไม่สำเร็จ: {reason}",
  "error.provider.acpSignInMethodMissing": "ผู้ให้บริการนี้ไม่มีวิธีลงชื่อเข้าใช้นี้บนคอมพิวเตอร์เครื่องนี้ อัปเดตผู้ให้บริการ แล้วลองอีกครั้ง",
  "error.provider.httpsSignInLinkOnly": "เปิดได้เฉพาะลิงก์ลงชื่อเข้าใช้แบบ HTTPS ในเบราว์เซอร์เท่านั้น",
  "error.provider.geminiKeyRefused": "Gemini ปฏิเสธ API key ที่บันทึกไว้ แทนที่หรือนำคีย์ออกในการตั้งค่า แล้วเชื่อมต่ออีกครั้ง",
  "error.provider.geminiKeyRateLimited":
    "Gemini ปฏิเสธคำขอเพราะ Gemini API key ที่บันทึกไว้ถึงขีดจำกัดอัตราหรือโควตาแล้ว ระบบใช้คีย์นี้แทนแพ็กเกจ Google ของคุณ รอสักครู่หรือเลือกโมเดลอื่น แล้วลองอีกครั้ง หากต้องการใช้แพ็กเกจ Google ให้นำคีย์ออกในการตั้งค่า\n{detail}",
  "error.provider.geminiKeyQuotaZero":
    "Gemini API key ที่บันทึกไว้ไม่มีโควตาสำหรับโมเดลนี้ ระบบใช้คีย์นี้แทนแพ็กเกจ Google ของคุณ เลือกโมเดลอื่น หรือนำคีย์ออกในการตั้งค่าเพื่อใช้แพ็กเกจ Google\n{detail}",
  "error.provider.geminiAccountSettingsUnreadable":
    "Gemini เปิดไฟล์การตั้งค่าของบัญชีนี้ไม่ได้ จึงลงชื่อเข้าใช้ไม่ได้ นำบัญชีนี้ออกแล้วเพิ่มอีกครั้ง",
  "error.provider.geminiSettingsUnreadable":
    "Gemini เปิดไฟล์การตั้งค่าบนคอมพิวเตอร์เครื่องนี้ไม่ได้ จึงลงชื่อเข้าใช้ไม่ได้ ปิดแอปอื่นที่ใช้ Gemini แล้วปิดและเปิด OpenBot อีกครั้ง",
  "error.provider.geminiVerificationRequired":
    "Google ต้องยืนยันบัญชีของคุณก่อน Gemini จะตอบได้ ยืนยันบัญชี Google ในเบราว์เซอร์ แล้วส่งข้อความอีกครั้ง",
  "error.provider.keyProviderRefused": "{provider} ปฏิเสธ API key ที่บันทึกไว้ แทนที่หรือนำคีย์ออกในการตั้งค่า แล้วลองอีกครั้ง",
  "error.provider.keyProviderNoBalance": "บัญชี {provider} ของ API key ที่บันทึกไว้ไม่มียอดเงินคงเหลือ เพิ่มเครดิตในบัญชี แล้วลองอีกครั้ง",
  "error.provider.keyProviderLowCredit":
    "บัญชี {provider} ของ API key ที่บันทึกไว้มีเครดิตไม่พอสำหรับคำตอบจากโมเดลนี้ เพิ่มเครดิตในบัญชี หรือเลือกโมเดลอื่น แล้วลองอีกครั้ง",
  "error.provider.modelServiceRefused": "บริการโมเดลปฏิเสธคำขอ เลือกโมเดลอื่น หรือตรวจสอบสิทธิ์การเข้าถึงโมเดลนี้ที่บริการ",
  "error.provider.modelServiceRefusedReason":
    "บริการโมเดลปฏิเสธคำขอ: {reason} เลือกโมเดลอื่น หรือตรวจสอบสิทธิ์การเข้าถึงโมเดลนี้ที่บริการ",
  "error.provider.messageTooLarge": "OpenBot หยุด {provider} เพราะส่งข้อความที่ใหญ่กว่า {limit} MB",
  "error.provider.customAgentIdInvalid":
    "ID เอเจนต์ต้องประกอบด้วยตัวอักษรพิมพ์เล็ก ตัวเลข หรือ `-` และต้องไม่ซ้ำกับ ID ของผู้ให้บริการในตัว",
  "error.provider.customAgentEnvInvalid":
    "ชื่อตัวแปรต้องประกอบด้วยตัวอักษร ตัวเลข หรือ `_` และห้ามขึ้นต้นด้วยตัวเลข ใช้แต่ละชื่อครั้งเดียว ไม่เกิน 16 ชื่อ",
  "error.provider.customAgentUsagePromptInvalid": "คำสั่งการใช้งานต้องเป็นบรรทัดเดียวและยาวไม่เกิน 256 อักขระ",
  "error.provider.customAgentCommandInvalid": "คำสั่งต้องเป็นพาธแบบเต็ม พาธที่ขึ้นต้นด้วย ~/ หรือชื่อคำสั่งที่ไม่มีช่องว่าง",
  "error.provider.customAgentArgsInvalid": "อาร์กิวเมนต์ต้องไม่มีการขึ้นบรรทัดใหม่ ใช้อาร์กิวเมนต์ได้ไม่เกิน 32 รายการ",
  "error.provider.customAgentWindowsScript":
    "คำสั่ง .cmd หรือ .bat ใช้ได้เฉพาะตัวอักษร ตัวเลข และ - _ . , : = @ + / \\ ในอาร์กิวเมนต์",
  "error.provider.customAgentNotFound": "OpenBot ไม่พบ {command} ป้อนพาธแบบเต็มของคำสั่ง",
  "error.provider.customAgentCheckTimedOut": "เอเจนต์ไม่ตอบภายใน 20 วินาที",
  "error.provider.customAgentCheckStopped": "เอเจนต์หยุดก่อนที่จะตอบ",
  "error.provider.customAgentProtocolVersion": "เอเจนต์ใช้ ACP เวอร์ชัน {version} OpenBot ใช้เวอร์ชัน 1",
  "error.provider.customAgentCheckFailed": "เอเจนต์ไม่ได้ตอบในฐานะเอเจนต์ ACP",
  "error.provider.customAgentRemoveBusy": "รอให้รอบที่ทำงานอยู่และคิวเสร็จก่อนนำเอเจนต์แบบกำหนดเองนี้ออก",
  "error.provider.customAgentNone": "ยังไม่ได้บันทึกเอเจนต์แบบกำหนดเอง",
  "error.provider.customAgentsUnavailable": "เซิร์ฟเวอร์นี้เปลี่ยนเอเจนต์แบบกำหนดเองไม่ได้ อัปเดต OpenBot บนเซิร์ฟเวอร์นั้น",
  "error.provider.customAgentMissing": "ตอนนี้ไม่มีเอเจนต์แบบกำหนดเองนี้ที่บันทึกไว้ เลือกโมเดลอื่น",
  "error.provider.customAgentSignIn": "ลงชื่อเข้าใช้ด้วยคำสั่งของเอเจนต์เอง แล้วลองอีกครั้ง",
  "error.provider.customAgentsReadOnly":
    "เอเจนต์แบบกำหนดเองที่บันทึกไว้ถูกเขียนโดย OpenBot เวอร์ชันที่ใหม่กว่า หรืออ่านไฟล์ไม่ได้ อัปเดต OpenBot เพื่อเปลี่ยนแปลง",
  "error.provider.customAgentNoSecureStorage":
    "คอมพิวเตอร์เครื่องนี้ไม่มีที่เก็บข้อมูลที่ปลอดภัย จึงบันทึกค่าตัวแปรสภาพแวดล้อมไม่ได้ นำค่าออกแล้วลองอีกครั้ง",
  "error.provider.customAgentNotSaved": "ยังไม่ได้บันทึกเอเจนต์แบบกำหนดเองนี้ รีเฟรชรายการแล้วลองอีกครั้ง",
  "error.provider.customAgentWorkspaceOnly": "{reason} โหมด “เฉพาะเวิร์กสเปซ” บล็อกสิ่งนี้ ลองใช้ “เข้าถึงเต็มรูปแบบ”",
  "error.provider.customAgentModelsNotListed": "{agent} ไม่ได้แสดงรายการโมเดล {reason}",
  "error.provider.customAgentTooMany": "คุณบันทึกเอเจนต์แบบกำหนดเองได้สูงสุด {count} รายการ",
  "error.provider.customAgentEnvValueMissing": "ป้อนค่าสำหรับ {name}",
  "error.provider.off": "{provider} ปิดอยู่ใน OpenBot เปิดในการตั้งค่าผู้ให้บริการก่อน",
  "error.provider.inUse": "มีเอเจนต์ที่ใช้ {provider} อยู่ เปลี่ยนโมเดลของเอเจนต์ก่อนปิดผู้ให้บริการนี้",
  "error.provider.useBusy": "รอให้การตรวจสอบผู้ให้บริการหรือการลงชื่อเข้าใช้เสร็จ แล้วลองอีกครั้ง",
  "error.provider.useSettingsReadOnly": "อ่านการตั้งค่าผู้ให้บริการที่บันทึกไว้ไม่ได้ อัปเดต OpenBot ก่อนเปลี่ยนแปลง",
  "error.provider.useChangeFailed": "OpenBot ไม่สามารถเปลี่ยนการตั้งค่าผู้ให้บริการได้",
  "error.provider.accountsUnsupported": "{provider} มีได้เพียงบัญชีเดียว",
  "error.provider.accountPoolUnsupported": "{provider} แชร์เอเจนต์ข้ามบัญชีไม่ได้ เลือกบัญชีของแต่ละเอเจนต์",
  "error.provider.accountNeedsConnection": "เชื่อมต่อ {provider} ก่อนเพิ่มบัญชีอื่น",
  "error.provider.usageResetUnsupported": "{provider} รีเซ็ตขีดจำกัดการใช้งานไม่ได้",
  "error.provider.signOutUnsupported": "OpenBot ยกเลิกการเชื่อมต่อการลงชื่อเข้าใช้ {provider} ไม่ได้",
  "error.provider.usageResetNotConnected": "ลงชื่อเข้าใช้บัญชี {provider} นี้อีกครั้งก่อนรีเซ็ตการใช้งาน",
  "error.provider.accountLimit": "{provider} มีบัญชีได้สูงสุด {limit} บัญชี",
  "error.provider.accountNotFound": "บัญชี {provider} นี้ไม่อยู่บนคอมพิวเตอร์เครื่องนี้ รีเฟรชแล้วลองอีกครั้ง",
  "error.provider.accountAlreadyAdded": "เชื่อมต่อบัญชี {provider} นี้แล้ว",
  "error.provider.accountAlreadyAddedFromBrowser":
    "Google ลงชื่อเข้าใช้ด้วยบัญชี {provider} ที่เชื่อมต่ออยู่แล้ว Google ใช้บัญชีที่ลงชื่อเข้าใช้ในเว็บเบราว์เซอร์ หากต้องการเพิ่มบัญชีอื่น ให้เลือก เพิ่มบัญชีด้วยรหัส แล้วเลือกบัญชีในหน้า Google",
  "error.provider.accountDefault": "นำบัญชี {provider} บัญชีแรกออกไม่ได้",
  "error.provider.accountUsesKey":
    "บัญชี {provider} นี้ใช้ API key ที่บันทึกไว้และไม่มีการลงชื่อเข้าใช้ เปลี่ยนคีย์ใน การตั้งค่าเซิร์ฟเวอร์ → ผู้ให้บริการ",
  "error.provider.accountNeedsKey": "บัญชี {provider} ที่ต่อจากบัญชีแรกใช้ API key อัปเดต OpenBot บนอุปกรณ์นี้ แล้วลองอีกครั้ง",
  "error.provider.accountKeyRefused": "{provider} ไม่ยอมรับ API key นี้ ตรวจสอบคีย์ แล้วลองอีกครั้ง",
  "error.provider.accountKeyUnreachable":
    "OpenBot ไม่สามารถเชื่อมต่อ {provider} เพื่อตรวจสอบ API key ได้ ตรวจสอบการเชื่อมต่ออินเทอร์เน็ต แล้วลองอีกครั้ง",
  "error.provider.accountKeySignedOut": "{provider} ไม่ยอมรับ API key ของบัญชีนี้แล้ว ใส่คีย์ใหม่ให้บัญชี",
  "error.provider.accountInUse": "มีเอเจนต์ในบัญชีนี้กำลังทำงาน ลองอีกครั้งเมื่อเอเจนต์หยุด",
  "error.provider.accountsReadOnly": "อ่านบัญชีผู้ให้บริการที่บันทึกไว้ไม่ได้ อัปเดต OpenBot ก่อนเปลี่ยนแปลง",
  "error.provider.accountSignedOut": "บัญชี {provider} นี้ออกจากระบบแล้ว ลงชื่อเข้าใช้อีกครั้ง",
  "error.provider.sessionSettingUnavailable": "การตั้งค่านี้ไม่มีในเซสชันผู้ให้บริการปัจจุบัน",
  "error.provider.sessionSettingInvalid": "ค่านี้ใช้กับการตั้งค่านี้ไม่ได้",
  "error.provider.sessionSettingsBusy": "รอให้รอบปัจจุบันเสร็จก่อนเปลี่ยนการตั้งค่าเซสชัน",
  "error.provider.sessionSettingsTimedOut": "เซสชันของเอเจนต์ไม่ตอบภายในเวลาที่กำหนด ลองอีกครั้ง",
  "error.provider.piOutdated": "Pi {version} เก่าเกินไป ติดตั้ง Pi 1.1.0 ขึ้นไปเพื่อรองรับ RPC และ MCP แบบเนทีฟ",
  "error.provider.nativeMissing": "ยังไม่ได้ติดตั้ง {provider} CLI ดาวน์โหลดในการตั้งค่า",
  "error.provider.nativeNotStarted":
    "OpenBot พบ {provider} ที่คุณติดตั้งไว้ แต่เริ่มทำงานไม่ได้ อัปเดตหรือติดตั้ง {provider} ใหม่ แล้วลองอีกครั้ง",
  "error.provider.nativeManagedNotStarted":
    "{provider} เริ่มทำงานไม่ได้บนคอมพิวเตอร์ที่รันเซิร์ฟเวอร์นี้ รีสตาร์ต OpenBot บนคอมพิวเตอร์เครื่องนั้น หากยังเริ่มไม่ได้ ให้เลือก ช่วยเหลือ > รายงานปัญหา",
  "error.provider.nativeVersionUnreadable": "อ่านเวอร์ชันของ {provider} CLI ไม่ได้",
  "error.provider.piSessionBusy": "รอให้รอบ Pi ปัจจุบันเสร็จ",
  "error.provider.acpSessionBusy": "{provider} ยังจบรอบที่หยุดไปไม่เสร็จ ลองอีกครั้งในอีกสักครู่",
  "error.provider.acpSettingsConflict": "{provider} เปลี่ยนแชทนี้ขณะที่ OpenBot ใช้การตั้งค่า ลองอีกครั้ง",
  "error.provider.acpSessionStale": "{provider} โหลดแชทนี้เวอร์ชันล่าสุดไม่ได้ ส่งข้อความอีกครั้ง",
  "error.provider.acpModelNotOffered": "ตอนนี้ {provider} ไม่มี {model} ให้ใช้ เลือกโมเดลอื่นให้เอเจนต์นี้ แล้วลองอีกครั้ง",
  "error.provider.piStopped": "Pi ไม่ได้ทำงานอยู่ เชื่อมต่อ Pi แล้วลองอีกครั้ง",
  "error.provider.piStartTimeout": "{provider} ใช้เวลาเริ่มทำงานนานเกินไป รีสตาร์ต {provider} เพื่อลองอีกครั้ง",
  "error.provider.piSessionMissing": "ไม่มีไฟล์เซสชัน Pi บนคอมพิวเตอร์เครื่องนี้",
  "error.provider.piResumeCancelled": "Pi ยกเลิกการกลับมาทำเซสชันต่อ ลองอีกครั้ง",
  "error.provider.piSessionIdentity": "Pi ส่งเซสชันอื่นกลับมา ไม่ได้แทนที่เซสชันที่บันทึกไว้",
  "error.provider.piExtensionFailed": "Pi หยุดเพราะโหลดส่วนขยายไม่ได้ นำออกหรืออัปเดตส่วนขยายนี้ แล้วลองอีกครั้ง {detail}",
  "error.provider.piThreadStopped": "Pi หยุดโดยไม่คาดคิดก่อนทำรอบนี้เสร็จ ส่งข้อความเพื่อดำเนินการต่อ",
  "error.provider.piModelInvalid": "เลือกโมเดล Pi ที่ระบุผู้ให้บริการ",
  "error.provider.piToolInvalid": "เครื่องมือส่งผลลัพธ์ที่ไม่ถูกต้องกลับมา",
  "error.provider.piSignIn": "ใช้ /login ใน Pi บนคอมพิวเตอร์โฮสต์ ปิด Pi เมื่อลงชื่อเข้าใช้เสร็จ",
  "error.provider.museBusy": "เซสชัน Muse ไม่ว่าง",
  "error.provider.museStopped": "ไคลเอนต์ Muse ไม่ได้ทำงานอยู่",
  "error.provider.museUnexpectedProvider": "Muse ส่งผู้ให้บริการโมเดลที่ไม่คาดคิดกลับมา",
  "error.provider.museNoActiveTurn": "Muse ไม่มีรอบที่ทำงานอยู่ให้ปรับทิศทาง",
  "error.provider.museInvalidProtocol": "Muse ส่งการตอบกลับโปรโตคอลที่ไม่ถูกต้องกลับมา",
  "error.provider.museNotStarted": "Muse เริ่มทำงานไม่ได้",
  "error.provider.museNativeWindows": "Muse ต้องใช้ไฟล์ปฏิบัติการแบบเนทีฟบน Windows",
  "error.provider.museStartTimeout": "การเริ่มต้น Muse หมดเวลา",
  "error.provider.museStartStopped": "Muse หยุดระหว่างการเริ่มต้น",
  "error.provider.museProtocolVersion": "ไม่รองรับโปรโตคอล Muse เวอร์ชันนี้",
  "error.provider.museHistoryRequired": "Muse ต้องเก็บประวัติเซสชันไว้",
  "error.provider.museRequestUnsupported": "ไม่รองรับคำขอจากเซิร์ฟเวอร์ Muse นี้",
  "error.provider.museConnectionFailed": "เชื่อมต่อ Muse ไม่สำเร็จ กลับไปทำบทสนทนาต่อเพื่อกู้คืนประวัติที่บันทึกไว้",
  "error.provider.museChatStopped": "Muse หยุดทำงานระหว่างตอบกลับนี้ ส่งข้อความของคุณอีกครั้ง",
  "error.provider.museUnknownSession": "ไม่รู้จักเซสชัน Muse",
  "error.provider.museInvalidToolResult": "ผลลัพธ์เครื่องมือ OpenBot ไม่ถูกต้อง",
  "error.provider.museMcpRequired": "Muse ต้องรองรับเซิร์ฟเวอร์ MCP ของเซสชัน",
  "error.provider.museSessionMismatch": "Muse ส่งเซสชันอื่นกลับมา",
  "error.provider.museCompactRejected": "Muse ไม่ยอมรับการบีบอัดบริบท",
  "error.provider.museTurnMismatch": "Muse ส่งรอบอื่นกลับมา",
  "error.provider.museHistoryMismatch": "ประวัติ Muse ปนกันข้ามเซสชัน",
  "error.provider.museRecoveryFailed": "Muse กู้คืนเหตุการณ์ที่หายไปไม่ได้",
  "error.provider.museHistoryStalled": "ตัวชี้ประวัติ Muse ไม่เลื่อนต่อ",
  "error.provider.museApprovalUnavailable": "Muse ไม่มีตัวเลือกการอนุมัตินี้",
  "error.provider.museHistoryOwner": "ประวัติ Muse เป็นของเซสชันอื่น",
  "error.provider.museHistoryMissing": "Muse ไม่ได้ส่งประวัติเซสชันกลับมา",
  "error.provider.museEmptyInput": "Muse ต้องมีข้อความหรือรูปภาพ",
  "error.provider.museMethodUnsupported": "Muse ไม่รองรับ {method}",
  "error.provider.museTurnFailed": "รอบของ Muse ไม่สำเร็จ",
  "error.provider.museModelUnavailable":
    "Muse ใช้โมเดลนี้ไม่ได้ Muse อาจไม่พร้อมใช้งานในประเทศที่เอเจนต์นี้ทำงาน หรือบัญชีนี้ไม่มีสิทธิ์เข้าถึงโมเดล เลือกโมเดลอื่น แล้วลองอีกครั้ง\n{detail}",
  "error.provider.museSavedKeyFailed":
    "Muse ทำคำขอนี้ไม่สำเร็จ Muse ใช้ Meta API key ที่บันทึกไว้ ไม่ใช่การลงชื่อเข้าใช้ของคุณ แทนที่คีย์ หรือนำคีย์ออกในการตั้งค่าเพื่อใช้การลงชื่อเข้าใช้\n{detail}",
  "error.provider.museProfileUnsupported":
    "Muse สร้างโปรไฟล์ไม่ได้หากไม่มีสิทธิ์เข้าถึงเครื่องมือภายนอก ใช้ผู้ให้บริการอื่นสร้างโปรไฟล์ แล้วเลือก Muse ให้เอเจนต์",
  "error.provider.museAuthUnverified": "ยังไม่ได้ยืนยันตัวตน Muse เชื่อมต่อบนคอมพิวเตอร์โฮสต์ หรือตั้งค่า Meta API key",
  "error.provider.museSignIn": "ลงชื่อเข้าใช้ Muse บนคอมพิวเตอร์โฮสต์เพื่อดำเนินการต่อ",
  "error.provider.inceptionSignIn": "เพิ่ม Inception API key เพื่อดำเนินการต่อ",
  "error.provider.deepseekSignIn": "เพิ่ม DeepSeek API key เพื่อดำเนินการต่อ",
  "error.provider.openrouterKeyLimit":
    "คำขอนี้เกินวงเงินใช้จ่ายของคีย์ API ของ OpenRouter ที่บันทึกไว้ ตรวจสอบวงเงินในหน้า Keys ของ OpenRouter",
  "error.provider.openrouterInFlightBudget": "คำขอที่กำลังดำเนินการใช้วงเงินชั่วคราวของ OpenRouter ครบแล้ว รอสักครู่แล้วลองอีกครั้ง",
  "error.provider.openrouterCreditLimit":
    "OpenRouter ปฏิเสธคำขอนี้ ใน OpenRouter ให้ตรวจสอบวงเงินของคีย์ API ในส่วน Keys และยอดคงเหลือในส่วน Credits หรือลองใช้โมเดลที่ราคาถูกกว่า",
  "error.provider.openrouterSignIn": "เพิ่ม OpenRouter API key เพื่อดำเนินการต่อ",
  "error.provider.terminalLoginFailed":
    "เปิดเทอร์มินัลลงชื่อเข้าใช้ไม่ได้ เปิด CLI ของผู้ให้บริการบนโฮสต์นี้แล้วลงชื่อเข้าใช้ที่นั่น จากนั้นรีเฟรชผู้ให้บริการ",
  "error.provider.nativeArchiveInvalid": "ไฟล์ดาวน์โหลดของผู้ให้บริการไม่มีการติดตั้งที่ถูกต้อง",
  "error.provider.nativeChecksum": "การติดตั้งผู้ให้บริการไม่ผ่านการตรวจสอบความสมบูรณ์",
  "error.provider.registryUnavailable": "รีจิสทรี ACP ไม่พร้อมใช้งาน ลองอีกครั้ง",
  "error.provider.registryInvalid": "รีจิสทรี ACP ส่งข้อมูลที่ไม่ถูกต้องกลับมา",
  "error.provider.registryMissing": "เอเจนต์นี้ไม่อยู่ในรีจิสทรี ACP",
  "error.provider.registryBusy": "กำลังติดตั้งเอเจนต์นี้อยู่แล้ว",
  "error.provider.registryCancelled": "ยกเลิกการติดตั้งเอเจนต์แล้ว",
  "error.provider.registryPrerequisite": "ติดตั้ง {tool} บนโฮสต์ก่อนติดตั้งเอเจนต์นี้",
  "error.provider.registryBindingChanged": "เอเจนต์แบบกำหนดเองเปลี่ยนไประหว่างการติดตั้ง ลองอีกครั้ง",
  "error.provider.registryInstallFailed": "ติดตั้งเอเจนต์ไม่สำเร็จ การติดตั้งก่อนหน้ายังคงเดิม",
  "error.provider.hermesInstallFailed": "ติดตั้ง Hermes Agent ไม่สำเร็จ ลองอีกครั้ง หรือใช้คู่มือการติดตั้ง",
  "error.provider.hermesNeedsGitCurl": "Hermes Agent ต้องใช้ git และ curl ติดตั้งแล้วลองอีกครั้ง",
  "error.provider.registryRemoveBusy": "รอให้การติดตั้งเอเจนต์และงาน ACP ที่ทำงานอยู่เสร็จก่อนนำออก",
} as const satisfies PartialTranslation<typeof source>;

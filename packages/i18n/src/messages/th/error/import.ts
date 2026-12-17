import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/import";

export const messages = {
  "error.import.manifestNotJson": "{manifest} ไม่ใช่ JSON ที่ถูกต้อง",
  "error.import.notAgentExport": "{manifest} ไม่ใช่ไฟล์ส่งออกเอเจนต์ของ OpenBot",
  "error.import.newerExportSkill": "ไฟล์ส่งออกนี้สร้างโดยสกิลส่งออกเวอร์ชันใหม่กว่า อัปเดต OpenBot แล้วลองอีกครั้ง",
  "error.import.noAgents": "ไฟล์ส่งออกไม่มีเอเจนต์",
  "error.import.tooManyAgents": "ไฟล์ส่งออกมีเอเจนต์เกิน {limit} รายการ",
  "error.import.tooManyChannels": "ไฟล์ส่งออกมีช่องเกิน {limit} รายการ",
  "error.import.channelSkipped": "{name}: ข้ามช่องนี้เนื่องจากไม่มีเอเจนต์ของช่องอยู่ในไฟล์ส่งออก",
  "error.import.membersLeftOut": "{name}: ไม่รวมสมาชิกที่ไม่ใช่เอเจนต์ในไฟล์ส่งออกนี้",
  "error.import.leadNotMember": "{name}: หัวหน้าไม่ใช่สมาชิก ช่องนี้จึงไม่มีหัวหน้า",
  "error.import.routineLimit": "{name}: นำเข้าเฉพาะงานประจำ {limit} รายการแรกเท่านั้น",
  "error.import.routineInvalid": "{name}: ข้ามงานประจำ “{routine}” เนื่องจากชื่อ ข้อความ หรือกำหนดเวลาไม่ถูกต้อง",
  "error.import.memoriesSkipped": "{name}: ข้ามความจำ {skipped} รายการ เนื่องจากว่างเปล่าหรือยาวเกิน {limit} อักขระ",
  "error.import.memoryLimit": "{name}: นำเข้าเฉพาะความจำ {limit} รายการแรกเท่านั้น",
  "error.import.manifestMissing": "ไฟล์ส่งออกต้องมี {manifest}",
  "error.import.skillFolderMissing": "{name}: โฟลเดอร์สกิล {skill} ไม่มี SKILL.md",
  "error.import.avatarSkipped": "{name}: ข้ามรูปโปรไฟล์ เนื่องจากไม่ใช่ PNG, JPEG หรือ WebP ที่เล็กกว่า 512 KB",
  "error.import.exportClosed": "ไฟล์ส่งออกไม่ได้เปิดอยู่แล้ว เลือกอีกครั้ง",
  "error.import.agentNotInExport": "รายการที่เลือกระบุเอเจนต์ที่ไม่มีในไฟล์ส่งออก",
  "error.import.channelNotInExport": "รายการที่เลือกระบุช่องที่ไม่มีในไฟล์ส่งออก",
  "error.import.serverAgentLimit": "เซิร์ฟเวอร์มีเอเจนต์ได้ไม่เกิน {limit} รายการ",
  "error.import.exportChanged": "ไฟล์ส่งออกเปลี่ยนไปหลังจากตรวจสอบแล้ว เลือกอีกครั้ง",
  "error.import.noMembersImported": "ไม่มีเอเจนต์ของช่องนี้ที่นำเข้าได้",
  "error.import.leadNotImported": "{name}: ไม่ได้นำเข้าหัวหน้า จึงไม่มีหัวหน้า",
  "error.import.routineSkipped": "{name}: ข้ามงานประจำ “{routine}” {reason}",
  "error.import.fileRenamed": "{name}: มี {file} อยู่แล้ว จึงบันทึกสำเนานี้เป็น {saved}",
  "error.import.fileSkipped": "{name}: ข้ามไฟล์ {file} {reason}",
  "error.import.chooseZip": "เลือกไฟล์ .zip",
  "error.import.unsafeFile": "ไฟล์ส่งออกมีไฟล์ที่ไม่ปลอดภัย: {name}",
  "error.import.tooManyFiles": "ไฟล์ส่งออกต้องมีไม่เกิน {limit} ไฟล์",
  "error.import.diskSpace": "{name}: ไฟล์ต้องใช้พื้นที่ดิสก์ว่าง {size} GB แต่มีว่าง {free} GB เพิ่มพื้นที่ว่าง แล้วนำเข้าเอเจนต์อีกครั้ง",
  "error.import.remoteExpandedTooLarge": "ไฟล์ส่งออกเมื่อแตกไฟล์ต้องมีขนาดไม่ถึง 500 MB และไม่เกิน {limit} ไฟล์",
  "error.import.zipInvalid": "ไฟล์ที่เลือกไม่ใช่ .zip ที่ถูกต้อง หาก Grok Bot ยังบันทึกไฟล์อยู่ ให้รอแล้วเลือกอีกครั้ง",
  "error.import.entryDamaged": "ไฟล์ในไฟล์ส่งออกเสียหาย",
  "error.import.foldersSkipped": "ไม่รวมไฟล์ {number} ไฟล์ในโฟลเดอร์ .git และ node_modules เครื่องมือสามารถสร้างไฟล์เหล่านี้ใหม่ได้",
  "error.import.empty": "ไฟล์ส่งออกว่างเปล่า",
  "error.import.remoteZipTooLarge": "หากต้องการนำเข้าไปยังเซิร์ฟเวอร์ที่เข้าร่วม ไฟล์ส่งออกต้องเป็น .zip ที่เล็กกว่า 100 MB",
  "error.import.hostBusy": "เซิร์ฟเวอร์กำลังอ่านไฟล์ส่งออกอื่น ลองอีกครั้งในอีกไม่กี่นาที",
  "error.import.uploadDiskSpace":
    "ไฟล์ส่งออกต้องใช้พื้นที่ดิสก์ว่างบนเซิร์ฟเวอร์ {size} GB แต่มีว่าง {free} GB เพิ่มพื้นที่ว่างบนเซิร์ฟเวอร์ แล้วเลือกไฟล์ส่งออกอีกครั้ง",
  "error.import.remoteZipTooLargeOldHost":
    "เซิร์ฟเวอร์นี้รับไฟล์ส่งออกได้ไม่เกิน 100 MB อัปเดต OpenBot บนเซิร์ฟเวอร์เพื่อนำเข้าไฟล์ที่ใหญ่กว่า",
  "error.import.skillKept": "{name}: เซิร์ฟเวอร์มีสกิล “{skill}” อยู่แล้ว เอเจนต์จึงใช้สกิลนั้น ขอให้ผู้ดูแลอัปเดตสกิล",
  "error.import.skillRenamed": "{name}: ชื่อของสกิล “{skill}” คล้ายกับชื่อสกิลอื่นมากเกินไป จึงบันทึกเป็น “{renamed}”",
  "error.import.hermesNoProfiles": "โฟลเดอร์นี้ไม่มีโปรไฟล์ Hermes เลือกโฟลเดอร์ Hermes ที่มี config.yaml หรือ SOUL.md",
  "error.import.hermesClosed": "โปรไฟล์ Hermes ไม่ได้เปิดอยู่แล้ว อ่านอีกครั้ง",
  "error.import.hermesProfileMissing": "รายการที่เลือกระบุโปรไฟล์ Hermes ที่ยังไม่ได้อ่าน",
  "error.import.hermesSoulLong":
    "{name}: SOUL.md ยาวเกิน {limit} อักขระ คำสั่งจึงเก็บเฉพาะส่วนต้น ไฟล์ฉบับเต็มอยู่ที่ imported/hermes/SOUL.md",
  "error.import.hermesSkillSkipped": "{name}: ข้ามสกิล “{skill}” {reason}",
  "error.import.hermesSkillCodeAdded": "สกิลนี้มีโค้ดที่ไม่มีอยู่ตอนอ่านโปรไฟล์ อ่านอีกครั้งเพื่ออนุญาต",
  "error.import.hermesLinkNotSaved":
    "{name}: OpenBot บันทึกไม่ได้ว่าเอเจนต์ใดมาจากโปรไฟล์นี้ การนำเข้าครั้งถัดไปจึงจะเพิ่มเป็นเอเจนต์ใหม่",
  "error.import.transferRemoteTooLarge":
    "ไฟล์ย้ายข้อมูลสำหรับเซิร์ฟเวอร์ที่เข้าร่วมต้องเล็กกว่า 100 MB ปิดไฟล์เวิร์กสเปซ หรือส่งออกเอเจนต์ให้น้อยลง",
  "error.import.transferNotFile": "ไฟล์นี้ไม่ใช่ไฟล์ย้ายข้อมูลของ OpenBot",
  "error.import.transferNewer": "ไฟล์นี้สร้างโดย OpenBot เวอร์ชันใหม่กว่า อัปเดต OpenBot แล้วลองอีกครั้ง",
  "error.import.transferEmpty": "ไฟล์นี้ไม่มีเอเจนต์และไม่มีการตั้งค่า",
  "error.import.transferTooLarge": "ไฟล์ย้ายข้อมูลต้องเล็กกว่า 2 GB และมีไม่ถึง 50,000 ไฟล์ ปิดไฟล์เวิร์กสเปซ หรือส่งออกเอเจนต์ให้น้อยลง",
  "error.import.transferOverLimit":
    "ไฟล์ย้ายข้อมูลต้องเล็กกว่า 64 GB และมีไม่ถึง 500,000 ไฟล์ ปิดไฟล์เวิร์กสเปซ หรือส่งออกเอเจนต์ให้น้อยลง",
  "error.import.transferHostUpdate":
    "เซิร์ฟเวอร์นี้รับไฟล์ย้ายข้อมูลที่เล็กกว่า 2 GB และมีไม่ถึง 50,000 ไฟล์ อัปเดตเซิร์ฟเวอร์เพื่อส่งไฟล์ที่ใหญ่กว่านี้",
  "error.import.transferAgentInvalid": "เอเจนต์ที่ {number} ในไฟล์ไม่ถูกต้อง จึงถูกข้าม",
  "error.import.transferSettingsInvalid": "การตั้งค่าแอปในไฟล์ไม่ถูกต้อง จึงไม่ได้นำเข้า",
  "error.import.transferModelMissing":
    "{name}: โมเดล “{model}” ยังไม่มีให้ใช้ที่นี่ เอเจนต์จึงใช้โมเดลเริ่มต้น เลือกโมเดลอีกครั้งเมื่อผู้ให้บริการพร้อม",
  "error.import.transferAgentSettingSkipped": "{name}: การตั้งค่าหนึ่งของเอเจนต์ไม่ถูกนำไปใช้ {reason}",
  "error.import.transferChannelInstructionsCut":
    "{name}: ไฟล์มีเฉพาะ {limit} อักขระแรกของคำสั่งช่อง เนื่องจากช่องใหม่มีได้ {limit} อักขระ",
  "error.import.transferSettingSkipped": "ไม่ได้นำเข้า {name} {reason}",
  "error.import.transferRunsSkipped": "{name}: ไม่ได้นำเข้าประวัติการทำงานของงานประจำ “{routine}”",
  "error.import.transferSharedSkillsSkipped": "อ่านสกิลที่แชร์ไม่สำเร็จ จึงไม่มีอยู่ในไฟล์",
  "error.import.transferSharedSkillsNotAdded": "เพิ่มสกิลที่แชร์ในไฟล์ลงในเซิร์ฟเวอร์นี้ไม่สำเร็จ",
  "error.import.transferMemberPreferencesSkipped": {
    other: "บันทึกตัวเลือกของสมาชิก {count} คนไม่สำเร็จ",
  },
  "error.import.transferSharedSkillExists": "เซิร์ฟเวอร์นี้มีสกิลที่แชร์ชื่อนี้ซึ่งมีไฟล์ต่างกันอยู่แล้ว",
  "error.import.transferServerPreferencesSkipped": {
    other: "การตั้งค่าเซิร์ฟเวอร์ {count} รายการในไฟล์ใช้ไม่ได้ที่นี่ จึงไม่ได้นำเข้า",
  },
  "error.import.transferRoutineFlowSkipped": "การนำเข้าข้ามโฟลว์ของงานประจำหนึ่งรายการ {reason}",
  "error.import.transferCustomAgentCommand":
    "{name}: ไม่นำเข้าเอเจนต์แบบกำหนดเอง เนื่องจากเอเจนต์เหล่านี้เรียกใช้คำสั่ง ตรวจสอบคำสั่ง “{command}” แล้วเพิ่มเอเจนต์อีกครั้งในการตั้งค่า",
  "error.import.transferSkillLimit":
    "{name}: ไฟล์มีเฉพาะ {limit} สกิลแรกจากทั้งหมด {total} สกิล เนื่องจากเอเจนต์มีสกิลได้ {limit} รายการ",
  "error.import.transferFilesGone": "ไฟล์ {number} ไฟล์ถูกลบระหว่างการส่งออก จึงไม่มีอยู่ในไฟล์",
  "error.import.transferFileBusy": "โปรแกรมอื่นกำลังใช้ “{item}” การส่งออกจึงอ่านไม่ได้ ปิดโปรแกรมนั้นแล้วลองอีกครั้ง",
  "error.import.transferFileNoAccess": "OpenBot ไม่มีสิทธิ์อ่าน “{item}” เปลี่ยนสิทธิ์แล้วลองอีกครั้ง",
  "error.import.transferFilePathLong":
    "พาธของ “{item}” ยาวเกินไป การส่งออกจึงอ่านไม่ได้ ย้ายหรือเปลี่ยนชื่อเพื่อให้พาธสั้นลง แล้วลองอีกครั้ง",
  "error.import.transferFileUnreadable": "การส่งออกอ่าน “{item}” ไม่ได้ ปิดโปรแกรมที่ใช้อยู่ หรือย้ายออกจากโฟลเดอร์นี้ แล้วลองอีกครั้ง",
  "error.import.transferProviderKey": "{name}: ป้อนคีย์ API อีกครั้งในการตั้งค่า",
  "error.import.transferAgentEnv": "{name}: ป้อนค่าของ {names} อีกครั้งในการตั้งค่า",
  "error.import.transferMcpValues":
    "{name}: เพิ่มเซิร์ฟเวอร์ MCP ในสถานะปิด ตรวจสอบคำสั่ง ป้อนค่าและที่อยู่เต็มอีกครั้ง แล้วเปิดใช้ใน มาร์เก็ตเพลส, แอป",
  "error.import.transferMcpSignIn": "{name}: เพิ่มแอปในสถานะปิด เชื่อมต่ออีกครั้งแล้วเปิดใช้ใน มาร์เก็ตเพลส, แอป",
  "error.import.transferValuesCleared": "{name}: ลบค่าที่อาจมีข้อมูลลับออกจากอาร์กิวเมนต์หรือที่อยู่แล้ว ป้อนค่าเหล่านั้นอีกครั้งในการตั้งค่า",
  "error.import.transferSharedKept": "ไฟล์ {number} ไฟล์ในโฟลเดอร์ Shared มีอยู่ที่นี่แล้ว จึงเก็บไว้ตามเดิม",
  "error.import.transferPartSkipped": "นำเข้าบางส่วนของไฟล์ไม่สำเร็จ ส่วนอื่นอยู่บนเซิร์ฟเวอร์นี้แล้ว อย่านำเข้าไฟล์ซ้ำ",
  "error.import.transferChannelInvalid": "ช่องที่ {number} ในไฟล์ไม่ถูกต้อง จึงถูกข้าม",
  "error.import.transferChannelLimit": "ไฟล์มีเฉพาะ {limit} ช่องแรกเท่านั้น",
  "error.import.transferWorkflowInvalid": "เวิร์กโฟลว์หนึ่งในไฟล์ไม่ถูกต้อง จึงถูกข้าม",
  "error.import.transferRoutineWebhook":
    "{name}: งานประจำ “{routine}” มีที่อยู่ webhook ใหม่ เปิดงานประจำ สร้างข้อมูลลับใหม่ แล้วส่งทั้งสองอย่างให้ผู้ส่ง",
  "error.import.transferWorkflowWebhook": "{name}: เวิร์กโฟลว์ต้องมีที่อยู่ webhook ใหม่ เปิดเวิร์กโฟลว์ สร้างที่อยู่อีกครั้ง แล้วส่งให้ผู้ส่ง",
  "error.import.transferWorkflowConnection":
    "{name}: เลือกการเชื่อมต่อ Slack, Discord หรือ Telegram ของเวิร์กโฟลว์อีกครั้งหลังจากเชื่อมต่อที่นี่แล้ว",
  "error.import.transferWorkflowNewer": "{name}: บางขั้นตอนต้องใช้ OpenBot เวอร์ชันใหม่กว่า จึงเก็บไว้เป็นบันทึกที่ล็อกไว้",
  "error.import.transferWorkflowNewerSettings":
    "{name}: การตั้งค่าบางรายการต้องใช้ OpenBot เวอร์ชันใหม่กว่า เปิดเวิร์กโฟลว์แล้วตรวจสอบขั้นตอน",
  "error.import.transferWorkflowPaused": "เวิร์กโฟลว์ที่นำเข้าถูกหยุดชั่วคราว ตรวจสอบแต่ละเวิร์กโฟลว์ แล้วจึงดำเนินการต่อ",
  "error.import.transferHistorySkipped": "{name}: ประวัติแชทในไฟล์ไม่ถูกต้อง จึงไม่ได้นำเข้า",
  "error.import.transferChatsSkipped": {
    other: "{name}: ไม่ได้นำเข้าแชท {count} รายการ",
  },
  "error.import.transferLocalScripts": "{name}: เอเจนต์นี้เปิด “สคริปต์ในเครื่อง” ไว้ เปิดอีกครั้งในการตั้งค่าของเอเจนต์หากคุณเชื่อถือไฟล์นี้",
  "error.import.transferAgentNewChats":
    "{name}: เอเจนต์นี้เปิด “เอเจนต์เริ่มแชทใหม่” ไว้ เปิดอีกครั้งในการตั้งค่าของเอเจนต์หากคุณเชื่อถือไฟล์นี้",
  "error.import.transferAlwaysAllow":
    "{name}: คุณอนุญาตเอเจนต์นี้เสมอบนคอมพิวเตอร์อีกเครื่อง ที่นี่เอเจนต์จะถามก่อนจนกว่าคุณจะอนุญาตอีกครั้ง",
  "error.import.transferFolders":
    "{name}: เอเจนต์ใช้โฟลเดอร์ {number} โฟลเดอร์นอกเวิร์กสเปซ เพิ่มอีกครั้งในการตั้งค่าของเอเจนต์ ที่หัวข้อโฟลเดอร์",
  "error.import.transferPartsClosed": "การย้ายข้อมูลกับเซิร์ฟเวอร์หยุดลง ลองอีกครั้ง",
  "error.import.transferPartInvalid": "บางส่วนของไฟล์ย้ายข้อมูลมาถึงไม่ถูกต้อง ลองอีกครั้ง",
  "error.import.transferStepFailed": "เซิร์ฟเวอร์นี้ไม่ได้บันทึกรายการนี้",
  "error.import.transferNoSpace": "พื้นที่ดิสก์ว่างบนเซิร์ฟเวอร์ไม่พอสำหรับไฟล์ย้ายข้อมูลนี้",
} as const satisfies PartialTranslation<typeof source>;

import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/agent";

export const messages = {
  "error.agent.historyUnavailable": "ประวัติใช้ไม่ได้สำหรับคำขอนี้ อ่านประวัติล่าสุดอีกครั้ง หรือใช้ channel_history สำหรับงานในช่อง",
  "error.agent.historyArgumentsInvalid":
    "อาร์กิวเมนต์ของประวัติไม่ถูกต้อง: {detail} แก้ไขอาร์กิวเมนต์แล้วลองอีกครั้ง openbot.tool_describe จะให้สคีมา",
  "error.agent.toolRequestInvalid": "อาร์กิวเมนต์สำหรับค้นหาเครื่องมือไม่ถูกต้อง ใช้สคีมาที่ประกาศไว้และชื่อเครื่องมือแบบเต็มดั้งเดิม",
  "error.agent.toolCallArgumentsNotObject":
    "เครื่องมือไม่ได้ทำงาน ใน tool_call ค่า arguments ต้องเป็นออบเจ็กต์ JSON ไม่ใช่ข้อความ ส่งการเรียกอีกครั้งโดยให้ arguments เป็นออบเจ็กต์",
  "error.agent.toolCallDiscoveryTool":
    "เครื่องมือไม่ได้ทำงาน tool_call เรียกใช้ openbot.tool_search หรือ openbot.tool_describe ไม่ได้ ให้เรียกเครื่องมือเหล่านั้นโดยตรงด้วยอาร์กิวเมนต์เดิม",
  "error.agent.toolCallEnvelopeKeys":
    "เครื่องมือไม่ได้ทำงาน tool_call รับเฉพาะ name และ arguments ใส่อาร์กิวเมนต์ของเครื่องมือใน arguments เป็นออบเจ็กต์ แล้วส่งการเรียกอีกครั้ง",
  "error.agent.toolCallMissingName":
    "เครื่องมือไม่ได้ทำงาน tool_call ไม่มี name ใส่ชื่อแบบเต็มที่ tool_search ให้ไว้ใน name เช่น openbot.history_read แล้วส่งการเรียกอีกครั้ง",
  "error.agent.toolCallUnknownTool":
    "เครื่องมือไม่ได้ทำงาน tool_call ไม่พบเครื่องมือชื่อนี้ ใช้ชื่อแบบเต็มที่ตรงกับที่ tool_search ให้ไว้ เช่น openbot_browser.snapshot",
  "error.agent.toolCallUnknownToolSuggest":
    "เครื่องมือไม่ได้ทำงาน tool_call ไม่พบเครื่องมือชื่อนี้ ชื่อแบบเต็มอาจเป็น {name} หากใช่ ให้ส่งการเรียกอีกครั้งด้วยชื่อนั้น",
  "error.agent.toolCallNullValue":
    "เครื่องมือไม่ได้ทำงาน {name} ต้องการออบเจ็กต์หรือรายการที่ {paths} แต่แต่ละรายการเหล่านี้มาถึงเป็น null ส่งการเรียกอีกครั้งและให้แต่ละรายการเป็นสตริงที่มี JSON ของรายการนั้น",
  "error.agent.toolDescribeUnknownNames":
    "tool_describe ไม่พบเครื่องมือ OpenBot ชื่อ {names} เครื่องมือนี้อธิบายเฉพาะเครื่องมือ OpenBot และเครื่องมือเบราว์เซอร์ที่ openbot.tool_search แสดงรายการไว้ ไม่ใช่เครื่องมือ MCP",
  "error.agent.toolDescribeDiscoveryNames": "เรียก {names} โดยตรง tool_describe ไม่อธิบายเครื่องมือสำหรับค้นหา",
  "error.agent.routineScheduleArgumentsInvalid":
    "กำหนดการของงานประจำไม่ถูกต้อง: {detail} แก้ไขกำหนดการแล้วลองอีกครั้ง openbot.tool_describe จะให้สคีมา",
  "error.agent.approvalWhileDeleting": "ไม่สามารถอนุมัติได้ขณะที่กำลังลบเอเจนต์",
  "error.agent.accessLocalOnly": "เปลี่ยนการเข้าถึงของเอเจนต์ได้เฉพาะบนคอมพิวเตอร์ที่เรียกใช้เอเจนต์เท่านั้น",
  "error.agent.duplicateCleanupFailed": "ทำสำเนาเอเจนต์ไม่สำเร็จ และนำสำเนาที่ไม่สมบูรณ์ออกไม่ได้",
  "error.agent.commitEffectsFailed": "บันทึกธุรกรรมแล้ว แต่ผลที่บันทึกไว้ล้มเหลว",
  "error.agent.settingsLocalOnly": "เปลี่ยนการตั้งค่าเอเจนต์ได้เฉพาะบนคอมพิวเตอร์ที่เรียกใช้เอเจนต์เท่านั้น",
  "error.agent.skillsLocalOnly": "เปลี่ยนสกิลได้เฉพาะบนคอมพิวเตอร์ที่เรียกใช้เอเจนต์เท่านั้น",
  "error.agent.addLocalOnly": "เพิ่มเอเจนต์ได้เฉพาะบนคอมพิวเตอร์ที่เรียกใช้เอเจนต์เท่านั้น",
  "error.agent.joinedServerUpdate": "อัปเดตเอเจนต์บนเซิร์ฟเวอร์ที่เข้าร่วมจากที่นี่ไม่ได้",
  "error.agent.searchQueryRequired": "ต้องระบุคำค้นหา",
  "error.agent.searchTimedOut": "การค้นหาใช้เวลานานเกินไป ใช้คำที่เจาะจงมากขึ้นแล้วลองอีกครั้ง",
  "error.agent.searchBusy": "มีการค้นหาที่ทำงานอยู่มากเกินไป ลองอีกครั้งในอีกสักครู่",
  "error.agent.messageTooLong": "ข้อความยาวเกินไป",
  "error.agent.messageOrAttachmentRequired": "ต้องมีข้อความหรือไฟล์แนบ",
  "error.agent.promptAnswersTooLong": "คำตอบของพรอมต์ยาวเกินไป",
  "error.agent.gone": "เอเจนต์นี้ไม่มีอยู่แล้ว",
  "error.agent.instructionsTooLarge": "ไฟล์คำสั่งใหญ่เกินกว่าจะเปิดที่นี่ได้ ย่อให้สั้นลงในโปรแกรมแก้ไขข้อความ",
  "error.agent.instructionsOutside": "ไฟล์คำสั่งลิงก์ไปยังตำแหน่งนอกเวิร์กสเปซของเอเจนต์ OpenBot จึงไม่เปิดไฟล์นี้",
  "error.agent.instructionsReadFailed": "อ่านไฟล์คำสั่งไม่สำเร็จ",
  "error.agent.instructionsSaveFailed": "บันทึกไฟล์คำสั่งไม่สำเร็จ",
  "error.agent.profileGenerationBusy": "การสร้างโปรไฟล์ไม่ว่างอยู่ ลองอีกครั้งในอีกสักครู่",
  "error.agent.instructionsChanged": "เอเจนต์ได้เปลี่ยนไฟล์คำสั่ง การเปลี่ยนแปลงล่าสุดของคุณไม่ได้ถูกบันทึก ให้เปลี่ยนอีกครั้ง",
  "error.agent.initialMessageRequired": "ต้องมีข้อความเริ่มต้น",
  "error.agent.initialMessageTooLong": "ข้อความเริ่มต้นยาวเกินไป",
  "error.agent.setupCleanupFailed": "ตั้งค่าเอเจนต์ไม่สำเร็จ และนำเอเจนต์ที่ไม่สมบูรณ์ออกไม่ได้",
  "error.agent.modelUnavailable": "โมเดลของเอเจนต์ที่เลือกใช้ไม่ได้",
  "error.agent.modelProviderNotConnected": "โมเดลของเอเจนต์ที่เลือก “{model}” ใช้ไม่ได้: {provider} ไม่ได้เชื่อมต่อ",
  "error.agent.modelProviderFailed": "โมเดลของเอเจนต์ที่เลือก “{model}” ใช้ไม่ได้ {provider} มีข้อผิดพลาด: {detail}",
  "error.agent.modelProviderFailedCheck":
    "โมเดลของเอเจนต์ที่เลือก “{model}” ใช้ไม่ได้ ตรวจสอบ {provider} ใน การตั้งค่าเซิร์ฟเวอร์ > ผู้ให้บริการ แล้วลองอีกครั้ง ข้อผิดพลาดล่าสุด: {detail}",
  "error.agent.modelProviderSignInRequired":
    "โมเดลของเอเจนต์ที่เลือก “{model}” ใช้ไม่ได้: {provider} ต้องลงชื่อเข้าใช้ ลงชื่อเข้าใช้ {provider} แล้วลองอีกครั้ง",
  "error.agent.modelProviderNotInstalled": "โมเดลของเอเจนต์ที่เลือก “{model}” ใช้ไม่ได้: {provider} ยังไม่ได้ติดตั้ง",
  "error.agent.modelProviderOutdated": "โมเดลของเอเจนต์ที่เลือก “{model}” ใช้ไม่ได้: {provider} ต้องอัปเดต",
  "error.agent.modelListEmpty":
    "โมเดลของเอเจนต์ที่เลือก “{model}” ใช้ไม่ได้: {provider} ไม่ได้แสดงโมเดลใดเลย ข้อผิดพลาดล่าสุด: {detail}",
  "error.agent.modelListEmptyNoError": "โมเดลของเอเจนต์ที่เลือก “{model}” ใช้ไม่ได้: {provider} ไม่ได้แสดงโมเดลใดเลย",
  "error.agent.modelNotInProviderList": "โมเดลของเอเจนต์ที่เลือก “{model}” ใช้ไม่ได้: {provider} ไม่ได้แสดงโมเดลนี้",
  "error.agent.modelVariantNotListed":
    "โมเดลของเอเจนต์ที่เลือก “{model}” ใช้ไม่ได้: {provider} ไม่ได้แสดงโมเดลนี้ ใช้ค่าใดค่าหนึ่งที่ {provider} แสดงไว้สำหรับโมเดลนี้: {models}",
  "error.agent.modelProviderMismatch": "โมเดลที่เลือกไม่ได้เป็นของผู้ให้บริการนั้น",
  "error.agent.modelNotListed": "โมเดล “{model}” ใช้ไม่ได้ โมเดลที่ใช้ได้: {models}",
  "error.agent.modelEndpointLoading": "ยังใช้โมเดล “{model}” ไม่ได้ {reason} แล้วลองอีกครั้ง",
  "error.agent.endpointLoading": "{runner} จะอ่านการเปลี่ยนแปลงล่าสุดของ endpoint นี้เมื่องานปัจจุบันจบ",
  "error.agent.endpointWaitsForAgents":
    "{runner} ยังมีงานเบื้องหลัง (คำสั่งเบื้องหลังหรือเอเจนต์ย่อย) ในแชทของ {agents} {runner} จะอ่านการเปลี่ยนแปลงล่าสุดของ endpoint นี้เมื่องานนั้นจบ ภายใน 30 นาทีหลังจากที่งานเงียบลง การรีสตาร์ต {runner} ใน {settings} จะอ่านการเปลี่ยนแปลงทันทีและหยุดงานนั้น",
  "error.agent.endpointWaitsForWork":
    "{runner} ยังมีงานเบื้องหลัง (คำสั่งเบื้องหลังหรือเอเจนต์ย่อย) ในแชทของตัวเอง {runner} จะอ่านการเปลี่ยนแปลงล่าสุดของ endpoint นี้เมื่องานนั้นจบ ภายใน 30 นาทีหลังจากที่งานเงียบลง การรีสตาร์ต {runner} ใน {settings} จะอ่านการเปลี่ยนแปลงทันทีและหยุดงานนั้น",
  "error.agent.providerNotListed": "ตอนนี้ไม่มีโมเดลของ {provider} ที่ใช้ได้ เรียก list_models เพื่อดูโมเดลที่ใช้ได้",
  "error.agent.providerNotReady": "{provider} ทำงานไม่ได้ในขณะนี้: {reason} ผู้ใช้แก้ไขได้ใน {settings}",
  "error.agent.providerOff": "{provider} ปิดอยู่ ผู้ใช้เปิดได้ใน {settings}",
  "error.agent.creatorModelNotListed":
    "โมเดล “{model}” ของคุณไม่อยู่ในรายการโมเดลตอนนี้ เอเจนต์ใหม่จึงเริ่มด้วยโมเดลนี้ไม่ได้ ลองอีกครั้งในอีกไม่กี่วินาที หรือตั้ง provider และ model เป็นโมเดลที่ list_models แสดง",
  "error.agent.reasoningEffortUnsupported": "โมเดล “{model}” ไม่รองรับระดับการใช้เหตุผล “{effort}” ระดับที่รองรับ: {efforts}",
  "error.agent.reasoningEffortNotConfigurable": "โมเดล “{model}” ไม่มีการตั้งค่าระดับการใช้เหตุผล คุณจึงเปลี่ยนระดับไม่ได้",
  "error.agent.noStartingModelInSettings":
    "{provider} ไม่มีโมเดลที่ใช้ได้ และไม่มีผู้ให้บริการอื่นที่ลงชื่อเข้าใช้แล้วที่มีโมเดล ลงชื่อเข้าใช้ผู้ให้บริการ หรือเปลี่ยนผู้ให้บริการเริ่มต้นใน การตั้งค่าเซิร์ฟเวอร์ → ผู้ให้บริการ",
  "error.agent.noStartingModel":
    "{provider} ไม่มีโมเดลที่ใช้ได้ และไม่มีผู้ให้บริการอื่นที่ลงชื่อเข้าใช้แล้วที่มีโมเดล ลงชื่อเข้าใช้ผู้ให้บริการ หรือเปลี่ยนผู้ให้บริการเริ่มต้นใน “ผู้ให้บริการและสิทธิ์”",
  "error.agent.waitBeforeProviderChange": "รอให้รอบที่กำลังทำงานและคิวเสร็จสิ้นก่อนเปลี่ยนผู้ให้บริการ",
  "error.agent.waitForTasksBeforeProviderChange": "งานของเอเจนต์นี้กำลังทำงานอยู่ รอให้งานเสร็จสิ้นหรือหยุดงานก่อนเปลี่ยนผู้ให้บริการ",
  "error.agent.waitBeforeClearContext": "รอให้รอบที่กำลังทำงานและคิวเสร็จสิ้นก่อนเริ่มแชทใหม่",
  "error.agent.waitBeforeCompactContext": "รอให้รอบที่กำลังทำงานและคิวเสร็จสิ้นก่อนย่อบริบท",
  "error.agent.waitBeforeDeleteHistory": "รอให้รอบที่กำลังทำงานและคิวเสร็จสิ้นก่อนลบประวัติ",
  "error.agent.compactContextUnavailable": "เอเจนต์นี้ย่อบริบทตอนนี้ไม่ได้",
  "error.agent.unknown": "ไม่รู้จักเอเจนต์: {id}",
  "error.agent.onlyUserWidensSettings":
    "เฉพาะผู้ใช้เท่านั้นที่ให้สิทธิ์ “เข้าถึงเต็มรูปแบบ” หรือเปิด “ควบคุมคอมพิวเตอร์” ให้เอเจนต์ได้ ขอให้ผู้ใช้เปลี่ยนในการตั้งค่าของเอเจนต์",
  "error.agent.queuedMessageCreateFailed": "สร้างข้อความในคิวไม่สำเร็จ",
  "error.agent.messageUnavailable": "ข้อความนี้ไม่มีอยู่แล้ว",
  "error.agent.hostLimit": "โฮสต์หนึ่งมีเอเจนต์ได้สูงสุด {limit} ตัว",
  "error.agent.changedWhileDuplicating": "เอเจนต์เปลี่ยนแปลงระหว่างทำสำเนา ลองอีกครั้ง",
  "error.agent.duplicatedAgentGone": "เอเจนต์ที่ทำสำเนาไม่มีอยู่แล้ว",
  "error.agent.stateCorrupt": "สถานะของเอเจนต์เสียหายหรือมาจาก OpenBot เวอร์ชันที่ใหม่กว่า จึงไม่เขียนทับ",
  "error.agent.oldRoleField": "โปรไฟล์เอเจนต์ที่จัดเก็บไว้ใช้ฟิลด์ role แบบเก่า อัปเดตข้อมูลก่อนเริ่ม OpenBot",
  "error.agent.duplicateIds": "สถานะของเอเจนต์มี ID เอเจนต์ซ้ำกัน จึงไม่เขียนทับ",
  "error.agent.copyNameFailed": "OpenBot สร้างชื่อที่ไม่ซ้ำสำหรับสำเนาเอเจนต์ไม่สำเร็จ",
  "error.agent.endpointRemoved": "เอนด์พอยต์ที่เอเจนต์นี้ใช้ถูกนำออกแล้ว เลือกโมเดลอื่นให้เอเจนต์นี้",
  "error.agent.turnStalled": "{provider} หยุดตอบสนอง OpenBot จึงจบรอบนี้ ส่งข้อความอีกครั้ง หรือเลือกโมเดลอื่น",
  "error.agent.stepStalled": "ขั้นตอน “{detail}” ไม่มีความคืบหน้าเป็นเวลานาน OpenBot จึงจบรอบนี้ ส่งข้อความอีกครั้ง",
  "error.agent.promptCancelled": "{provider} ยกเลิกข้อความนี้ก่อนที่จะเริ่ม ส่งข้อความอีกครั้ง",
  "error.agent.toolLoopStopped": "{provider} ทำขั้นตอนที่ล้มเหลวซ้ำหลายครั้ง OpenBot จึงหยุดรอบนี้ ส่งข้อความอีกครั้ง หรือเลือกโมเดลอื่น",
  "error.agent.repeatedStepStopped": "{provider} ทำขั้นตอนเดิมซ้ำหลายครั้ง OpenBot จึงหยุดรอบนี้ ส่งข้อความอีกครั้ง หรือเลือกโมเดลอื่น",
  "error.agent.answerCutOff": "เอเจนต์หยุดก่อนตอบเสร็จ คำตอบจึงไม่สมบูรณ์ ส่งข้อความอีกครั้ง",
  "error.agent.compactionConnectionLost":
    "การเชื่อมต่อหยุดลงระหว่างที่เอเจนต์ย่อบริบท งานจึงหยุด ตรวจสอบการเชื่อมต่ออินเทอร์เน็ตของคุณ แล้วส่งข้อความเพื่อดำเนินการต่อ",
  "error.agent.compactionConnectionLostAddress":
    "การเชื่อมต่อหยุดลงระหว่างที่เอเจนต์ย่อบริบท งานจึงหยุด ตรวจสอบการเชื่อมต่ออินเทอร์เน็ตของคุณ และตรวจสอบด้วยว่า {variable} ในส่วนตัวแปรของการตั้งค่า {provider} เป็นที่อยู่ API ของบริการโมเดลของคุณ ซึ่งมักลงท้ายด้วย /v1 แล้วส่งข้อความ",
  "error.agent.compactionLoopStopped":
    "{provider} ย่อบริบทซ้ำแล้วซ้ำอีก และทุกครั้งบริบทยังเต็มเกินกว่าจะทำงานต่อได้ OpenBot จึงหยุดรอบนี้ เลือกโมเดลที่มีหน้าต่างบริบทใหญ่กว่า หากคุณหรือเอเจนต์ได้เปลี่ยนเวลาที่ {provider} ย่อบริบท ให้เลิกทำการเปลี่ยนแปลงนั้น",
  "error.agent.compactionLoopFreshSession":
    "{provider} ย่อบริบทซ้ำแล้วซ้ำอีก และทุกครั้งบริบทยังเต็มเกินกว่าจะทำงานต่อได้ OpenBot จึงหยุดรอบนี้ ข้อความถัดไปของคุณจะเริ่มเซสชัน {provider} ใหม่ในแชตนี้ เอเจนต์อาจลืมรายละเอียดบางอย่างของงานก่อนหน้า จึงควรบอกสิ่งที่สำคัญอีกครั้ง",
  "error.agent.compactionRepeatStopped":
    "{provider} ต้องย่อแชตนี้ซ้ำแล้วซ้ำอีกในรอบเดียว เพราะไฟล์หรือผลลัพธ์ของเครื่องมือไม่พอดีกับหน้าต่างบริบทของโมเดล OpenBot จึงหยุดรอบนี้ ขอให้เอเจนต์อ่านไฟล์ทีละส่วนที่เล็กลง หรือเลือกโมเดลที่มีหน้าต่างบริบทใหญ่กว่า",
  "error.agent.selectedGone": "เอเจนต์ที่เลือกไม่มีอยู่แล้ว",
  "error.agent.profileEndpointsChanged": "เอนด์พอยต์ที่กำหนดเองเปลี่ยนไประหว่างการสร้าง ลองอีกครั้ง",
  "error.agent.profileInvalid": "ผู้ให้บริการส่งโปรไฟล์ที่ไม่ถูกต้องกลับมา ลองปรับพรอมต์ของคุณ",
  "error.agent.profileSectionUnavailable": "ส่วนที่สร้างขึ้นใช้ไม่ได้ ลองอีกครั้งหรือเลือกส่วนด้วยตนเอง",
  "error.agent.profileTimedOut": "การสร้างโปรไฟล์หมดเวลา ลองอีกครั้ง",
  "error.agent.profileDisconnected": "ผู้ให้บริการตัดการเชื่อมต่อระหว่างสร้างโปรไฟล์",
  "error.agent.profileToolUse": "ผู้ให้บริการพยายามใช้เครื่องมือ ลองปรับพรอมต์ของคุณ",
  "error.agent.profileFailed": "ผู้ให้บริการสร้างโปรไฟล์ไม่สำเร็จ ลองอีกครั้ง",
  "error.agent.profileTooLarge": "โปรไฟล์ที่สร้างขึ้นใหญ่เกินไป ลองใช้พรอมต์ที่สั้นลง",
  "error.agent.profileNotStarted": "ผู้ให้บริการเริ่มสร้างโปรไฟล์ไม่สำเร็จ",
  "error.agent.deletionBusy": "กำลังลบเอเจนต์อยู่แล้ว",
  "error.agent.stopBeforeDelete": "หยุดเอเจนต์และยกเลิกข้อความในคิวก่อนลบเอเจนต์",
  "error.agent.deleteIncomplete": "นำข้อมูลเอเจนต์ออกได้ไม่ครบ ลองลบเอเจนต์อีกครั้ง",
  "error.agent.deleteFolderInUse":
    "งานของเอเจนต์อื่นยังใช้โฟลเดอร์ของเอเจนต์นี้อยู่ ลบเอเจนต์นี้อีกครั้งเมื่องานนั้นเสร็จ หรือหลังจากเริ่ม OpenBot ใหม่",
  "error.agent.deleteFolderLocked":
    "โปรแกรมอื่นยังใช้โฟลเดอร์ของเอเจนต์นี้อยู่ เช่น โปรแกรมที่เอเจนต์เปิดไว้ ปิดโปรแกรมนั้นหรือรีสตาร์ตคอมพิวเตอร์ที่เรียกใช้เอเจนต์นี้ แล้วลบเอเจนต์อีกครั้ง",
  "error.agent.deleteFolderNoPermission":
    "OpenBot ไม่มีสิทธิ์ลบไฟล์บางไฟล์ในโฟลเดอร์ของเอเจนต์นี้ ขอให้ผู้ดูแลระบบของคอมพิวเตอร์ที่เรียกใช้เอเจนต์นี้ลบไฟล์เหล่านั้น แล้วลบเอเจนต์อีกครั้ง",
  "error.agent.deleteWhenFolderFree": "งานของเอเจนต์อื่นยังใช้โฟลเดอร์ของเอเจนต์นี้อยู่ OpenBot จะลบเอเจนต์นี้เมื่องานนั้นเสร็จ",
  "error.agent.duplicationBusy": "กำลังทำสำเนาเอเจนต์นี้อยู่แล้ว",
  "error.agent.waitBeforeDuplicate": "รอให้เอเจนต์ทำงานเสร็จและล้างคิวก่อนทำสำเนา",
  "error.agent.saveOtherAgent": "การบันทึกนี้เป็นของเอเจนต์อื่น",
  "error.agent.savedGone": "เอเจนต์ที่บันทึกไว้ไม่มีอยู่แล้ว",
  "error.agent.storedProfileUnreadable": "โปรไฟล์เอเจนต์ที่จัดเก็บไว้มีค่า “{field}” ที่อ่านไม่ได้ อัปเดตข้อมูลก่อนเริ่ม OpenBot",
  "error.agent.storedProfileUnreadableId": "โปรไฟล์เอเจนต์ที่จัดเก็บไว้ {id} มีค่า “{field}” ที่อ่านไม่ได้ อัปเดตข้อมูลก่อนเริ่ม OpenBot",
  "error.agent.queueEditRejected": "การแก้ไขคิวถูกปฏิเสธ: {reason}",
  "error.agent.computerUseLocalOnly": "เปลี่ยนการควบคุมคอมพิวเตอร์ได้เฉพาะบนคอมพิวเตอร์ที่เรียกใช้เอเจนต์เท่านั้น",
  "error.agent.automationLocalOnly": "อนุญาตสคริปต์ในเครื่องได้เฉพาะบนคอมพิวเตอร์ที่เรียกใช้เอเจนต์เท่านั้น",
  "error.agent.newChatLocalOnly": "เฉพาะคอมพิวเตอร์ที่เรียกใช้เอเจนต์เท่านั้นที่อนุญาตให้เอเจนต์เริ่มแชทใหม่ได้",
  "error.agent.quickAcknowledgementLocalOnly": "เฉพาะคอมพิวเตอร์ที่เรียกใช้เอเจนต์เท่านั้นที่เปลี่ยนการตั้งค่านี้ได้",
  "error.agent.sideQuestionBusy": "มีคำถามข้างเคียงกำลังทำงานอยู่มากเกินไป ลองอีกครั้งในอีกสักครู่",
  "error.agent.sideQuestionFailed": "เอเจนต์ตอบคำถามข้างเคียงไม่สำเร็จ ลองอีกครั้ง",
  "error.agent.webSearchSignIn": "การค้นหาเว็บต้องลงชื่อเข้าใช้ Codex ด้วยบัญชี ChatGPT",
  "error.agent.webSearchBusy": "มีการค้นหาและคำถามข้างเคียงกำลังทำงานอยู่มากเกินไป ลองอีกครั้งในอีกสักครู่",
  "error.agent.webSearchFailed": "การค้นหาเว็บไม่เสร็จสิ้น ลองอีกครั้ง",
  "error.agent.busyMessageModeLocalOnly": "ตั้งค่าสิ่งที่ข้อความจะทำขณะเอเจนต์ทำงานได้เฉพาะบนคอมพิวเตอร์ที่เรียกใช้เอเจนต์เท่านั้น",
  "error.agent.backupModelsLocalOnly": "ตั้งค่าโมเดลสำรองได้เฉพาะบนคอมพิวเตอร์ที่เรียกใช้เอเจนต์เท่านั้น",
  "error.agent.backupModelsAtLimit":
    "ตอนนี้ไม่มีโมเดลสำรองที่ทำงานแทนได้ เพราะแต่ละโมเดลถึงขีดจำกัดการใช้งานหรือเพิ่งล้มเหลวไปไม่นาน โมเดลในบัญชีเดียวกันอาจใช้ขีดจำกัดร่วมกัน หากต้องการทำงานต่อตอนนี้ ให้เพิ่มโมเดลสำรองจากผู้ให้บริการอื่นหรือบัญชีอื่น หรือรอให้ขีดจำกัดรีเซ็ต",
  "error.agent.backupModelsWorkspaceOnly":
    'ตอนนี้ไม่มีโมเดลสำรองที่ทำงานแทนได้ เพราะบน Windows และ Linux โมเดลสำรองของเอเจนต์นี้ใช้กับ "เฉพาะเวิร์กสเปซ" ไม่ได้ หากต้องการทำงานต่อตอนนี้ ให้เปลี่ยนสิทธิ์เป็น "เข้าถึงเต็มรูปแบบ" ในการตั้งค่าเอเจนต์ เพิ่มโมเดลสำรองจาก Claude หรือ ChatGPT หรือรอให้ขีดจำกัดรีเซ็ต',
  "error.agent.taskLimitLocalOnly": "ตั้งค่าขีดจำกัดงานได้เฉพาะบนคอมพิวเตอร์ที่เรียกใช้เอเจนต์เท่านั้น",
  "error.agent.localScriptsOff": "เอเจนต์นี้ไม่อนุญาตสคริปต์ในเครื่อง",
  "error.agent.localScriptsRateLimited":
    "สคริปต์ในเครื่องส่งคำขอข้อความหรืองานประจำถึงเอเจนต์นี้ {limit} ครั้งในชั่วโมงที่ผ่านมา ลองอีกครั้งภายหลัง",
  "error.agent.automationOff": "เอเจนต์นี้ไม่อนุญาตให้สคริปต์ในเครื่องเรียกใช้งานประจำของเอเจนต์",
  "error.agent.automationPayloadTooLong": "เพย์โหลดยาวเกิน {limit} อักขระ",
  "error.agent.automationRateLimited": "สคริปต์ในเครื่องเรียกใช้งานประจำของเอเจนต์นี้ {limit} ครั้งในชั่วโมงที่ผ่านมา ลองอีกครั้งภายหลัง",
  "error.agent.workspaceOnlyMacOnly":
    "“เฉพาะเวิร์กสเปซ” ใช้ได้กับผู้ให้บริการนี้บน macOS เท่านั้น เลือก “เข้าถึงเต็มรูปแบบ” ในการตั้งค่าเอเจนต์",
  "error.agent.lowMemory":
    "เซิร์ฟเวอร์นี้มีหน่วยความจำเหลือน้อย ข้อความของคุณจะรอในคิวและเริ่มเมื่อมีหน่วยความจำว่าง แพ็กเกจที่ใหญ่กว่าจะให้หน่วยความจำแก่เซิร์ฟเวอร์มากขึ้น",
  "error.agent.lowMemoryServer": "เซิร์ฟเวอร์นี้มีหน่วยความจำเหลือน้อย ข้อความของคุณจะรอในคิวและเริ่มเมื่อมีหน่วยความจำว่าง",
  "error.agent.workspaceOnlyToolMissing":
    "“เฉพาะเวิร์กสเปซ” ต้องใช้ {tool} ซึ่ง OpenBot ไม่พบ ติดตั้งเครื่องมือนี้ หรือเลือก “เข้าถึงเต็มรูปแบบ” ในการตั้งค่าเอเจนต์",
  "error.agent.codexSandboxUnavailable":
    "“เฉพาะเวิร์กสเปซ” ต้องใช้แซนด์บ็อกซ์ของ Codex ซึ่ง Codex เริ่มบนคอมพิวเตอร์เครื่องนี้ไม่ได้ คำสั่งของเอเจนต์จึงล้มเหลว เลือก “ถามก่อน” หรือ “เข้าถึงเต็มรูปแบบ” ในการตั้งค่าเอเจนต์",
  "error.agent.codexSandboxLinkRefused":
    "“เฉพาะเวิร์กสเปซ” ใช้โฟลเดอร์หนึ่งของเอเจนต์นี้ไม่ได้ เพราะพาธของโฟลเดอร์ผ่านลิงก์ที่เอเจนต์แบบ “เฉพาะเวิร์กสเปซ” เปลี่ยนได้ นำลิงก์นั้นออก หรือเลือก “ถามก่อน” หรือ “เข้าถึงเต็มรูปแบบ” ในการตั้งค่าเอเจนต์",
  "error.agent.claudeSandboxUnavailable":
    "“เฉพาะเวิร์กสเปซ” ต้องใช้แซนด์บ็อกซ์ของ Claude ซึ่ง Claude เริ่มบนคอมพิวเตอร์เครื่องนี้ไม่ได้: {reason} เลือก “เข้าถึงเต็มรูปแบบ” หรือผู้ให้บริการอื่นในการตั้งค่าเอเจนต์",
  "error.agent.claudeNoSandbox":
    "Claude ใช้แซนด์บ็อกซ์บนคอมพิวเตอร์เครื่องนี้ไม่ได้ “เฉพาะเวิร์กสเปซ” จึงใช้กับ Claude ไม่ได้ เลือก “เข้าถึงเต็มรูปแบบ” หรือผู้ให้บริการอื่นในการตั้งค่าเอเจนต์",
  "error.agent.claudeSandboxBlocked":
    "“เฉพาะเวิร์กสเปซ” ต้องใช้แซนด์บ็อกซ์ของ Claude ซึ่ง Claude เริ่มบนคอมพิวเตอร์เครื่องนี้ไม่ได้ คำสั่งของเอเจนต์จึงล้มเหลว เลือก “เข้าถึงเต็มรูปแบบ” หรือผู้ให้บริการอื่นในการตั้งค่าเอเจนต์",
  "error.agent.screenCaptureOff": "การจับภาพหน้าจอปิดอยู่สำหรับเอเจนต์นี้ ผู้ใช้เปิด “ควบคุมคอมพิวเตอร์” ได้ในการตั้งค่าเอเจนต์",
  "error.agent.screenCaptureUnavailable": "การจับภาพหน้าจอใช้ไม่ได้บนคอมพิวเตอร์เครื่องนี้",
  "error.agent.screenCaptureShared": "การจับภาพหน้าจอใช้ไม่ได้ในบทสนทนา Slack, Discord หรือ Telegram เพราะคนอื่นจะได้รับไฟล์ภาพ",
  "error.agent.screenCaptureDeclined": "ผู้ใช้ไม่อนุญาตการจับภาพหน้าจอนี้ ไม่มีการจับภาพใด ๆ",
  "error.agent.creditMediaDeclined": "ผู้ใช้ไม่อนุญาตการสร้างนี้ ไม่มีการใช้เครดิต",
  "error.agent.creditMediaNotSaved": "สร้างไฟล์แล้ว แต่ OpenBot บันทึกไฟล์ในแชทไม่สำเร็จ",
  "error.agent.mcpServerDeclined": "ผู้ใช้ไม่อนุญาตการเปลี่ยนเซิร์ฟเวอร์ MCP นี้ ไม่มีสิ่งใดเปลี่ยนแปลง",
  "error.agent.mcpToolDeclined": "ผู้ใช้ไม่อนุญาตการเรียกเครื่องมือ MCP นี้ เครื่องมือไม่ได้ทำงาน",
  "error.agent.mcpServerNotSaved": "เซิร์ฟเวอร์ MCP ไม่ตอบกลับ จึงไม่ได้บันทึก {error}",
  "error.agent.mcpServerKeysMove":
    "เซิร์ฟเวอร์ MCP {name} เก็บคีย์สำหรับเซิร์ฟเวอร์ปัจจุบันไว้ ขอให้ผู้ใช้เปลี่ยนที่อยู่ คำสั่ง อาร์กิวเมนต์ หรือทรานสปอร์ตใน มาร์เก็ตเพลส, แอป, {name}",
  "error.agent.mcpServerHeadersNeedHttp":
    "เซิร์ฟเวอร์ MCP {name} เรียกใช้คำสั่งในเครื่อง จึงไม่รับเฮดเดอร์ ขอให้ผู้ใช้ป้อนคีย์ใน มาร์เก็ตเพลส, แอป, {name}",
  "error.agent.mcpServerHeadersNeedPerson":
    "เฉพาะผู้ใช้ของ OpenBot นี้ในแชทกับคุณเท่านั้นที่ให้คีย์ของเซิร์ฟเวอร์ MCP {name} ได้ ขอให้ผู้ใช้ป้อนคีย์ใน มาร์เก็ตเพลส, แอป, {name}",
  "error.agent.mcpServerBuiltIn":
    "{name} เป็นส่วนหนึ่งของ OpenBot เครื่องมือ MCP จึงทดสอบ เปิดหรือปิด หรือนำออกไม่ได้ ผู้ใช้ควบคุมได้บนคอมพิวเตอร์ที่เรียกใช้ OpenBot: การเชื่อมต่อ GitHub ใน มาร์เก็ตเพลส, แอป, GitHub และการควบคุมคอมพิวเตอร์ใน การตั้งค่า, ควบคุมคอมพิวเตอร์",
  "error.agent.mcpServerUnknown": "ไม่มีเซิร์ฟเวอร์ MCP ชื่อ {name} เรียก list_mcp_servers เพื่อดูชื่อ",
  "error.agent.screenCaptureWindowMissing": "หน้าต่างนั้นไม่ได้เปิดอยู่ตอนนี้ เรียก list_capture_sources เพื่อรับ ID หน้าต่างปัจจุบัน",
  "error.agent.screenCaptureDisplayMissing":
    "จอแสดงผลนั้นไม่ได้เชื่อมต่ออยู่ตอนนี้ เรียก list_capture_sources เพื่อรับ ID จอแสดงผลปัจจุบัน",
  "error.agent.screenCaptureRegionOutside":
    "พื้นที่ไม่ได้อยู่ภายในจอแสดงผลเดียว ใช้จุดบนเดสก์ท็อปภายในขอบเขตของจอแสดงผลเดียวจาก list_capture_sources",
  "error.agent.screenCapturePermissionMissing":
    "OpenBot ไม่มีสิทธิ์บันทึกหน้าจอ ขอให้ผู้ใช้เปิด System Settings > Privacy & Security > Screen & System Audio Recording แล้วเปิด OpenBot จากนั้นออกและเปิด OpenBot อีกครั้ง",
  "error.agent.screenCaptureListPermission":
    "OpenBot ยังไม่มีสิทธิ์บันทึกหน้าจอ จึงแสดงรายการหน้าต่างไม่ได้ หากต้องการจับภาพจอแสดงผล ให้เรียก capture_screen ด้วย target screen ผู้ใช้จะอนุมัติการจับภาพก่อน แล้ว macOS อาจขอสิทธิ์จากผู้ใช้",
  "error.agent.screenCaptureEmptyWindows":
    "Windows ให้ภาพว่างเปล่า ขอให้ผู้ใช้ปลดล็อกคอมพิวเตอร์และปิดเนื้อหาที่มีการป้องกัน นโยบายขององค์กรก็อาจหยุดการจับภาพหน้าจอได้เช่นกัน",
  "error.agent.screenCaptureFailed": "จับภาพหน้าจอไม่สำเร็จ ลองอีกครั้ง",
  "error.agent.terminalNoAgent": "โฟลเดอร์ของเอเจนต์นี้ไม่ได้อยู่บนคอมพิวเตอร์เครื่องนี้",
  "error.agent.terminalFailed": "เริ่มเทอร์มินัลไม่สำเร็จ",
  "error.agent.retryUnavailable": "ลองเทิร์นนี้ใหม่ตอนนี้ไม่ได้",
  "error.agent.retryModelUnavailable": "โมเดลนี้ใช้กับเอเจนต์นี้ไม่ได้ในตอนนี้",
  "error.agent.memorySourceAccount": "ลงชื่อเข้าใช้แอปความจำสำหรับเอเจนต์นี้ก่อน",
} as const satisfies PartialTranslation<typeof source>;

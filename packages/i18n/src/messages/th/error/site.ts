import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/site";

export const messages = {
  "error.site.absolutePath": "เลือกพาธไดเรกทอรีของไซต์แบบสัมบูรณ์",
  "error.site.rootSymlink": "ไม่อนุญาตให้ใช้ลิงก์สัญลักษณ์ในไซต์ที่โฮสต์",
  "error.site.notDirectory": "แหล่งที่มาของไซต์ต้องเป็นไดเรกทอรี",
  "error.site.outsideWorkspace": "ไซต์ต้องอยู่ในเวิร์กสเปซของเอเจนต์นี้หรือใน OpenBot Shared",
  "error.site.packageJsonInvalid": "package.json ของไซต์ไม่ถูกต้อง",
  "error.site.astroServerOutput": "Astro ต้องใช้เอาต์พุตแบบสแตติก",
  "error.site.astroAdapter": "ไม่อนุญาตให้ใช้อะแดปเตอร์เซิร์ฟเวอร์ของ Astro และการผสานรวม React",
  "error.site.astroApiRoutes": "ไม่อนุญาตให้ใช้เส้นทาง API และแอ็กชันเซิร์ฟเวอร์ของ Astro",
  "error.site.astroMiddleware": "ไม่อนุญาตให้ใช้มิดเดิลแวร์และซอร์สฝั่งเซิร์ฟเวอร์ของ Astro",
  "error.site.astroNotBuilt": "บิลด์โปรเจกต์ Astro ก่อน ต้องมีไดเรกทอรี dist/ อยู่แล้ว",
  "error.site.astroDistNotDirectory": "dist/ ของ Astro ต้องเป็นไดเรกทอรีจริง",
  "error.site.astroDistOutside": "dist/ ของ Astro ต้องอยู่ในไดเรกทอรีของโปรเจกต์",
  "error.site.directoryOutsideRoot": "ไดเรกทอรีของไซต์ต้องอยู่ในรูทของแหล่งที่มา",
  "error.site.siteTooLarge": "ไซต์มีขนาดเกินขีดจำกัด 2 MB",
  "error.site.missingIndex": "รูทของไซต์ต้องมี index.html",
  "error.site.symlink": "ไม่อนุญาตให้ใช้ลิงก์สัญลักษณ์: {name}",
  "error.site.unsupportedEntry": "รายการในไซต์ที่ไม่รองรับ: {name}",
  "error.site.tooManyFiles": "ไซต์มีไฟล์ได้สูงสุด {limit} ไฟล์",
  "error.site.hiddenFile": "ไม่อนุญาตให้ใช้ไฟล์ที่ซ่อนอยู่: {path}",
  "error.site.unsafePath": "ไม่อนุญาตให้ใช้พาธไฟล์นี้: {path}",
  "error.site.secretFile": "ไม่อนุญาตให้ใช้ข้อมูลรับรอง คีย์ส่วนตัว และซอร์สฝั่งเซิร์ฟเวอร์: {path}",
  "error.site.fileType": "ไม่อนุญาตให้ใช้ไฟล์ประเภทนี้: {path}",
  "error.site.fileOutsideRoot": "ไฟล์ของไซต์ต้องอยู่ในรูทของแหล่งที่มา: {path}",
  "error.site.fileTooLarge": "ไฟล์มีขนาดเกินขีดจำกัด 1 MB: {path}",
  "error.site.serverLimit": {
    other:
      "เซิร์ฟเวอร์นี้มีไซต์ที่ใช้งานอยู่ครบขีดจำกัด {count} ไซต์แล้ว หากต้องการเผยแพร่ไซต์อื่น ให้ลบไซต์หนึ่ง หรือใช้เซิร์ฟเวอร์คลาวด์ที่มีแพ็กเกจที่รองรับไซต์มากกว่า",
  },
  "error.site.sharedLimit":
    "เซิร์ฟเวอร์ในบัญชีของคุณที่ไม่มีแพ็กเกจใช้ไซต์ที่ใช้งานอยู่ร่วมกัน และใช้ครบทั้งหมดแล้ว หากต้องการเผยแพร่ไซต์ที่นี่ ให้ลบไซต์ในเซิร์ฟเวอร์เหล่านี้หนึ่งไซต์ เพิ่มผู้ใช้ในไลเซนส์ของคุณ หรือใช้เซิร์ฟเวอร์คลาวด์ที่มีแพ็กเกจที่รองรับไซต์มากกว่า",
  "error.site.accountLimit": "บัญชีของคุณมีไซต์ที่ใช้งานอยู่ในทุกเซิร์ฟเวอร์ครบจำนวนสูงสุดแล้ว: {count} หากต้องการเผยแพร่ไซต์อื่น ให้ลบไซต์หนึ่ง",
  "error.site.unlinkedLimit": {
    other:
      "คอมพิวเตอร์นี้ไม่ใช่เซิร์ฟเวอร์ และบัญชีของคอมพิวเตอร์นี้มีไซต์ที่ใช้งานอยู่ครบขีดจำกัด {count} ไซต์แล้ว หากต้องการเผยแพร่ไซต์อื่น ให้ลบไซต์หนึ่ง หรือใช้เซิร์ฟเวอร์คลาวด์ที่มีแพ็กเกจที่รองรับไซต์มากกว่า",
  },
} as const satisfies PartialTranslation<typeof source>;

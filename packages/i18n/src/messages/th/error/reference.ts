import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/reference";

export const messages = {
  "error.reference.label": "รหัส: {code}",
  "error.reference.copy": "คัดลอกรหัสข้อผิดพลาด",
  "error.reference.copied": "คัดลอกรหัสข้อผิดพลาดแล้ว",
} as const satisfies PartialTranslation<typeof source>;

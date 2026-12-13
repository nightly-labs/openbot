import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/uiBlock";

export const messages = {
  "uiBlock.status.waiting": "Sizi bekliyor",
  "uiBlock.confirm.autoActionClock": "{action} · {time}",
  "uiBlock.health.summary": "Sağlık · {types}",
  "uiBlock.health.onPhoneRead": "Bu verileri paylaşmak için bu sohbeti iPhone’undaki OpenBot’ta aç.",
  "uiBlock.health.onPhoneWrite": "Bu kayıtları kaydetmek için bu sohbeti iPhone’undaki OpenBot’ta aç.",
  "uiBlock.health.decline": "Paylaşma",
  "uiBlock.health.declineSave": "Kaydetme",
  "uiBlock.health.type.steps": "Adımlar",
  "uiBlock.health.type.distance": "Yürüme ve koşu mesafesi",
  "uiBlock.health.type.activeEnergy": "Aktif enerji",
  "uiBlock.health.type.heartRate": "Nabız",
  "uiBlock.health.type.restingHeartRate": "Dinlenme nabzı",
  "uiBlock.health.type.heartRateVariability": "Nabız değişkenliği",
  "uiBlock.health.type.sleep": "Uyku",
  "uiBlock.health.type.workouts": "Antrenmanlar",
  "uiBlock.health.type.weight": "Kilo",
  "uiBlock.health.type.bodyFat": "Vücut yağı",
  "uiBlock.health.type.water": "Su",
  "uiBlock.health.type.caffeine": "Kafein",
  "uiBlock.health.type.dietaryEnergy": "Besin enerjisi",
  "uiBlock.health.type.protein": "Protein",
  "uiBlock.health.type.carbohydrates": "Karbonhidrat",
  "uiBlock.health.type.fat": "Yağ",
  "uiBlock.health.type.mindfulMinutes": "Farkındalık dakikaları",
} as const satisfies PartialTranslation<typeof source>;

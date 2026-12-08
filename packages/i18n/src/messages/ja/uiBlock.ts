import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/uiBlock";

export const messages = {
  "uiBlock.status.waiting": "対応待ち",
  "uiBlock.confirm.autoActionClock": "{action} · {time}",
  "uiBlock.health.summary": "ヘルスケア · {types}",
  "uiBlock.health.onPhoneRead": "このデータを共有するには、iPhone の OpenBot でこのチャットを開いてください。",
  "uiBlock.health.onPhoneWrite": "これらの項目を保存するには、iPhone の OpenBot でこのチャットを開いてください。",
  "uiBlock.health.decline": "共有しない",
  "uiBlock.health.declineSave": "保存しない",
  "uiBlock.health.type.steps": "歩数",
  "uiBlock.health.type.distance": "ウォーキング + ランニングの距離",
  "uiBlock.health.type.activeEnergy": "アクティブエネルギー",
  "uiBlock.health.type.heartRate": "心拍数",
  "uiBlock.health.type.restingHeartRate": "安静時心拍数",
  "uiBlock.health.type.heartRateVariability": "心拍変動",
  "uiBlock.health.type.sleep": "睡眠",
  "uiBlock.health.type.workouts": "ワークアウト",
  "uiBlock.health.type.weight": "体重",
  "uiBlock.health.type.bodyFat": "体脂肪率",
  "uiBlock.health.type.water": "水分",
  "uiBlock.health.type.caffeine": "カフェイン",
  "uiBlock.health.type.dietaryEnergy": "摂取エネルギー",
  "uiBlock.health.type.protein": "タンパク質",
  "uiBlock.health.type.carbohydrates": "炭水化物",
  "uiBlock.health.type.fat": "脂質",
  "uiBlock.health.type.mindfulMinutes": "マインドフル時間",
} as const satisfies PartialTranslation<typeof source>;

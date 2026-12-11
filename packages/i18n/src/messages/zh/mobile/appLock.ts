import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/appLock";

export const messages = {
  "mobile.appLock.title": "应用锁定",
  "mobile.appLock.method.pin": "PIN 码",
  "mobile.appLock.method.faceId": "Face ID",
  "mobile.appLock.method.touchId": "Touch ID",
  "mobile.appLock.method.phone": "使用手机解锁",
  "mobile.appLock.methods.title": "解锁的方式",
  "mobile.appLock.methods.footer":
    "开启 PIN 码、{method}或两者。之后 OpenBot 会在你离开时锁定，回来时要求你使用其中一种解锁。",
  "mobile.appLock.methods.footerPinOnly": "开启 PIN 码。之后 OpenBot 会在你离开时锁定，回来时要求输入 PIN 码。",
  "mobile.appLock.changePin": "更改 PIN 码",
  "mobile.appLock.lockAfter.title": "何时锁定 OpenBot",
  "mobile.appLock.lockAfter.immediately": "马上",
  "mobile.appLock.lockAfter.minutes": {
    other: "{count} 分钟之后",
  },
  "mobile.appLock.lockAfter.hours": {
    other: "{count} 小时之后",
  },
  "mobile.appLock.lockWithPhone": "手机锁定时",
  "mobile.appLock.lockAfter.footer": "从你离开 OpenBot 时开始计时。OpenBot 重新启动时总是会锁定。",
  "mobile.appLock.device.turnOnPrompt": "为 OpenBot 开启{method}",
  "mobile.appLock.device.failed": "{method}未通过确认。请重试。",
  "mobile.appLock.device.unavailable": "请先给手机设置锁屏密码。",
  "mobile.appLock.pinSetup.title": "PIN 码",
  "mobile.appLock.pinSetup.enter": "输入新的 4 位 PIN 码",
  "mobile.appLock.pinSetup.confirm": "再次输入 PIN 码",
  "mobile.appLock.pinSetup.mismatch": "两次输入的 PIN 码不一致。请重试。",
  "mobile.appLock.pinSetup.saveFailed": "无法保存 PIN 码。请重试。",
  "mobile.appLock.lock.title": "OpenBot 已上锁",
  "mobile.appLock.lock.confirmTitle": "确认是你本人操作",
  "mobile.appLock.lock.enterPin": "输入你的 PIN 码",
  "mobile.appLock.lock.unlockPrompt": "解锁 OpenBot",
  "mobile.appLock.lock.useDevice": "使用{method}",
  "mobile.appLock.lock.unlock": "解锁",
  "mobile.appLock.lock.wrongPin": "PIN 码不正确。",
  "mobile.appLock.lock.attemptsLeft": {
    other: "PIN 码不正确。退出登录前还可尝试 {count} 次。",
  },
  "mobile.appLock.lock.waitSeconds": {
    other: "尝试次数过多。请在 {count} 秒后重试。",
  },
  "mobile.appLock.lock.waitMinutes": {
    other: "尝试次数过多。请在 {count} 分钟后重试。",
  },
  "mobile.appLock.lock.checkFailed": "无法验证 PIN 码。请重试。",
  "mobile.appLock.lock.pinMissing": "这部手机上没有 OpenBot 的 PIN 码。请退出登录以重置应用锁。",
  "mobile.appLock.lock.loadFailed": "应用锁设置读取失败。",
  "mobile.appLock.lock.retry": "再试一次",
  "mobile.appLock.lock.forgotPin": "忘记 PIN 码？",
  "mobile.appLock.lock.signOut": "退出登录",
  "mobile.appLock.lock.signOutTitle": "退出 OpenBot 登录？",
  "mobile.appLock.lock.signOutBody":
    "这会移除应用锁，并在这部手机上退出登录。请在桌面版 OpenBot 中扫描新的二维码重新连接。",
  "mobile.appLock.lock.signedOut": "PIN 码错误次数过多。OpenBot 已在这部手机上退出登录。",
  "mobile.appLock.lock.delete": "删除一位数字",
  "mobile.appLock.lock.progress": {
    other: "已输入 {count}/4 位数字",
  },
} as const satisfies PartialTranslation<typeof source>;

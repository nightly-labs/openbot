import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/startup";

export const messages = {
  "startup.failedTitle": "OpenBot 没能启动",
  "startup.failedBody": "{message}\n\n你的本地数据没有被重置或覆盖。有关恢复步骤，请查看故障排除指南。",
  "startup.damagedDataBody":
    "这台电脑上的 OpenBot 数据已损坏，OpenBot 无法打开它。你的本地数据没有被重置或覆盖。\n\n请不要删除 OpenBot 数据文件夹。再次尝试之前，请先复制一份。如果多次尝试后 OpenBot 仍无法打开，它会显示恢复窗口。你可以在那里导出诊断信息，并将文件随报告一起发送。",
  "startup.archiveChangedTitle": "OpenBot 文件已被更改",
  "startup.archiveChangedBody":
    "另一个程序更改了 OpenBot 的文件 app.asar。OpenBot 现在仍在运行，但退出后将无法再次打开。\n\n要修复 OpenBot，请重新安装。你的本地数据会保留。",
  "startup.archiveChangedDownload": "下载 OpenBot",
  "startup.filesDamagedBody": "部分 OpenBot 文件已损坏或缺失。\n\n要修复 OpenBot，请重新安装。你的本地数据会保留。",
  "startup.newerDataUpdatingTitle": "正在更新 OpenBot",
  "startup.newerDataUpdatingBody":
    "较新版本的 OpenBot 保存了你的数据。OpenBot 将安装最新版本，然后重新打开。\n\n你的本地数据未被重置或覆盖。",
  "startup.newerDataTitle": "请安装最新版 OpenBot",
  "startup.newerDataBody":
    "较新版本的 OpenBot 保存了你的数据，此版本（{version}）无法打开这些数据。请安装最新版本以打开你的数据。\n\n你的本地数据未被重置或覆盖。",
  "startup.newerDataDownload": "下载 OpenBot",
  "startup.newerDataGuide": "打开指南",
  "startup.newerDataQuit": "退出",
  "startup.newerDataLoopTitle": "最新版本的 OpenBot 未能打开",
  "startup.newerDataLoopBody":
    "较新版本的 OpenBot 保存了你的数据，此版本（{version}）无法打开这些数据。OpenBot {loopVersion} 连续多次在打开前停止，因此不会再次安装它。\n\n请在有比 {loopVersion} 更新的版本时安装它。如需帮助，请打开指南。\n\n你的本地数据未被重置或覆盖。",
  "startup.newerDataReleases": "查看版本",
  "startup.windowBlockedTitle": "OpenBot 无法打开窗口",
  "startup.windowBlockedBody":
    "这台电脑上的安全软件可能停止了 OpenBot 窗口。请安装最新版本的 OpenBot，然后重新启动。如果 OpenBot 仍然无法打开，请在安全软件中将 OpenBot.exe 添加为受信任的应用程序。Windows 安全中心的智能应用控制没有此设置。\n\n你的本地数据未被重置或覆盖。",
  "startup.windowBlockedUpdatingBody":
    "这台电脑上的安全软件可能停止了 OpenBot 窗口。OpenBot 将安装最新版本，然后重新打开。\n\n你的本地数据未被重置或覆盖。",
  "startup.recoveryWindowTitle": "OpenBot 恢复",
  "startup.recoveryTitle": "OpenBot 未能打开",
  "startup.recoveryBody": {
    other: "OpenBot {version} 在打开前已连续 {count} 次停止。你的本地数据没有被重置或覆盖。",
  },
  "startup.recoveryHint": "请重试，或安装上一个能打开的版本。如需帮助，请导出诊断信息，并将文件随报告一起发送。",
  "startup.recoveryHintLatest":
    "OpenBot 未找到能打开你数据的早期版本。请重试，或安装最新版本。如需帮助，请导出诊断信息，并将文件随报告一起发送。",
  "startup.recoveryHintDamagedData":
    "这台电脑上的 OpenBot 数据已损坏。其他版本的 OpenBot 也无法打开它。请不要删除数据文件夹：打开它并复制一份。然后导出诊断信息，并将文件随报告一起发送。",
  "startup.recoveryRetry": "重试",
  "startup.recoveryPreviousVersion": "下载上一个版本",
  "startup.recoveryLatestVersion": "下载最新版本",
  "startup.recoveryExportDiagnostics": "导出诊断信息",
  "startup.recoveryOpenDataFolder": "打开数据文件夹",
  "startup.recoveryQuit": "退出",
  "startup.recoveryDiagnosticsSaved": "诊断文件已保存。",
  "startup.recoveryActionFailed": "OpenBot 无法执行此操作。",
  "startup.databaseCheckTitle": "正在检查数据库",
  "startup.databaseCheckBody": "OpenBot 会在打开前检查你的数据。数据库较大时，这可能需要几分钟。",
} as const satisfies PartialTranslation<typeof source>;

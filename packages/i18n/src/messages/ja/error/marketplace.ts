import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/marketplace";

export const messages = {
  "error.marketplace.timezoneInvalid": "ローカルのタイムゾーンが無効です。",
  "error.marketplace.installedAgentMissing": "インストール済みのエージェントはもう存在しません。",
  "error.marketplace.differentListing":
    "このローカルエージェントは、別のマーケットプレイスのエージェントからインストールされました。",
  "error.marketplace.marketplaceAvatarInvalid": "マーケットプレイスのエージェントのアバターが無効です。",
  "error.marketplace.shareCardInvalid": "共有カードが無効です。",
  "error.marketplace.cannotPublish": "このエージェントは公開できません。",
  "error.marketplace.templateName": { other: "このエージェントに 1〜{count} 文字の名前を付けてください。" },
  "error.marketplace.templateRole": { other: "役割が {count} 文字を超えています。短くしてください。" },
  "error.marketplace.templateNoInstructions": "公開する前に、このエージェントに指示を追加してください。",
  "error.marketplace.templateInstructions": { other: "指示が {count} 文字を超えています。短くしてください。" },
  "error.marketplace.templateAvatar":
    "このエージェントのアバターが無効です。エージェントの設定でもう一度選んでください。",
  "error.marketplace.templateSkills": {
    other: "エージェントが公開できるスキルは {count} 個までです。いくつか削除してください。",
  },
  "error.marketplace.templateLocalSkills": {
    other: "エージェントが公開できるローカルスキルは {count} 個までです。いくつか削除してください。",
  },
  "error.marketplace.templateSkill": "スキル「{name}」は公開できません。名前と SKILL.md を確認してください。",
  "error.marketplace.templateRoutines": {
    other: "エージェントが公開できるルーティンは {count} 個までです。いくつか削除してください。",
  },
  "error.marketplace.templateRoutine": {
    other: "ルーティン「{name}」には {count} 文字以内の名前と指示が必要です。",
  },
  "error.marketplace.templateRoutineNoName": "名前なし",
  "error.marketplace.templateTooLarge":
    "このエージェントは大きすぎるため公開できません。指示、スキル、ルーティンを短くしてください。",
  "error.marketplace.linkInvalid": "エージェントのリンクが無効です。",
  "error.marketplace.changedSinceOpened":
    "このエージェントは開いた後に変更されました。新しいバージョンを確認するには、リンクをもう一度開いてください。",
  "error.marketplace.avatarInvalid": "エージェントのアバターが無効です。",
  "error.marketplace.secretInName": "公開する前に、名前からシークレットまたはメールアドレスを削除してください。",
  "error.marketplace.secretInTitle": "公開する前に、タイトルからシークレットまたはメールアドレスを削除してください。",
  "error.marketplace.secretInInstructions":
    "公開する前に、指示からシークレットまたはメールアドレスを削除してください。",
  "error.marketplace.secretInRoutine":
    "公開する前に、ルーティン「{name}」からシークレットまたはメールアドレスを削除してください。",
  "error.marketplace.secretInSkill":
    "公開する前に、スキル「{name}」からシークレットまたはメールアドレスを削除してください。",
  "error.marketplace.savedSecretInName":
    "名前の単語が、OpenBot が保持しているパスワードなどのシークレットと同じか、それを含んでいます。その単語かシークレットを変更してから、もう一度公開してください。",
  "error.marketplace.savedSecretInTitle":
    "タイトルの単語が、OpenBot が保持しているパスワードなどのシークレットと同じか、それを含んでいます。その単語かシークレットを変更してから、もう一度公開してください。",
  "error.marketplace.savedSecretInInstructions":
    "指示の単語が、OpenBot が保持しているパスワードなどのシークレットと同じか、それを含んでいます。その単語かシークレットを変更してから、もう一度公開してください。",
  "error.marketplace.savedSecretInRoutine":
    "ルーティン「{name}」の単語が、OpenBot が保持しているパスワードなどのシークレットと同じか、それを含んでいます。その単語かシークレットを変更してから、もう一度公開してください。",
  "error.marketplace.savedSecretInSkill":
    "スキル「{name}」の単語が、OpenBot が保持しているパスワードなどのシークレットと同じか、それを含んでいます。その単語かシークレットを変更してから、もう一度公開してください。",
  "error.marketplace.submissionInvalid": "申請内容を確認して、もう一度お試しください。",
  "error.marketplace.submissionPrivate": "申請前に機密情報とメールアドレスを削除してください。",
  "error.marketplace.submissionConflict": "次の変更を行う前に申請一覧を更新してください。",
  "error.marketplace.submissionVersion": "公開中のバージョンより新しいバージョンを入力してください。",
  "error.marketplace.listingLimit":
    "種類ごとに5件まで申請できます。新しいバージョンを送信するには、既存の申請を開いてください。",
  "error.marketplace.submissionLimit": "申請数の上限に達しました。しばらくしてからもう一度お試しください。",
  "error.marketplace.submissionUnavailable": "審査サービスを利用できません。しばらくしてからもう一度お試しください。",
  "error.marketplace.catalogLoadFailed": "マーケットプレイスを読み込めませんでした。もう一度お試しください。",
  "error.marketplace.templateUnreadable":
    "この共有エージェントを読み取れませんでした。所有者が削除した可能性があります。",
} as const satisfies PartialTranslation<typeof source>;

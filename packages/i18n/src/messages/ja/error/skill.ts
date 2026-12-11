import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/skill";

export const messages = {
  "error.skill.symlinks": "スキルパッケージにシンボリックリンクを含めることはできません。",
  "error.skill.expandedTooLarge": "展開後のスキルは 10 MB 未満である必要があります。",
  "error.skill.irregularEntry": "スキルパッケージに含められるのは通常のファイルとフォルダーのみです。",
  "error.skill.packageTooLarge": "スキルパッケージは 10 MB 未満である必要があります。",
  "error.skill.missingSkillFile": "スキルパッケージのルートに SKILL.md が必要です。",
  "error.skill.frontmatterMissing": "SKILL.md は YAML フロントマターで始まる必要があります。",
  "error.skill.metadataInvalid": "SKILL.md のメタデータが無効です。",
  "error.skill.nameAndDescriptionRequired": "SKILL.md には有効な名前と説明が必要です。",
  "error.skill.zipInvalid": "選択した ZIP は無効です。",
  "error.skill.fileCountInvalid": "スキルパッケージのファイル数が無効です。",
  "error.skill.slugInvalid": "このスキル名からは有効なスラッグを作成できません。",
  "error.skill.tooManyFiles": "スキルに含められるファイルは {limit} 個までです。",
  "error.skill.unsafeFile": "スキルパッケージに安全でないファイルが含まれています: {name}",
  "error.skill.markdownTooLarge": "SKILL.md が 256 KB を超えています。",
  "error.skill.markdownUnreadable": "SKILL.md を読み取れませんでした。",
  "error.skill.frontmatterInvalid": "SKILL.md のフロントマターが有効な YAML ではありません。",
  "error.skill.descriptionLength": "SKILL.md には 1〜{limit} 文字の説明が必要です。",
  "error.skill.nameMismatch": "SKILL.md にはフォルダー名と同じ「name: {slug}」が必要です。",
  "error.skill.draftExpired": "選択したスキルパッケージの有効期限が切れました。もう一度選択してください。",
  "error.skill.localHasNoVersion": "公開済みのバージョンがないローカルスキルがあります。",
  "error.skill.publishLocalFirst": "このエージェントを公開する前に、ローカルスキルを個別に公開してください。",
  "error.skill.bundleMismatch": "ダウンロードしたスキルが、署名済みのカタログ記録と一致しませんでした。",
  "error.skill.metadataMismatch": "ダウンロードしたスキルのメタデータがカタログと一致しません。",
  "error.skill.folderTaken": "このフォルダー名は、インストール済みの別のスキルが使用しています。",
  "error.skill.replaceModified": "このスキルにはローカルの変更があります。続けるには置き換えを確認してください。",
  "error.skill.removeModified": "このスキルにはローカルの変更があります。変更を削除するには削除を確認してください。",
  "error.skill.notFound": "スキルが見つかりません。",
  "error.skill.disableModified":
    "このスキルにはローカルの変更があります。無効にする前に、両方のプロバイダーのコピーを保存するか一致させてください。",
  "error.skill.disableDifferentChanges":
    "このスキルは2つの異なる方法で変更されています。エージェントに1つのバージョンだけを残すよう頼んでから、もう一度スキルをオフにしてください。",
  "error.skill.disableNeedsRepair": "このスキルを無効にするには、先に修復が必要です。",
  "error.skill.enableNeedsRepair": "このスキルを有効にするには、先に修復が必要です。",
  "error.skill.providerFolderOccupied":
    "このスキルのプロバイダーフォルダーは使用中です。有効にする前に、そのファイルを移動するか一致させてください。",
  "error.skill.chooseLocalAgent": "先にローカルエージェントを選択してください。",
  "error.skill.localLibraryUnavailable": "ローカルスキルライブラリを利用できません。",
  "error.skill.lockInvalid": "インストール済みスキルの記録が無効です。変更せずにそのままにしました。",
  "error.skill.installPathSymlink": "スキルのインストールパスにシンボリックリンクを含めることはできません。",
  "error.skill.duplicateSlug":
    "「{slug}」という名前のスキルが 2 つあります。公開する前にどちらかの名前を変更してください。",
  "error.skill.publishNeedsRepair": "{name} にはローカルの変更があるか、公開前に修復が必要です。",
  "error.skill.publishUntracked":
    "{name} は正確なバージョン追跡の導入前にインストールされました。公開する前にアップデートまたは修復してください。",
  "error.skill.tooManySkills": "エージェントに追加できるスキルは {limit} 個までです。",
  "error.skill.ownSkillExists":
    "このエージェントには {slug} という名前の独自のスキルがすでにあります。エージェントにそのスキルの名前の変更か削除を頼んでから、このスキルをもう一度追加してください。",
  "error.skill.managedSlug":
    "OpenBot はすべてのエージェントに独自の {slug} スキルを提供します。このスキルには別の名前を付けてください。",
  "error.skill.templateMarkdownTooLarge": "{name}: SKILL.md が 64 KB を超えています。公開する前に短くしてください。",
  "error.skill.localNoRevisions": "ローカルスキルに公開済みのリビジョンがありません。",
  "error.skill.localNotFound": "このローカルスキルは存在しません。ローカルスキルの一覧で ID を確認してください。",
  "error.skill.localRevisionNotFound":
    "このローカルスキルにはリビジョン {revision} がありません。最新のリビジョンは {latest} です。",
  "error.skill.localRevisionAhead":
    "このスキルのリビジョン {revision} はまだありません。最新のリビジョンは {latest} です。expectedRevision を {latest} にしてください。",
  "error.skill.localRevisionChanged":
    "このスキルはリビジョン {revision} の後に変更されました。最新のリビジョンは {latest} です。改訂する前に読んでください。",
  "error.skill.localNameTaken": "この名前のローカルスキルはすでに存在します。代わりにそのスキルを改訂してください。",
  "error.skill.localNameClash":
    "この名前とローカルスキル「{name}」は、どちらも「{slug}」になります。そのスキルを変更するには、改訂してください。新しいスキルを追加するには、この名前の英字または数字を変更してください。",
  "error.skill.localKeepName": "スキルを改訂するときは、スキル名を変更しないでください。",
  "error.skill.localRelativeFolder":
    "現在のエージェントのワークスペース内にある、相対パスのスキルフォルダーを使用してください。",
  "error.skill.localSourceOutside": "スキルのソースはエージェントのワークスペース内にある必要があります。",
  "error.skill.localSourceNotFolder": "スキルのソースはフォルダーである必要があります。",
  "error.skill.localMissingSkillFile": "スキルフォルダーのルートに SKILL.md が必要です。",
  "error.skill.pathSymlink": "スキルのパスにシンボリックリンクを含めることはできません。",
  "error.skill.folderNotRead":
    "{provider} は {folder} を読み込みません。このフォルダーを {target} にコピーしてください。",
  "error.skill.githubLinkInvalid": "GitHub のリポジトリかフォルダーへのリンクを貼り付けてください。",
  "error.skill.githubNotFound": "OpenBot は {repository} を開けません。リポジトリが非公開か、存在しません。",
  "error.skill.githubNoSkills": "{folder} に SKILL.md がありません。",
  "error.skill.githubUnavailable": "OpenBot は現在 GitHub を読み込めません。しばらくしてからもう一度お試しください。",
  "error.skill.githubRateLimited":
    "GitHub はアカウントなしで OpenBot が読み込める回数を制限しています。1 時間後にもう一度お試しください。",
  "error.skill.githubTooLarge":
    "OpenBot は {repository} のすべてのファイルを読み取れません。リポジトリが大きすぎます。",
  "error.skill.githubHostTooOld": "GitHub からスキルを追加するには、このサーバーを更新してください。",
  "error.skill.publishGithub": "{name} は GitHub のスキルです。公開できるのは自分で作成したスキルだけです。",
} as const satisfies PartialTranslation<typeof source>;

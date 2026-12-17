import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/workflow";

export const messages = {
  "error.workflow.missing": "このワークフローはもう存在しません。",
  "error.workflow.versionMissing": "このバージョンのワークフローはもう存在しません。",
  "error.workflow.annotation": "テキスト、メモ、図形には接続を付けられません。",
  "error.workflow.port": "このステップはこの種類の入力を受け取れません。",
  "error.workflow.unknownValue":
    "この OpenBot はステップの設定を認識できません。OpenBot を更新してから、もう一度お試しください。",
  "error.workflow.branch": "「はい」と「いいえ」の接続を持てるのは条件だけです。",
  "error.workflow.conditionBranch": "条件からの接続は、それぞれ「はい」か「いいえ」である必要があります。",
  "error.workflow.duplicateEdge": "この 2 つのステップにはすでにこの接続があります。",
  "error.workflow.serverTooOld":
    "このサーバーはワークフローに対応していません。サーバーを実行しているコンピューターの OpenBot を更新してください。",
  "error.workflow.newerSteps":
    "このワークフローには新しいバージョンの OpenBot のステップがあります。変更するには OpenBot を更新してください。",
  "error.workflow.nodeUnsupported":
    "このバージョンの OpenBot では、画像、ファイル、メッセージのステップはまだ実行できません。",
  "error.workflow.approvalAlone":
    "承認ステップは単独で実行できません。ワークフローを実行するか、このステップから実行してください。",
  "error.workflow.interrupted": "このステップの実行中に OpenBot が停止しました。もう一度実行してください。",
  "error.workflow.agentMissing": "このステップのエージェントを選択してください。",
  "error.workflow.handoffFailed": "OpenBot はこのステップをエージェントに送信できませんでした。",
  "error.workflow.agentStepEnded": "エージェントが回答する前に、このステップのメッセージが削除されました。",
  "error.workflow.agentStepStopped":
    "エージェントはこのステップに回答する前に停止しました。ステップをもう一度実行してください。",
  "error.workflow.conditionUnclear": "モデルが「はい」か「いいえ」で回答しませんでした。",
  "error.workflow.answerInvalid":
    "回答に、このステップが求めるフィールドがありませんでした: {fields}。ステップをもう一度実行してください。",
  "error.workflow.answerSetup":
    "このワークフローの回答フィールドにここで問題があります: {fields}。ワークフローを修正してから、ステップをもう一度実行してください。",
  "error.workflow.answerSourceEnded":
    "これらのフィールドには値がありません。値を渡すステップが完了しなかったためです: {fields}。先にそのステップをもう一度実行してください。",
  "error.workflow.runInputInvalid":
    "実行の入力がトリガーの回答フィールドに合いません: {fields}。これらのフィールドを持つ JSON オブジェクトを 1 つ送信してください。",
  "error.workflow.sourceNotDone":
    "前のステップが前回の実行で失敗したか停止しました。先にそのステップをもう一度実行してください。",
  "error.workflow.checkInvalid": "このステップのチェックが無効です。修正してから、ステップをもう一度実行してください。",
  "error.workflow.modelFailed": "モデルが回答できませんでした。ステップをもう一度実行してください。",
  "error.workflow.modelTimedOut":
    "モデルが時間内に回答しませんでした。このステップの推論レベルを下げるか、より速いモデルを選んでから、もう一度実行してください。",
  "error.workflow.modelToolUse":
    "モデルがツールを使おうとしましたが、このステップはテキストでしか回答できません。ステップをもう一度実行するか、別のモデルを選んでください。",
  "error.workflow.modelImageUnsupported":
    "このステップのモデルは画像を読み取れません。画像を読み取れるモデルを選ぶか、画像の接続を外してください。",
  "error.workflow.modelImageType":
    "モデルのステップが読み取れる画像は PNG、JPEG、GIF、WebP だけです。これらの形式の画像を接続してください。",
  "error.workflow.modelUnavailable": "このステップのモデルは利用できません。このステップに別のモデルを選んでください。",
  "error.workflow.providerBusy": "プロバイダーが混み合っています。数分待ってから、ステップをもう一度実行してください。",
  "error.workflow.providerOffline":
    "OpenBot がプロバイダーに接続できませんでした。インターネット接続を確認してから、ステップをもう一度実行してください。",
  "error.workflow.providerBilling":
    "アカウントにクレジットがないか、プランにこのモデルが含まれていません。プランを確認するか、別のモデルを選んでください。",
  "error.workflow.modelRefused":
    "プロバイダーはこのアカウントでこのモデルを許可していません。別のモデルを選んでください。",
  "error.workflow.modelRefusedReason":
    "別のモデルを選んでください。プロバイダーはこのアカウントでこのモデルを許可していません:「{reason}」",
  "error.workflow.contentBlocked":
    "プロバイダーが入力をブロックしました。入力またはプロンプトを変えてから、ステップをもう一度実行してください。",
  "error.workflow.inputTooLong": "入力がこのモデルには長すぎます。短くするか、別のモデルを選んでください。",
  "error.workflow.requestRefused": "プロバイダーがこのステップを受け付けませんでした。別のモデルを選んでください。",
  "error.workflow.requestRefusedReason":
    "別のモデルを選んでください。プロバイダーがこのステップを受け付けませんでした:「{reason}」",
  "error.workflow.providerRefused":
    "別のモデルを選ぶか、ステップをもう一度実行してください。プロバイダーの応答:「{reason}」",
  "error.workflow.modelBusy": "別のモデルリクエストが実行中です。しばらくしてからステップを再実行してください。",
  "error.workflow.mediaFailed": "モデルが画像または動画を作成できませんでした。ステップをもう一度実行してください。",
  "error.workflow.mediaNotMade": "モデルは画像または動画を作成しませんでした。モデルの回答: {answer}",
  "error.workflow.pictureMissing": "画像はサーバーにありません。もう一度送信してください。",
  "error.workflow.pictureType": "PNG、JPEG、WebP の画像を使用してください。",
  "error.workflow.assetType":
    "PNG、JPEG、WebP の画像、MP4、MOV の動画、または MP3、M4A、WAV、AAC、OGG、FLAC の音声ファイルを使用してください。",
  "error.workflow.mediaInputMissing": "前のステップの画像を利用できません。そのステップをもう一度実行してください。",
  "error.workflow.mediaEmptyRequest": "説明を書くか、前のステップを実行して、テキストか画像が届くようにしてください。",
  "error.workflow.mediaInputNotImage":
    "このステップは画像のみを受け取り、動画は受け取れません。動画からの接続を削除してください。",
  "error.workflow.mediaInputNotClip":
    "この入力は動画と音声ファイルのみを受け取ります。ファイルからの接続を削除してください。",
  "error.workflow.stepMissing": "このステップはもう存在しません。",
  "error.workflow.nodeMissing": "この手順はワークフローにありません。",
  "error.workflow.runMissing": "この実行はもう存在しません。",
  "error.workflow.queuedMissing": "この待機中のイベントはもうありません。",
  "error.workflow.githubItemBusy":
    "この Issue またはプルリクエストの実行がまだ開いています。その実行が終わると、このイベントが始まります。",
  "error.workflow.notRetryable": "再実行できるのは、失敗または停止したステップだけです。",
  "error.workflow.noDecision": "このステップは判断を待っていません。",
  "error.workflow.outputPlaceMissing": "この出力のメッセージングの投稿先を選んでください。",
  "error.workflow.outputChannelMissing": "この出力のチャンネルを選んでください。",
  "error.workflow.outputChannelFailed":
    "OpenBot は結果をチャンネルに投稿できませんでした。ステップをもう一度実行してください。",
  "error.workflow.discordNoMessage":
    "この出力は実行を開始した Discord メッセージに対して動作します。Discord のメンションから実行を開始するか、「チャンネルに投稿」を選んでください。",
  "error.workflow.slackNoMessage":
    "この出力は実行を開始した Slack メッセージに対して動作します。Slack のメンションから実行を開始するか、「チャンネルに投稿」を選んでください。",
  "error.workflow.telegramNoMessage":
    "この出力は実行を開始した Telegram メッセージに対して動作します。Telegram のメンションから実行を開始するか、「チャットに投稿」を選んでください。",
  "error.workflow.emailNoMessage":
    "この出力は実行を開始したメールに返信します。このメールボックスの新着メールから実行を開始するか、「新規メール」を選んでください。",
  "error.workflow.emailNoRecipient": "宛先にアドレスを追加してください。",
  "error.workflow.emailNoSubject": "メールの件名を追加してください。",
  "error.workflow.emailMailboxGone":
    "この出力のメールボックスは削除されています。メールボックスをもう一度選んでください。",
  "error.workflow.emailOff":
    "OpenBot は現在メールボックスに接続できません。「メール」でメールボックスを確認してから、もう一度お試しください。",
  "error.workflow.emailRefused": "メールサーバーがメールを拒否しました。アドレスとメールのサイズを確認してください。",
  "error.workflow.emailUncertain":
    "メールが送信の途中で止まりました。送信済みの可能性があります。もう一度試す前に「送信済み」フォルダーを確認してください。",
  "error.workflow.emailDisabled":
    "このサーバーではメールがオフです。オーナーまたは管理者がサーバー設定でオンにできます。",
  "error.workflow.outputConnectionOff":
    "この出力のメッセージング接続はオフか、削除されています。投稿先をもう一度選んでください。",
  "error.workflow.outputNotRunning":
    "メッセージング接続は現在動作していません。動作しているときにもう一度試してください。",
  "error.workflow.outputRefused": "投稿先が投稿を拒否しました。OpenBot がそこに投稿できることを確認してください。",
  "error.workflow.outputUncertain":
    "投稿が途中で止まりました。一部がすでに投稿先にある可能性があります。もう一度試す前に確認してください。",
  "error.workflow.tooLarge":
    "このワークフローは大きすぎるため保存できません。描画や長いテキストを一部削除してから、もう一度お試しください。",
  "error.workflow.tooLargeToSend":
    "このワークフローは大きすぎるため、別のコンピューターに送信できません。サーバーを実行しているコンピューターで開いてください。",
  "error.workflow.webhookMissing":
    "このステップは Webhook トリガーではありません。ワークフローを保存してから、もう一度お試しください。",
  "error.workflow.githubActionMissing": "この出力が GitHub で行う操作を選択してください。",
  "error.workflow.githubRepositoryMissing": "この出力のリポジトリを選択してください。",
  "error.workflow.githubItemMissing":
    "この出力には Issue もプルリクエストもありません。GitHub イベントから実行を開始するか、入力に番号を入れてください。",
  "error.workflow.githubItemOtherRepository":
    "GitHub イベントは {eventRepository} からのものですが、この出力は {repository} に設定されています。リポジトリを「トリガーと同じ」にするか、入力に番号を入れてください。",
  "error.workflow.githubPullRequestOnly": "この操作はプルリクエストでのみ使えます。",
  "error.workflow.githubTextMissing":
    "この出力には送信するテキストがありません。テキストを書くステップを接続してください。",
  "error.workflow.githubEventText":
    "この出力はトリガーの未加工のイベントを送信できません。トリガーとこの出力の間にエージェントを置いてください。",
  "error.workflow.githubChoiceMissing": "この出力のラベルまたはユーザーを選択してください。",
  "error.workflow.githubChoseNothing": "モデルはこのリポジトリのラベルもユーザーも選択しませんでした。",
  "error.workflow.githubNotConnected": "このワークフローを実行するコンピューターで GitHub に接続してください。",
  "error.workflow.githubNoAccess":
    "OpenBot GitHub App はこのリポジトリまたは項目を参照できません。GitHub を開いてアクセスを許可してください。",
  "error.workflow.githubNoWrite":
    "OpenBot GitHub App はこのリポジトリを変更できません。GitHub を開いてアクセスを許可してください。",
  "error.workflow.githubLocked": "この会話は GitHub でロックされています。",
  "error.workflow.githubRefused": "GitHub が変更を拒否しました: {detail}",
  "error.workflow.githubUnreachable": "OpenBot は GitHub に接続できませんでした。ステップをもう一度実行してください。",
  "error.workflow.githubUncertain":
    "変更が途中で止まりました。GitHub にすでに反映されている可能性があります。ステップを再実行する前に GitHub を確認してください。",
  "error.workflow.githubNoEvent": "このトリガーが開始する Issue またはプルリクエストが GitHub にありません。",
  "error.workflow.sunraSignIn": "Sunra のモデルを使うには、アプリで Sunra にサインインしてください。",
  "error.workflow.sunraNoCredits":
    "Sunra アカウントのクレジットが足りません。sunra.ai/pricing でクレジットを追加してから、ステップをもう一度実行してください。",
  "error.workflow.sunraNeedsPlan":
    "この Sunra モデルには Sunra のプランが必要です。sunra.ai/pricing でプランを選ぶか、別のモデルを選んでください。",
  "error.workflow.sunraTeamInputs":
    "Sunra は個人アカウントでのみ入力画像を使います。Sunra で個人アカウントを選ぶか、画像の接続を外してください。",
  "error.workflow.sunraFailed": "Sunra がファイルを作成できませんでした: {reason}",
  "error.workflow.sunraTimeout":
    "Sunra が時間内にファイルを完成できませんでした。ステップをもう一度実行する前に、sunra.ai の OpenBot プロジェクトを確認してください。",
  "error.workflow.higgsfieldSignIn": "Higgsfield のモデルを使うには、アプリで Higgsfield にサインインしてください。",
  "error.workflow.higgsfieldNoCredits":
    "Higgsfield アカウントのクレジットが足りません。higgsfield.ai/pricing でクレジットを追加してから、ステップをもう一度実行してください。",
  "error.workflow.higgsfieldNeedsPlan":
    "この Higgsfield モデルには Higgsfield のプランが必要です。higgsfield.ai/pricing でプランを選ぶか、別のモデルを選んでください。",
  "error.workflow.higgsfieldBlocked":
    "Higgsfield のコンテンツチェックで止められたため、ファイルは作成されませんでした。プロンプトか入力画像を変更してから、ステップをもう一度実行してください。",
  "error.workflow.higgsfieldFailed": "Higgsfield がファイルを作成できませんでした: {reason}",
  "error.workflow.higgsfieldTimeout":
    "Higgsfield が時間内にファイルを完成できませんでした。ステップをもう一度実行する前に、higgsfield.ai の履歴を確認してください。",
} as const satisfies PartialTranslation<typeof source>;

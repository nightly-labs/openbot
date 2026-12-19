import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/agent";

export const messages = {
  "error.agent.followUpsChange":
    "プロアクティブの設定を変更できませんでした。アクセス権を確認してもう一度お試しください。",
  "error.agent.followUpsStale": "別の端末でプロアクティブが変更されました。再読み込みしてください。",
  "error.agent.followUpsRead": "プロアクティブを読み込めませんでした。",
  "error.agent.historyUnavailable":
    "このリクエストでは履歴を利用できません。最近の履歴をもう一度読み取るか、チャンネルの作業には channel_history を使用してください。",
  "error.agent.historyArgumentsInvalid":
    "履歴の引数が正しくありません: {detail} 引数を修正して再試行してください。スキーマは openbot.tool_describe で取得できます。",
  "error.agent.browserArgumentsInvalid":
    "ブラウザーの引数が正しくありません ({tool}): {detail} {hint}引数を修正して再試行してください。スキーマは openbot.tool_describe で取得できます。",
  "error.agent.browserArgumentsInvalidUser":
    "エージェントが無効なブラウザー引数を使いました。呼び出しを修正して続けます。",
  "error.agent.browserArgumentsHintUrlWithoutTab":
    "新しいページを開くには url だけを指定して open を呼び出してください。既存のタブで URL を開くには list_tabs を呼び出し、次に tabId と url で navigate を呼び出してください。 ",
  "error.agent.toolRequestInvalid":
    "ツール検出の引数が無効です。宣言されたスキーマと、元の修飾されたツール名を使用してください。",
  "error.agent.toolCallArgumentsNotObject":
    "ツールは実行されませんでした。tool_call の arguments はテキストではなく JSON オブジェクトにする必要があります。arguments をオブジェクトにして、もう一度呼び出してください。",
  "error.agent.toolCallDiscoveryTool":
    "ツールは実行されませんでした。tool_call では openbot.tool_search と openbot.tool_describe を実行できません。同じ引数で直接呼び出してください。",
  "error.agent.toolCallEnvelopeKeys":
    "ツールは実行されませんでした。tool_call が受け付けるのは name と arguments だけです。ツールの引数をオブジェクトとして arguments に入れ、もう一度呼び出してください。",
  "error.agent.toolCallMissingName":
    "ツールは実行されませんでした。tool_call に name がありません。tool_search が返す完全修飾名（例: openbot.history_read）を name に入れて、もう一度呼び出してください。",
  "error.agent.toolCallUnknownTool":
    "ツールは実行されませんでした。tool_call はこの名前のツールを見つけられませんでした。tool_search が返す正確な完全修飾名（例: openbot_browser.snapshot）を使ってください。",
  "error.agent.toolCallUnknownToolSuggest":
    "ツールは実行されませんでした。tool_call はこの名前のツールを見つけられませんでした。完全修飾名は {name} の可能性があります。その場合は、その名前でもう一度呼び出してください。",
  "error.agent.toolCallNullValue":
    "ツールは実行されませんでした。{name} は {paths} にオブジェクトまたはリストを必要としますが、これらのリスト項目はすべて null として届きました。もう一度呼び出し、それぞれの項目をその JSON を含む文字列として渡してください。",
  "error.agent.toolDescribeUnknownNames":
    "tool_describe は {names} という名前の OpenBot ツールを見つけられませんでした。openbot.tool_search が一覧にする OpenBot とブラウザーのツールだけを説明し、MCP ツールは説明しません。",
  "error.agent.toolDescribeDiscoveryNames":
    "{names} は直接呼び出してください。tool_describe は検索ツールを説明しません。",
  "error.agent.routineScheduleArgumentsInvalid":
    "ルーティンのスケジュールが無効です: {detail} スケジュールを修正して再試行してください。スキーマは openbot.tool_describe で取得できます。",
  "error.agent.approvalWhileDeleting": "エージェントの削除中は承認できません。",
  "error.agent.accessLocalOnly":
    "エージェントへのアクセスは、そのエージェントを実行しているコンピューターでのみ変更できます。",
  "error.agent.duplicateCleanupFailed": "エージェントの複製に失敗し、不完全なコピーを削除できませんでした。",
  "error.agent.commitEffectsFailed": "トランザクションはコミットされましたが、保存された効果の適用に失敗しました。",
  "error.agent.settingsLocalOnly":
    "エージェントの設定は、そのエージェントを実行しているコンピューターでのみ変更できます。",
  "error.agent.skillsLocalOnly": "スキルは、エージェントを実行しているコンピューターでのみ変更できます。",
  "error.agent.addLocalOnly": "エージェントは、それを実行するコンピューターでのみ追加できます。",
  "error.agent.joinedServerUpdate": "参加中のサーバーのエージェントはここから更新できません。",
  "error.agent.searchQueryRequired": "検索語句が必要です。",
  "error.agent.searchTimedOut": "検索に時間がかかりすぎました。より具体的な語句で、もう一度お試しください。",
  "error.agent.searchBusy": "実行中の検索が多すぎます。少し待ってから、もう一度お試しください。",
  "error.agent.messageTooLong": "メッセージが長すぎます。",
  "error.agent.messageOrAttachmentRequired": "メッセージまたは添付ファイルが必要です。",
  "error.agent.promptAnswersTooLong": "回答が長すぎます。",
  "error.agent.gone": "このエージェントはもう存在しません。",
  "error.agent.instructionsTooLarge":
    "指示ファイルが大きすぎるため、ここでは開けません。テキストエディタで短くしてください。",
  "error.agent.instructionsOutside":
    "指示ファイルがエージェントのワークスペース外を指しているため、OpenBot では開きません。",
  "error.agent.instructionsReadFailed": "指示ファイルを読み込めませんでした。",
  "error.agent.instructionsSaveFailed": "指示ファイルを保存できませんでした。",
  "error.agent.profileGenerationBusy": "プロフィールの生成中です。しばらくしてからもう一度お試しください。",
  "error.agent.instructionsChanged":
    "エージェントが指示ファイルを変更しました。最後の変更は保存されていません。もう一度変更してください。",
  "error.agent.initialMessageRequired": "最初のメッセージが必要です。",
  "error.agent.initialMessageTooLong": "最初のメッセージが長すぎます。",
  "error.agent.setupCleanupFailed": "エージェントのセットアップに失敗し、不完全なエージェントを削除できませんでした。",
  "error.agent.modelUnavailable": "選択したエージェントのモデルを使用できません。",
  "error.agent.modelProviderNotConnected":
    "選択したエージェントのモデル「{model}」を使用できません: {provider} が接続されていません。",
  "error.agent.modelProviderFailed":
    "選択したエージェントのモデル「{model}」を使用できません。{provider} でエラーが発生しています: {detail}",
  "error.agent.modelProviderFailedCheck":
    "選択したエージェントのモデル「{model}」を使用できません。「サーバーの設定」>「プロバイダー」で {provider} を確認してから、もう一度お試しください。最後のエラー: {detail}",
  "error.agent.modelProviderSignInRequired":
    "選択したエージェントのモデル「{model}」を使用できません: {provider} へのサインインが必要です。{provider} にサインインしてから、もう一度お試しください。",
  "error.agent.modelProviderNotInstalled":
    "選択したエージェントのモデル「{model}」を使用できません: {provider} がインストールされていません。",
  "error.agent.modelProviderOutdated":
    "選択したエージェントのモデル「{model}」を使用できません: {provider} の更新が必要です。",
  "error.agent.modelListEmpty":
    "選択したエージェントのモデル「{model}」を使用できません: {provider} はモデルを 1 つも返しませんでした。最後のエラー: {detail}",
  "error.agent.modelListEmptyNoError":
    "選択したエージェントのモデル「{model}」を使用できません: {provider} はモデルを 1 つも返しませんでした。",
  "error.agent.modelNotInProviderList":
    "選択したエージェントのモデル「{model}」を使用できません: {provider} のモデル一覧にありません。",
  "error.agent.modelVariantNotListed":
    "選択したエージェントのモデル「{model}」を使用できません: {provider} のモデル一覧にありません。{provider} がこのモデルに用意している値を使ってください: {models}",
  "error.agent.modelProviderMismatch": "選択したモデルはそのプロバイダーのものではありません。",
  "error.agent.modelNotListed": "モデル「{model}」は使用できません。使用できるモデル: {models}。",
  "error.agent.providerNotListed":
    "現在 {provider} のモデルを使用できません。list_models を呼び出して、使用できるモデルを確認してください。",
  "error.agent.providerNotReady": "{provider} は現在実行できません: {reason} ユーザーが {settings} で解決します。",
  "error.agent.providerOff": "{provider} はオフです。ユーザーが {settings} でオンにします。",
  "error.agent.creatorModelNotListed":
    "あなたのモデル「{model}」は現在モデル一覧にないため、新しいエージェントはこのモデルで開始できません。数秒後にもう一度試すか、list_models に表示されるモデルを provider と model に指定してください。",
  "error.agent.reasoningEffortUnsupported":
    "モデル「{model}」は推論レベル「{effort}」に対応していません。対応している推論レベル: {efforts}。",
  "error.agent.reasoningEffortNotConfigurable":
    "モデル「{model}」には推論レベルの設定がないため、推論レベルを変更できません。",
  "error.agent.noStartingModelInSettings":
    "{provider} に使用できるモデルがなく、サインイン済みのほかのプロバイダーにもありません。プロバイダーにサインインするか、サーバー設定 → プロバイダーでデフォルトのプロバイダーを変更してください。",
  "error.agent.noStartingModel":
    "{provider} に使用できるモデルがなく、サインイン済みのほかのプロバイダーにもありません。プロバイダーにサインインするか、「プロバイダーと権限」でデフォルトのプロバイダーを変更してください。",
  "error.agent.waitBeforeProviderChange":
    "プロバイダーを変更する前に、実行中のターンとキューが終わるまでお待ちください。",
  "error.agent.waitForTasksBeforeProviderChange":
    "このエージェントのタスクが実行中です。プロバイダーを変更する前に、タスクの完了を待つか、タスクを停止してください。",
  "error.agent.waitBeforeClearContext":
    "新しいチャットを始める前に、実行中のターンとキューが終わるまでお待ちください。",
  "error.agent.waitBeforeCompactContext":
    "コンテキストを圧縮する前に、実行中のターンとキューが終わるのを待ってください。",
  "error.agent.waitBeforeDeleteHistory": "履歴を削除する前に、実行中のターンとキューが終わるまでお待ちください。",
  "error.agent.compactContextUnavailable": "このエージェントは今コンテキストを圧縮できません。",
  "error.agent.unknown": "不明なエージェントです: {id}",
  "error.agent.onlyUserWidensSettings":
    "エージェントにフルアクセスを与える、または Computer Use をオンにできるのはユーザーだけです。エージェントの設定で変更するようユーザーに依頼してください。",
  "error.agent.queuedMessageCreateFailed": "キューに入れるメッセージを作成できません。",
  "error.agent.messageUnavailable": "このメッセージはもう使用できません。",
  "error.agent.hostLimit": "1 つのホストに置けるエージェントは {limit} 個までです。",
  "error.agent.changedWhileDuplicating": "複製中にエージェントが変更されました。もう一度お試しください。",
  "error.agent.duplicatedAgentGone": "複製したエージェントはもう存在しません。",
  "error.agent.stateCorrupt":
    "エージェントの状態が破損しているか、新しいバージョンの OpenBot のものです。上書きしません。",
  "error.agent.oldRoleField":
    "保存されたエージェントのプロフィールは古い role フィールドを使用しています。OpenBot を起動する前にデータを更新してください。",
  "error.agent.duplicateIds": "エージェントの状態に重複したエージェント ID があります。上書きしません。",
  "error.agent.copyNameFailed": "OpenBot はエージェントのコピーに固有の名前を作成できませんでした。",
  "error.agent.endpointRemoved":
    "このエージェントが使用していたエンドポイントは削除されました。別のモデルを選択してください。",
  "error.agent.turnStalled":
    "{provider} が応答しなくなったため、OpenBot はこのターンを終了しました。メッセージをもう一度送信するか、別のモデルを選択してください。",
  "error.agent.stepStalled":
    "ステップ「{detail}」が長い間進まなかったため、OpenBot はこのターンを終了しました。メッセージをもう一度送信してください。",
  "error.agent.promptCancelled":
    "{provider} が開始前にこのメッセージをキャンセルしました。メッセージをもう一度送信してください。",
  "error.agent.toolLoopStopped":
    "{provider} が失敗した手順を何度も繰り返したため、OpenBot はこのターンを停止しました。メッセージをもう一度送信するか、別のモデルを選択してください。",
  "error.agent.repeatedStepStopped":
    "{provider} が同じ手順を何度も繰り返したため、OpenBot はこのターンを停止しました。メッセージをもう一度送信するか、別のモデルを選択してください。",
  "error.agent.answerCutOff":
    "エージェントが回答を終える前に停止したため、回答は完全ではありません。メッセージをもう一度送信してください。",
  "error.agent.compactionConnectionLost":
    "エージェントがコンテキストを圧縮している間に接続が切れたため、タスクが停止しました。インターネット接続を確認してから、メッセージを送って続けてください。",
  "error.agent.compactionConnectionLostAddress":
    "エージェントがコンテキストを圧縮している間に接続が切れたため、タスクが停止しました。インターネット接続を確認してください。{provider} の設定の「変数」にある {variable} が、モデルサービスの API アドレス（多くの場合 /v1 で終わります）であることも確認してください。その後、メッセージを送信してください。",
  "error.agent.compactionLoopStopped":
    "{provider} がコンテキストを何度も圧縮しましたが、毎回いっぱいのままで続行できなかったため、OpenBot はこのターンを停止しました。より大きなコンテキストウィンドウを持つモデルを選んでください。{provider} が圧縮するタイミングをあなたかエージェントが変更した場合は、その変更を元に戻してください。",
  "error.agent.compactionLoopFreshSession":
    "{provider} がコンテキストを何度も圧縮しましたが、毎回いっぱいのままで続行できなかったため、OpenBot はこのターンを停止しました。次のメッセージで、このチャットに新しい {provider} セッションが始まります。エージェントは以前の作業の一部の詳細を忘れることがあるため、重要なことはもう一度伝えてください。",
  "error.agent.compactionRepeatStopped":
    "ファイルまたはツールの結果がモデルのコンテキストウィンドウに収まらないため、{provider} は 1 回のターンでこのチャットを何度も短縮する必要がありました。OpenBot はこのターンを停止しました。ファイルの小さな部分を読むようにエージェントに依頼するか、より大きなコンテキストウィンドウを持つモデルを選択してください。",
  "error.agent.selectedGone": "選択したエージェントはもう存在しません。",
  "error.agent.profileEndpointsChanged": "生成中にカスタムエンドポイントが変更されました。もう一度お試しください。",
  "error.agent.profileInvalid": "プロバイダーが無効なプロフィールを返しました。指示を修正してみてください。",
  "error.agent.profileSectionUnavailable":
    "生成されたセクションを使用できません。もう一度試すか、セクションを手動で選択してください。",
  "error.agent.profileTimedOut": "プロフィールの生成がタイムアウトしました。もう一度お試しください。",
  "error.agent.profileDisconnected": "プロフィールの生成中にプロバイダーの接続が切れました。",
  "error.agent.profileToolUse": "プロバイダーがツールを使用しようとしました。指示を修正してみてください。",
  "error.agent.profileFailed": "プロバイダーはプロフィールを生成できませんでした。もう一度お試しください。",
  "error.agent.profileTooLarge": "生成されたプロフィールが大きすぎます。短い指示でお試しください。",
  "error.agent.profileNotStarted": "プロバイダーはプロフィールの生成を開始できませんでした。",
  "error.agent.deletionBusy": "エージェントの削除はすでに実行中です。",
  "error.agent.stopBeforeDelete": "削除する前に、エージェントを停止し、キュー内のメッセージをキャンセルしてください。",
  "error.agent.deleteIncomplete":
    "エージェントのデータを完全には削除できませんでした。エージェントの削除を再試行してください。",
  "error.agent.deleteFolderInUse":
    "別のエージェントの作業がまだこのエージェントのフォルダを使っています。その作業が終わったとき、または OpenBot を再起動したあとに、もう一度削除してください。",
  "error.agent.deleteFolderLocked":
    "別のプログラム（エージェントが起動したプログラムなど）がまだこのエージェントのフォルダを使っています。そのプログラムを閉じるか、このエージェントが動いているコンピューターを再起動してから、もう一度エージェントを削除してください。",
  "error.agent.deleteFolderNoPermission":
    "OpenBot には、このエージェントのフォルダにある一部のファイルを削除する権限がありません。このエージェントが動いているコンピューターの管理者にそれらのファイルを削除してもらってから、もう一度エージェントを削除してください。",
  "error.agent.deleteWhenFolderFree":
    "別のエージェントの作業がまだこのエージェントのフォルダを使っています。その作業が終わると、OpenBot がこのエージェントを削除します。",
  "error.agent.duplicationBusy": "このエージェントはすでに複製中です。",
  "error.agent.waitBeforeDuplicate": "複製する前に、エージェントが終わるまで待ち、キューを空にしてください。",
  "error.agent.saveOtherAgent": "この保存は別のエージェントのものです。",
  "error.agent.savedGone": "保存したエージェントはもう存在しません。",
  "error.agent.storedProfileUnreadable":
    "保存されたエージェントのプロフィールに読み取れない「{field}」の値があります。OpenBot を起動する前にデータを更新してください。",
  "error.agent.storedProfileUnreadableId":
    "保存されたエージェントのプロフィール {id} に読み取れない「{field}」の値があります。OpenBot を起動する前にデータを更新してください。",
  "error.agent.queueEditRejected": "キューの編集が拒否されました: {reason}",
  "error.agent.computerUseLocalOnly": "Computer Use は、エージェントを実行しているコンピューターでのみ変更できます。",
  "error.agent.automationLocalOnly":
    "ローカルスクリプトは、エージェントを実行しているコンピューターでのみ許可できます。",
  "error.agent.newChatLocalOnly":
    "新しいチャットの開始を許可できるのは、エージェントを実行しているコンピューターだけです。",
  "error.agent.quickAcknowledgementLocalOnly":
    "この設定を変更できるのは、エージェントを実行しているコンピューターだけです。",
  "error.agent.sideQuestionBusy": "実行中のサイド質問が多すぎます。しばらくしてからもう一度お試しください。",
  "error.agent.sideQuestionFailed": "エージェントはサイド質問に回答できませんでした。もう一度お試しください。",
  "error.agent.webSearchSignIn": "Web 検索には ChatGPT アカウントでの Codex へのサインインが必要です。",
  "error.agent.webSearchBusy": "実行中の検索とサイド質問が多すぎます。少し待ってからもう一度お試しください。",
  "error.agent.webSearchFailed": "Web 検索が完了しませんでした。もう一度お試しください。",
  "error.agent.busyMessageModeLocalOnly":
    "エージェントの作業中のメッセージの扱いは、エージェントを実行しているコンピューターでのみ設定できます。",
  "error.agent.backupModelsLocalOnly":
    "バックアップモデルは、エージェントを実行しているコンピューターでのみ設定できます。",
  "error.agent.backupModelsAtLimit":
    "今は引き継げる予備モデルがありません。どの予備モデルも利用上限に達したか、少し前に失敗しました。同じアカウントのモデルは上限を共有することがあります。今すぐ続けるには、別のプロバイダーまたは別のアカウントの予備モデルを追加するか、上限のリセットを待ってください。",
  "error.agent.backupModelsWorkspaceOnly":
    "今は引き継げる予備モデルがありません。Windows と Linux では、このエージェントの予備モデルは「ワークスペースのみ」では動作しません。今すぐ続けるには、エージェント設定で権限を「フルアクセス」に変更するか、Claude または ChatGPT の予備モデルを追加するか、上限のリセットを待ってください。",
  "error.agent.taskLimitLocalOnly": "タスクの上限は、エージェントを実行しているコンピューターでのみ設定できます。",
  "error.agent.localScriptsOff": "このエージェントはローカルスクリプトを許可していません。",
  "error.agent.localScriptsRateLimited":
    "過去 1 時間に、ローカルスクリプトがこのエージェントに {limit} 件のメッセージまたはルーティンのリクエストを送信しました。後でもう一度お試しください。",
  "error.agent.automationOff": "このエージェントは、ローカルスクリプトによるルーティンの実行を許可していません。",
  "error.agent.automationPayloadTooLong": "ペイロードが {limit} 文字を超えています。",
  "error.agent.automationRateLimited":
    "過去 1 時間に、ローカルスクリプトがこのエージェントのルーティンを {limit} 回実行しました。後でもう一度お試しください。",
  "error.agent.workspaceOnlyMacOnly":
    "このプロバイダーの「ワークスペースのみ」は macOS でのみ利用できます。エージェントの設定で「フルアクセス」を選んでください。",
  "error.agent.lowMemory":
    "このサーバーはメモリーが不足しています。メッセージはキューで待機し、メモリーが空くと開始します。より大きいプランにすると、サーバーのメモリーが増えます。",
  "error.agent.lowMemoryServer":
    "このサーバーはメモリーが不足しています。メッセージはキューで待機し、メモリーが空くと開始します。",
  "error.agent.workspaceOnlyToolMissing":
    "「ワークスペースのみ」には {tool} が必要ですが、OpenBot は見つけられませんでした。インストールするか、エージェントの設定で「フルアクセス」を選んでください。",
  "error.agent.codexSandboxUnavailable":
    "「ワークスペースのみ」には Codex のサンドボックスが必要ですが、このコンピューターでは Codex がサンドボックスを開始できないため、エージェントのコマンドが失敗します。エージェントの設定で「事前に確認」か「フルアクセス」を選んでください。",
  "error.agent.codexSandboxLinkRefused":
    "このエージェントのフォルダーの1つは、「ワークスペースのみ」のエージェントが変更できるリンクを経由しているため、「ワークスペースのみ」では使えません。そのリンクを削除するか、エージェント設定で「事前に確認」または「フルアクセス」を選んでください。",
  "error.agent.claudeSandboxUnavailable":
    "「ワークスペースのみ」には Claude のサンドボックスが必要ですが、このコンピューターでは Claude がサンドボックスを開始できません: {reason}。エージェントの設定で「フルアクセス」か別のプロバイダーを選んでください。",
  "error.agent.claudeNoSandbox":
    "このコンピューターでは Claude がサンドボックスを使えないため、「ワークスペースのみ」は使えません。エージェントの設定で「フルアクセス」か別のプロバイダーを選んでください。",
  "error.agent.claudeSandboxBlocked":
    "「ワークスペースのみ」には Claude のサンドボックスが必要ですが、このコンピューターでは Claude がサンドボックスを開始できないため、エージェントのコマンドが失敗します。エージェントの設定で「フルアクセス」か別のプロバイダーを選んでください。",
  "error.agent.screenCaptureOff":
    "このエージェントでは画面キャプチャがオフです。ユーザーはエージェントの設定で Computer Use をオンにできます。",
  "error.agent.screenCaptureUnavailable": "このコンピューターでは画面キャプチャを利用できません。",
  "error.agent.screenCaptureShared":
    "画面キャプチャは Slack、Discord、Telegram の会話では使えません。ほかの人がそのファイルを受け取るためです。",
  "error.agent.screenCaptureDeclined":
    "ユーザーはこの画面キャプチャを許可しませんでした。何もキャプチャされていません。",
  "error.agent.creditMediaDeclined": "ユーザーはこの生成を許可しませんでした。クレジットは使われていません。",
  "error.agent.creditMediaNotSaved": "ファイルは作成されましたが、OpenBot はチャットに保存できませんでした。",
  "error.agent.mcpToolDeclined":
    "ユーザーはこの MCP ツールの呼び出しを許可しませんでした。ツールは実行されていません。",
  "error.agent.screenCaptureWindowMissing":
    "そのウィンドウは現在開いていません。list_capture_sources を呼び出して、現在のウィンドウ ID を取得してください。",
  "error.agent.screenCaptureDisplayMissing":
    "そのディスプレイは現在接続されていません。list_capture_sources を呼び出して、現在のディスプレイ ID を取得してください。",
  "error.agent.screenCaptureRegionOutside":
    "この領域は 1 つのディスプレイの中に収まっていません。list_capture_sources が返す 1 つのディスプレイの範囲内で、デスクトップのポイント座標を使ってください。",
  "error.agent.screenCapturePermissionMissing":
    "OpenBot に画面収録の権限がありません。ユーザーに「システム設定」→「プライバシーとセキュリティ」→「画面収録とシステムオーディオ録音」を開いて OpenBot をオンにし、OpenBot を終了してから再度開くよう依頼してください。",
  "error.agent.screenCaptureListPermission":
    "OpenBot にはまだ画面収録の権限がないため、ウインドウを一覧表示できません。ディスプレイをキャプチャするには、target screen で capture_screen を呼び出してください。ユーザーが先にキャプチャを承認し、その後 macOS がユーザーに権限を求めることがあります。",
  "error.agent.screenCaptureEmptyWindows":
    "Windows が空の画像を返しました。コンピューターのロックを解除し、保護されたコンテンツを閉じるようユーザーに依頼してください。組織のポリシーによって画面キャプチャが止められている場合もあります。",
  "error.agent.screenCaptureFailed": "画面キャプチャに失敗しました。もう一度お試しください。",
  "error.agent.screenCaptureDenied":
    "デスクトップが OpenBot のスクリーンショットを許可しませんでした。デスクトップのプライバシー設定で OpenBot のスクリーンショットを許可してから、もう一度お試しください。",
  "error.agent.terminalNoAgent": "このエージェントのフォルダーはこのコンピューターにありません。",
  "error.agent.terminalFailed": "ターミナルを起動できませんでした。",
  "error.agent.retryUnavailable": "このターンは今は再試行できません。",
  "error.agent.retryModelUnavailable": "このモデルは今このエージェントで使用できません。",
  "error.agent.memorySourceAccount": "先にこのエージェントでメモリーアプリにサインインしてください。",
} as const satisfies PartialTranslation<typeof source>;

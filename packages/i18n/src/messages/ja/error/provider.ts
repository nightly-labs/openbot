import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/provider";

export const messages = {
  "error.provider.mcpConfig":
    "OpenBot は Codex の設定に MCP サーバーを登録できませんでした。Codex の config.toml が有効で書き込み可能であることを確認してから、OpenBot を再起動してください。",
  "error.provider.computerUseConfig":
    "OpenBot は Codex の設定に Computer Use を登録できませんでした。Codex の config.toml が有効で書き込み可能であることを確認してから、OpenBot を再起動してください。Computer Use なしで続行するには、エージェントの設定で Computer Use をオフにできます。",
  "error.provider.codexUnresponsive": "Codex が応答しなくなったため、OpenBot がそのプロセスを終了しました。",
  "error.provider.acpUnresponsive": "{provider} が時間内に応答しなかったため、OpenBot がそのプロセスを終了しました。",
  "error.provider.acpSignInLost":
    "{provider} のサインインが失われたため、OpenBot がそのプロセスを終了しました。メッセージをもう一度送信してください。",
  "error.provider.acpRefusedUntilRestart":
    "{provider} がメッセージを拒否したため、OpenBot がそのプロセスを終了しました。メッセージをもう一度送信してください。",
  "error.provider.acpServerLost": "{provider} の接続が切れました。メッセージをもう一度送信してください。",
  "error.provider.acpServerLostEnded": "{provider} の接続が切れたため、OpenBot がそのプロセスを終了しました。",
  "error.provider.acpSettingsTimedOut":
    "{provider} が時間内に応答しませんでした。しばらくしてからもう一度お試しください。",
  "error.provider.acpPlanUsedUp":
    "{provider} のプランの利用上限に達しました。別のモデルを選ぶか、{provider} のプランをアップグレードしてください。",
  "error.provider.acpMcpNotLoaded":
    "{provider} が OpenBot のツールを読み込まなかったため、このエージェントはツールを使えず、チームメイトにも連絡できません。{provider} のチームポリシーがローカル MCP サーバーをブロックしている可能性があります。チーム管理者に許可を依頼してから、もう一度お試しください。",
  "error.provider.acpToolsNotLoaded":
    "{provider} が OpenBot のツールなしでこのメッセージを実行したため、エージェントはチームメイトへの連絡、ブラウザの使用、ファイルの添付ができませんでした。もう一度お試しください。",
  "error.provider.acpOwnMcpServerFailed":
    "{provider} が MCP サーバー {name} を起動できなかったため、応答が止まりました。このサーバーは OpenBot ではなく、ご自身の {provider} の設定にあります。そこでサーバーを削除するか修復してから、新しいチャットを始めてください。",
  "error.provider.endpointsReadOnly":
    "保存されたエンドポイントは新しいバージョンの OpenBot で書き込まれたか、ファイルを読み取れません。変更するには OpenBot を更新してください。",
  "error.provider.endpointNoSecureStorage":
    "このコンピューターには安全なストレージがないため、API キーやヘッダーを保存できません。それらを削除するか、認証情報が不要なエンドポイントを使用してください。",
  "error.provider.endpointDuplicate":
    "このプロバイダー ID のエンドポイントはすでに保存されています。先に削除するか、別の ID を使用してください。",
  "error.provider.endpointNotSaved": "このエンドポイントは保存されていません。一覧を更新して、もう一度お試しください。",
  "error.provider.endpointKeyForNewAddress":
    "アドレスのホストまたはポートが変わりました。保存済みの API キーとヘッダーが新しいアドレスに送られないように、もう一度入力してください。",
  "error.provider.endpointSecretUnreadable":
    "このコンピューターは保存済みの API キーとヘッダーを読み取れません。失われないように、API キーとヘッダーをもう一度入力してください。",
  "error.provider.discoveryTimeout": "{host} から時間内に応答がありませんでした。",
  "error.provider.discoveryUnreachable": "OpenBot は {host} に接続できませんでした。",
  "error.provider.discoveryRedirect":
    "{host} がリダイレクトを返しました。サーバーの最終的なアドレスを入力してください。",
  "error.provider.discoveryRefused": "{host} がリクエストを拒否しました。API キーとヘッダーを確認してください。",
  "error.provider.discoveryHttp": "{host} が HTTP {status} で応答しました。",
  "error.provider.discoveryTooLarge": "{host} のモデル一覧が大きすぎます。",
  "error.provider.discoveryInvalid": "{host} は OpenAI 互換のモデル一覧を返しませんでした。",
  "error.provider.detectionSettingsReadOnly":
    "検出の設定は新しいバージョンの OpenBot で書き込まれたか、ファイルを読み取れません。変更するには OpenBot を更新してください。",
  "error.provider.detectionEntryInvalid":
    "アドレスはパスワードを含まない http:// または https:// の URL に、フォルダーは絶対パスにしてください。",
  "error.provider.detectionEntriesTooMany": "アドレスまたはフォルダーが多すぎます。",
  "error.provider.credentialFileUnreadable": "プロバイダーの認証情報ファイルを読み取れません。",
  "error.provider.credentialFileTooLarge": "プロバイダーの認証情報ファイルが大きすぎます。",
  "error.provider.environmentNameInvalid":
    "{name} は有効な変数名ではありません。英字、数字、_ を使い、数字で始めないでください。",
  "error.provider.environmentNameReserved":
    "OpenBot はこのプロバイダーの {name} を設定します。この変数を削除してください。",
  "error.provider.environmentNameDuplicate": "{name} がリストに複数あります。",
  "error.provider.environmentValueTooLong": "{name} の値が長すぎます。",
  "error.provider.environmentTooMany": "プロバイダーの変数は最大 {limit} 個です。",
  "error.provider.environmentSecretsTooLarge":
    "機密の値が合計で長すぎます。短い値にするか、値を減らして保存してください。",
  "error.provider.archiveSpecialFile": "ランタイムのアーカイブにリンクまたは特殊ファイルが含まれています。",
  "error.provider.archiveUnsafePath": "ランタイムのアーカイブに安全でないパスが含まれています。",
  "error.provider.runtimeSpecialFile": "ランタイムにリンクまたは特殊ファイルが含まれています。",
  "error.provider.codexArchivePath": "Codex のアーカイブに予期しないパスがあります。",
  "error.provider.codexVersionUnexpected": "Codex ランタイムのバージョンが予期しないものです。",
  "error.provider.claudeArchivePath": "Claude のアーカイブに予期しないパスがあります。",
  "error.provider.claudePackageMismatch": "Claude パッケージがランタイムカタログと一致しません。",
  "error.provider.claudeChecksum": "Claude ランタイムのチェックサムが一致しません。",
  "error.provider.claudeLicenseChecksum": "Claude ライセンスのチェックサムが一致しません。",
  "error.provider.opencodeArchivePath": "OpenCode のアーカイブに予期しないパスがあります。",
  "error.provider.opencodePackageMismatch": "OpenCode パッケージがランタイムカタログと一致しません。",
  "error.provider.opencodeChecksum": "OpenCode ランタイムのチェックサムが一致しません。",
  "error.provider.opencodeLicenseChecksum": "OpenCode ライセンスのチェックサムが一致しません。",
  "error.provider.grokChecksum": "Grok ランタイムのチェックサムが一致しません。",
  "error.provider.grokLicenseChecksum": "Grok ライセンスのチェックサムが一致しません。",
  "error.provider.grokNoticesChecksum": "Grok 通知ファイルのチェックサムが一致しません。",
  "error.provider.bunArchivePath": "Bun のアーカイブに予期しないパスがあります。",
  "error.provider.bunPackageMismatch": "Bun パッケージがランタイムカタログと一致しません。",
  "error.provider.bunChecksum": "Bun ランタイムのチェックサムが一致しません。",
  "error.provider.bunLicenseChecksum": "Bun ライセンスのチェックサムが一致しません。",
  "error.provider.bunxDamaged": "Bun パッケージマネージャーの実行ツールが見つからないか、破損しています。",
  "error.provider.releaseSourcesUnreachable":
    "OpenBot はプロバイダーのリリース元に接続できませんでした。接続を確認して、もう一度お試しください。",
  "error.provider.runtimesUnsupported": "このプラットフォームではプロバイダーのランタイムを使用できません。",
  "error.provider.closing": "OpenBot を終了しています。",
  "error.provider.removeWhileOn": "ダウンロードを削除する前に、プロバイダーをオフにしてください。",
  "error.provider.removeWhileDownloading": "ダウンロードが終わってから削除してください。",
  "error.provider.removeIncomplete":
    "この CLI のファイルを別のプログラムが使用しています。閉じてから、もう一度お試しください。",
  "error.provider.removeDownloadsFailed": "{providers} の CLI のダウンロードを削除できませんでした。",
  "error.provider.cliOverride": "OpenBot で更新する前に、明示的な CLI パスの指定を削除してください。",
  "error.provider.runtimeUpdateIncomplete": "ランタイムの更新が完了しませんでした。",
  "error.provider.downloadHttp": "ランタイムのダウンロードが HTTP {status} で失敗しました。",
  "error.provider.downloadNoData": "ランタイムのダウンロードでデータが返されませんでした。",
  "error.provider.downloadStalled":
    "1 分間データが届かなかったため、ダウンロードが停止しました。インターネット接続を確認してから、もう一度お試しください。",
  "error.provider.downloadUnreachable":
    "OpenBot はランタイムのファイルをダウンロードできませんでした。インターネット接続を確認してから、もう一度お試しください。",
  "error.provider.downloadSize": "ランタイムのダウンロードのサイズが予期しないものです。",
  "error.provider.downloadIntegrity": "ランタイムのダウンロードが整合性チェックに失敗しました。",
  "error.provider.runtimeReplacing": "別のインスタンスがランタイムを置き換えているため、インストールできませんでした。",
  "error.provider.runtimeFilesInUse":
    "別のプログラムがランタイムのファイルを開いているため、インストールできませんでした。そのプログラムを閉じてから、もう一度お試しください。",
  "error.provider.runtimeInstallFailed":
    "ダウンロードは完了しましたが、OpenBot はファイルをインストールできませんでした。ウイルス対策ソフトや別のプログラムがファイルをブロックしている可能性があります。もう一度お試しください。",
  "error.provider.runtimeSetupFailed": "OpenBot はセットアップを完了できませんでした。もう一度お試しください。",
  "error.provider.metadataHttp": "ランタイムのメタデータのダウンロードが HTTP {status} で失敗しました。",
  "error.provider.metadataIntegrity": "ランタイムのメタデータが整合性チェックに失敗しました。",
  "error.provider.diskSpace": "このプロバイダーに必要な空きディスク容量が足りません。",
  "error.provider.unexpectedVersion": "プロバイダーのランタイムが予期しないバージョンを返しました。",
  "error.provider.metadataNoData": "ランタイムのメタデータのダウンロードでデータが返されませんでした。",
  "error.provider.metadataTooLarge": "ランタイムのメタデータが大きすぎます。",
  "error.provider.requestFailed": "OpenBot は {url} をダウンロードできませんでした。{reason}",
  "error.provider.installRecordMismatch": "ランタイムのインストール記録が一致しません。",
  "error.provider.runtimeChecksum": "プロバイダーのランタイムのチェックサムが一致しません。",
  "error.provider.codexReleaseShape": "Codex のリリース情報の形式が予期しないものです。",
  "error.provider.codexReleaseNoDownload":
    "Codex のリリースには、このコンピューター向けの検証可能なダウンロードがありません。",
  "error.provider.claudeReleaseShape": "Claude のリリース情報の形式が予期しないものです。",
  "error.provider.grokReleaseVersion": "Grok のリリースのバージョンが予期しないものです。",
  "error.provider.blockedListShape": "ブロックされたバージョンのリストの形式が予期しないものです。",
  "error.provider.releaseNoDownload": "{name} のリリースには検証可能なダウンロードがありません。",
  "error.provider.releaseSizeUnknown": "リリースのダウンロードのサイズが不明です。",
  "error.provider.releaseMetadataNotObject": "リリースのメタデータが JSON オブジェクトではありません。",
  "error.provider.releaseCheckHttp": "リリースの確認が HTTP {status} で失敗しました。",
  "error.provider.releaseMetadataTooLarge": "リリースのメタデータが大きすぎます。",
  "error.provider.idInvalid": "プロバイダー ID には英小文字、数字、`-`、`_` のみを使用してください。",
  "error.provider.baseUrlInvalid": "ベース URL が URL ではありません。",
  "error.provider.baseUrlProtocol": "ベース URL は http:// または https:// で始める必要があります。",
  "error.provider.baseUrlCredentials":
    "ベース URL にユーザー名やパスワードを含めないでください。認証情報はヘッダーに入れてください。",
  "error.provider.modelsRequired": "モデルが 1 つ以上必要です。",
  "error.provider.modelsTooMany": "モデルが多すぎます。",
  "error.provider.modelIdCharacter": "モデル ID に使用できない文字が含まれています。",
  "error.provider.modelIdDuplicate": "2 つのモデルの ID が同じです。",
  "error.provider.contextWindowInvalid":
    "モデルのコンテキストウィンドウは {min} から {max} までの整数のトークン数にしてください。",
  "error.provider.maxOutputInvalid": "モデルの最大出力は {min} から {max} までの整数のトークン数にしてください。",
  "error.provider.maxOutputAboveWindow": "モデルの最大出力はコンテキストウィンドウより小さくしてください。",
  "error.provider.reasoningEffortsInvalid": "モデルの推論の強さが無効です。",
  "error.provider.inputsInvalid": "モデルの入力の種類が無効です。",
  "error.provider.headersTooMany": "ヘッダーが多すぎます。",
  "error.provider.headerNameCharacter": "ヘッダー名に HTTP で使用できない文字が含まれています。",
  "error.provider.headerNameTooLong": "ヘッダー名が長すぎます。",
  "error.provider.headerNameDuplicate": "2 つのヘッダーの名前が同じです。",
  "error.provider.headerValueInvalid": "ヘッダーの値がないか、長すぎます。",
  "error.provider.headerValueMissing": "ヘッダー {name} の値を入力してください。",
  "error.provider.apiKeyTooLong": "API キーが長すぎます。",
  "error.provider.localOnly": "プロバイダーは、エージェントを実行しているコンピューターでのみ変更できます。",
  "error.provider.keyRequired": "プロバイダーキーが必要です。",
  "error.provider.keyTooLong": "プロバイダーキーが長すぎます。",
  "error.provider.keyInvalidCharacters": "プロバイダーキーに、キーに使えない空白または文字が含まれています。",
  "error.provider.noModel": "選択したプロバイダーに使用できるモデルがありません。",
  "error.provider.noModelNamed": "{provider} に使用できるモデルがありません。",
  "error.provider.acpModelsNotLoaded":
    "{provider} がモデルを読み込めませんでした。メッセージをもう一度送信してください。",
  "error.provider.acpNoModels": "ACP CLI が ACP モデルを通知しませんでした。OpenBot は代替モデルを推測しません。",
  "error.provider.endpointRemoveBusy":
    "このエンドポイントを削除する前に、実行中のターンとキューが終わるまでお待ちください。",
  "error.provider.codexOutdated": "Codex CLI {version} は古すぎます。OpenBot には 0.156.0 以降が必要です。",
  "error.provider.codexNotStarted": "Codex CLI は見つかりましたが、起動できませんでした。",
  "error.provider.codexNotStartedHint":
    "Codex CLI は見つかりましたが、起動できませんでした。新しいターミナルで `codex --version` を実行してください。",
  "error.provider.codexManagedNotStarted":
    "ChatGPT はダウンロード済みですが、起動できませんでした。OpenBot でもう一度ダウンロードしてください。",
  "error.provider.codexMissing":
    "ChatGPT はダウンロードされていません。続けるには OpenBot でダウンロードしてください。",
  "error.provider.claudeOutdated": "Claude Code {version} は古すぎます。OpenBot には 2.1.232 以降が必要です。",
  "error.provider.claudeNotStarted": "Claude CLI は見つかりましたが、起動できませんでした。",
  "error.provider.claudeNotStartedHint":
    "Claude CLI は見つかりましたが、起動できませんでした。新しいターミナルで `claude --version` を実行してください。",
  "error.provider.claudeManagedNotStarted":
    "Claude はダウンロード済みですが、起動できませんでした。OpenBot でもう一度ダウンロードしてください。",
  "error.provider.claudeMissing":
    "Claude はダウンロードされていません。続けるには OpenBot でダウンロードしてください。",
  "error.provider.grokOutdated": "Grok CLI {version} は古すぎます。OpenBot には 1.0.5 以降が必要です。",
  "error.provider.grokNotStarted": "Grok CLI は見つかりましたが、起動できませんでした。",
  "error.provider.grokNotStartedHint":
    "Grok CLI は見つかりましたが、起動できませんでした。新しいターミナルで `grok --version` を実行してください。",
  "error.provider.grokMissing": "Grok はダウンロードされていません。続けるには OpenBot でダウンロードしてください。",
  "error.provider.opencodeNotStarted":
    "OpenCode を起動できませんでした。ターミナルで `opencode --version` を実行してください。",
  "error.provider.opencodeMissing":
    "OpenCode はダウンロードされていません。続けるには OpenBot でダウンロードしてください。",
  "error.provider.codexVersionUnreadable": "Codex CLI のバージョンを読み取れません。",
  "error.provider.claudeVersionUnreadable": "Claude CLI のバージョンを読み取れません。",
  "error.provider.grokVersionUnreadable": "Grok CLI のバージョンを読み取れません。",
  "error.provider.opencodeVersionUnreadable": "OpenCode CLI のバージョンを読み取れません。",
  "error.provider.bunVersionUnreadable": "Bun ランタイムのバージョンを読み取れません。",
  "error.provider.connectBeforeProfile": "プロフィールを生成する前に、選択したプロバイダーに接続してください。",
  "error.provider.cliNotReady": "{provider} CLI の準備ができていないか、サインインしていません。",
  "error.provider.cliTimedOut":
    "{provider} が時間内に応答しませんでした。コンピューターの負荷が高い可能性があります。OpenBot が再試行します。",
  "error.provider.cliTimedOutRefresh":
    "{provider} が時間内に応答しませんでした。コンピューターの負荷が高い可能性があります。プロバイダーを更新して再試行してください。",
  "error.provider.stoppedBeforeStart":
    "このメッセージが始まる前に {provider} が停止しました。メッセージをもう一度送信してください。",
  "error.provider.sessionStartTimedOut":
    "{provider} が時間内に新しいチャットを開けなかったため、このメッセージは開始されませんでした。OpenBot を実行しているコンピューターでプロバイダーを開き、{provider} を選択して再起動をクリックしてください。その後、もう一度お試しください。",
  "error.provider.sessionResumeTimedOut":
    "{provider} が時間内にこのチャットを開けなかったため、このメッセージは開始されませんでした。OpenBot を実行しているコンピューターでプロバイダーを開き、{provider} を選択して再起動をクリックしてください。その後、もう一度お試しください。",
  "error.provider.acpSessionOpenTimedOut":
    "{provider} が時間内にこのチャットを開けなかったため、このメッセージは開始されませんでした。メッセージをもう一度送信してください。",
  "error.provider.serviceUnreachable":
    "{provider} がサービスに接続できません。インターネット接続を確認してください。OpenBot が再試行します。",
  "error.provider.serviceUnreachableRefresh":
    "{provider} がサービスに接続できません。インターネット接続を確認してから、プロバイダーを更新してください。",
  "error.provider.serviceUnreachableTryAgain":
    "{provider} がサービスに接続できません。インターネット接続を確認してから、もう一度お試しください。",
  "error.provider.acpStartTimedOut":
    "{provider} の起動が {seconds} 秒以内に完了しませんでした。コンピューターの負荷が高い可能性があります。",
  "error.provider.acpModelsTimedOut":
    "{provider} が {seconds} 秒以内にモデルを一覧表示しませんでした。コンピューターの負荷が高い可能性があります。",
  "error.provider.startStopped":
    "{provider} の起動に続けて何度も失敗したため、OpenBot は再試行を停止しました。プロバイダーを更新して再試行してください。",
  "error.provider.startPaused":
    "{provider} の起動に続けて何度も失敗しました。OpenBot は次のメッセージまたはルーティンで再試行します。今すぐ試すには、プロバイダーを更新してください。",
  "error.provider.tempDiskSpace":
    "{provider} の起動には 1 GB 以上の空きディスク容量が必要です。空き容量を確保してから、プロバイダーを更新してください。",
  "error.provider.noCodeSignIn": "{provider} にはコードでサインインできません。",
  "error.provider.codeLoginNoLink": "プロバイダーがサインインのリンクを表示しませんでした。もう一度お試しください。",
  "error.provider.hostSignInEnded": "{provider} のサインインが完了しませんでした。もう一度お試しください。",
  "error.provider.codeLoginNotWaiting": "コードを待っているサインインはありません。サインインをやり直してください。",
  "error.provider.codeLoginBadCode": "サインインページに表示されたコードを貼り付けてください。",
  "error.provider.codeLoginRefused": "プロバイダーがコードを受け付けませんでした。サインインをやり直してください。",
  "error.provider.codeLoginUnsupported":
    "このサーバーでは、貼り付けたコードでサインインできません。サーバーのコンピューターのブラウザーでサインインしてください。",
  "error.provider.claudeLoginNotSaved":
    "Claude は Mac にサインイン情報を保存できませんでした。OpenBot を実行している Mac を再起動してから、Claude をもう一度接続してください。",
  "error.provider.cliBusyRetry": "{provider} CLI はターンを処理中です。終わるまで待ってから、もう一度お試しください。",
  "error.provider.cliSigningIn":
    "{provider} CLI はサインイン中です。サインインを完了するかキャンセルしてから更新してください。",
  "error.provider.cliBusyUpdate": "{provider} CLI はターンを処理中です。終わるまで待ってから更新してください。",
  "error.provider.cliSelectFailed": "OpenBot はインストール済みの管理対象 CLI を選択できませんでした。",
  "error.provider.noAuthenticatedAccount": "{provider} は認証済みのアカウントを返しませんでした。",
  "error.provider.codexModelProvider":
    "このコンピューターの Codex は別のモデルプロバイダーを使用しています。このプロバイダーは ChatGPT のサインインや OpenAI API キーを使用しません。ChatGPT エージェントは今すぐこのプロバイダーを使用できます。ChatGPT アカウントを使用するには、Codex のモデルプロバイダーを OpenAI に戻してください。",
  "error.provider.signInExpired":
    "{provider} のサインインの有効期限が切れました。続けるには、もう一度サインインしてください。",
  "error.provider.cliActivateFailed": "OpenBot は管理対象 CLI を有効にできませんでした。",
  "error.provider.noMainlandChinaSignIn": "{provider} には中国本土向けのログインがありません。",
  "error.provider.cliNewVersionNotStarted": "新しいバージョンが起動しませんでした。",
  "error.provider.cliBusyReconnect": "{provider} CLI はターンを処理中です。終わるまで待ってから再接続してください。",
  "error.provider.cliBusySignOut": "{provider} CLI はターンを処理中です。終わるまで待ってから切断してください。",
  "error.provider.opencodeCredentialsRejected":
    "モデルプロバイダーが API キーを拒否しました。設定で OpenCode のキーを修正するか、`opencode auth login` でプロバイダーのキーを修正してください。その後、もう一度お試しいただくか、別のモデルを選択してください。\n{detail}",
  "error.provider.opencodeAuthRequired":
    "OpenCode はモデルプロバイダー「{provider}」にサインインしていません。「無料」ラベルのモデルを選択するか、プロバイダーを接続してください。OpenCode の設定に OpenCode Go のキーを貼り付けるか、ターミナルで `opencode auth login` を実行します。その後、もう一度お試しください。",
  "error.provider.opencodeAuthRequiredUnknown":
    "OpenCode はこのモデルのプロバイダーにサインインしていません。「無料」ラベルのモデルを選択するか、プロバイダーを接続してください。OpenCode の設定に OpenCode Go のキーを貼り付けるか、ターミナルで `opencode auth login` を実行します。その後、もう一度お試しください。",
  "error.provider.opencodeProviderRefused":
    "モデルのプロバイダー「{provider}」がリクエストを拒否しました。OpenCode にはこのプロバイダーのキーがあるため、ネットワークが原因の可能性があります。一部のプロバイダーは VPN、プロキシ、または一部の国からのアクセスをブロックします。VPN をオフにするか別のネットワークを使用して、もう一度お試しください。エラーが続く場合はキーが正しくない可能性があります。ターミナルで `opencode auth login` を実行し、キーをもう一度入力してください。",
  "error.provider.opencodeProviderKeyRefused":
    "モデルのプロバイダー「{provider}」が、OpenCode に保存されている API キーを拒否しました。ターミナルで `opencode auth login` を実行し、このプロバイダーの正しいキーを入力してください。その後、もう一度お試しください。",
  "error.provider.opencodeFreeModelRefused":
    "OpenCode がこの無料モデルを拒否しました。一部の無料モデルは、国によっては利用できません。「無料」ラベルの別のモデルを選択するか、OpenCode の設定に OpenCode Go のキーを貼り付けて OpenCode Go のモデルを選択してください。",
  "error.provider.customEndpointKeyRefused":
    "エンドポイント「{provider}」が API キーまたはヘッダーを拒否しました。サーバー設定 → プロバイダーでもう一度入力してから、もう一度お試しください。",
  "error.provider.customEndpointAccessRefused":
    "エンドポイント「{provider}」がリクエストを拒否しました。API キーまたはヘッダーが正しくないか、アカウントがこのモデルを使用できない可能性があります。サーバー設定 → プロバイダーで確認するか、別のモデルを選んでください。その後、もう一度お試しください。",
  "error.provider.customEndpointKeyMissing":
    "エンドポイント「{provider}」には API キーが必要です。サーバー設定 → プロバイダーでキーを追加してから、もう一度お試しください。",
  "error.provider.customEndpointEffortRefused":
    "エンドポイント「{provider}」がこのモデルの推論の強さを拒否しました。サーバー設定 → プロバイダーで「{provider}」を編集してください。推論の強さでは、このモデルが受け付ける強さだけを残すか、推論なしを選んでください。そのあと、もう一度お試しください。",
  "error.provider.customEndpointNotFound":
    "OpenBot がエンドポイント「{provider}」のアドレス {host} を見つけられません。サーバー設定 → プロバイダーでベース URL を確認してください。アドレスが正しい場合は、OpenBot を実行しているコンピューターのネットワーク接続を確認してください。そのあと、もう一度お試しください。\n{detail}",
  "error.provider.customEndpointRefused":
    "{host} のエンドポイント「{provider}」が接続を受け付けなかったか、接続を閉じました。そのサーバーが動作していること、ファイアウォールやプロキシがブロックしていないことを確認してください。そのあと、もう一度お試しください。\n{detail}",
  "error.provider.customEndpointCertificate":
    "OpenBot を実行しているコンピューターが、{host} のエンドポイント「{provider}」のセキュリティ証明書を信頼していません。サーバー設定 → プロバイダーで信頼された証明書のアドレスを使うか、そのコンピューターに証明書を追加してください。そのあと、もう一度お試しください。\n{detail}",
  "error.provider.customEndpointUnreachable":
    "OpenBot が {host} のエンドポイント「{provider}」に接続できませんでした。サーバー設定 → プロバイダーでベース URL を確認し、OpenBot を実行しているコンピューターのネットワーク接続も確認してください。そのあと、もう一度お試しください。\n{detail}",
  "error.provider.opencodeKeyExpired":
    "OpenCode の API キーの有効期限が切れました。OpenCode Console で新しいキーを作成し、OpenCode の設定に貼り付けてから、もう一度お試しください。",
  "error.provider.opencodeKeyRefused":
    "OpenCode Go が保存済みの API キーを拒否しました。キーの有効期限が切れている可能性があります。OpenCode Console で新しいキーを作成し、OpenCode の設定に貼り付けてから、もう一度お試しください。",
  "error.provider.opencodeOwnGoKeyRefused":
    "OpenCode は OpenBot に保存したキーを使いませんでした。OpenCode が自身で保持している別の OpenCode Go キーを使い、OpenCode Go がそのキーを拒否しました。そのキーを削除するには、エージェントを実行しているコンピューターのターミナルで `opencode auth logout opencode-go` を実行し、そのキーを選んでください。その後、もう一度お試しください。",
  "error.provider.opencodeGoRequestRefused":
    "OpenCode Go がリクエストを拒否しました。新しい API キーでは解決しません。OpenCode Go のプランが有効でないか、OpenCode Go がお使いのネットワークをブロックしている可能性があります。一部のサービスは VPN、プロキシ、または一部の国をブロックします。OpenCode Console でプランが有効か確認するか、VPN をオフにしてから、もう一度お試しください。別のモデルを選ぶこともできます。",
  "error.provider.opencodeServiceFailure":
    "OpenCode のローカルサービスが失敗したため、このターンを完了できませんでした。もう一度お試しください。エラーが続く場合は、設定で OpenCode を再接続してください。",
  "error.provider.opencodeStorageFailure":
    "OpenCode がこのターンを自身のストレージに保存できなかったため、ターンが停止しました。メッセージをもう一度送信してください。頻繁に起きる場合は、同時に動かす OpenCode エージェントを減らし、ディスクに空き容量があることを確認してください。",
  "error.provider.opencodeEventTooLarge":
    "エージェントが OpenCode には大きすぎるファイルを開いたため、OpenCode が停止しました。このため、すべての OpenCode エージェントの作業が同時に止まりました。メッセージをもう一度送信してください。約 7 MB を超えるファイルを開かないようエージェントに伝えてください。",
  "error.provider.opencodeStillStarting":
    "OpenCode の読み込みが時間内に終わりませんでした。OpenBot がもう一度試します。",
  "error.provider.opencodeRateLimited":
    "モデルプロバイダーがレート制限のためリクエストを拒否しました。数分待つか別のモデルを選んでから、もう一度お試しください。\n{detail}",
  "error.provider.opencodeBilling":
    "モデルプロバイダーがアカウントの請求の問題のためリクエストを拒否しました。待っても解決しません。プロバイダーのアカウントに支払い方法または残高を追加するか、別のモデルを選んでください。\n{detail}",
  "error.provider.opencodeInvalidUpload":
    "OpenCode のモデルプロバイダーが無効なアップロードリクエストを報告しました。別のモデルを選択して続行してください。ルーティンをもう一度作成する前に、保存済みのルーティンを確認してください。\n{detail}",
  "error.provider.opencodeUnreadableContent":
    "このモデルは、このチャット内のファイルまたは画像を読み取れません。OpenBot はチャット履歴を引き継いだ新しい OpenCode セッションを開始しました。ファイルを外してメッセージをもう一度送信するか、ファイルを読み取れるモデルを選択してください。このモデルをカスタムプロバイダーに追加した場合は、その設定の「入力」で「画像」をオフにしてください。",
  "error.provider.opencodeOutOfMemory":
    "モデルサーバーのメモリーがこのチャットには足りません。新しいチャットを開始するか、より小さいコンテキスト長でモデルを読み込み、OpenBot のプロバイダー設定に同じウィンドウを入力してください。",
  "error.provider.opencodeContextTooSmall":
    "このチャットはモデルのコンテキストウィンドウに収まりません。Ollama または LM Studio で、より大きいコンテキスト長でモデルを読み込み、OpenBot のプロバイダー設定に同じウィンドウを入力してください。または、より大きいモデルを選んでください。",
  "error.provider.opencodeTokensPerMinuteTooSmall":
    "モデルプロバイダーのプランでは 1 分あたり {limit} トークンまでしか受け付けません。このメッセージにはエージェントの指示とツールも含まれるため、{requested} トークンが必要です。待っても、メッセージを短くしても解決しません。別のモデルを選ぶか、プロバイダーのアカウントでより大きなプランを選んでください。",
  "error.provider.opencodeFreeLimit":
    "OpenCode の無料モデルが使用量の上限に達しました。この上限はすべての無料モデルで共有されます。続けるには、OpenCode の設定に OpenCode Go のキーを貼り付けるか、別のプロバイダーのモデルを選択してください。",
  "error.provider.opencodeProviderFailed":
    "モデルプロバイダー側で障害が発生しました。お使いの接続は原因ではありません。後でもう一度試すか、別のモデルを選んでください。\n{detail}",
  "error.provider.opencodeModelUnavailable":
    "このモデルは利用できません。このエージェントに別のモデルを選んでください。\n{detail}",
  "error.provider.opencodeIncompleteReply":
    "モデルの応答が途中で切れたか、無効でした。メッセージをもう一度送信するか、別のモデルを選んでください。\n{detail}",
  "error.provider.opencodeOutputLimit":
    "モデルの応答が出力上限を3回超えたため、ターンを停止しました。推論の強さを下げるか別のモデルを選んでから、メッセージをもう一度送信してください。",
  "error.provider.opencodeOutputLimitEndpoint":
    "モデルの応答が出力上限を3回超えたため、ターンを停止しました。設定でカスタムプロバイダーを開き、このエンドポイントの編集をクリックして、このモデルの最大出力を大きくしてください。または、推論の強さを下げるか別のモデルを選んでください。",
  "error.provider.opencodeReasoningOverlap":
    "OpenCode はこの推論の強さでこのモデルの推論を読み取れませんでした。推論の強さを下げるか別のモデルを選んでから、メッセージをもう一度送信してください。",
  "error.provider.opencodeModelNotServed":
    "モデルのプロバイダーは現在、このモデルをあなたのアカウントに提供していません。別のモデルを選んでから、メッセージをもう一度送信してください。",
  "error.provider.opencodeSafetyBlocked":
    "モデルのプロバイダーが安全ルールによりこのメッセージをブロックしました。別の言葉でもう一度リクエストを送ってください。次のメッセージもブロックされる場合は、新しいチャットを始めるか、別のモデルを選んでください。",
  "error.provider.opencodeNetwork":
    "OpenCode がモデルプロバイダーに接続できませんでした。OpenBot を実行しているコンピューターのネットワーク接続を確認してから、もう一度お試しください。\n{detail}",
  "error.provider.codexStateBusy":
    "ChatGPT は前回の起動後、まだローカル履歴を準備しています。数分待ってから、もう一度お試しください。",
  "error.provider.codexWorkspaceMissing":
    "{provider} は選択したワークスペースを受け付けませんでした。もう一度サインインして、個人アカウントか別のワークスペースを選んでください。",
  "error.provider.codexThreadInUse":
    "別の Codex アプリ (Codex デスクトップアプリ、Codex CLI、IDE 拡張機能など) がこのチャットを開いています。Codex のチャットに書き込めるアプリは一度に 1 つだけです。そのアプリでチャットを閉じてから、メッセージをもう一度送信してください。",
  "error.provider.realtimeLimitZero":
    "OpenBot のリアルタイム CPU 制限が 0 のため、Linux がプロバイダーを停止しました。この制限はシステムから来ています。rtkit をインストールして起動し (`rtkit-daemon`)、`systemctl --user restart xdg-desktop-portal` を実行してから OpenBot を再起動してください。rtkit がない間は、xdg-desktop-portal を再起動するだけでは解決しません。",
  "error.provider.cpuUnsupported":
    "このコンピューターのプロセッサーでは、このプロバイダーを実行できません。別のプロバイダーを使用してください。",
  "error.provider.largeMemoryPages":
    "この Linux カーネルは 4 KiB より大きいメモリーページを使用しているため、このプロバイダーを実行できません（Raspberry Pi 5 や Asahi Linux など）。4 KiB ページのカーネルか、別のプロバイダーを使用してください。",
  "error.provider.ipv6Missing":
    "このプロバイダーには IPv6 が必要ですが、このコンピューターでは IPv6 がオフになっています。IPv6 をオンにしてから、もう一度お試しください。WSL では、.wslconfig から ipv6.disable=1 を削除し、wsl --shutdown を実行してください。",
  "error.provider.windowsBlocked":
    "スマート アプリ コントロールなどの Windows のセキュリティ設定により、このプロバイダーを起動できませんでした。別のプロバイダーを使ってください。",
  "error.provider.opencodeDatabaseNewer":
    "新しいバージョンの OpenCode がデータベースを変更したため、OpenCode はデータベースを開けませんでした。OpenCode をバージョン 2 以降に更新してから、もう一度お試しください。",
  "error.provider.grokDefaultModelNotAllowed":
    "Grok の設定の allowed_models に既定のモデルが含まれていないため、Grok は起動しませんでした。既定のモデルを allowed_models に追加するか、allowed_models を削除してから、もう一度お試しください。",
  "error.provider.opencodeNoAnswer":
    "OpenCode のモデルが、回答がないままターンを終了しました。もう一度お試しいただくか、別のモデルを選択してください。",
  "error.provider.opencodeReasoningWithoutAnswer":
    "OpenCode のモデルが、推論のあと回答がないままターンを終了しました。もう一度お試しいただくか、別のモデルを選択してください。",
  "error.provider.opencodeToolCallsAsText":
    "OpenCode のモデルが操作をテキストとして書き、実行しませんでした。もう一度お試しいただくか、別のモデルを選択してください。",
  "error.provider.acpNoAnswer":
    "{provider} が回答なしでターンを終了しました。メッセージをもう一度送信するか、新しいチャットを開始してください。",
  "error.provider.teammateResultsNoAnswer":
    "{provider} はチームメイトから結果を受け取りましたが、回答なしでターンを終了しました。エージェントに続けるよう頼んでください。",
  "error.provider.noAnswerAfterSteps":
    "{provider} はいくつかのステップを実行した後、回答せずにターンを終了しました。同じ依頼をもう一度送る前に、エージェントに何をしたか尋ねてください。",
  "error.provider.stepsWithoutAnswer":
    "{provider} はいくつかのステップを実行しましたが、回答しませんでした。もう一度試す前に、エージェントに何をしたか尋ねてください。",
  "error.provider.acpRefusedNoReason": "{provider} は回答せずに停止しました。メッセージをもう一度送信してください。",
  "error.provider.channelNoAnswer":
    "{provider} が回答なしでターンを終了しました。チャンネルで「続行」をクリックするとタスクをもう一度実行し、「再割り当て」をクリックすると別のメンバーに渡します。",
  "error.provider.acpProcessStopped": "{provider} が回答する前に停止しました。メッセージをもう一度送信してください。",
  "error.provider.acpProcessStoppedWithOutput":
    "{provider} が回答する前に停止しました。メッセージをもう一度送信してください。出力: {detail}",
  "error.provider.lowMemoryStopped":
    "このサーバーのメモリーが不足している間に {provider} が停止しました。同時に動かすエージェントを減らしてから、メッセージをもう一度送信してください。",
  "error.provider.lowMemoryStoppedHosted":
    "このサーバーのメモリーが不足している間に {provider} が停止しました。同時に動かすエージェントを減らしてから、メッセージをもう一度送信してください。より大きいプランにすると、サーバーのメモリーが増えます。",
  "error.provider.chatgptPageFailed": "OpenBot は ChatGPT の接続ページを開けませんでした。",
  "error.provider.noneReady": "準備ができているエージェントのプロバイダーがありません。",
  "error.provider.claudeTurnActive": "コンテキストを更新する前に、実行中の Claude のターンが終わるまでお待ちください。",
  "error.provider.codexLoginRequired":
    "Codex には ChatGPT サブスクリプションでのサインインが必要です。`codex login` を実行してください。",
  "error.provider.cliUpdateFailed": "OpenBot は {provider} CLI を更新できませんでした。{reason}",
  "error.provider.tryAgain": "もう一度お試しください。",
  "error.provider.noAgentProcess": "{provider} には、このエージェント用に実行中のプロセスがありません。",
  "error.provider.stoppedBeforeAgentProcess": "エージェントのプロセスが開始する前に {provider} が停止しました。",
  "error.provider.archiveUnreadable": "ランタイムのアーカイブを読み取れないか、対応していない形式です。",
  "error.provider.antigravityMissing":
    "Gemini はダウンロードされていません。続けるには OpenBot でダウンロードしてください。",
  "error.provider.antigravityNotStarted": "Gemini サーバーは見つかりましたが、バージョンを読み取れません。",
  "error.provider.antigravityOverrideInvalid":
    "OPENBOT_ANTIGRAVITY_PATH の Gemini サーバーが見つからないか、実行できません。パスを修正するか変数を削除してから、OpenBot を再起動してください。",
  "error.provider.antigravityVersionUnreadable": "Gemini サーバーのバージョンを読み取れません。",
  "error.provider.antigravitySignIn": "Gemini を使うには Google でサインインしてください。",
  "error.provider.antigravityModelAtCapacity":
    "現在、Google にはこの Gemini モデルの空き容量がありません。プランの割り当てが原因ではありません。数分後にもう一度お試しいただくか、別のモデルを選んでください。\n{detail}",
  "error.provider.antigravityRateLimited":
    "レート制限またはプランの割り当てに達したため、Gemini がリクエストを拒否しました。数分待つか別のモデルを選んでから、もう一度お試しください。\n{detail}",
  "error.provider.antigravityQuotaReached":
    "Google から Gemini の使用上限に達したと通知されました。上限は 1 つのモデルだけのものである場合があるため、プランの使用状況ページにはまだ残りが表示されることがあります。別の Gemini モデルを選ぶか、リセットまでお待ちください。\n{detail}",
  "error.provider.antigravityQuotaLocked":
    "Google はリセットまで、プランのモデルのグループを停止しました。ほかの Gemini モデルにも同じ上限がある場合があります。リセットまでお待ちいただくか、別のプロバイダーのモデルを選んでください。\n{detail}",
  "error.provider.antigravityModelUnavailable":
    "Gemini は現在このモデルを使用できません。別のモデルを選んでから、もう一度お試しください。\n{detail}",
  "error.provider.antigravityServiceFailure":
    "Google の Gemini サービスがリクエストを完了しませんでした。数分後にもう一度お試しください。\n{detail}",
  "error.provider.antigravitySignInRefused":
    "Google はこのリクエストの Gemini サインインを受け付けませんでした。メッセージをもう一度送信してください。エラーが続く場合は、設定で Gemini を再接続してください。\n{detail}",
  "error.provider.antigravityToolFormatRefused":
    "Gemini がいずれかのアプリのツールの入力形式を読み取れないため、このエージェントは回答しませんでした。マーケットプレイスの［アプリ］でアプリを 1 つずつオフにしてメッセージをもう一度送信するか、別のプロバイダーのモデルを選んでください。",
  "error.provider.antigravityRequestRejected":
    "Gemini がこのリクエストを拒否しました。別のモデルを選んでから、メッセージをもう一度送信してください。再び失敗する場合は、新しいチャットを始めてください。\n{detail}",
  "error.provider.antigravityNetwork":
    "Gemini と Google の接続が切れました。メッセージをもう一度送信してください。({cause})",
  "error.provider.antigravitySessionRejected":
    "Gemini がこのリクエストを拒否しましたが、原因は示されていません。エージェントが開いた画像など、チャット履歴内の項目が原因の場合があります。OpenBot はチャット履歴を引き継いだ新しい Gemini セッションを開始しました。もう一度お試しください。エラーが続く場合は、別のモデルを選んでください。",
  "error.provider.antigravityHistoryUnreadable":
    "Gemini はこのチャットの保存済みの履歴を読み取れませんでした。OpenBot はチャット履歴を引き継いで新しい Gemini セッションを開始しました。メッセージをもう一度送信してください。",
  "error.provider.antigravityStoppedInNewSession":
    "Gemini は応答する前に停止しました。新しい Gemini セッションでも同じでした。このエージェントを実行しているコンピューターで Gemini が起動するプログラムが原因の可能性があります。別のモデルまたはプロバイダーを選択してから、メッセージをもう一度送信してください。",
  "error.provider.acpTurnStuck":
    "{provider} は前のターンを終了しなかったため、このメッセージを受け付けませんでした。OpenBot はチャット履歴を引き継いで新しい {provider} セッションを開始しました。メッセージをもう一度送信してください。",
  "error.provider.antigravityLicenseRefused":
    "Google によると、このアカウントにはこのモデルを使用するライセンスがありません。別のモデルを選んでから、メッセージをもう一度送信してください。\n{detail}",
  "error.provider.antigravityLocationUnsupported":
    "Google は、このエージェントを実行しているコンピューターのネットワーク上の場所からの Gemini の利用を許可していません。別のコンピューターで Gemini を使うか、このエージェントに別のプロバイダーを選んでください。\n{detail}",
  "error.provider.antigravityTurnStopped":
    "Gemini はエラーのため停止しました。メッセージをもう一度送信してください。再び停止する場合は、別のモデルまたはプロバイダーを選択してください。",
  "error.provider.antigravityConnectionLost":
    "Gemini はエージェントとの接続が切れたため停止しました。続けるには、メッセージを送信してください。",
  "error.provider.grokServiceFailure":
    "Grok のサービスが混み合っているか、エラーが発生しています。数分後にもう一度お試しいただくか、別のモデルを選んでください。",
  "error.provider.grokConnectionFailed":
    "Grok がサービスに接続できません。インターネット接続を確認してから、メッセージをもう一度送信してください。",
  "error.provider.grokRefused":
    "Grok のモデルがこのリクエストを拒否しました。リクエストを変更するか、このエージェントに別のモデルを選んでから、もう一度お試しください。\n{detail}",
  "error.provider.antigravityRemoteWindowsSignIn":
    "Windows ホストでは、Gemini は Google のページをホスト上で開きます。ホストのコンピューターで Gemini を接続してください。",
  "error.provider.cursorArchivePath": "Cursor のアーカイブに予期しないファイルがあります。",
  "error.provider.cursorChecksum": "Cursor ランタイムのチェックサムが一致しません。",
  "error.provider.cursorReleaseShape": "Cursor のリリースの形式が予期しないものです。",
  "error.provider.cursorMissing":
    "Cursor はダウンロードされていません。続けるには OpenBot でダウンロードしてください。",
  "error.provider.cursorNotStarted": "Cursor エージェントは見つかりましたが、バージョンを読み取れません。",
  "error.provider.cursorVersionUnreadable": "Cursor エージェントのバージョンを読み取れません。",
  "error.provider.cursorSignIn": "Cursor を使うには Cursor でサインインするか、CURSOR_API_KEY を設定してください。",
  "error.provider.cursorSignInUnusable":
    "Cursor がサインイン情報でサーバーに接続できませんでした。インターネット接続を確認してから、もう一度 Cursor にサインインしてください。",
  "error.provider.copilotAccountRefused":
    "GitHub はこのアカウントでの Copilot CLI の使用を許可していません。もう一度サインインしても解決しません。GitHub 組織の管理者に Copilot CLI のポリシーを有効にするよう依頼するか、Copilot のプランを確認してください。",
  "error.provider.cursorNoModels":
    "Cursor からモデルの一覧が届きませんでした。「接続」を選んで、もう一度 Cursor にサインインしてください。このメッセージが消えない場合は、Cursor のプランでモデルを使えるか確認してください。",
  "error.provider.geminiNoModels":
    "Gemini からモデルの一覧が届きませんでした。「接続」を選んで、もう一度 Google でサインインしてください。このメッセージが消えない場合は、Google アカウントで Gemini を使えるか確認してください。",
  "error.provider.clineArchivePath": "Cline のアーカイブに予期しないパスがあります。",
  "error.provider.clinePackageMismatch": "Cline のパッケージがランタイムカタログと一致しません。",
  "error.provider.clineChecksum": "Cline ランタイムのチェックサムが一致しません。",
  "error.provider.clineLicenseChecksum": "Cline のライセンスのチェックサムが一致しません。",
  "error.provider.clineMissing": "Cline はダウンロードされていません。続けるには OpenBot でダウンロードしてください。",
  "error.provider.clineOutdated": "Cline CLI {version} は古すぎます。OpenBot には 3.0.68 以降が必要です。",
  "error.provider.clineNotStarted": "Cline を起動できませんでした。ターミナルで `cline --version` を実行してください。",
  "error.provider.clineVersionUnreadable": "Cline CLI のバージョンを読み取れません。",
  "error.provider.clineSignIn": "Cline を使うには Cline でサインインするか、CLINE_API_KEY を設定してください。",
  "error.provider.kimiArchivePath": "Kimi のアーカイブに予期しないパスがあります。",
  "error.provider.kimiChecksum": "Kimi ランタイムのチェックサムが一致しません。",
  "error.provider.kimiLicenseChecksum": "Kimi のライセンスのチェックサムが一致しません。",
  "error.provider.kimiMissing": "Kimi はダウンロードされていません。続けるには OpenBot でダウンロードしてください。",
  "error.provider.kimiOutdated": "Kimi CLI {version} は古すぎます。OpenBot には 1.52.0 以降が必要です。",
  "error.provider.kimiNotStarted": "Kimi を起動できませんでした。ターミナルで `kimi --version` を実行してください。",
  "error.provider.kimiVersionUnreadable": "Kimi CLI のバージョンを読み取れません。",
  "error.provider.kimiSignIn": "Kimi を使うには Kimi Code でサインインしてください。",
  "error.provider.kimiAccessDenied":
    "Kimi がアクセスを拒否しました（HTTP 403）。ご利用のプランに Kimi Code と選択したモデルが含まれているか確認してください。",
  "error.provider.kimiRejectedRequest":
    "Kimi がリクエストを拒否しました（HTTP {status}）。モデル、ファイル、接続中のアプリを確認してから、もう一度お試しください。",
  "error.provider.devinSignIn": "Devin を使うには Devin でサインインしてください。",
  "error.provider.copilotSignIn":
    "GitHub Copilot を使うには GitHub でサインインするか、COPILOT_GITHUB_TOKEN を設定してください。",
  "error.provider.mistralSignIn":
    "Mistral を使うには、Mistral でサインインするか、MISTRAL_API_KEY を設定してください。",
  "error.provider.hermesMissing":
    "Hermes Agent がインストールされていません。インストールしてから、もう一度お試しください。",
  "error.provider.hermesNotStarted":
    "Hermes Agent を起動できませんでした。ターミナルで `hermes --version` を実行してください。",
  "error.provider.hermesVersionUnreadable": "Hermes Agent のバージョンを読み取れません。",
  "error.provider.hermesSignIn":
    "Hermes を使うには、Nous Portal でサインインするか、ターミナルで `hermes setup` を実行してください。",
  "error.provider.hermesImageRejected":
    "このチャットの画像をモデルが使用できませんでした。より小さい画像を送信するか、別のファイルを使用してください。",
  "error.provider.hermesRequestInvalid":
    "モデルが Hermes のリクエスト形式を拒否しました。新しいチャットを開始するか、別のモデルを選択してください。",
  "error.provider.hermesTurnFailed":
    "Hermes はこのターンを完了できませんでした。返信に理由が書かれている場合は、その指示に従ってください。書かれていない場合は、このエージェントの MCP サーバーが利用できない可能性があります。マーケットプレイス、アプリで確認してから、メッセージをもう一度送信してください。",
  "error.provider.hermesProviderFailed":
    "モデルプロバイダーがエラーを返したため、Hermes はこのターンを完了できませんでした。下のプロバイダーのメッセージに従うか、このエージェントに別のモデルを選んでから、メッセージをもう一度送信してください。\n{detail}",
  "error.provider.hermesRefused":
    "Hermes は開始前にこのメッセージを拒否しました。もう一度送信してください。Hermes がすべてのメッセージを拒否する場合は、このエージェントを実行しているコンピューターで OpenBot を再起動してください。",
  "error.provider.hermesConnectionLost":
    "このメッセージの処理中に Hermes の接続が切れたため、作業が完了したかどうかわかりません。メッセージをもう一度送信する前に、エージェントが行ったことを確認してください。",
  "error.provider.hermesModelSwitchFailed":
    "Hermes はそのモデルに切り替えられませんでした。メッセージ内のモデル名とプロバイダー名を確認するか、モデル選択でこのエージェントのモデルを選んでください。",
  "error.provider.copilotThinkingRejected":
    "GitHub Copilot はこのモデルを使用できませんでした。モデルが思考の設定を受け付けませんでした。このエージェントに別のモデルを選択してから、メッセージをもう一度送信してください。",
  "error.provider.copilotAnswerIncomplete":
    "モデルが回答を完了する前に停止しました。メッセージをもう一度送信するか、このエージェントに別のモデルを選択してください。",
  "error.provider.usageLimitReached": "アカウントが使用量の上限に達しました。",
  "error.provider.claudeContextFull":
    "このチャットは Claude には長くなりすぎました。OpenBot はチャット履歴を引き継いだ新しい Claude Code セッションを開始しました。もう一度お試しください。",
  "error.provider.codexContextFull":
    "このチャットは {provider} には長くなりすぎました。OpenBot は最近のチャット履歴を引き継いだ新しい {provider} セッションを開始しました。メッセージをもう一度送信してください。このメッセージが再び表示される場合は、エージェントの設定を開いて新しいチャットを開始してください。",
  "error.provider.codexContextRestarted":
    "このチャットは {provider} には長くなりすぎました。OpenBot は最近のチャット履歴を引き継いだ新しい {provider} セッションを開始し、メッセージをもう一度送信しました。",
  "error.provider.claudeApiKeyNoCredit":
    "Anthropic API キーに API クレジットがありません。Claude のプランは API キーでのリクエストには使われません。Anthropic Console でクレジットを追加するか、設定で Claude にサインインして、エージェントのモデルメニューで Claude アカウントを選択してください。",
  "error.provider.claudeAccountNoCredit":
    "Claude アカウントのクレジット残高が不足しています。高速モードなど一部のリクエストは、Claude のプランに使用量が残っていても使用クレジットを使います。Claude アカウントで使用クレジットを追加するか、エージェントのモデルメニューで別のモデルを選択してください。",
  "error.provider.claudeExternalApiKeyRefused":
    "Claude Code は Claude プランの代わりに、無効な Anthropic API キーを使っています。Claude Code の設定または環境変数からキーを削除し、OpenBot を再起動してください。",
  "error.provider.claudeCustomEndpointBilling":
    "Claude Code は Anthropic ではなく {host} にリクエストを送っています。Claude Code の設定または環境変数でこの API アドレスが指定されています。{host} はアカウント残高のためにリクエストを拒否しました。Claude のプランの問題ではありません。{host} のアカウントに残高を追加するか、エージェントのモデルメニューで別のモデルを選択してください。\n{detail}",
  "error.provider.claudeServiceBlocked":
    "Claude のサービスがこのリクエストをブロックしました。通常は Claude 側の一時的な問題で、アカウントの問題ではありません。数分後にもう一度メッセージを送信してください。",
  "error.provider.foreignReasoning":
    "別のアカウントまたは API キーが受け取ったため、{provider} はこのチャットの以前の推論を受け付けませんでした。OpenBot はチャット履歴を引き継いだ新しい {provider} セッションを開始しました。もう一度お試しください。",
  "error.provider.blankHistoryText":
    "保存された履歴に空のメッセージがあるため、モデルはこのチャットを受け付けませんでした。OpenBot はチャット履歴を引き継いだ新しい {provider} セッションを開始しました。もう一度お試しください。",
  "error.provider.codexHistoryItemMissing":
    "保存された履歴の項目が見つからないため、Codex はこのチャットを続行できませんでした。OpenBot はチャット履歴を引き継いだ新しい Codex セッションを開始しました。もう一度お試しください。",
  "error.provider.codexRequestRefused":
    "{provider} がこのチャットのリクエストを拒否しましたが、原因は示されていません。画像の多い長いチャットで起こることがあります。OpenBot はチャット履歴を引き継いだ新しい {provider} セッションを開始しました。もう一度お試しください。",
  "error.provider.codexSafetyBlocked":
    "{provider} が安全ルールによりこのメッセージをブロックしました: {reason} エージェントにはこのメッセージが見えなくなったため、次のメッセージは止まりません。別の言葉でもう一度リクエストを送ってください。",
  "error.provider.codexSafetyBlockedKept":
    "{provider} が安全ルールによりこのメッセージをブロックしました: {reason} 次のメッセージも {provider} にブロックされる場合は、新しいチャットを開始してください。",
  "error.provider.claudeSafetyBlocked":
    "{provider} が安全ルールによりこのメッセージをブロックしました。エージェントにはこのメッセージが見えなくなったため、次のメッセージは止まりません。別の言葉でもう一度リクエストを送ってください。",
  "error.provider.claudeSafetyBlockedKept":
    "{provider} が安全ルールによりこのメッセージをブロックしました。次のメッセージも {provider} にブロックされる場合は、新しいチャットを開始してください。",
  "error.provider.codexAudioRefused":
    "このモデルは音声を聞けないため、このチャットの音声を受け付けませんでした。OpenBot はチャット履歴を引き継いだ新しい Codex セッションを開始しました。続けるには、リクエストをもう一度送信し、音声を使わずに作業するようエージェントに頼んでください。音声を確認するには、エージェントのモデルメニューで音声を聞けるモデルを選択してください。",
  "error.provider.codexAudioUnreadable":
    "モデルはこのチャット内の音声を読み取れませんでした。OpenBot はチャット履歴を引き継いだ新しい Codex セッションを開始しました。もう一度お試しください。音声ファイルを送った場合は、別のファイルを送ってください。",
  "error.provider.codexAccountSettingsUnreadable":
    "Codex が ChatGPT アカウントの設定を読み込めなかったため、エージェントが停止しました。もう一度お試しください。再び停止する場合は、サーバー設定 → プロバイダーで ChatGPT の「再接続」を選択してください。",
  "error.provider.imageTooSmall":
    "画像が小さすぎるため、モデルはこのチャットの画像を受け付けませんでした。OpenBot はチャット履歴を引き継いだ新しい {provider} セッションを開始しました。もう一度お試しください。",
  "error.provider.imageTooLarge":
    "画像が大きすぎるため、モデルはこのチャットの画像を受け付けませんでした。OpenBot はチャット履歴を引き継いだ新しい {provider} セッションを開始しました。もう一度お試しください。",
  "error.provider.imageCountLimit":
    "画像が多すぎるため、モデルはこのチャットを受け付けませんでした。OpenBot はチャット履歴を引き継いだ新しい {provider} セッションを開始しました。もう一度お試しください。",
  "error.provider.imageCountLimitRepeated":
    "画像が多すぎるため、モデルはこのチャットをまた受け付けませんでした。1 つのタスクがこのモデルの上限より多くの画像を開くため、新しいセッションでは解決しません。「新しいチャット」を選択し、各ステップで開く画像を減らすようエージェントに頼むか、より多くの画像を受け付けるモデルを選択してください。",
  "error.provider.imageUnreadable":
    "モデルはこのチャット内の画像を読み取れませんでした。OpenBot はチャット履歴を引き継いだ新しい {provider} セッションを開始しました。もう一度お試しください。画像を送った場合は、別の画像を送ってください。",
  "error.provider.requestTooLarge":
    "このチャットは大きくなりすぎて、モデルに送信できません。多くの場合、チャット内の画像が原因です。OpenBot はチャット履歴を引き継いだ新しい {provider} セッションを開始しました。もう一度お試しください。",
  "error.provider.opencodeSessionRejected":
    "OpenCode がリクエストを拒否しましたが、原因は示されていません。長いチャットやモデルの変更後に起こることがあります。OpenBot はチャット履歴を引き継いだ新しい OpenCode セッションを開始しました。もう一度お試しください。エラーが続く場合は、別のモデルを選ぶか推論レベルを下げてください。",
  "error.provider.opencodeInputRefused":
    "モデルがこのチャットの内容を拒否しましたが、原因は示されていません。PDF や画像など、チャット内のファイルが原因のことがあります。OpenBot はチャット履歴を引き継いだ新しい OpenCode セッションを開始しました。ファイルを外してもう一度メッセージを送るか、別のモデルを選んでください。",
  "error.provider.opencodeCompactionFailed":
    "モデルがこの長いチャットを要約できず、コンテキストウィンドウに空きを作れませんでした。OpenBot はチャット履歴を引き継いだ新しい OpenCode セッションを開始しました。もう一度お試しください。エラーが続く場合は、より高性能なモデルを選んでください。",
  "error.provider.museMcpStartupFault":
    "Muse が MCP サーバーを起動できず、このセッションで MCP をブロックしました。OpenBot はチャット履歴を引き継いだ新しい Muse セッションを開始しました。もう一度お試しください。エラーが続く場合は、このエージェントの Computer Use または失敗した MCP サーバーをオフにしてください。",
  "error.provider.claudeSessionMissing":
    "Claude Code はこのチャットの保存済みセッションを見つけられませんでした。OpenBot はチャット履歴を引き継いだ新しい Claude Code セッションを開始しました。もう一度お試しください。",
  "error.provider.claudeMcpHistoryRefused":
    "モデルはこのチャットの以前のツール呼び出しを読み取れませんでした。OpenBot はチャット履歴を引き継いだ新しい Claude Code セッションを開始しました。もう一度お試しください。エラーが続く場合は、別のモデルを選択してください。",
  "error.provider.opencodeSessionMissing":
    "OpenCode はこのチャットの保存済みセッションを見つけられませんでした。OpenBot はチャット履歴を引き継いだ新しい OpenCode セッションを開始しました。もう一度お試しください。",
  "error.provider.sessionTurnLimit":
    "モデルサービスでは 1 つのセッションで使えるターン数に上限があり、このチャットはその上限に達しました。OpenBot はチャット履歴を引き継いだ新しい {provider} セッションを開始しました。もう一度お試しください。",
  "error.provider.grokSignIn": "Grok を使うには `grok login` を実行するか、XAI_API_KEY を設定してください。",
  "error.provider.acpSignInNoStart":
    "プロバイダーが起動しなかったため、ログインを開始できませんでした。もう一度お試しいただくか、OpenBot を再起動してください。",
  "error.provider.acpSignInTimedOut": "サインインがタイムアウトしました。",
  "error.provider.acpSignInStopped": "サインインが完了する前に停止しました。",
  "error.provider.geminiNoBrowserUseCode":
    "このコンピューターには Google ログイン用のブラウザーがありません。「コードでログイン」を選び、任意のデバイスでリンクを開いてから、コードを貼り付けてください。",
  "error.provider.geminiOtherDeviceUseCode":
    "Gemini のログインページは、Gemini を実行しているコンピューターでしか表示できません。「コードでログイン」を選び、任意のデバイスでリンクを開いてから、コードを貼り付けてください。",
  "error.provider.geminiOtherDeviceAccount":
    "Gemini のログインページは、Gemini を実行しているコンピューターでしか表示できません。「コードでアカウントを追加」を選び、任意のデバイスでリンクを開いてから、コードを貼り付けてください。",
  "error.provider.geminiBrowserUnavailable":
    "Gemini はサインインページを開けませんでした。ブラウザーと xdg-utils をインストールしてから、このホストのデスクトップセッションで接続してください。デスクトップのないサーバーではこのサインインを完了できません。",
  "error.provider.geminiBrowserOpenFailed":
    "Gemini はブラウザーでサインインページを開けませんでした。既定のブラウザーを確認してから、もう一度接続してください。",
  "error.provider.acpSignInFailed": "サインインが完了しませんでした。",
  "error.provider.acpSignInFailedReason": "サインインが完了しませんでした: {reason}",
  "error.provider.acpSignInNetwork":
    "サインインでプロバイダーのサーバーに接続できませんでした。OpenBot を実行しているコンピューターのネットワーク接続と DNS 設定を確認してから、もう一度お試しください。",
  "error.provider.acpSignOutFailed": "サインアウトが完了しませんでした。",
  "error.provider.acpSignOutFailedReason": "サインアウトが完了しませんでした: {reason}",
  "error.provider.acpSignInMethodMissing":
    "このプロバイダーはこのコンピューターでこのサインイン方法を提供していません。プロバイダーを更新してから、もう一度お試しください。",
  "error.provider.httpsSignInLinkOnly": "ブラウザーで開けるのは HTTPS のサインインリンクだけです。",
  "error.provider.geminiKeyRefused":
    "Gemini は保存された API キーを拒否しました。設定でキーを置き換えるか削除してから、もう一度接続してください。",
  "error.provider.geminiKeyRateLimited":
    "保存された Gemini API キーがレート制限または割り当てに達したため、Gemini がリクエストを拒否しました。このキーは Google のプランの代わりに使われています。数分待つか別のモデルを選んでから、もう一度お試しください。Google のプランを使うには、設定でキーを削除してください。\n{detail}",
  "error.provider.geminiKeyQuotaZero":
    "保存された Gemini API キーには、このモデルの割り当てがありません。このキーは Google のプランの代わりに使われています。別のモデルを選ぶか、Google のプランを使うために設定でキーを削除してください。\n{detail}",
  "error.provider.geminiAccountSettingsUnreadable":
    "Gemini がこのアカウントの設定ファイルを開けないため、サインインできません。このアカウントを削除してから、もう一度追加してください。",
  "error.provider.geminiSettingsUnreadable":
    "Gemini がこのコンピューターで設定ファイルを開けないため、サインインできません。Gemini を使うほかのアプリを終了してから、OpenBot を終了してもう一度開いてください。",
  "error.provider.geminiVerificationRequired":
    "Gemini が応答するには、Google でアカウントの確認が必要です。ブラウザーで Google アカウントを確認してから、もう一度メッセージを送信してください。",
  "error.provider.keyProviderRefused":
    "{provider} は保存された API キーを拒否しました。設定でキーを置き換えるか削除してから、もう一度お試しください。",
  "error.provider.keyProviderNoBalance":
    "保存された API キーの {provider} アカウントに残高がありません。アカウントにクレジットを追加してから、もう一度お試しください。",
  "error.provider.keyProviderLowCredit":
    "保存された API キーの {provider} アカウントには、このモデルの応答に必要なクレジットが足りません。アカウントにクレジットを追加するか、別のモデルを選択してから、もう一度お試しください。",
  "error.provider.modelServiceRefused":
    "モデルサービスがリクエストを拒否しました。別のモデルを選択するか、サービスでこのモデルへのアクセス権を確認してください。",
  "error.provider.modelServiceRefusedReason":
    "モデルサービスがリクエストを拒否しました: {reason}。別のモデルを選択するか、サービスでこのモデルへのアクセス権を確認してください。",
  "error.provider.messageTooLarge":
    "{limit} MB を超えるメッセージを送信したため、OpenBot は {provider} を停止しました。",
  "error.provider.customAgentIdInvalid":
    "エージェント ID には英小文字、数字、`-` のみを使用してください。組み込みプロバイダーの ID は使用できません。",
  "error.provider.customAgentEnvInvalid":
    "変数名には英字、数字、`_` のみを使用し、数字で始めないでください。各名前は 1 回だけ、最大 16 個まで使用できます。",
  "error.provider.customAgentUsagePromptInvalid": "使用量コマンドは 256 文字以内の 1 行にしてください。",
  "error.provider.customAgentCommandInvalid":
    "コマンドは完全なパス、~/ で始まるパス、またはスペースを含まないコマンド名にしてください。",
  "error.provider.customAgentArgsInvalid": "引数に改行は使用できません。引数は最大 32 個までです。",
  "error.provider.customAgentWindowsScript":
    ".cmd または .bat のコマンドの引数には、英字、数字、および - _ . , : = @ + / \\ のみを使用できます。",
  "error.provider.customAgentNotFound":
    "OpenBot は {command} を見つけられません。コマンドの完全なパスを入力してください。",
  "error.provider.customAgentCheckTimedOut": "エージェントは 20 秒以内に応答しませんでした。",
  "error.provider.customAgentCheckStopped": "エージェントは応答する前に停止しました。",
  "error.provider.customAgentProtocolVersion":
    "このエージェントは ACP バージョン {version} を使用しています。OpenBot はバージョン 1 を使用します。",
  "error.provider.customAgentCheckFailed": "エージェントは ACP エージェントとして応答しませんでした。",
  "error.provider.customAgentRemoveBusy":
    "このカスタムエージェントを削除する前に、実行中のターンとキューが終わるまでお待ちください。",
  "error.provider.customAgentNone": "保存されたカスタムエージェントはありません。",
  "error.provider.customAgentMissing": "このカスタムエージェントは現在保存されていません。別のモデルを選んでください。",
  "error.provider.customAgentSignIn": "エージェント自身のコマンドでサインインしてから、もう一度お試しください。",
  "error.provider.customAgentsReadOnly":
    "保存されたカスタムエージェントは新しいバージョンの OpenBot で書き込まれたか、ファイルを読み取れません。変更するには OpenBot を更新してください。",
  "error.provider.customAgentNoSecureStorage":
    "このコンピューターには安全なストレージがないため、環境変数の値を保存できません。値を削除して、もう一度お試しください。",
  "error.provider.customAgentNotSaved":
    "このカスタムエージェントは保存されていません。一覧を更新して、もう一度お試しください。",
  "error.provider.customAgentWorkspaceOnly":
    "{reason}。「ワークスペースのみ」がこれをブロックしています。「フルアクセス」をお試しください。",
  "error.provider.customAgentModelsNotListed": "{agent} がモデルを一覧表示しませんでした。{reason}",
  "error.provider.customAgentTooMany": "保存できるカスタムエージェントは最大 {count} 個です。",
  "error.provider.customAgentEnvValueMissing": "{name} の値を入力してください。",
  "error.provider.off": "{provider} は OpenBot でオフになっています。まずプロバイダーの設定でオンにしてください。",
  "error.provider.inUse":
    "エージェントが {provider} を使用しています。このプロバイダーをオフにする前に、そのエージェントのモデルを変更してください。",
  "error.provider.useBusy": "プロバイダーの確認またはサインインが終わるまで待ってから、もう一度お試しください。",
  "error.provider.useSettingsReadOnly":
    "保存されたプロバイダーの設定を読み取れません。変更する前に OpenBot を更新してください。",
  "error.provider.useChangeFailed": "OpenBot はプロバイダーの設定を変更できませんでした。",
  "error.provider.accountsUnsupported": "{provider} で使えるアカウントは 1 つだけです。",
  "error.provider.accountPoolUnsupported":
    "{provider} ではエージェントを複数のアカウントに振り分けられません。エージェントごとにアカウントを選んでください。",
  "error.provider.accountNeedsConnection": "別のアカウントを追加する前に {provider} に接続してください。",
  "error.provider.usageResetUnsupported": "{provider} は使用量の上限をリセットできません。",
  "error.provider.signOutUnsupported": "OpenBot は {provider} のサインインを切断できません。",
  "error.provider.usageResetNotConnected":
    "使用量をリセットする前に、この {provider} アカウントにもう一度サインインしてください。",
  "error.provider.accountLimit": "{provider} で使えるアカウントは最大 {limit} 個です。",
  "error.provider.accountNotFound":
    "この {provider} アカウントはこのコンピューターにありません。更新してからもう一度お試しください。",
  "error.provider.accountAlreadyAdded": "この {provider} アカウントはすでに接続されています。",
  "error.provider.accountAlreadyAddedFromBrowser":
    "Google は、すでに接続されている {provider} アカウントでサインインしました。Google はウェブブラウザでサインインしているアカウントを使います。別のアカウントを追加するには、「コードでアカウントを追加」を選び、Google のページでアカウントを選んでください。",
  "error.provider.accountDefault": "最初の {provider} アカウントは削除できません。",
  "error.provider.accountUsesKey":
    "この {provider} アカウントは保存された API キーを使うため、サインインはありません。キーはサーバーの設定 → プロバイダーで変更してください。",
  "error.provider.accountNeedsKey":
    "新しい {provider} アカウントには API キーが必要です。このデバイスの OpenBot を更新してから、もう一度アカウントを追加してください。",
  "error.provider.accountKeyRefused":
    "{provider} はこの API キーを受け付けませんでした。キーを確認して、もう一度お試しください。",
  "error.provider.accountKeyUnreachable":
    "API キーを確認するための {provider} への接続に失敗しました。インターネット接続を確認して、もう一度お試しください。",
  "error.provider.accountKeySignedOut":
    "{provider} はこのアカウントの API キーを受け付けなくなりました。アカウントに新しいキーを設定してください。",
  "error.provider.accountInUse":
    "このアカウントを使うエージェントが作業中です。エージェントが停止してからもう一度お試しください。",
  "error.provider.accountsReadOnly":
    "保存されたプロバイダーのアカウントを読み取れません。変更する前に OpenBot を更新してください。",
  "error.provider.accountSignedOut":
    "この {provider} アカウントはサインアウトしています。もう一度サインインしてください。",
  "error.provider.sessionSettingUnavailable": "この設定は現在のプロバイダーセッションでは利用できません。",
  "error.provider.sessionSettingInvalid": "この値はこの設定では利用できません。",
  "error.provider.sessionSettingsBusy": "セッションの設定を変更する前に、現在のターンが終わるまでお待ちください。",
  "error.provider.sessionSettingsTimedOut":
    "エージェントのセッションが時間内に応答しませんでした。もう一度お試しください。",
  "error.provider.piOutdated":
    "Pi {version} は古すぎます。ネイティブ RPC と MCP に対応するには、Pi 1.1.0 以降をインストールしてください。",
  "error.provider.nativeMissing": "{provider} CLI がインストールされていません。設定でダウンロードしてください。",
  "error.provider.nativeNotStarted":
    "OpenBot はインストール済みの {provider} を見つけましたが、起動しませんでした。{provider} を更新するか再インストールしてから、もう一度お試しください。",
  "error.provider.nativeManagedNotStarted":
    "このサーバーを実行するコンピューターで {provider} が起動しませんでした。そのコンピューターで OpenBot を再起動してください。それでも起動しない場合は、ヘルプ > 問題を報告 を選んでください。",
  "error.provider.nativeVersionUnreadable": "{provider} CLI のバージョンを読み取れませんでした。",
  "error.provider.piSessionBusy": "現在の Pi のターンが終わるまでお待ちください。",
  "error.provider.acpSessionBusy":
    "{provider} は停止したターンをまだ終了しています。少し待ってからもう一度お試しください。",
  "error.provider.acpSettingsConflict":
    "OpenBot が設定を適用している間に {provider} がこのチャットを変更しました。もう一度お試しください。",
  "error.provider.acpSessionStale":
    "{provider} はこのチャットの最新の状態を読み込めませんでした。もう一度メッセージを送信してください。",
  "error.provider.acpModelNotOffered":
    "{provider} は現在 {model} を提供していません。このエージェントに別のモデルを選んでから、もう一度お試しください。",
  "error.provider.piStopped": "Pi が実行されていません。Pi を接続してもう一度お試しください。",
  "error.provider.piStartTimeout":
    "{provider} の起動に時間がかかりすぎました。{provider} を再起動してもう一度お試しください。",
  "error.provider.piSessionMissing": "Pi のセッションファイルがこのコンピューターにありません。",
  "error.provider.piResumeCancelled": "Pi がセッションの再開をキャンセルしました。もう一度お試しください。",
  "error.provider.piSessionIdentity": "Pi が別のセッションを返しました。保存されたセッションは置き換えられていません。",
  "error.provider.piExtensionFailed":
    "拡張機能を読み込めなかったため、Pi が停止しました。この拡張機能を削除または更新してから、もう一度お試しください。{detail}",
  "error.provider.piThreadStopped":
    "Pi がこのターンを終える前に予期せず停止しました。続けるにはメッセージを送信してください。",
  "error.provider.piModelInvalid": "プロバイダーを含む Pi のモデルを選択してください。",
  "error.provider.piToolInvalid": "ツールが無効な結果を返しました。",
  "error.provider.piSignIn":
    "ホストコンピューターの Pi で /login を使用してください。サインインが完了したら Pi を閉じてください。",
  "error.provider.museBusy": "Muse のセッションはビジー状態です。",
  "error.provider.museStopped": "Muse クライアントが実行されていません。",
  "error.provider.museUnexpectedProvider": "Muse が予期しないモデルプロバイダーを返しました。",
  "error.provider.museNoActiveTurn": "Muse には方向を修正できる実行中のターンがありません。",
  "error.provider.museInvalidProtocol": "Muse が無効なプロトコル応答を返しました。",
  "error.provider.museNotStarted": "Muse が起動しませんでした。",
  "error.provider.museNativeWindows": "Windows では Muse にネイティブの実行ファイルが必要です。",
  "error.provider.museStartTimeout": "Muse の初期化がタイムアウトしました。",
  "error.provider.museStartStopped": "Muse が初期化中に停止しました。",
  "error.provider.museProtocolVersion": "この Muse のプロトコルバージョンには対応していません。",
  "error.provider.museHistoryRequired": "Muse はセッション履歴を保持する必要があります。",
  "error.provider.museRequestUnsupported": "この Muse サーバーのリクエストには対応していません。",
  "error.provider.museConnectionFailed":
    "Muse への接続に失敗しました。保存された履歴を復元するには、会話を再開してください。",
  "error.provider.museChatStopped": "この返信の途中で Muse が停止しました。メッセージをもう一度送信してください。",
  "error.provider.museUnknownSession": "不明な Muse セッションです。",
  "error.provider.museInvalidToolResult": "OpenBot ツールの結果が無効です。",
  "error.provider.museMcpRequired": "Muse はセッションの MCP サーバーに対応している必要があります。",
  "error.provider.museSessionMismatch": "Muse が別のセッションを返しました。",
  "error.provider.museCompactRejected": "Muse が圧縮を受け付けませんでした。",
  "error.provider.museTurnMismatch": "Muse が別のターンを返しました。",
  "error.provider.museHistoryMismatch": "Muse の履歴が複数のセッションにまたがっています。",
  "error.provider.museRecoveryFailed": "Muse は欠落したイベントを復元できませんでした。",
  "error.provider.museHistoryStalled": "Muse の履歴カーソルが進みませんでした。",
  "error.provider.museApprovalUnavailable": "Muse はこの承認の応答を提示していません。",
  "error.provider.museHistoryOwner": "Muse の履歴は別のセッションのものです。",
  "error.provider.museHistoryMissing": "Muse がセッション履歴を返しませんでした。",
  "error.provider.museEmptyInput": "Muse にはテキストまたは画像が必要です。",
  "error.provider.museMethodUnsupported": "Muse は {method} に対応していません。",
  "error.provider.museTurnFailed": "Muse のターンに失敗しました。",
  "error.provider.museModelUnavailable":
    "Muse はこのモデルを使用できません。このエージェントが動作している国では Muse を利用できないか、このアカウントにモデルへのアクセス権がない可能性があります。別のモデルを選択してから、もう一度お試しください。\n{detail}",
  "error.provider.museSavedKeyFailed":
    "Muse はこのリクエストを完了できませんでした。Muse はサインインではなく、保存された Meta API キーを使います。キーを置き換えるか、設定でキーを削除してサインインを使ってください。\n{detail}",
  "error.provider.museProfileUnsupported":
    "Muse は外部ツールにアクセスできないため、プロフィールを生成できません。別のプロバイダーでプロフィールを生成してから、エージェントに Muse を選択してください。",
  "error.provider.museAuthUnverified":
    "Muse の認証が確認されていません。ホストコンピューターで接続するか、Meta API キーを設定してください。",
  "error.provider.museSignIn": "続行するには、ホストコンピューターで Muse にサインインしてください。",
  "error.provider.inceptionSignIn": "続行するには、Inception API キーを追加してください。",
  "error.provider.deepseekSignIn": "続けるには DeepSeek API キーを追加してください。",
  "error.provider.openrouterKeyLimit":
    "このリクエストは、保存した OpenRouter API キーの利用額上限を超えています。OpenRouter の「Keys」ページで上限を確認してください。",
  "error.provider.openrouterInFlightBudget":
    "処理中のリクエストが OpenRouter の一時的な利用額上限に達しました。少し待ってからもう一度お試しください。",
  "error.provider.openrouterCreditLimit":
    "OpenRouter がこのリクエストを拒否しました。OpenRouter の「Keys」で API キーの利用額上限を、「Credits」で残高を確認してください。より安いモデルを試すこともできます。",
  "error.provider.openrouterSignIn": "続けるには OpenRouter API キーを追加してください。",
  "error.provider.terminalLoginFailed":
    "サインイン用のターミナルを開けませんでした。このホストでプロバイダーの CLI を開いてサインインしてから、プロバイダーを更新してください。",
  "error.provider.nativeArchiveInvalid": "プロバイダーのダウンロードに有効なインストールが含まれていません。",
  "error.provider.nativeChecksum": "プロバイダーのインストールが整合性チェックに合格しませんでした。",
  "error.provider.registryUnavailable": "ACP レジストリを利用できません。もう一度お試しください。",
  "error.provider.registryInvalid": "ACP レジストリが無効なデータを返しました。",
  "error.provider.registryMissing": "このエージェントは ACP レジストリにありません。",
  "error.provider.registryBusy": "このエージェントのインストールはすでに進行中です。",
  "error.provider.registryCancelled": "エージェントのインストールがキャンセルされました。",
  "error.provider.registryPrerequisite":
    "このエージェントをインストールする前に、ホストに {tool} をインストールしてください。",
  "error.provider.registryBindingChanged":
    "インストール中にカスタムエージェントが変更されました。もう一度お試しください。",
  "error.provider.registryInstallFailed":
    "エージェントのインストールに失敗しました。以前のインストールは変更されていません。",
  "error.provider.hermesInstallFailed":
    "Hermes Agent をインストールできませんでした。もう一度試すか、インストールガイドを使ってください。",
  "error.provider.hermesNeedsGitCurl":
    "Hermes Agent には git と curl が必要です。インストールしてから、もう一度試してください。",
  "error.provider.registryRemoveBusy":
    "削除する前に、エージェントのインストールと実行中の ACP の作業が終わるまでお待ちください。",
} as const satisfies PartialTranslation<typeof source>;

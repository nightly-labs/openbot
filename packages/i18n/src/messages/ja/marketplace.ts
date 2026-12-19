import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/marketplace";

export const messages = {
  "marketplace.category.coding": "コーディング",
  "marketplace.category.design": "デザイン",
  "marketplace.category.dataAnalytics": "データと分析",
  "marketplace.category.documents": "ドキュメント",
  "marketplace.category.productivity": "生産性",
  "marketplace.category.research": "リサーチ",
  "marketplace.category.automation": "自動化",
  "marketplace.category.other": "その他",
  "marketplace.loadFailed": "マーケットプレイスを読み込めませんでした。",
  "marketplace.loading.skills": "スキルを読み込んでいます",
  "marketplace.loading.agents": "エージェントを読み込んでいます",
  "marketplace.noMatch.skills": "この検索に一致するスキルはありません。",
  "marketplace.noMatch.agents": "この検索に一致するエージェントはありません。",
  "marketplace.loadMore": "さらに読み込む",
  "marketplace.version": "バージョン {version}",

  "marketplace.title": "マーケットプレイス",
  "marketplace.kinds": "マーケットプレイスのコンテンツの種類",
  "marketplace.tab.agents": "エージェント",
  "marketplace.tab.skills": "スキル",
  "marketplace.tab.dashboards": "ダッシュボード",
  "marketplace.tab.themes": "テーマ",
  "marketplace.description.dashboards": "エージェントのダッシュボードにページを追加します。",
  "marketplace.description.themes": "OpenBot の配色を変更します。",
  "marketplace.noMatch.dashboards": "検索条件に一致するダッシュボードはありません。",
  "marketplace.noMatch.themes": "検索条件に一致するテーマはありません。",
  "marketplace.noMatch.showDashboards": { other: "ダッシュボード {count} 件を表示" },
  "marketplace.noMatch.showThemes": { other: "テーマ {count} 件を表示" },
  "marketplace.empty.dashboards": "マーケットプレイスにダッシュボードはまだありません。",
  "marketplace.empty.themes": "マーケットプレイスにテーマはまだありません。",
  "marketplace.community.title": "コミュニティ",
  "marketplace.community.missing": "この項目は公開を終了しました。",
  "marketplace.community.use": "適用",
  "marketplace.community.useNamed": "{name} を適用",
  "marketplace.community.inUse": "使用中",
  "marketplace.community.connect": "{name} に接続しますか？",
  "marketplace.community.connectNotice":
    "エージェントはこのサーバーにデータを送信し、サーバーのツールを使用できます。信頼できるアドレスにのみ接続してください。",
  "marketplace.community.submissions": "自分の申請",
  "marketplace.community.signIn": "ログインすると審査を申請できます。",
  "marketplace.community.refresh": "申請一覧を更新",
  "marketplace.community.submit": "申請",
  "marketplace.community.submitTitle": "マーケットプレイスに申請",
  "marketplace.community.submitNotice":
    "OpenBot が内容と表示名を審査し、承認後に両方を公開します。送信前に機密情報や個人データを削除してください。",
  "marketplace.community.submitReview": "審査を申請",
  "marketplace.community.edit": "掲載内容を編集",
  "marketplace.community.newVersion": "新しいバージョン",
  "marketplace.community.submitVersion": "バージョンを申請",
  "marketplace.community.save": "保存して申請",
  "marketplace.community.revise": "修正する",
  "marketplace.community.type": "種類",
  "marketplace.community.app": "アプリ",
  "marketplace.community.name": "名前",
  "marketplace.community.tagline": "概要",
  "marketplace.community.notes": "変更内容",
  "marketplace.community.endpoint": "MCP サーバーの URL",
  "marketplace.community.urlHint": "認証情報、クエリ、フラグメントを含まない公開 HTTPS アドレスを使用してください。",
  "marketplace.community.markdown": "ダッシュボードの Markdown",
  "marketplace.community.markdownHint":
    "テキスト、統計、グラフを使用します。HTML、画像、操作用リンクは含めないでください。",
  "marketplace.community.import": "ファイルを選択",
  "marketplace.community.palette": "保存済みのテーマを選択",
  "marketplace.community.themeFile": "テーマファイル (.json) を選択",
  "marketplace.community.versionHint": "1.0.0 などのバージョンを入力してください。",
  "marketplace.community.review": "審査状況",
  "marketplace.community.submitted": "申請済み",
  "marketplace.community.inReview": "審査中",
  "marketplace.community.changesRequested": "修正依頼",
  "marketplace.community.listed": "掲載済み",
  "marketplace.community.live": "OpenBot が変更を承認するまで、バージョン {version} を引き続き利用できます。",
  "marketplace.community.versions": "バージョン",
  "marketplace.community.preview.agent": "リリース担当",
  "marketplace.community.preview.question": "リリースノートができました。今すぐ送りますか？",
  "marketplace.community.preview.reply": "はい、チームに送ってください。",
  "marketplace.community.preview.sent": "チームに送信しました。",
  "marketplace.description.apps": "エージェントが使うツールやサービスに接続します。",
  "marketplace.description.agents": "独自の指示とスキルを持つ、すぐに使えるエージェント。",
  "marketplace.description.skills": "エージェントにタスクやツールの使い方を教える指示。",

  "marketplace.plugins.missing": "このプラグインは OpenBot のカタログにありません。",

  "marketplace.agents.loadingDetail": "エージェントの詳細を読み込んでいます…",
  "marketplace.agents.skills": "スキル",
  "marketplace.agents.routines": "ルーティン",
  "marketplace.agents.routineInactive": "無効",
  "marketplace.agents.by": "作成者: {name}",
  "marketplace.agents.routineCount": { other: "{count} 件のルーティン" },
  "marketplace.agents.yours": "自分のエージェント",
  "marketplace.agents.all": "すべてのエージェント",
  "marketplace.agents.missing": "このエージェントはマーケットプレイスにありません。",
  "marketplace.agents.trust.reviewed": "別の OpenBot ユーザーが作成しました。公開前に OpenBot が確認しています。",
  "marketplace.agents.trust.reviewedBeforeAdd":
    "別の OpenBot ユーザーが作成しました。公開前に OpenBot が確認しています。追加すると、あなたに代わって操作できます。",
  "marketplace.agents.trust.pending": "OpenBot の確認前に作成者が共有しました。",
  "marketplace.agents.trust.pendingBeforeAdd":
    "OpenBot の確認前に作成者が共有しました。追加すると、あなたに代わって操作できます。",
  "marketplace.agents.source.pending": "未確認",

  "marketplace.skill.loading": "スキルを読み込んでいます",
  "marketplace.try.readFailed": "OpenBot はこのエージェントのスキルを読み取れませんでした。もう一度お試しください。",
  "marketplace.try.enable": "試すには、エージェントの設定でこのスキルを有効にしてください。",
  "marketplace.try.repair": "試すには、エージェントの設定でこのスキルを修復してください。",
  "marketplace.try.update": "このバージョンを試すには、スキルをアップデートしてください。",
  "marketplace.try.composerUnavailable": "エージェントの入力欄は利用できません。",

  "marketplace.open": "{name} を開く",
  "marketplace.tab.apps": "アプリ",
  "marketplace.crumbs.label": "現在の場所",
  "marketplace.search.label": "マーケットプレイスを検索",
  "marketplace.search.placeholder": "検索",
  "marketplace.installs": { other: "{installs} 回インストール" },
  "marketplace.filter.clear": "フィルターをクリア",
  "marketplace.noMatch.apps": "この検索に一致するアプリはありません。",
  "marketplace.noMatch.filters": "フィルターに一致する項目はありません。",
  "marketplace.noMatch.showAgents": { other: "エージェント {count} 件を表示" },
  "marketplace.noMatch.showApps": { other: "アプリ {count} 件を表示" },
  "marketplace.noMatch.showSkills": { other: "スキル {count} 件を表示" },
  "marketplace.empty.agents": "マーケットプレイスにはまだエージェントがありません。",
  "marketplace.empty.apps": "マーケットプレイスにはまだアプリがありません。",
  "marketplace.empty.skills": "マーケットプレイスにはまだスキルがありません。",
  "marketplace.properties.creator": "作成者",
  "marketplace.properties.category": "カテゴリー",
  "marketplace.properties.version": "バージョン",
  "marketplace.properties.updated": "更新日",
  "marketplace.properties.installs": "インストール数",

  "marketplace.agent.add": "追加",
  "marketplace.agent.addNamed": "{name} を追加",
  "marketplace.agent.addAgent": "エージェントを追加",
  "marketplace.agent.added": "追加済み",
  "marketplace.agent.updateAvailable": "アップデートがあります",
  "marketplace.agent.update": "アップデート",
  "marketplace.agent.openChat": "チャットを開く",

  "marketplace.app.connect": "接続",
  "marketplace.app.reconnect": "再接続",
  "marketplace.app.connectNamed": "{name} を接続",
  "marketplace.app.reconnectNamed": "{name} を再接続",
  "marketplace.app.connected": "接続済み",
  "marketplace.app.attention": "対応が必要",
  "marketplace.app.partialTitle": "{name} は完了していません",
  "marketplace.app.partialDescription":
    "一部のアプリまたはスキルがインストールされていません。再接続するとインストールされます。",
  "marketplace.app.pausedTitle": "{name} はオフです",
  "marketplace.app.pausedDescription": "エージェントは {name} のツールを使えません。再接続するとオンになります。",
  "marketplace.app.notConnected": "未接続",
  "marketplace.app.paused": "一時停止中",
  "marketplace.app.custom": "MCP サーバー",
  "marketplace.app.githubTagline": "リポジトリ、Issue、プルリクエスト",
  "marketplace.app.onePasswordTagline": "共有したログイン情報でサイトにサインイン",
  "marketplace.app.slackTagline": "Slack のメンションとダイレクトメッセージ",
  "marketplace.app.discordTagline": "Discord のメンションとダイレクトメッセージ",
  "marketplace.app.telegramTagline": "Telegram のグループとダイレクトチャット",
  "marketplace.app.whatsappTagline": "WhatsApp の自分のチャットと、許可した人",
  "marketplace.app.bitwardenTagline": "共有フォルダーのログイン情報でサイトにサインイン",
  "marketplace.app.protonPassTagline": "共有保管庫のログイン情報でサイトにサインイン",
  "marketplace.xApp.title": "X",
  "marketplace.xApp.tagline": "X のポストに @openbot_ を付けて返信すると、エージェントが作業します",
  "marketplace.xApp.description":
    "X は、同じく X という名前のエージェントを 1 つこのサーバーに追加します。X で任意のポストに返信し、@openbot_ をメンションして依頼内容を書きます。要約、翻訳、返信の下書き、メモの保存、リマインダーの設定ができます。Chrome 用 OpenBot 拡張機能がポストを読み取って X エージェントに送り、あなたの返信はいつもどおり X に投稿されます。回答は OpenBot の X チャットに届きます。X エージェントが X で投稿、いいね、フォロー、メッセージ送信をすることはありません。",
  "marketplace.xApp.developer": "OpenBot",
  "marketplace.xApp.notSetUp": "未設定",
  "marketplace.xApp.setUp": "設定",
  "marketplace.xApp.howTitle": "仕組み",
  "marketplace.xApp.howReplyTitle": "X で返信。",
  "marketplace.xApp.howReply":
    "任意のポストに返信し、@openbot_ をメンションして依頼内容を書きます。例:「@openbot_ これを要約して」",
  "marketplace.xApp.howSendTitle": "拡張機能が送信。",
  "marketplace.xApp.howSend":
    "Chrome 用 OpenBot がポストとその上のポストを読み取り、X エージェントに送ります。あなたの返信はいつもどおり X に投稿されます。",
  "marketplace.xApp.howWorkTitle": "X が作業。",
  "marketplace.xApp.howWork": "回答は OpenBot の X チャットに届きます。X には OpenBot から何も表示されません。",
  "marketplace.xApp.agentTitle": "エージェント",
  "marketplace.xApp.agentDescription": "X は、X から送られた各ポストに専用のチャットで回答します。",
  "marketplace.xApp.extensionTitle": "Chrome で",
  "marketplace.xApp.extensionDescription": "X は Chrome 用 OpenBot 拡張機能でのみ動作します。",
  "marketplace.xApp.extensionName": "Chrome 用 OpenBot",
  "marketplace.xApp.extensionNote":
    "サイドパネルを開き、このサーバーにサインインします。@openbot_ で返信したときだけポストを読み取ります。",
  "marketplace.xApp.getExtension": "拡張機能を入手",
  "marketplace.xApp.stepExtension": "拡張機能",
  "marketplace.xApp.stepAgent": "エージェント",
  "marketplace.xApp.next": "次へ",
  "marketplace.xApp.extensionStepTitle": "OpenBot を Chrome に追加",
  "marketplace.xApp.extensionStepDescription":
    "拡張機能は、@openbot_ で返信したときに X のポストを読み取り、このサーバーに送ります。",
  "marketplace.xApp.extensionStepStore": "Chrome Web Store で OpenBot のページを開く",
  "marketplace.xApp.extensionStepAdd": "「Chrome に追加」をクリック",
  "marketplace.xApp.extensionStepSignIn": "OpenBot のサイドパネルを開き、このサーバーにサインイン",
  "marketplace.xApp.agentStepTitle": "X エージェントを追加",
  "marketplace.xApp.agentStepDescription":
    "X は、X から送ったポストを受け取ります。OpenBot がこのサーバーに追加します。",
  "marketplace.xApp.agentDoesReceive": "X で @openbot_ を付けて返信したポストをすべて受け取ります",
  "marketplace.xApp.agentDoesWork": "要約、翻訳、返信の下書き、メモの保存、リマインダーの設定",
  "marketplace.xApp.agentDoesNoPost": "X には投稿しません。回答はチャットに届きます",
  "marketplace.xApp.addAgent": "エージェントを追加",
  "marketplace.xApp.doneTitle": "X の準備ができました",
  "marketplace.xApp.doneDescription": "X でポストに返信し、@openbot_ をメンションします。回答は X チャットに届きます。",
  "marketplace.app.onePasswordCategory": "ログインと認証情報の管理",
  "marketplace.app.yourApps": "あなたのアプリ",
  "marketplace.app.off": "オフ",
  "marketplace.app.addCustom": "カスタムを追加",
  "marketplace.app.server": "サーバー",
  "marketplace.app.command": "コマンド",
  "marketplace.app.address": "アドレス",
  "marketplace.app.disconnect.title": "{name} を切断",
  "marketplace.app.disconnect.description":
    "{name} とそのスキルをこのコンピューターから削除します。あとでもう一度接続できます。",
  "marketplace.app.disconnect.action": "切断",
  "marketplace.app.remove.title": "サーバーを削除",
  "marketplace.app.remove.description": "エージェントはこのサーバーを使えなくなります。設定は削除されます。",
  "marketplace.app.remove.action": "削除",
  "marketplace.app.remove.confirmTitle": "{name} を削除しますか？",
  "marketplace.app.remove.keep": "残す",
  "marketplace.app.replace.title": "{server} を置き換えますか?",
  "marketplace.app.replace.description":
    "{server} という名前のサーバーがすでにありますが、{name} ではありません。{name} に置き換えますか? そのアドレスと保存されたキーは削除されます。",
  "marketplace.app.replace.action": "置き換え",
  "marketplace.app.connection": "接続",
  "marketplace.app.access.use": "使用可能",
  "marketplace.app.access.noAgents": "エージェントなし",
  "marketplace.app.access.agentsOf": "{name} を使用できるエージェント",
  "marketplace.app.access.chooseAgents": "{name}: {summary}。エージェントを選択",
  "marketplace.app.access.level": "{name} に対する {role} のアクセス",
  "marketplace.app.setup.account": "ブラウザーで {name} アカウントにサインインします。",
  "marketplace.app.setup.key": "{name} アカウントの API キーが必要です。",
  "marketplace.app.setup.keySaved": "{field} は {host} に保存されています。",
  "marketplace.app.account.removeDescription": "OpenBot は {host} にあるこのアカウントのサインイン情報を削除します。",
  "marketplace.app.setup.desktop": "{name} デスクトップアプリの {address} で動作します。",
  "marketplace.app.setup.desktopConnected": "{address} に接続済みです。",
  "marketplace.app.setup.open": "サインインもキーも不要です。",
  "marketplace.app.blocked.update":
    "{host} の OpenBot は古いバージョンのため、アプリを接続できません。{host} の OpenBot をアップデートするか、オーナーにアップデートを依頼してください。",
  "marketplace.app.blocked.member":
    "{host} でアプリを接続できるのはオーナーまたは管理者だけです。{name} の接続か、メンバーもアプリを接続できるよう {host} の OpenBot のアップデートを依頼してください。",
  "marketplace.app.blocked.mac": "{name} は OpenBot を実行している Mac でのみ動作します。",
  "marketplace.app.connectAgain": "もう一度接続",
  "marketplace.app.automation.askOnInstall": "インストール時に macOS にアクセスを求める",
  "marketplace.app.automation.title": "Apple アプリへのアクセス",
  "marketplace.app.automation.description":
    "macOS はアプリごとに確認を表示します。閉じているアプリは一時的に開き、その後終了します。",
  "marketplace.app.automation.request": "アクセスを求める",
  "marketplace.app.automation.allowed": "OpenBot はすべての Apple アプリを操作できるようになりました。",
  "marketplace.app.automation.refused":
    "macOS は {apps} へのアクセスを許可しませんでした。システム設定 › プライバシーとセキュリティ › オートメーション で OpenBot を許可してください。",
  "marketplace.app.automation.failed":
    "OpenBot は {apps} について macOS に確認できませんでした。もう一度お試しください。",
  "marketplace.app.automation.app.calendar": "カレンダー",
  "marketplace.app.automation.app.contacts": "連絡先",
  "marketplace.app.automation.app.mail": "メール",
  "marketplace.app.automation.app.notes": "メモ",
  "marketplace.app.automation.app.reminders": "リマインダー",
  "marketplace.app.automation.app.messages": "メッセージ",
  "marketplace.app.automation.app.safari": "Safari",
  "marketplace.app.signInTitle": "{name} にもう一度サインインしてください",
  "marketplace.app.signInDescription":
    "{name} が保存済みのサインインを拒否しました。もう一度サインインするまで、エージェントはこのアプリを使用できません。",

  "marketplace.plugin.aave.tagline": "Aave のデータとトランザクション",
  "marketplace.plugin.aave.description":
    "Aave を使うと、Aave V3 と V4 のライブマーケットを調べ、ウォレットのポジションと DAO ガバナンスを確認し、レンディング操作をシミュレーションし、ノンカストディアルのトランザクションを準備できます。トランザクションはすべて未署名で返されます。プラグインはマーケットを読み取って呼び出しを作成し、ウォレットはユーザーの手元に残ります。",
  "marketplace.plugin.aave.app":
    "V3 と V4 のライブマーケット、ウォレットのポジション、DAO ガバナンス、準備済みのトランザクションを、1 つの MCP サーバーで提供します。",
  "marketplace.plugin.aave.prompt.stablecoinYield": "今、Aave 全体でステーブルコインの利回りが最も高いのはどこですか？",
  "marketplace.plugin.aave.prompt.usdcRates": "今、Ethereum 上の USDC の利率が高いのは Aave V3 と V4 のどちらですか？",
  "marketplace.plugin.aave.prompt.healthFactor":
    "0x0a42b2f3a0d54157dbd7cc346335a4f1909fc02c のヘルスファクターはいくつですか？清算まであとどのくらいですか？",
  "marketplace.plugin.t3Code.tagline": "T3 Code のスレッドを開始して追跡",
  "marketplace.plugin.t3Code.description":
    "エージェントがプロジェクトで T3 Code のスレッドを開始し、完了を待って結果を読みます。OpenBot に許可する操作は T3 Code が決めます: Read only、Supervised、Full access。",
  "marketplace.plugin.t3Code.app": "T3 Code 環境のスレッド、プロジェクト、モデル。",
  "marketplace.plugin.t3Code.prompt.launch":
    "私のプロジェクトで、失敗しているテストを修正する T3 Code のスレッドを開始してください。",
  "marketplace.plugin.t3Code.prompt.wait": "T3 Code のスレッドが終わるまで待って、返信が必要なものを教えてください。",
  "marketplace.plugin.t3Code.prompt.list": "今実行中の T3 Code のスレッドはどれですか？",
  "marketplace.t3Code.steps": "ステップ",
  "marketplace.t3Code.step.where": "実行場所",
  "marketplace.t3Code.step.signIn": "サインイン",
  "marketplace.t3Code.step.agents": "エージェント",
  "marketplace.t3Code.where.title": "T3 Code はどこで動いていますか？",
  "marketplace.t3Code.where.description": "OpenBot はその T3 Code の MCP サーバーに接続します。",
  "marketplace.t3Code.where.choice": "T3 Code の実行場所",
  "marketplace.t3Code.where.here": "このコンピューター",
  "marketplace.t3Code.where.server": "サーバー {name}",
  "marketplace.t3Code.where.found": "検出",
  "marketplace.t3Code.where.looking": "検索中",
  "marketplace.t3Code.where.notRunning": "停止中",
  "marketplace.t3Code.where.foundHint": "{address} · バージョン {version}",
  "marketplace.t3Code.where.notRunningHint": "ここで使うには、このコンピューターで T3 Code を開いてください。",
  "marketplace.t3Code.where.notRunningServerHint": "そこで使うには、{name} で T3 Code を起動してください。",
  "marketplace.t3Code.where.other": "別のコンピューター",
  "marketplace.t3Code.where.otherHint": "T3 Code › Settings › Sharing & access にある MCP URL を使ってください。",
  "marketplace.t3Code.where.address": "MCP URL",
  "marketplace.t3Code.where.invalid": "T3 Code に表示される MCP URL を貼り付けてください。",
  "marketplace.t3Code.where.notSecure":
    "サインインには https のアドレスが必要です。T3 Code で T3 Connect をオンにして、その MCP URL を使ってください。",
  "marketplace.t3Code.agents.title": "T3 Code を使うエージェントを選択",
  "marketplace.t3Code.agents.description":
    "T3 Code のツールを使えるのはこれらのエージェントだけです。あとでこのページで変更できます。",
  "marketplace.t3Code.agents.label": "T3 Code を使えるエージェント",
  "marketplace.plugin.canva.tagline": "デザイン、素材、エクスポート",
  "marketplace.plugin.canva.description":
    "Canva を使うと、言葉でデザインを作成・編集し、自分のデザインライブラリを検索し、素材をアップロードして整理し、チャネルに合った形式でエクスポートし、作業中の場所にコメントを残せます。各ユーザーは自分の Canva アカウントにサインインし、エージェントはそのアカウントでできる操作を実行できます。",
  "marketplace.plugin.canva.app":
    "デザインの作成と編集、ライブラリの検索、素材とブランドの管理、エクスポート、コメントを、1 つの MCP サーバーで提供します。",
  "marketplace.plugin.canva.prompt.recentDesign": "最近編集した Canva のデザインを見せてください。",
  "marketplace.plugin.canva.prompt.socialResize":
    "ローンチ用のポスターを Instagram 用にリサイズして、両方を PNG でエクスポートしてください。",
  "marketplace.plugin.canva.prompt.deckFromNotes":
    "このリリースノートを 6 枚の Canva プレゼンテーションにしてください。",
  "marketplace.plugin.linear.tagline": "Issue とプロジェクトのトリアージ",
  "marketplace.plugin.linear.description":
    "Linear を使うと、エージェントはサインイン中のアカウントが属するワークスペースで、担当の Issue を一覧表示し、バックログをトリアージし、ステータスを更新し、新しい Issue の下書きを作成できます。各ユーザーはブラウザーで自分の Linear アカウントにサインインします。",
  "marketplace.plugin.linear.app":
    "Issue の検索、トリアージ、ステータスの更新、Issue の作成を、ブラウザーでサインインする Linear の MCP サーバーで提供します。",
  "marketplace.plugin.linear.prompt.myWeek": "今週、自分に割り当てられているものは何ですか？",
  "marketplace.plugin.linear.prompt.backlog":
    "バックログをトリアージしてください。古いもの、ブロックされているもの、担当者がいないものはどれですか？",
  "marketplace.plugin.linear.prompt.newIssue":
    "同期キューのクラッシュについて、再現手順を付けて Issue を作成してください。",
  "marketplace.plugin.notion.tagline": "ドキュメントとナレッジベース",
  "marketplace.plugin.notion.description":
    "Notion を使うと、エージェントはページを読み書きし、ワークスペースを検索し、チームがすでに使っている場所に議事録や仕様書を残せます。各ユーザーはブラウザーで自分の Notion アカウントにサインインします。",
  "marketplace.plugin.notion.app":
    "ページの検索、読み取り、書き込み、ワークスペースの移動を、ブラウザーでサインインする Notion の MCP サーバーで提供します。",
  "marketplace.plugin.notion.prompt.findSpec": "現在のローンチ仕様書を探して、未解決の質問をまとめてください。",
  "marketplace.plugin.notion.prompt.meetingNotes": "この箇条書きを、チームスペースの構造化された議事録にしてください。",
  "marketplace.plugin.notion.prompt.updateDoc":
    "オンボーディングのドキュメントを新しいリリースチェックリストで更新してください。",
  "marketplace.plugin.cobrain.tagline": "AI エージェントの共有メモリー",
  "marketplace.plugin.cobrain.description":
    "Cobrain は、接続したすべての AI が読み書きできる Markdown のメモリーです。エージェントは作業の前にクライアントやプロジェクトのコンテキストを読み込み、過去のメモや決定事項を検索し、学んだことを保存します。そのため、次の会話は前回の続きから始まります。各ユーザーは自分の Cobrain アカウントにサインインします。",
  "marketplace.plugin.cobrain.app": "1 つの MCP サーバーで、Cobrain のメモを読み取り、検索し、書き込みます。",
  "marketplace.plugin.cobrain.prompt.startSession":
    "始める前に、このプロジェクトの Cobrain コンテキストを読み込んでください。",
  "marketplace.plugin.cobrain.prompt.searchDecision": "価格について決めたことを Cobrain のメモから探してください。",
  "marketplace.plugin.cobrain.prompt.saveNote":
    "今日やったことと残っていることを Cobrain にメモとして保存してください。",
  "marketplace.plugin.honcho.tagline": "AI ツールをまたぐあなたの記憶",
  "marketplace.plugin.honcho.description":
    "Plastic Labs の Honcho は、接続した他の AI ツールとも共有できる、あなたについての長期記憶をエージェントに与えます。エージェントは学んだことを保存し、Honcho はそれをもとに推論して、あなたの好み、目標、仕事の進め方のモデルを作ります。エージェントは作業を始める前に Honcho に質問します。OpenBot のエージェントにも独自の記憶があります。Honcho は他のツールでもあなたについていく記憶です。エージェントが保存したメッセージはあなたの Honcho アカウントに送られます。",
  "marketplace.plugin.honcho.app": "1 つの MCP サーバーで、Honcho のワークスペースに長期記憶を保存して照会します。",
  "marketplace.plugin.honcho.prompt.recall":
    "始める前に、私の好きな仕事の進め方について Honcho が何を知っているか聞いてください。",
  "marketplace.plugin.honcho.prompt.save": "このスレッドの決定事項を Honcho に保存してください。",
  "marketplace.plugin.honcho.prompt.preferences":
    "Honcho は私の文章のスタイルについて何と言っていますか？この下書きに活かしてください。",
  "marketplace.plugin.honcho.hint.apiKey": "app.honcho.dev でキーを作成してください。",
  "marketplace.plugin.hindsight.tagline": "時間とともに学ぶ記憶",
  "marketplace.plugin.hindsight.description":
    "Vectorize の Hindsight は、Hindsight Cloud にある長期記憶をエージェントに与えます。エージェントは事実や出来事を保持し、意味、時間、エンティティで呼び出し、それを振り返ってメンタルモデルを作ります。記憶はバンクに保管され、エージェントはプロジェクトや人ごとにバンクを作れます。OpenBot のエージェントにも独自の記憶があります。Hindsight は接続した他の AI ツールと共有できる記憶です。エージェントが保持した内容はあなたの Hindsight Cloud アカウントに送られます。",
  "marketplace.plugin.hindsight.app":
    "1 つの MCP サーバーで、Hindsight Cloud のバンクにある記憶を保持、呼び出し、振り返ります。",
  "marketplace.plugin.hindsight.prompt.recall":
    "始める前に、このプロジェクトについて分かっていることを Hindsight から呼び出してください。",
  "marketplace.plugin.hindsight.prompt.retain": "このスレッドの決定事項と未解決の質問を Hindsight に保持してください。",
  "marketplace.plugin.hindsight.prompt.reflect":
    "私の Hindsight の記憶を振り返ってください。この 1 か月の私の仕事にどんなパターンがありますか？",
  "marketplace.plugin.hindsight.hint.apiKey": "Hindsight Cloud の Connect ページでキーを作成してください。",
  "marketplace.plugin.figma.tagline": "デザインとプロトタイプ",
  "marketplace.plugin.figma.description":
    "Figma を使うと、エージェントはデザインファイルを読み取り、コンポーネント、スタイル、変数を調べ、本番用の仕様をエンジニアに渡せます。このコンピューターの Figma デスクトップアプリにある MCP サーバーに接続します。サーバーはデザインの読み取りのみ可能で、書き込みには現在対応中です。",
  "marketplace.plugin.figma.app":
    "デザインのコンテキスト、メタデータ、変数、スクリーンショットを、Figma デスクトップアプリの MCP サーバーで提供します。現在は読み取り専用です。",
  "marketplace.plugin.figma.prompt.handoff":
    "チェックアウトのファイルを引き渡してください。画面、コンポーネント、スタイルを一覧にしてください。",
  "marketplace.plugin.figma.prompt.audit": "このファイルで余白と色の使い方に不統一がないか監査してください。",
  "marketplace.plugin.figma.prompt.assets": "アプリバンドル用に、マーケティングアイコンを 2x で書き出してください。",
  "marketplace.plugin.paper.tagline": "HTML と CSS で作られたデザインキャンバス",
  "marketplace.plugin.paper.description":
    "Paper を使うと、エージェントは Paper Desktop で開いているデザインファイルを読み書きできます。アートボード、選択範囲、計算済みのスタイル、JSX、トークンを調べ、フレーム、テキスト、スタイルを作成・変更できます。Paper Desktop をインストールして一度開き、始める前にファイルを開いてください。OpenBot は Paper Desktop がインストールする Paper CLI を起動します。Paper にキーは不要です。書き込みツールは開いているファイルを変更するので、承認する前に各書き込みを確認してください。",
  "marketplace.plugin.paper.app":
    "開いている Paper Desktop のファイルを、Paper CLI が中継するローカルの MCP サーバーで読み書きします。ファイルを開いた Paper Desktop が必要です。",
  "marketplace.plugin.paper.prompt.implement":
    "選択した Paper のフレームを、このコードベースのコード規約に沿って実装してください。",
  "marketplace.plugin.paper.prompt.codeToDesign":
    "このリポジトリのスタイルを使って、Paper で設定ページをデザインしてください。",
  "marketplace.plugin.paper.prompt.tokens":
    "開いている Paper のファイルにあるデザイントークンを一覧にして、私たちのテーマと比較してください。",
  "marketplace.plugin.higgsfield.tagline": "AI による画像、動画、音声",
  "marketplace.plugin.higgsfield.description":
    "Higgsfield を使うと、エージェントは Seedance、Kling、Veo、MiniMax Hailuo などの Higgsfield モデルで画像、動画、キャラクター、音声を生成し、クレジット残高を確認し、Asset Library を閲覧できます。結果はユーザーの Higgsfield Assets に保存されます。各ユーザーはブラウザで自分の Higgsfield アカウントにサインインします。生成のたびに、そのアカウントのクレジットが標準料金で使われます。無制限プランでも同じです。",
  "marketplace.plugin.higgsfield.app":
    "Higgsfield の MCP サーバー経由で、画像・動画・音声の生成、キャラクター、クレジット、アセットを扱います。ブラウザでサインインします。",
  "marketplace.plugin.higgsfield.prompt.credits": "Higgsfield のクレジットは何残っていますか？",
  "marketplace.plugin.higgsfield.prompt.productShot":
    "Higgsfield で、木のテーブルに置いた陶器のマグカップの商品写真を作ってください。",
  "marketplace.plugin.higgsfield.prompt.clip": "Higgsfield で、夕暮れの波の 5 秒の動画を作ってください。",
  "marketplace.plugin.sunra.tagline": "AI による画像、動画、音声、3D",
  "marketplace.plugin.sunra.description":
    "Sunra を使うと、エージェントは GPT Image、Nano Banana、Seedream、FLUX、Seedance、Kling、Veo などのモデルで画像、動画、音声、3D モデルを作成し、クレジット残高を確認し、結果を取得できます。結果はユーザーの Sunra アカウント内のプロジェクトに保存されます。各ユーザーはブラウザで自分の Sunra アカウントにサインインします。Sunra は生成ごとに先に費用を提示し、確認されてからそのアカウントのクレジットを使います。",
  "marketplace.plugin.sunra.app":
    "Sunra の MCP サーバー経由で、画像・動画・音声・3D の生成、クレジット、結果を扱います。ブラウザでサインインします。",
  "marketplace.plugin.sunra.prompt.balance": "Sunra のクレジットはどれくらい残っていますか？",
  "marketplace.plugin.sunra.prompt.poster": "Sunra で、雨の夜市のポスターを縦長で作ってください。",
  "marketplace.plugin.sunra.prompt.clip":
    "Sunra で、川を流れる紙の船の 5 秒の動画を作ってください。先に費用を教えてください。",
  "marketplace.plugin.elevenlabs.tagline": "音声、ボイス、音声エージェント",
  "marketplace.plugin.elevenlabs.description":
    "ElevenLabs を使うと、エージェントがテキストを音声に変換し、ボイスを扱い、ElevenLabs の音声エージェントとその会話を作成、テスト、確認できます。生成された音声は短時間だけ有効なダウンロードリンクで返されます。各ユーザーはブラウザーで自分の ElevenLabs アカウントにサインインし、生成ごとにそのアカウントのクレジットを使います。",
  "marketplace.plugin.elevenlabs.app":
    "テキスト読み上げ、ボイス、音声エージェントの管理。ブラウザーでサインインする ElevenLabs の MCP サーバー経由です。",
  "marketplace.plugin.elevenlabs.prompt.speech":
    "この段落を落ち着いた ElevenLabs のボイスで読み上げて、音声をください。",
  "marketplace.plugin.elevenlabs.prompt.agents":
    "私の ElevenLabs 音声エージェントと、それぞれが使うボイスを一覧にしてください。",
  "marketplace.plugin.elevenlabs.prompt.conversations":
    "サポート用音声エージェントの直近 10 件の会話を要約してください。",
  "marketplace.plugin.appleApps.tagline": "Mac のメール、カレンダーなど",
  "marketplace.plugin.appleApps.description":
    "Apple apps を使うと、エージェントはこの Mac のメール、カレンダー、連絡先、リマインダー、メモ、メッセージ、Safari を使えます。macOS でのみ動作します。OpenBot は mcp-icloud を起動します。これは Apple や OpenBot が作ったものではない、コミュニティのサーバーです。サーバーはこのコンピューター上で AppleScript を使ってアプリを操作し、アカウントもキーも不要です。インストール時に、OpenBot はこれらすべてのアプリへのアクセスを macOS にまとめて求めることができます。確認はアプリごとに 1 回表示されます。求めない場合は、エージェントが初めてアプリを使うときに macOS が確認します。後で変更するには、システム設定 › プライバシーとセキュリティ › オートメーション を開いてください。エージェントはメールや iMessage を送信し、イベント、連絡先、リマインダーを変更・削除できるので、承認する前に各書き込みを確認してください。ツールが読んだ内容（メールの本文など）は、エージェントのモデルプロバイダーに送られます。",
  "marketplace.plugin.appleApps.app":
    "メール、カレンダー、連絡先、リマインダー、メモ、メッセージ、Safari を、ローカルの mcp-icloud サーバーで操作します。macOS とオートメーションの許可が必要です。",
  "marketplace.plugin.appleApps.prompt.unread": "Apple のメールで、今日の未読メールを要約してください。",
  "marketplace.plugin.appleApps.prompt.today": "今日と明日の Apple カレンダーの予定を教えてください。",
  "marketplace.plugin.appleApps.prompt.schedule":
    "プロジェクト会議に関する最新のメールを探して、その会議をカレンダーに追加してください。",
  "marketplace.plugin.sentry.tagline": "エラーとクラッシュのトリアージ",
  "marketplace.plugin.sentry.description":
    "Sentry を使うと、エージェントは最近のエラーを検索し、スタックトレースと影響を受けたリリースを調べ、デプロイ後に何が壊れたかをまとめられます。各ユーザーはブラウザーで自分の Sentry アカウントにサインインします。",
  "marketplace.plugin.sentry.app":
    "エラーの検索、Issue の調査、リリースの健全性を、ブラウザーでサインインする Sentry の MCP サーバーで提供します。",
  "marketplace.plugin.sentry.prompt.newErrors": "昨日のデプロイ以降に新しく発生したエラーは何ですか？",
  "marketplace.plugin.sentry.prompt.topCrash":
    "モバイルプロジェクトで最も多いクラッシュと、その原因として考えられるものを説明してください。",
  "marketplace.plugin.sentry.prompt.releaseHealth": "現在のリリースは前回と比べてどのくらい健全ですか？",
  "marketplace.plugin.gitlab.tagline": "Issue、マージリクエスト、パイプライン",
  "marketplace.plugin.gitlab.description":
    "GitLab を使うと、エージェントは GitLab.com でプロジェクトを検索し、Issue を読んで作成し、マージリクエストをレビューして更新し、リポジトリーのファイルとコミットを読み、CI パイプラインとジョブを確認できます。各ユーザーはブラウザーで自分の GitLab アカウントにサインインします。エージェントにはユーザーと同じ権限があり、コミットのプッシュ、Issue とマージリクエストの変更、マージができます。セルフホストの GitLab では、MCP サーバーの設定で GitLab のアドレスの後に /api/v4/mcp を付けたサーバーを追加し、そこでサインインしてください。",
  "marketplace.plugin.gitlab.app":
    "プロジェクト、Issue、マージリクエスト、リポジトリー、CI パイプラインを、ブラウザーでサインインする GitLab の MCP サーバーで提供します。",
  "marketplace.plugin.gitlab.prompt.reviewQueue": "自分のレビューを待っているマージリクエストはどれですか？",
  "marketplace.plugin.gitlab.prompt.failedPipeline": "デフォルトブランチの最新のパイプラインはなぜ失敗したのですか？",
  "marketplace.plugin.gitlab.prompt.newIssue":
    "同期キューのクラッシュについて、再現手順を付けて Issue を作成してください。",
  "marketplace.plugin.vercel.tagline": "デプロイ、ビルドログ、プロジェクト",
  "marketplace.plugin.vercel.description":
    "Vercel を使うと、エージェントはプロジェクトと最近のデプロイを一覧表示し、ビルドログとランタイムログを読み、ビルドが失敗した理由を調べられます。各ユーザーはブラウザーで自分の Vercel アカウントにサインインし、エージェントが使えるチームを選びます。それらのチームでは、エージェントはユーザーのアカウントと同じ権限を持ちます。環境変数、ドメイン、DNS レコード、デプロイの変更や、ドメインの購入もできます。",
  "marketplace.plugin.vercel.app":
    "プロジェクト、デプロイ、ビルドログ、ランタイムログを、ブラウザーでサインインする Vercel の MCP サーバーで提供します。",
  "marketplace.plugin.vercel.prompt.failedBuild": "直近の本番デプロイが失敗したのはなぜですか？",
  "marketplace.plugin.vercel.prompt.recentDeployments": "今日のデプロイとそのステータスを一覧にしてください。",
  "marketplace.plugin.vercel.prompt.runtimeErrors": "過去 1 時間にランタイムエラーが発生したルートはどれですか？",
  "marketplace.plugin.cloudflare.tagline": "Workers・DNS・ストレージ・ログ",
  "marketplace.plugin.cloudflare.description":
    "Cloudflare を使うと、エージェントは Cloudflare API を通じて Workers、DNS レコード、R2、D1、KV を一覧表示・管理し、Workers のログを照会し、Cloudflare のドキュメントを検索できます。各ユーザーはブラウザーで自分の Cloudflare アカウントにサインインします。Cloudflare の同意画面では、Read only を選んでください。既定の Minimal では、エージェントは Workers、ログ、DNS レコードを確認できません。書き込み権限があると、エージェントは Workers のデプロイや削除、DNS レコードの変更、アカウントのその他の設定の変更ができます。",
  "marketplace.plugin.cloudflare.app":
    "Workers、DNS、ストレージ、ログを、ブラウザーでサインインして使う Cloudflare API の MCP サーバー経由で扱えます。",
  "marketplace.plugin.cloudflare.prompt.workers":
    "自分の Cloudflare アカウントにデプロイされている Workers を教えてください。",
  "marketplace.plugin.cloudflare.prompt.errors":
    "過去 1 時間にエラーをログに記録した Cloudflare Workers はどれですか？",
  "marketplace.plugin.cloudflare.prompt.dns":
    "自分の Cloudflare アカウントにある各ゾーンの DNS レコードを一覧表示してください。",
  "marketplace.plugin.supabase.tagline": "データベース、ログ、Edge Functions",
  "marketplace.plugin.supabase.description":
    "Supabase を使うと、エージェントはプロジェクトを一覧表示し、SQL を実行し、テーブルのスキーマとログを読み、advisors のセキュリティとパフォーマンスの指摘を確認し、Edge Functions とブランチを管理し、Supabase のドキュメントを検索できます。各ユーザーはブラウザーで自分の Supabase アカウントにサインインし、組織を選びます。エージェントにはフルアクセスが与えられます。データを変更または削除する SQL の実行、マイグレーションの適用、Edge Functions のデプロイ、プロジェクトの作成と一時停止ができます。",
  "marketplace.plugin.supabase.app":
    "データベース、ログ、Edge Functions を、ブラウザーでサインインする Supabase の MCP サーバーで提供します。",
  "marketplace.plugin.supabase.prompt.projects": "自分の Supabase 組織にはどのプロジェクトがありますか？",
  "marketplace.plugin.supabase.prompt.tables": "自分の Supabase データベースのテーブルと列を一覧表示してください。",
  "marketplace.plugin.supabase.prompt.errors": "自分の Supabase プロジェクトが過去 1 時間に記録したエラーは何ですか？",
  "marketplace.plugin.context7.tagline": "最新のライブラリドキュメント",
  "marketplace.plugin.context7.description":
    "Context7 はライブラリとフレームワークの最新のドキュメントと API リファレンスを取得するので、回答はプロジェクトが実際に使っているバージョンに基づきます。アカウントもキーも不要です。",
  "marketplace.plugin.context7.app":
    "最新のライブラリドキュメントの検索を、サインイン不要の Context7 MCP サーバーで提供します。",
  "marketplace.plugin.context7.prompt.apiCheck": "このフレームワークで仮想化リストを扱う現在の API は何ですか？",
  "marketplace.plugin.context7.prompt.migrate": "このルーターの v2 と v3 の間で何が変わりましたか？",
  "marketplace.plugin.context7.prompt.example": "認証付きファイルアップロードの最新の例を見せてください。",
  "marketplace.plugin.stripe.tagline": "決済と請求の確認",
  "marketplace.plugin.stripe.description":
    "Stripe を使うと、エージェントはサインイン中のユーザーがアクセスできるアカウントで、決済、顧客、請求書を調べ、支払いリンクの下書きを作成できます。各ユーザーはブラウザーで自分の Stripe アカウントにサインインします。",
  "marketplace.plugin.stripe.app":
    "決済、顧客、請求書の検索を、ブラウザーでサインインする Stripe の MCP サーバーで提供します。",
  "marketplace.plugin.stripe.prompt.payment": "この決済を調べて、失敗した理由を説明してください。",
  "marketplace.plugin.stripe.prompt.customer": "この顧客の請求書と未払い残高をまとめてください。",
  "marketplace.plugin.stripe.prompt.link": "Pro プランの月額 49 の支払いリンクの下書きを作成してください。",
  "marketplace.plugin.revenuecat.tagline": "サブスクリプション、プロダクト、ペイウォール",
  "marketplace.plugin.revenuecat.description":
    "RevenueCat を使うと、エージェントはアプリ内サブスクリプションの設定を読み取り、変更できます。対象はアプリ、プロダクト、エンタイトルメント、オファリング、パッケージ、ペイウォール、実験です。エージェントは顧客とその購入を調べ、チャートと指標を読むこともできます。RevenueCat のシークレット API キーは 1 つの Authorization ヘッダーに入ります。キーが使えるのは 1 つのプロジェクトです。読み取り専用キーでは、エージェントは読み取りだけができます。書き込みキーでは、エージェントはプロダクトを App Store の審査に提出し、顧客にエンタイトルメントを付与し、パッケージ、ターゲティングルール、Webhook を削除できます。",
  "marketplace.plugin.revenuecat.app":
    "RevenueCat の MCP サーバーとシークレット API キーで使う、プロダクト、エンタイトルメント、オファリング、ペイウォール、指標。",
  "marketplace.plugin.revenuecat.prompt.offerings":
    "私の RevenueCat プロジェクトにはどのオファリングとパッケージがありますか？",
  "marketplace.plugin.revenuecat.prompt.revenue":
    "今月、RevenueCat の収益とアクティブなサブスクリプションはどう変わりましたか？",
  "marketplace.plugin.revenuecat.prompt.customer":
    "この RevenueCat の顧客にはどのエンタイトルメントがあり、いつ期限が切れますか？",
  "marketplace.plugin.revenuecat.hint.apiKey":
    "RevenueCat のダッシュボードでプロジェクトの API keys を開き、シークレット API キーを作成します。データを見るだけなら読み取り専用キーで十分です。",
  "marketplace.plugin.posthog.tagline": "プロダクト分析とフラグ",
  "marketplace.plugin.posthog.description":
    "PostHog を使うと、エージェントはイベントとファネルを照会し、フィーチャーフラグを調べ、リリース後に何が変わったかをまとめられます。プロジェクト設定の個人用 API キーを 1 つの Authorization ヘッダーに入れます。",
  "marketplace.plugin.posthog.app":
    "イベント、ファネル、フィーチャーフラグへのアクセスを、個人用 API キーを使う PostHog の MCP サーバーで提供します。",
  "marketplace.plugin.posthog.prompt.funnel": "過去 14 日間のサインアップファネルはどうなっていますか？",
  "marketplace.plugin.posthog.prompt.flag": "このユーザーに有効になっているフィーチャーフラグはどれですか？",
  "marketplace.plugin.posthog.prompt.release": "先週のリリース後にアクティベーションは変わりましたか？",
  "marketplace.plugin.airtable.tagline": "ベースとレコード",
  "marketplace.plugin.airtable.description":
    "Airtable を使うと、エージェントはベースを一覧表示し、レコードを読み取って更新し、テーブルの内容をまとめられます。アカウントページの API キーは、1 つの環境変数としてローカルサーバーに渡されます。",
  "marketplace.plugin.airtable.app":
    "ベースの一覧とレコードへのアクセスを、Airtable API キーを使うローカルの MCP サーバーで提供します。",
  "marketplace.plugin.airtable.prompt.bases": "私がアクセスできるベースはどれですか？",
  "marketplace.plugin.airtable.prompt.records": "ローンチトラッカーのテーブルをまとめてください。",
  "marketplace.plugin.airtable.prompt.update": "ロードマップのベースで、リリース済みの機能を完了にしてください。",
  "marketplace.plugin.firecrawl.tagline": "Web の抽出と検索",
  "marketplace.plugin.firecrawl.description":
    "Firecrawl を使うと、エージェントは 1 つの API でページをスクレイピングし、構造化データを抽出し、Web を検索できます。Firecrawl ダッシュボードの API キーは、1 つの環境変数としてローカルサーバーに渡されます。",
  "marketplace.plugin.firecrawl.app":
    "ページのスクレイピング、抽出、Web 検索を、Firecrawl API キーを使うローカルの MCP サーバーで提供します。",
  "marketplace.plugin.firecrawl.prompt.scrape": "このページの料金表を構造化データとして抽出してください。",
  "marketplace.plugin.firecrawl.prompt.research": "競合の料金を調べて、各情報源のページを引用してください。",
  "marketplace.plugin.firecrawl.prompt.monitor": "今月、私たちの変更履歴ページで何が変わりましたか？",
  "marketplace.plugin.braveSearch.tagline": "プライベートな Web 検索",
  "marketplace.plugin.braveSearch.description":
    "Brave Search を使うと、エージェントはトラッキングなしで Web とローカルの結果を検索できます。Brave Search API ダッシュボードの API キーは、1 つの環境変数としてローカルサーバーに渡されます。",
  "marketplace.plugin.braveSearch.app":
    "Web とローカルの検索を、Brave API キーを使うローカルの MCP サーバーで提供します。",
  "marketplace.plugin.braveSearch.prompt.search":
    "このフレームワークのバージョンについて、レビュアーは何と言っていますか？",
  "marketplace.plugin.braveSearch.prompt.news": "この製品分野の今日の発表を探してください。",
  "marketplace.plugin.braveSearch.prompt.compare": "この 2 つのベンダーを、情報源を引用して比較してください。",
  "marketplace.plugin.obsidian.tagline": "保管庫のノート",
  "marketplace.plugin.obsidian.description":
    "Obsidian を使うと、エージェントが保管庫のノートを検索、閲覧、作成できるため、保管庫をエージェントの記憶として使えます。ローカルサーバーは、このコンピューターの Obsidian アプリにある Local REST API プラグインに接続します。プラグインの API キーは、1 つの環境変数としてローカルサーバーに渡されます。エージェントが使う間は Obsidian を開いたままにしてください。",
  "marketplace.plugin.obsidian.app":
    "ノートの検索、閲覧、編集。Local REST API プラグインのキーを使うローカル MCP サーバー経由です。",
  "marketplace.plugin.obsidian.prompt.recall":
    "このプロジェクトの決定事項について、私のノートには何が書かれていますか？",
  "marketplace.plugin.obsidian.prompt.save": "この決定を保管庫に新しいノートとして保存してください。",
  "marketplace.plugin.obsidian.prompt.log": "今日の作業のまとめを「作業ログ」ノートに追加してください。",
  "marketplace.plugin.obsidian.hint.apiKey":
    "Obsidian で Settings > Local REST API を開き、API キーをコピーしてください。",
  "marketplace.plugin.resend.tagline": "トランザクションメール",
  "marketplace.plugin.resend.description":
    "Resend を使うと、エージェントは 1 つの API でトランザクションメールを送信し、配信を確認できます。Resend ダッシュボードの API キーは、1 つの環境変数としてローカルサーバーに渡されます。",
  "marketplace.plugin.resend.app":
    "メールの送信と配信の確認を、Resend API キーを使うローカルの MCP サーバーで提供します。",
  "marketplace.plugin.resend.prompt.send": "ローンチのお知らせの下書きをベータリストに送信してください。",
  "marketplace.plugin.resend.prompt.status": "請求書のメールは顧客に届きましたか？",
  "marketplace.plugin.resend.prompt.template": "新しいフロー用のパスワードリセットメールの下書きを作成してください。",
  "marketplace.plugin.omnisend.tagline": "メールとSMSのマーケティング",
  "marketplace.plugin.omnisend.description":
    "Omnisend を使うと、エージェントはキャンペーンとフォームのレポートを読み、連絡先とセグメントを探し、キャンペーン、オートメーション、メールテンプレート、フォーム、商品を作成・編集できます。各ユーザーは自分の Omnisend アカウントの API キーで接続します。エージェントはキーが許可する操作ができ、キャンペーンの送信やデータの削除も含まれる場合があります。",
  "marketplace.plugin.omnisend.app":
    "キャンペーン、オートメーション、連絡先、セグメント、フォーム、レポート。API キーを使い、Omnisend の MCP サーバー経由で使います。",
  "marketplace.plugin.omnisend.prompt.lastCampaign": "先週のキャンペーンの成果は、その前の週と比べてどうでしたか?",
  "marketplace.plugin.omnisend.prompt.segment": "VIP セグメントには何件の連絡先があり、今月どう変わりましたか?",
  "marketplace.plugin.omnisend.prompt.draftCampaign":
    "新しいコレクション用のキャンペーンの下書きを作成してください。ただし送信はしないでください。",
  "marketplace.plugin.postiz.tagline": "SNS投稿の予約",
  "marketplace.plugin.omnisend.hint.apiKey": "Omnisend で Store settings > API keys を開き、キーを作成してください。",
  "marketplace.plugin.postiz.description":
    "Postiz を使うと、エージェントが SNS チャンネルを一覧表示し、X、LinkedIn、Instagram、TikTok など 30 以上のネットワークで投稿の下書き、予約、公開を行えます。メディアのアップロードや AI による画像と動画の作成もできます。ブラウザで Postiz アカウントにサインインするか、Postiz の Settings › Developers にある API キーを貼り付けてください。Postiz のすべてのクラウドプランに API アクセスが含まれます。エージェントは投稿をすぐに公開できるため、承認する前に各投稿を確認してください。",
  "marketplace.plugin.postiz.app":
    "ブラウザでのサインインまたは API キーを使い、Postiz の MCP サーバー経由でチャンネル、下書き、予約投稿、メディアを扱います。",
  "marketplace.plugin.postiz.prompt.channels": "Postiz に接続されている SNS チャンネルはどれですか?",
  "marketplace.plugin.postiz.prompt.week": "来週に予約されている投稿はどれですか?",
  "marketplace.plugin.postiz.prompt.draft":
    "新しいリリースについての LinkedIn 投稿の下書きを作成して。ただし予約はしないで。",
  "marketplace.plugin.trypost.tagline": "ソーシャルメディアの投稿予約",
  "marketplace.plugin.trypost.description":
    "TryPost を使うと、エージェントは接続済みのチャンネルを一覧表示し、X、LinkedIn、Instagram、Facebook、TikTok、YouTube、Threads、Bluesky、Mastodon、Pinterest などへの投稿の下書き作成、予約、キュー登録、公開ができます。分析の閲覧、アイデアや承認の管理、投稿時間の設定もできます。ブラウザーで TryPost アカウントにサインインし、ワークスペースを選びます。エージェントは投稿をすぐに公開できるため、承認する前に各投稿を確認してください。",
  "marketplace.plugin.trypost.app":
    "チャンネル、投稿、キュー、アイデア、分析を、ブラウザーでサインインする TryPost の MCP サーバーで提供します。",
  "marketplace.plugin.trypost.prompt.week": "今週に予約されている投稿を教えてください。",
  "marketplace.plugin.trypost.prompt.draft":
    "新しいリリースについての LinkedIn 投稿の下書きを作ってください。ただし、予約はしないでください。",
  "marketplace.plugin.trypost.prompt.analytics": "先月の投稿のうち、エンゲージメントが最も高かったものはどれですか？",
  "marketplace.plugin.composio.tagline": "Gmail、Slack、GitHub など 1,000 以上のアプリ",
  "marketplace.plugin.composio.description":
    "Composio は、1 つの MCP サーバーでエージェントを Gmail、Slack、GitHub など 1,000 以上のアプリに接続します。Composio アカウントでサインインしてください。エージェントがアプリを必要とすると、そのアプリの接続を求めます。",
  "marketplace.plugin.composio.app":
    "Composio アカウントで接続したアプリです。エージェントは必要になったときにアプリの接続を求めます。",
  "marketplace.plugin.composio.prompt.inbox": "未読メールをまとめて、急ぎのものに返信の下書きを作成してください。",
  "marketplace.plugin.composio.prompt.handoff": "このプルリクエストの概要をチームのチャンネルに投稿してください。",
  "marketplace.plugin.composio.prompt.apps": "Composio で使えるアプリと操作はどれですか？",
  "marketplace.plugin.composio.hint.apiKey":
    "ck_ で始まる Composio Connect のキーを使ってください。Composio アカウントの Settings > Sessions & API Key で確認できます。ak_ で始まるプロジェクトキーは専用のセッションアドレスが必要なため、ここでは使えません。",
  "marketplace.plugin.neon.tagline": "Postgres のプロジェクト、ブランチ、マイグレーション",
  "marketplace.plugin.neon.description":
    "Neon を使うと、エージェントはプロジェクトとブランチを一覧表示し、SQL を実行し、テーブルスキーマを読み、一時ブランチでスキーマ変更をテストし、遅いクエリを見つけ、Neon のドキュメントを検索できます。各ユーザーはブラウザーで自分の Neon アカウントにサインインし、認可時に読み取り専用アクセスを選べます。フルアクセスの場合、エージェントはデータを変更または削除する SQL を実行でき、ブランチ、データベース、プロジェクトの作成、リセット、削除もできます。Neon は MCP サーバーを開発とテスト向けに推奨しており、本番データベースでの使用は推奨していません。",
  "marketplace.plugin.neon.app":
    "Postgres のプロジェクト、ブランチ、SQL、マイグレーションを、ブラウザーでサインインする Neon の MCP サーバーで提供します。",
  "marketplace.plugin.neon.prompt.projects": "私の Neon アカウントにはどのプロジェクトとブランチがありますか？",
  "marketplace.plugin.neon.prompt.slowQueries":
    "私の Neon データベースで最も遅いクエリはどれですか？その理由も教えてください。",
  "marketplace.plugin.neon.prompt.migration":
    "一時ブランチで orders テーブルにインデックスを追加し、適用する前に結果を見せてください。",
  "marketplace.plugin.prisma.tagline": "Postgres データベース、バックアップ、Compute アプリ",
  "marketplace.plugin.prisma.description":
    "Prisma を使うと、エージェントは Prisma Postgres データベースを一覧表示・作成し、スキーマを読み、SQL を実行し、バックアップを一覧表示して新しいデータベースに復元し、Object Storage のバケットを管理し、Compute のビルドとログを読み、Prisma のドキュメントを検索できます。各ユーザーはブラウザーで自分の Prisma アカウントにサインインし、ワークスペースを選びます。エージェントはフルアクセスを持ちます。データを変更または削除する SQL の実行、スキーマの更新、データベースとバケットの削除、Compute デプロイの停止、ロールバック、削除ができます。",
  "marketplace.plugin.prisma.app":
    "データベース、SQL、バックアップ、Compute アプリを、ブラウザーでサインインする Prisma の MCP サーバーで提供します。",
  "marketplace.plugin.prisma.prompt.databases": "私の Prisma ワークスペースにはどのデータベースがありますか？",
  "marketplace.plugin.prisma.prompt.backups": "私のデータベースで利用できるバックアップをすべて見せてください。",
  "marketplace.plugin.prisma.prompt.logs": "最新の Compute デプロイのランタイムログを見せてください。",
  "marketplace.plugin.netlify.tagline": "プロジェクト、デプロイ、リクエストログ",
  "marketplace.plugin.netlify.description":
    "Netlify を使うと、エージェントはプロジェクトとデプロイを一覧表示し、エッジのリクエストログを読み、プロジェクトを作成し、既存のプロジェクトにコードをデプロイできます。各ユーザーはブラウザーで自分の Netlify アカウントにサインインします。エージェントはユーザーのアカウントと同じアクセス権を持ちます。環境変数、フォーム、訪問者のアクセス設定の変更、拡張機能のインストールや削除、フォームの送信データと環境変数の削除ができます。",
  "marketplace.plugin.netlify.app":
    "プロジェクト、デプロイ、リクエストログ、サイト設定を、ブラウザーでサインインする Netlify の MCP サーバーで提供します。",
  "marketplace.plugin.netlify.prompt.latestDeploy":
    "私の各 Netlify プロジェクトの最新デプロイのステータスはどうなっていますか？",
  "marketplace.plugin.netlify.prompt.errors": "過去 1 日にサーバーエラーを返したサイトの URL はどれですか？",
  "marketplace.plugin.netlify.prompt.deploy": "このフォルダーを既存の Netlify プロジェクトにデプロイしてください。",
  "marketplace.plugin.railway.tagline": "プロジェクト、サービス、デプロイ",
  "marketplace.plugin.railway.description":
    "Railway を使うと、エージェントはプロジェクトとサービスを一覧表示し、プロジェクトを作成し、サービスを再デプロイし、フィーチャーフラグを管理できます。複数の手順が必要な作業は Railway Agent に任せることもできます。Railway Agent はログを読み、デプロイが失敗した理由を調べ、サービスを作成し、変数を設定します。各ユーザーはブラウザーで自分の Railway アカウントにサインインし、エージェントが使えるワークスペースとプロジェクトを選びます。それらのプロジェクトでは、エージェントはフルアクセスを持ちます。ステージされた変更のデプロイやフィーチャーフラグの削除ができ、Railway Agent を通じてサービス、変数、データベース、ネットワークも変更できます。",
  "marketplace.plugin.railway.app":
    "プロジェクト、サービス、デプロイを、ブラウザーでサインインする Railway の MCP サーバーで提供します。",
  "marketplace.plugin.railway.prompt.projects":
    "自分の Railway ワークスペースにはどのプロジェクトとサービスがありますか？",
  "marketplace.plugin.railway.prompt.crash":
    "Railway のバックエンドサービスがデプロイ時にクラッシュするのはなぜですか？",
  "marketplace.plugin.railway.prompt.redeploy": "自分の Railway プロジェクトの API サービスを再デプロイしてください。",
  "marketplace.plugin.render.tagline": "サービス、デプロイ、ログ",
  "marketplace.plugin.render.description":
    "Render を使うと、エージェントはワークスペースとサービスを一覧表示し、ログ、イベント、メトリクスを読み、デプロイ履歴を確認し、デプロイを開始し、Render Postgres で読み取り専用の SQL を実行できます。Render の API キーは 1 つの Authorization ヘッダーに入ります。このキーは Render アカウントのすべてのワークスペースに届きます。エージェントは Web サービス、静的サイト、cron ジョブ、Postgres データベース、Key Value インスタンスを作成でき、これには費用がかかる場合があります。また、サービスの環境変数を置き換えることもできます。サーバーはリソースを削除できません。",
  "marketplace.plugin.render.app":
    "サービス、デプロイ、ログ、メトリクスを、API キーを使う Render の MCP サーバーで提供します。",
  "marketplace.plugin.render.prompt.services": "自分の Render ワークスペースにはどのサービスがありますか？",
  "marketplace.plugin.render.prompt.logs": "Render の Web サービスが直近 1 時間に記録したエラーは何ですか？",
  "marketplace.plugin.render.prompt.deploy": "Render サービスの最後のデプロイが失敗したのはなぜですか？",
  "marketplace.plugin.atlassian.tagline": "Jira の作業項目と Confluence のページ",
  "marketplace.plugin.atlassian.description":
    "Atlassian を使うと、エージェントは Jira の作業項目、Confluence のページ、Bitbucket のプルリクエストを検索して読み、作業項目、ページ、コメントを作成または更新できます。各ユーザーはブラウザーで自分の Atlassian アカウントにサインインし、同意画面でアクセスを承認します。エージェントはユーザーと同じ権限を持ちます。作業項目とページの変更、ページの権限の変更、プルリクエストのマージができます。Jira のデータを削除するツールは、組織の管理者がオンにするまでオフのままです。ツールを呼び出すたびに Rovo クレジットを使います。",
  "marketplace.plugin.atlassian.app":
    "Jira、Confluence、Bitbucket を、ブラウザーでサインインする Atlassian の MCP サーバーで提供します。",
  "marketplace.plugin.atlassian.prompt.assigned": "自分に割り当てられている未完了の Jira の作業項目はどれですか？",
  "marketplace.plugin.atlassian.prompt.releasePage":
    "リリース手順についての Confluence のページを探して要約してください。",
  "marketplace.plugin.atlassian.prompt.newItem":
    "ログインのバグについて、再現手順を付けて Jira の作業項目を作成してください。",
  "marketplace.plugin.todoist.tagline": "タスク、プロジェクト、リマインダー",
  "marketplace.plugin.todoist.description":
    "Todoist を使うと、エージェントは日付、テキスト、ラベル、フィルターでタスクを探し、タスクを追加して日程を変更し、プロジェクト、セクション、ラベル、コメント、リマインダーを管理できます。各ユーザーはブラウザーで自分の Todoist アカウントにサインインします。エージェントには読み取りと書き込みの権限があり、タスク、プロジェクト、その他の項目を変更、完了、削除できます。",
  "marketplace.plugin.todoist.app":
    "タスク、プロジェクト、リマインダーを、ブラウザーでサインインする Todoist の MCP サーバーで提供します。",
  "marketplace.plugin.todoist.prompt.today": "今日が期限の Todoist タスクはどれですか？",
  "marketplace.plugin.todoist.prompt.capture": "これらのアクション項目を Todoist のインボックスに追加してください。",
  "marketplace.plugin.todoist.prompt.overdue": "期限切れの Todoist タスクを明日に移してください。",
  "marketplace.plugin.ticktick.tagline": "タスク、リスト、習慣、集中",
  "marketplace.plugin.ticktick.description":
    "TickTick を使うと、エージェントはタスクを検索・絞り込み、タスクを追加・変更し、リスト、セクション、フォルダー、タグ、コメントを管理できます。習慣と集中記録の読み取りと変更、TickTick に接続したカレンダーの予定の読み取りもできます。各ユーザーはブラウザーで自分の TickTick アカウントにサインインします。エージェントには読み取りと書き込みのアクセス権があり、タスクの完了、移動、削除、タグと集中記録の削除ができます。",
  "marketplace.plugin.ticktick.app":
    "タスク、リスト、習慣、集中記録を、ブラウザーでのサインインで TickTick の MCP サーバー経由で扱います。",
  "marketplace.plugin.ticktick.prompt.today": "今日が期限の TickTick タスクはどれですか？",
  "marketplace.plugin.ticktick.prompt.capture": "これらのアクション項目を TickTick の受信箱に追加してください。",
  "marketplace.plugin.ticktick.prompt.week": "先週完了した TickTick タスクはどれですか？",
  "marketplace.plugin.trello.tagline": "ボード、リスト、カード",
  "marketplace.plugin.trello.description":
    "Trello を使うと、エージェントはボード、リスト、カード、チェックリスト、コメントを検索して読み、ボードとカードを作成し、リストとカードを移動し、カードを完了にし、チェックリスト、コメント、ラベルを追加できます。また、ユーザーの Trello インボックスのカードを読んで追加し、Planner の予定を読むこともできます。予定は、接続された Google または Outlook のカレンダーから来ることがあります。各ユーザーはブラウザーで自分の Trello アカウントにサインインし、同意画面でワークスペースを選びます。エージェントには、それらのワークスペースでユーザーと同じ権限があります。カードとリストをアーカイブできますが、サーバーは何も完全には削除できません。",
  "marketplace.plugin.trello.app":
    "ボード、リスト、カードを、ブラウザーでサインインする Trello の MCP サーバーで提供します。",
  "marketplace.plugin.trello.prompt.myCards": "自分に割り当てられた Trello カードはどれですか？",
  "marketplace.plugin.trello.prompt.board": "Trello ボードで進行中の作業をまとめてください。",
  "marketplace.plugin.trello.prompt.newCards": "これらのアクション項目をカードとして Trello ボードに追加してください。",
  "marketplace.plugin.gmail.tagline": "メールの検索、下書き、ラベル",
  "marketplace.plugin.gmail.description":
    "Gmail を使うと、エージェントはメールのスレッドとメッセージを検索して読み、下書きを作成し、メールにラベルを付けたり外したりし、ラベルを作成し、メールをゴミ箱に移動したりゴミ箱から戻したりし、メールを迷惑メールに指定できます。エージェントは承認があるときだけメールを送信します。エージェントが下書きを作成すると、OpenBot が宛先、件名、本文を表示し、サーバーの所有者か管理者が「送信」を押したときだけメールが送信されます。エージェントはメールを完全に削除できません。これは Google 公式の Gmail MCP サーバーで、Developer Preview 段階です。各ユーザーはブラウザーで自分の Google アカウントにサインインし、Google の同意画面でアクセスを許可します。OpenBot は独自の Google サインインアプリを使うので、ユーザーが Google Cloud を設定する必要はありません。他の人からのメールにはエージェントへの指示が含まれていることがあります。信頼できないメールを読んだ後のエージェントの動作を確認してください。",
  "marketplace.plugin.gmail.app":
    "メールの検索、下書き、ラベル、ゴミ箱を、ブラウザーでサインインする Google の Gmail MCP サーバーで提供します。",
  "marketplace.plugin.gmail.prompt.unread": "今日の未読メールをまとめてください。",
  "marketplace.plugin.gmail.prompt.thread":
    "今週の未読のニュースレターに「ニュースレター」ラベルを付けて、ゴミ箱に移動してください。",
  "marketplace.plugin.gmail.prompt.draft": "上司からの最新のメールへの返信の下書きを作成してください。",
  "marketplace.plugin.googleDrive.tagline": "ファイルの検索、読み取り、追加",
  "marketplace.plugin.googleDrive.description":
    "Google Drive を使うと、エージェントはファイルを検索し、最近のファイルを一覧表示し、ファイルの内容と詳細を読み、ファイルにアクセスできるユーザーを確認し、ファイルを作成してコピーできます。エージェントは、ユーザーが開けるすべてのファイルを読めます。ファイルを作成でき、読めるファイルはすべてコピーできます。Google の Drive サーバーには、ファイルを変更、移動、削除するツールがありません。これは Google 公式の Google Drive MCP サーバーで、Developer Preview 段階です。各ユーザーはブラウザーで自分の Google アカウントにサインインし、Google の同意画面でアクセスを許可します。OpenBot は独自の Google サインインアプリを使うので、ユーザーが Google Cloud を設定する必要はありません。他の人からのファイルにはエージェントへの指示が含まれていることがあります。信頼できないファイルを読んだ後のエージェントの動作を確認してください。",
  "marketplace.plugin.googleDrive.app":
    "ファイルの検索、読み取り、作成を、ブラウザーでサインインする Google の Drive MCP サーバーで提供します。",
  "marketplace.plugin.googleDrive.prompt.find": "Google Drive でマーケティング計画を探して、要約してください。",
  "marketplace.plugin.googleDrive.prompt.recent": "Google Drive で最近使ったファイルを一覧表示してください。",
  "marketplace.plugin.googleDrive.prompt.access": "Google Drive の予算ファイルのコピーを来年用に作成してください。",
  "marketplace.plugin.googleDocs.tagline": "ドキュメントの読み取りと編集",
  "marketplace.plugin.googleDocs.description":
    "Google Docs を使うと、エージェントはドキュメントを読み、その内容を変更できます。エージェントは、ユーザーが開けるすべてのドキュメントを読み、ユーザーが編集できるドキュメントを編集できます。これは Google 公式の Google Docs MCP サーバーで、Developer Preview 段階です。各ユーザーはブラウザーで自分の Google アカウントにサインインし、Google の同意画面でアクセスを許可します。OpenBot は独自の Google サインインアプリを使うので、ユーザーが Google Cloud を設定する必要はありません。他の人からのドキュメントにはエージェントへの指示が含まれていることがあります。信頼できないドキュメントを読んだ後のエージェントの動作を確認してください。",
  "marketplace.plugin.googleDocs.app":
    "ドキュメントの読み取りと編集を、ブラウザーでサインインする Google の Docs MCP サーバーで提供します。",
  "marketplace.plugin.googleDocs.prompt.summarize": "ローンチ計画のドキュメントにある未解決の質問をまとめてください。",
  "marketplace.plugin.googleDocs.prompt.edit": "会議メモのドキュメントの先頭に短い要約を追加してください。",
  "marketplace.plugin.googleDocs.prompt.review": "プロジェクト提案のドキュメントで、わかりにくい文を探してください。",
  "marketplace.plugin.googleSheets.tagline": "スプレッドシートの読み取りと更新",
  "marketplace.plugin.googleSheets.description":
    "Google Sheets を使うと、エージェントはスプレッドシートとセルの値を読み、値と数式を書き込み、行と列を追加し、スプレッドシートを変更できます。エージェントは、ユーザーが開けるすべてのスプレッドシートを読み、ユーザーが編集できるスプレッドシートを変更できます。これは Google 公式の Google Sheets MCP サーバーで、Developer Preview 段階です。各ユーザーはブラウザーで自分の Google アカウントにサインインし、Google の同意画面でアクセスを許可します。OpenBot は独自の Google サインインアプリを使うので、ユーザーが Google Cloud を設定する必要はありません。他の人からのスプレッドシートにはエージェントへの指示が含まれていることがあります。信頼できないスプレッドシートを読んだ後のエージェントの動作を確認してください。",
  "marketplace.plugin.googleSheets.app":
    "スプレッドシートの値、数式、更新を、ブラウザーでサインインする Google の Sheets MCP サーバーで提供します。",
  "marketplace.plugin.googleSheets.prompt.summarize": "予算のスプレッドシートの合計をまとめてください。",
  "marketplace.plugin.googleSheets.prompt.addRows":
    "これらの経費を、経費のスプレッドシートに新しい行として追加してください。",
  "marketplace.plugin.googleSheets.prompt.formula":
    "売上のスプレッドシートに、各行の合計を表示する列を追加してください。",
  "marketplace.plugin.googleSlides.tagline": "プレゼンテーションの読み取りと編集",
  "marketplace.plugin.googleSlides.description":
    "Google Slides を使うと、エージェントはプレゼンテーション、スライド、スライドのサムネイルを読み、プレゼンテーションの内容を変更できます。スライド、テキスト、図形、画像の追加、変更、削除ができます。エージェントは、ユーザーが開けるすべてのプレゼンテーションを読み、ユーザーが編集できるプレゼンテーションを編集できます。Google の Slides サーバーには、プレゼンテーションを作成または削除するツールはありません。これは Google 公式の Google Slides MCP サーバーで、Developer Preview 段階です。各ユーザーはブラウザーで自分の Google アカウントにサインインし、Google の同意画面でアクセスを許可します。OpenBot は独自の Google サインインアプリを使うので、ユーザーが Google Cloud を設定する必要はありません。他の人からのプレゼンテーションにはエージェントへの指示が含まれていることがあります。信頼できないプレゼンテーションを読んだ後のエージェントの動作を確認してください。",
  "marketplace.plugin.googleSlides.app":
    "プレゼンテーションの読み取りと編集を、ブラウザーでサインインする Google の Slides MCP サーバーで提供します。",
  "marketplace.plugin.googleSlides.prompt.summary": "四半期レビューのプレゼンテーションを 1 枚ずつ要約してください。",
  "marketplace.plugin.googleSlides.prompt.agenda":
    "チームミーティングのプレゼンテーションで、タイトルスライドの後に議題のスライドを追加してください。",
  "marketplace.plugin.googleSlides.prompt.typos":
    "製品発表のプレゼンテーションにあるスペルの間違いを見つけて直してください。",
  "marketplace.plugin.googleCalendar.tagline": "予定、カレンダー、空き時間",
  "marketplace.plugin.googleCalendar.description":
    "Google Calendar を使うと、エージェントはカレンダーを一覧表示し、予定を読んで検索し、参加者の空き時間を探し、予定を作成、変更、削除し、招待に返答できます。これは Google 公式の Google Calendar MCP サーバーで、Developer Preview 段階です。各ユーザーはブラウザーで自分の Google アカウントにサインインし、Google の同意画面でアクセスを許可します。OpenBot は独自の Google サインインアプリを使うので、ユーザーが Google Cloud を設定する必要はありません。他の人からの予定にはエージェントへの指示が含まれていることがあります。信頼できない予定を読んだ後のエージェントの動作を確認してください。",
  "marketplace.plugin.googleCalendar.app":
    "カレンダー、予定、空き時間を、ブラウザーでサインインする Google の Calendar MCP サーバーで提供します。",
  "marketplace.plugin.googleCalendar.prompt.today": "今日の Google Calendar の予定は何ですか？",
  "marketplace.plugin.googleCalendar.prompt.week": "今週の会議をまとめてください。",
  "marketplace.plugin.googleCalendar.prompt.freeTime":
    "来週の空いている 1 時間を探して、Alex との会議をカレンダーに追加してください。",
  "marketplace.plugin.clickup.tagline": "タスク、ドキュメント、チームの最新情報",
  "marketplace.plugin.clickup.description":
    "ClickUp を使うと、エージェントはタスク、ドキュメント、コメント、チャットを検索し、タスク、リスト、ドキュメントを作成・更新し、コメントを投稿し、チャットメッセージを送り、時間を記録できます。各ユーザーはブラウザーで自分の ClickUp アカウントにサインインします。エージェントにはユーザーと同じ権限があります。タスクをゴミ箱に移したり、コメントを削除したりできます。",
  "marketplace.plugin.clickup.app":
    "タスク、ドキュメント、コメント、チャット、時間の記録を、ブラウザーでサインインする ClickUp の MCP サーバーで提供します。",
  "marketplace.plugin.clickup.prompt.findTasks": "今週が期限の、自分の未完了の ClickUp タスクを探してください。",
  "marketplace.plugin.clickup.prompt.createTask":
    "これらのアクション項目の ClickUp タスクを作成して、自分に割り当ててください。",
  "marketplace.plugin.clickup.prompt.summarizeDoc":
    "ClickUp で最新のプロジェクト更新を探して、未解決の質問を要約してください。",
  "marketplace.plugin.coinbase.tagline": "暗号資産の価格、ポートフォリオ、取引",
  "marketplace.plugin.coinbase.description":
    "Coinbase を使うと、エージェントは Coinbase Advanced Trade の価格、残高、ポートフォリオ、注文、手数料を読み取り、注文のプレビューと発注、資産間の交換、ポートフォリオ間の資金移動ができます。各ユーザーはブラウザで自分の Coinbase アカウントにサインインします。エージェントにはユーザーと同じ権限があります。注文と交換には実際の資金が使われ、エージェントは USDC 残高から x402 リクエストの支払いもできます。",
  "marketplace.plugin.coinbase.app":
    "価格、残高、ポートフォリオ、注文、交換。Coinbase の MCP サーバーとブラウザでのサインインを使います。",
  "marketplace.plugin.coinbase.prompt.balances": "各ポートフォリオの Coinbase 残高を教えてください。",
  "marketplace.plugin.coinbase.prompt.price": "Coinbase の BTC-USD 価格と今週の値動きを見せてください。",
  "marketplace.plugin.coinbase.prompt.previewOrder":
    "Coinbase で ETH を 50 USD 分成行買いする注文をプレビューしてください。発注はしないでください。",
  "marketplace.plugin.robinhood.tagline": "証券口座とエージェントによる取引",
  "marketplace.plugin.robinhood.description":
    "Robinhood を使うと、エージェントは Robinhood 顧客の口座、ポジション、残高、取引履歴、ウォッチリストと市場データを読み取り、株式、オプション、暗号資産の注文を出せます。各ユーザーはブラウザで自分の Robinhood アカウントにサインインします。最初のサインイン時に、Robinhood は別の Agentic 口座を開くようユーザーに求めます。エージェントが取引できるのはその口座だけで、初期設定では注文ごとにユーザーの承認を求めずに発注します。",
  "marketplace.plugin.robinhood.app":
    "口座、ポジション、市場データ、取引。Robinhood の MCP サーバーとブラウザでのサインインを使います。",
  "marketplace.plugin.robinhood.prompt.positions": "Robinhood のポジションと今日の値動きをまとめてください。",
  "marketplace.plugin.robinhood.prompt.watchlist": "Robinhood のウォッチリストの各銘柄は今週どう動きましたか？",
  "marketplace.plugin.robinhood.prompt.agenticCash": "Robinhood の Agentic 口座には現金がいくらありますか？",
  "marketplace.plugin.huggingface.tagline": "Hub のモデル、データセット、論文",
  "marketplace.plugin.huggingface.description":
    "Hugging Face を使うと、エージェントは Hugging Face Hub のモデル、データセット、Spaces、コレクション、論文を検索し、モデルカードやリポジトリのファイルを読み、データセットをプレビューし、Hugging Face のドキュメントを検索できます。公開されている Hub のデータを使うので、アカウントもキーも不要です。ツールは読み取り専用で、エージェントはリポジトリの作成やジョブの実行はできません。",
  "marketplace.plugin.huggingface.app":
    "モデル、データセット、Spaces、論文、ドキュメントの検索を、サインイン不要の Hugging Face MCP サーバーで提供します。",
  "marketplace.plugin.huggingface.prompt.models": "Hugging Face で音声認識用の小さなオープンモデルを探してください。",
  "marketplace.plugin.huggingface.prompt.papers": "今日 Hugging Face で話題の論文はどれですか？",
  "marketplace.plugin.huggingface.prompt.dataset": "気象の時系列データセットを探して、その列を見せてください。",
  "marketplace.auth.apiKey": "API キー",
  "marketplace.auth.personalApiKey": "個人用 API キー",
  "marketplace.auth.createKey": "キーを作成",

  "marketplace.skill.doc": "SKILL.md",
  "marketplace.try.in": "{name} で試す",
  "marketplace.skills.yours": "あなたのスキル",
  "marketplace.skills.seeAll": "すべて表示",
  "marketplace.skills.seeAllName": "すべて表示: {name}",
  "marketplace.skills.none": "スキルを持つエージェントはまだいません。",
  "marketplace.skills.noneHint":
    "スキルはエージェントに 1 つのタスクを教えます。下から追加するか、自分で作成してください。",
  "marketplace.skills.sourceLabel": "提供元",
  "marketplace.skills.source.all": "すべて",
  "marketplace.skills.source.verified": "検証済み",
  "marketplace.skills.source.public": "公開",
  "marketplace.skills.source.verifiedLong": "OpenBot が検証済み",
  "marketplace.skills.source.publicLong": "OpenBot が審査済み",
  "marketplace.skills.sortLabel": "並べ替え",
  "marketplace.skills.sortName": "並べ替え: {name}",
  "marketplace.skills.sort.installs": "利用数順",
  "marketplace.skills.sort.updated": "最近の更新",
  "marketplace.skills.sort.name": "名前",
  "marketplace.skills.featured": "おすすめ",
  "marketplace.skills.all": "すべてのスキル",
  "marketplace.skills.count": { other: "{count} 件のスキル" },
  "marketplace.skills.searchIn": "{name} を検索",
  "marketplace.skills.missing": "このスキルはマーケットプレイスにありません。",
  "marketplace.skills.state.off": "オフ",
  "marketplace.skills.state.repair": "修復が必要",
  "marketplace.skills.state.update": "アップデートあり",
  "marketplace.skills.state.modified": "自分で変更済み",
  "marketplace.skills.stateOn": "{agents}: {state}",
  "marketplace.skills.version": "バージョン {version}",
  "marketplace.skills.origin.local": "このコンピューターで作成",
  "marketplace.skills.origin.workspace": "このエージェントのフォルダー内",
  "marketplace.skills.origin.marketplace": "マーケットプレイスから · バージョン {version}",
  "marketplace.skills.origin.github": "GitHub から · {repository}",
  "marketplace.skills.github.search": "検索、または GitHub のリンクを貼り付け",
  "marketplace.skills.github.reading": "リポジトリ内のスキルを探しています",
  "marketplace.skills.github.trust":
    "GitHub のスキルは OpenBot が確認したものではありません。追加する前にスキルの内容を読んでください。",
  "marketplace.skills.github.source": "GitHub · {repository}（コミット {commit}）",
  "marketplace.skills.github.open": "GitHub",
  "marketplace.skills.github.openName": "GitHub で {repository} を開く",
  "marketplace.skills.status.notAdded": "未追加",
  "marketplace.skills.status.on": "{agents} でオン",
  "marketplace.skills.agentCount": { other: "エージェント {count} 件" },
  "marketplace.skills.allAgents": "すべてのエージェント",
  "marketplace.skills.agentsTitle": "エージェント · {total}",
  "marketplace.skills.agents.search": "エージェントを検索",
  "marketplace.skills.agents.searchName": "{name} を持つエージェントを検索",
  "marketplace.skills.agents.noMatch": "「{query}」に一致するエージェントはありません。",
  "marketplace.skills.agents.removeAll": "すべて削除",
  "marketplace.skills.agents.removeAllName": { other: "エージェント {count} 件から {name} を削除" },
  "marketplace.skills.agent.toggle": "{agent} の {name}",
  "marketplace.skills.agent.remove": "削除",
  "marketplace.skills.agent.removeName": "{agent} から {name} を削除",
  "marketplace.skills.add": "追加",
  "marketplace.skills.addName": "{name} をエージェントに追加",
  "marketplace.skills.addToAgents": "エージェントに追加",
  "marketplace.skills.onOf": "{total} 件中 {have} 件でオン",
  "marketplace.skills.chooseAgents": "{name} は {agents} にあります。エージェントを選択",
  "marketplace.skills.dialog.list": "{name} を持つエージェント",
  "marketplace.skills.dialog.search": { other: "エージェント {count} 件を検索" },
  "marketplace.skills.dialog.all": { other: "すべてのエージェント ({count} 件)" },
  "marketplace.skills.dialog.allMatches": { other: "一致した {count} 件すべて" },
  "marketplace.skills.dialog.checked": "{checked} / {total}",
  "marketplace.skills.dialog.save": "保存",
  "marketplace.skills.dialog.saveBoth": "保存: {added} 件追加、{removed} 件削除",
  "marketplace.skills.dialog.addTo": "{agents} に追加",
  "marketplace.skills.dialog.removeFrom": "{agents} から削除",
  "marketplace.skills.dialog.full": "スキルの上限に達しました",
  "marketplace.skills.dialog.unread": "スキルを読み込めていません",
  "marketplace.skills.local.gone": "このスキルを持つエージェントは現在いません。",
  "marketplace.skills.library.deleteTitle": "ライブラリから削除",
  "marketplace.skills.library.deleteDescription":
    "このスキルをスキルライブラリから削除します。このスキルを持つエージェントからもなくなります。",
  "marketplace.skills.library.confirmTitle": "「{name}」を削除しますか？",
  "marketplace.skills.library.confirmDescription": "スキルをスキルライブラリから削除します。元に戻せません。",
  "marketplace.skills.library.confirm": "スキルを削除",
  "marketplace.skills.library.removedFrom": { other: "エージェント {count} 件から削除" },
  "marketplace.skills.library.unused": "どのエージェントにもない",
  "marketplace.skills.library.selectAll": "すべて選択",
  "marketplace.skills.library.deleteCount": { other: "{count} 件を削除" },
  "marketplace.skills.library.select": "{name} を選択",
  "marketplace.skills.library.toDelete": "削除するスキル",
  "marketplace.skills.library.confirmManyTitle": { other: "{count} 件のスキルを削除しますか？" },
  "marketplace.skills.library.confirmManyDescription":
    "これらのスキルを持つエージェントはありません。スキルライブラリから削除します。元に戻せません。",
  "marketplace.skills.library.confirmMany": { other: "{count} 件のスキルを削除" },

  "marketplace.notice.submitted": "{name} を審査に提出しました。",
  "marketplace.notice.listed": "{name} がマーケットプレイスに公開されました。",
  "marketplace.notice.changesRequested": "{name} への修正依頼を確認してください。",
  "marketplace.notice.verified": "OpenBot が {name} を認証しました。",
  "marketplace.notice.dashboardAdded": "{name} をダッシュボードに追加しました。",
  "marketplace.notice.themeApplied": "テーマ「{name}」を適用しました。",
  "marketplace.error.themeInvalid": "文字が読みやすい配色の有効な OpenBot テーマを選択してください。",
  "marketplace.error.fileInvalid": "ファイルの種類、サイズ、内容を確認してください。",
  "marketplace.notice.agentAdded": "{name} を追加しました。",
  "marketplace.notice.agentUpdated": "{name} をアップデートしました。",
  "marketplace.notice.appConnected": "{name} を接続しました。",
  "marketplace.notice.appDisconnected": "{name} を切断しました。",
  "marketplace.notice.serverRemoved": "{name} を削除しました。",
  "marketplace.notice.skillInstalled": { other: "{name} をエージェント {count} 件にインストールしました。" },
  "marketplace.notice.skillRemoved": { other: "{name} をエージェント {count} 件から削除しました。" },
  "marketplace.error.skillPartial": "次のエージェントでは {name} が変更されませんでした: {agents}。{reason}",

  "marketplace.error.openLink": "リンクを開けませんでした。",
  "marketplace.error.copyLink": "リンクをコピーできませんでした。",
  "marketplace.error.connectNoServer": "このアプリを接続するローカルサーバーを選択してください。",
  "marketplace.error.installNoServer": "プラグインをインストールするローカルサーバーを選択してください。",
  "marketplace.error.installNoAgent": "このプラグインのスキルをインストールするエージェントを選んでください。",
  "marketplace.error.installLocalOnHost":
    "{name} は、これらのエージェントを実行するコンピューターにインストールしてください。そのアプリはそのコンピューター上でサーバーを実行します。",
  "marketplace.error.installOnHost":
    "{name} は、これらのエージェントを実行するコンピューターにインストールしてください。そのアプリはブラウザーでのサインインが必要です。",
  "marketplace.error.appInvalid": "{name} を追加できません: {reason}",
  "marketplace.error.appNotConnected": "{name} に接続できません: {reason}",
  "marketplace.error.uninstallNoServer": "プラグインをアンインストールするローカルサーバーを選択してください。",
  "marketplace.error.uninstallPartial": "{name} の一部を削除できませんでした。{failures}",
  "marketplace.error.actionFailed": "マーケットプレイスの操作を完了できませんでした。もう一度お試しください。",
  "marketplace.thisAgent": "このエージェント",
  "marketplace.plugin.outlookMail.tagline": "メール検索、下書き、フォルダー管理",
  "marketplace.plugin.outlookMail.description":
    "Outlook Mail を使うと、エージェントはメールやスレッドの検索・閲覧、下書きの作成・編集、フォルダー整理、既読やフラグの設定ができます。メールの送信は承認制です。エージェントが下書きを作成し、OpenBot が宛先・件名・本文を表示して、サーバーの所有者または管理者が「送信」を押した場合のみ送信されます。通常メールの完全削除はできません。このサーバーから Microsoft Graph 経由で個人の Outlook.com アカウントおよび職場・学校の Microsoft 365 アカウントの両方で動作します。他者からのメールにエージェントへの指示が含まれる場合があるため、信頼できないメールを読んだ後の動作を確認してください。",
  "marketplace.plugin.outlookMail.app":
    "個人用 Outlook.com および Microsoft 365 アカウント向けのメール検索・閲覧・下書き・フォルダー管理。",
  "marketplace.plugin.outlookMail.prompt.unread": "今日の未読 Outlook メールを要約して。",
  "marketplace.plugin.outlookMail.prompt.search":
    "四半期レビューに関する最新のメールを探して、未対応のアクション項目を一覧にして。",
  "marketplace.plugin.outlookMail.prompt.draft": "上司からの最新メールへの返信下書きを作成して。",
  "marketplace.plugin.outlookCalendar.tagline": "スケジュール、予定、招待",
  "marketplace.plugin.outlookCalendar.description":
    "Outlook Calendar を使うと、エージェントはカレンダーの一覧取得、今後の予定の閲覧、空き時間の確認、予定の作成・更新・キャンセル、招待の承諾・辞退ができます。このサーバーから Microsoft Graph 経由で個人の Outlook.com アカウントおよび職場・学校の Microsoft 365 アカウントの両方で動作します。他者からの招待にエージェントへの指示が含まれる場合があるため、共有予定の変更内容を確認してください。",
  "marketplace.plugin.outlookCalendar.app":
    "個人用 Outlook.com および Microsoft 365 アカウント向けの予定管理・スケジュール調整・招待返信。",
  "marketplace.plugin.outlookCalendar.prompt.today": "今日と明日の Outlook カレンダーの予定を教えて。",
  "marketplace.plugin.outlookCalendar.prompt.schedule":
    "明日の午後に30分のプロジェクト同期会議を Outlook カレンダーに予定して。",
  "marketplace.plugin.outlookCalendar.prompt.invites": "まだ返信していないカレンダーの招待を表示して。",
} as const satisfies PartialTranslation<typeof source>;

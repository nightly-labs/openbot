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
  "marketplace.plugin.cloudflare.tagline": "Workers、DNS、ストレージ、ログ",
  "marketplace.plugin.cloudflare.description":
    "Cloudflare を使うと、エージェントは Cloudflare API を通じて Workers、DNS レコード、R2、D1、KV を一覧表示して管理し、Workers のログを照会し、Cloudflare のドキュメントを検索できます。各ユーザーはブラウザーで自分の Cloudflare アカウントにサインインします。Cloudflare の同意ページでは Read only を選んでください。既定の Minimal では、エージェントは Workers、ログ、DNS レコードを参照できません。書き込み権限があると、エージェントは Workers のデプロイと削除、DNS レコードの変更、その他のアカウント設定の変更ができます。",
  "marketplace.plugin.cloudflare.app":
    "Workers、DNS、ストレージ、ログを、ブラウザーでサインインする Cloudflare の API MCP サーバーで提供します。",
  "marketplace.plugin.cloudflare.prompt.workers":
    "自分の Cloudflare アカウントにはどの Workers がデプロイされていますか？",
  "marketplace.plugin.cloudflare.prompt.errors": "過去 1 時間にエラーを記録した Cloudflare Workers はどれですか？",
  "marketplace.plugin.cloudflare.prompt.dns":
    "自分の Cloudflare アカウントの各ゾーンの DNS レコードを一覧表示してください。",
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
  "marketplace.plugin.trypost.tagline": "ソーシャルメディアの予約投稿",
  "marketplace.plugin.trypost.description":
    "TryPost を使うと、エージェントは接続済みのチャンネルを一覧し、X、LinkedIn、Instagram、Facebook、TikTok、YouTube、Threads、Bluesky、Mastodon、Pinterest などへの投稿を下書き、予約、キューへの追加、公開できます。分析の確認、アイデアと承認の管理、投稿時間の設定もできます。ブラウザで TryPost アカウントにサインインし、ワークスペースを選んでください。エージェントは投稿をすぐに公開できるため、承認する前に各投稿を確認してください。",
  "marketplace.plugin.trypost.app":
    "TryPost の MCP サーバーとブラウザでのサインインによる、チャンネル、投稿、キュー、アイデア、分析。",
  "marketplace.plugin.trypost.prompt.week": "今週予約されている投稿はどれですか？",
  "marketplace.plugin.trypost.prompt.draft":
    "新しいリリースについての LinkedIn 投稿を下書きしてください。ただし予約はしないでください。",
  "marketplace.plugin.trypost.prompt.analytics": "先月の投稿のうち、エンゲージメントが最も高かったのはどれですか？",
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
  "marketplace.plugin.clickup.tagline": "タスク、ドキュメント、チームの更新",
  "marketplace.plugin.clickup.description":
    "ClickUp を使うと、エージェントはタスク、ドキュメント、コメント、チャットを検索し、タスク、リスト、ドキュメントを作成・更新し、コメントの投稿、チャットメッセージの送信、時間の記録ができます。各ユーザーはブラウザーで自分の ClickUp アカウントにサインインします。エージェントにはユーザーと同じ権限があります。タスクをゴミ箱に移動したり、コメントを削除したりできます。",
  "marketplace.plugin.clickup.app":
    "タスク、ドキュメント、コメント、チャット、時間記録。ClickUp の MCP サーバーをブラウザーでのサインインで使います。",
  "marketplace.plugin.clickup.prompt.findTasks": "今週が期限の未完了の ClickUp タスクを探してください。",
  "marketplace.plugin.clickup.prompt.createTask":
    "これらのアクション項目で ClickUp タスクを作成し、私に割り当ててください。",
  "marketplace.plugin.clickup.prompt.summarizeDoc":
    "ClickUp で最新のプロジェクト更新を探し、未解決の質問を要約してください。",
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
  "marketplace.plugin.mem0.tagline": "AI エージェントのためのメモリー層",
  "marketplace.plugin.mem0.description":
    "Mem0 を使うと、エージェントはあなたの Mem0 アカウントに長期記憶を持てます。エージェントは事実や好みを追加し、意味で検索し、更新や削除もできます。Mem0 に接続した他の AI ツールも同じ記憶を共有します。Mem0 をエージェントの唯一の記憶にするには、エージェントの設定で OpenBot のメモリーをオフにしてください。エージェントが保存した内容はあなたの Mem0 アカウントに送られます。",
  "marketplace.plugin.mem0.app":
    "Mem0 の MCP サーバーで、ブラウザーでサインインして、Mem0 アカウントの記憶を追加、検索、更新、削除します。",
  "marketplace.plugin.mem0.prompt.recall": "始める前に、私が今進めているプロジェクトについて Mem0 で検索してください。",
  "marketplace.plugin.mem0.prompt.save":
    "進捗報告は、未解決の質問を先に書いた短いものが好みだと Mem0 に追加してください。",
  "marketplace.plugin.mem0.prompt.clean":
    "旧オフィスに関する Mem0 の記憶を一覧表示して、古くなったものを削除してください。",
  "marketplace.plugin.appsignal.tagline": "エラー、パフォーマンス、ログ",
  "marketplace.plugin.appsignal.description":
    "AppSignal を使うと、エージェントはエラーのインシデントやスタックトレースを検索し、遅いアクションやトレースを見つけ、ログ、メトリクス、チェックイン、稼働監視を読み取り、ダッシュボードを作成できます。各ユーザーはブラウザーで自分の AppSignal アカウントにサインインします。サインインすると、読み取りと書き込みのすべてのツールが使えるため、エージェントはインシデントの状態、重大度、担当者を変更したり、メモを追加したりすることもできます。",
  "marketplace.plugin.appsignal.app":
    "エラーのインシデント、パフォーマンス、ログ、メトリクス、ダッシュボードを、ブラウザーでサインインする AppSignal の MCP サーバーで提供します。",
  "marketplace.plugin.appsignal.prompt.newErrors": "前回のデプロイ以降、本番アプリで新しく発生したエラーはどれですか？",
  "marketplace.plugin.appsignal.prompt.slowActions":
    "今週いちばん遅かったアクションはどれですか？原因も教えてください。",
  "marketplace.plugin.appsignal.prompt.uptime": "過去 24 時間に、失敗した稼働監視やチェックインはありましたか？",
  "marketplace.plugin.cloud66.tagline": "アプリケーション、デプロイ、サーバー",
  "marketplace.plugin.cloud66.description":
    "Cloud 66 を使うと、エージェントはアカウント、アプリケーション、サーバー、クラウドを一覧表示し、デプロイとそのログを読み取り、デプロイを開始し、デプロイプロファイルを管理し、Deploy v3 のクラスターを作成できます。各ユーザーはブラウザーで自分の Cloud 66 アカウントにサインインし、同意ページで権限を選びます。エージェントは、ユーザーの Cloud 66 のロールで許可されている以上の操作はできません。デプロイやサーバーの作成には費用がかかることがあります。アプリケーションやデプロイプロファイルの削除、クラウドの追加では、Cloud 66 がエージェントに確認リンクの表示を求めます。チャットでリンクを表示できない場合は、Cloud 66 のダッシュボードで操作してください。",
  "marketplace.plugin.cloud66.app":
    "アプリケーション、デプロイ、サーバー、クラウド、クラスターを、ブラウザーでサインインする Cloud 66 の MCP サーバーで提供します。",
  "marketplace.plugin.cloud66.prompt.applications": "私の Cloud 66 アカウントにあるアプリケーションはどれですか？",
  "marketplace.plugin.cloud66.prompt.failedDeploy":
    "私のアプリの前回のデプロイが失敗したのはなぜですか？ログを読んで教えてください。",
  "marketplace.plugin.cloud66.prompt.deploy":
    "ステージングのアプリケーションをデプロイして、終わったら教えてください。",
  "marketplace.plugin.openpanel.tagline": "オープンソースのウェブ・プロダクト分析",
  "marketplace.plugin.openpanel.description":
    "OpenPanel を使うと、エージェントはイベント、セッション、プロフィール、ファネル、リテンション、トップページ、参照元を照会し、OpenPanel のダッシュボードとレポートを読み取れます。読み取りクライアントは 1 つのプロジェクトを閲覧できます。ルートクライアントは組織のすべてのプロジェクトを閲覧でき、ダッシュボードとレポートの変更もできます。Settings → API Clients の MCP トークンを、1 つの Authorization ヘッダーに設定します。",
  "marketplace.plugin.openpanel.app":
    "イベント、セッション、プロフィール、ファネル、リテンション、ダッシュボードを、MCP トークンを使う OpenPanel の MCP サーバーで提供します。",
  "marketplace.plugin.openpanel.prompt.overview":
    "過去 7 日間の訪問者数とセッション数を、その前の週と比べて教えてください。",
  "marketplace.plugin.openpanel.prompt.funnel":
    "過去 30 日間の登録ファネルと、離脱がいちばん多いステップを見せてください。",
  "marketplace.plugin.openpanel.prompt.retention": "今月登録したユーザーの週次リテンションはどのくらいですか？",
  "marketplace.plugin.bulkpublish.tagline": "SNS 投稿の予約",
  "marketplace.plugin.bulkpublish.description":
    "BulkPublish を使うと、エージェントは接続済みの SNS チャンネルを一覧表示し、画像や動画をアップロードし、Instagram、TikTok、YouTube、LinkedIn、X、Pinterest など 15 のネットワークで投稿の下書き、予約、公開ができます。投稿の分析を読み取ったり、受信トレイでコメント、ダイレクトメッセージ、レビューを読んで返信したりすることもできます。ブラウザーで自分の BulkPublish アカウントにサインインします。エージェントは投稿をすぐに公開できるので、承認する前に各投稿を確認してください。",
  "marketplace.plugin.bulkpublish.app":
    "チャンネル、投稿、メディア、分析、受信トレイを、ブラウザーでサインインする BulkPublish の MCP サーバーで提供します。",
  "marketplace.plugin.bulkpublish.prompt.channels": "BulkPublish に接続している SNS チャンネルはどれですか？",
  "marketplace.plugin.bulkpublish.prompt.week": "来週に予約されている投稿はどれですか？",
  "marketplace.plugin.bulkpublish.prompt.draft":
    "新しいリリースについての LinkedIn の投稿を下書きしてください。予約はしないでください。",
  "marketplace.plugin.1inch.tagline": "API ドキュメントと SDK のサンプル",
  "marketplace.plugin.1inch.description":
    "1inch を使うと、エージェントは 1inch Business API のドキュメントを検索し、スワップ、指値注文などの連携についての SDK のコード例を読み取れます。ドキュメントの検索と SDK のサンプルには、アカウントもキーも不要です。",
  "marketplace.plugin.1inch.app":
    "1inch のドキュメント検索と SDK のサンプルを、サインイン不要の 1inch MCP サーバーで提供します。",
  "marketplace.plugin.1inch.prompt.swapApi":
    "1inch API でスワップの見積もりを取得するにはどうすればいいですか？リクエストのパラメーターを見せてください。",
  "marketplace.plugin.1inch.prompt.sdkExample": "指値注文を作成する SDK のサンプルを見せてください。",
  "marketplace.plugin.1inch.prompt.chains": "1inch Swap API が対応しているチェーンはどれですか？",
  "marketplace.plugin.21st.tagline": "React UI コンポーネントのカタログ",
  "marketplace.plugin.21st.description":
    "21st を使うと、エージェントは React UI コンポーネントのカタログを検索し、選んだコンポーネントをプロジェクトに追加できます。各ユーザーはブラウザーで自分の 21st アカウントにサインインします。",
  "marketplace.plugin.21st.app":
    "UI コンポーネントの検索とインストールを、ブラウザーでサインインする 21st の MCP サーバーで提供します。",
  "marketplace.plugin.21st.prompt.pricingTable": "このランディングページに合う料金表のコンポーネントを探してください。",
  "marketplace.plugin.21st.prompt.navbar":
    "ヘッダーに、レスポンシブなナビゲーションバーのコンポーネントを追加してください。",
  "marketplace.plugin.21st.prompt.compare": "日付ピッカーのコンポーネントを 3 つ見せて、props を比較してください。",
  "marketplace.plugin.2chat.tagline": "WhatsApp、SMS、音声通話",
  "marketplace.plugin.2chat.description":
    "2Chat を使うと、エージェントはサインイン中のアカウントの 2Chat 番号で、WhatsApp と SMS の会話を読み取り、連絡先を検索して追加し、返信を下書きできます。各ユーザーはブラウザーで自分の 2Chat アカウントにサインインします。",
  "marketplace.plugin.2chat.app":
    "WhatsApp、SMS、連絡先、通話のツールを、ブラウザーでサインインする 2Chat の MCP サーバーで提供します。",
  "marketplace.plugin.2chat.prompt.unread": "まだ返信していない WhatsApp の会話を要約してください。",
  "marketplace.plugin.2chat.prompt.contact": "Ana Ruiz の連絡先を、電話番号と会社名を付けて追加してください。",
  "marketplace.plugin.2chat.prompt.draftReply":
    "この顧客からの最後のメッセージに、配達日についての返信を下書きしてください。",
  "marketplace.plugin.adobeAnalytics.tagline": "ウェブ分析のレポートとセグメント",
  "marketplace.plugin.adobeAnalytics.description":
    "Adobe Analytics を使うと、エージェントはレポートスイート、ディメンション、指標、セグメント、Workspace プロジェクトを見つけ、ランキングレポートとトレンドレポートを実行できます。各ユーザーはブラウザーで自分の Adobe ID でサインインし、組織を選びます。先に Adobe の管理者が、アカウントに MCP Read-only Access または MCP Full Access を付与する必要があります。MCP Full Access があると、エージェントはセグメント、計算指標、日付範囲、Workspace プロジェクトの作成と更新もできます。",
  "marketplace.plugin.adobeAnalytics.app":
    "レポートスイート、レポート、セグメント、Workspace プロジェクトを、ブラウザーでサインインする Adobe の MCP サーバーで提供します。",
  "marketplace.plugin.adobeAnalytics.prompt.topPages": "先週、訪問数がいちばん多かったページはどれですか？",
  "marketplace.plugin.adobeAnalytics.prompt.trend": "今月の日別の注文数を見せて、先月と比べてください。",
  "marketplace.plugin.adobeAnalytics.prompt.segment":
    "モバイルの訪問者向けのセグメントにはどんなものがありますか？定義も教えてください。",
  "marketplace.plugin.adspirer.tagline": "広告キャンペーンのレポート",
  "marketplace.plugin.adspirer.description":
    "Adspirer を使うと、エージェントは Adspirer で接続した Google Ads、Meta Ads、LinkedIn Ads、TikTok Ads のアカウントについて、キャンペーンの成果を読み取り、キャンペーンの変更を下書きできます。各ユーザーはブラウザーで自分の Adspirer アカウントにサインインします。",
  "marketplace.plugin.adspirer.app":
    "広告アカウントのレポートとキャンペーン管理を、ブラウザーでサインインする Adspirer の MCP サーバーで提供します。",
  "marketplace.plugin.adspirer.prompt.weekly":
    "私の Google Ads のキャンペーンは、先週はその前の週と比べてどうでしたか？",
  "marketplace.plugin.adspirer.prompt.waste":
    "今月、コンバージョンがないのに費用が最も多かったキーワードはどれですか？",
  "marketplace.plugin.adspirer.prompt.draftAds":
    "春のセールのキャンペーン用に、新しい広告見出しを 3 つ下書きしてください。",
  "marketplace.plugin.affinity.tagline": "ディールのためのリレーションシップ CRM",
  "marketplace.plugin.affinity.description":
    "Affinity を使うと、エージェントはサインイン中のアカウントの CRM で、人、会社、案件を検索し、メモややり取りの履歴を読み取り、リストを更新できます。各ユーザーはブラウザーで自分の Affinity アカウントにサインインします。",
  "marketplace.plugin.affinity.app":
    "CRM の検索、メモ、リストの更新を、ブラウザーでサインインする Affinity の MCP サーバーで提供します。",
  "marketplace.plugin.affinity.prompt.whoKnows": "チームの中で、この会社といちばんつながりが強いのは誰ですか？",
  "marketplace.plugin.affinity.prompt.pipeline":
    "パイプラインのリストにある案件のうち、30 日間連絡がないものを要約してください。",
  "marketplace.plugin.affinity.prompt.meetingPrep":
    "私たちのメモと過去のメールから、この創業者についての概要を作ってください。",
  "marketplace.plugin.agentmail.tagline": "エージェント用のメール受信トレイ",
  "marketplace.plugin.agentmail.description":
    "AgentMail を使うと、エージェントはメールの受信トレイを作成し、スレッドを読み取り、その受信トレイからメッセージを下書きして送信できます。各ユーザーはブラウザーで自分の AgentMail アカウントにサインインします。",
  "marketplace.plugin.agentmail.app":
    "受信トレイ、スレッド、メッセージのツールを、ブラウザーでサインインする AgentMail の MCP サーバーで提供します。",
  "marketplace.plugin.agentmail.prompt.newInbox": "サポートエージェント用の受信トレイを作成してください。",
  "marketplace.plugin.agentmail.prompt.summarize": "サポートの受信トレイにある未読のスレッドを要約してください。",
  "marketplace.plugin.agentmail.prompt.draft": "請求のスレッドにある最新のメッセージへの返信を下書きしてください。",
  "marketplace.plugin.ahrefs.tagline": "SEO とキーワードのデータ",
  "marketplace.plugin.ahrefs.description":
    "Ahrefs を使うと、エージェントは Ahrefs のデータで、キーワード、被リンク、オーガニックトラフィック、競合サイトを調べられます。各ユーザーはブラウザーで自分の Ahrefs アカウントにサインインします。",
  "marketplace.plugin.ahrefs.app":
    "キーワード、被リンク、サイトのリサーチを、ブラウザーでサインインする Ahrefs の MCP サーバーで提供します。",
  "marketplace.plugin.ahrefs.prompt.keywords":
    "家庭用エスプレッソマシンに関する、難易度の低いキーワードを探してください。",
  "marketplace.plugin.ahrefs.prompt.competitors":
    "この競合サイトで、オーガニックトラフィックがいちばん多いページはどれですか？",
  "marketplace.plugin.ahrefs.prompt.backlinks":
    "過去 30 日間に増えた、私たちのサイトへの被リンクを一覧表示してください。",
  "marketplace.plugin.airwallex.tagline": "ビジネス口座とカード",
  "marketplace.plugin.airwallex.description":
    "Airwallex を使うと、エージェントはサインイン中のユーザーの本番アカウントで、残高と取引を読み取り、キャッシュフローのレポートを作成し、受取人を作成し、カードを発行できます。各ユーザーはブラウザーで自分の Airwallex アカウントにサインインします。",
  "marketplace.plugin.airwallex.app":
    "残高、取引、レポート、受取人、カードを、ブラウザーでサインインする Airwallex の MCP サーバーで提供します。",
  "marketplace.plugin.airwallex.prompt.balances": "今日の通貨ごとの残高を教えてください。",
  "marketplace.plugin.airwallex.prompt.cashflow": "先月のキャッシュフローのレポートを作成してください。",
  "marketplace.plugin.airwallex.prompt.cardSpend": "今四半期に利用額がいちばん多かったカードはどれですか？",
  "marketplace.plugin.akiflow.tagline": "タスクとカレンダーの計画",
  "marketplace.plugin.akiflow.description":
    "Akiflow を使うと、エージェントはサインイン中のアカウントで、タスクの読み取りと追加、1 日の計画、カレンダーの予定の確認ができます。各ユーザーはブラウザーで自分の Akiflow アカウントにサインインします。",
  "marketplace.plugin.akiflow.app":
    "タスク、カレンダー、計画のツールを、ブラウザーでサインインする Akiflow の MCP サーバーで提供します。",
  "marketplace.plugin.akiflow.prompt.today": "今日の予定には何がありますか？",
  "marketplace.plugin.akiflow.prompt.addTask": "金曜の午前に契約書の草案を確認するタスクを追加してください。",
  "marketplace.plugin.akiflow.prompt.freeTime": "今週、集中作業のために 2 時間空いているのはいつですか？",
  "marketplace.plugin.aleph.tagline": "FP&A のための財務データ",
  "marketplace.plugin.aleph.description":
    "Aleph を使うと、エージェントはサインイン中のユーザーの Aleph ワークスペースにある財務データ、レポート、モデルを照会できます。各ユーザーはブラウザーで自分の Aleph アカウントにサインインします。",
  "marketplace.plugin.aleph.app":
    "財務データとレポートの照会を、ブラウザーでサインインする Aleph の MCP サーバーで提供します。",
  "marketplace.plugin.aleph.prompt.variance": "前四半期の予算と実績の差異を説明してください。",
  "marketplace.plugin.aleph.prompt.burn": "過去 6 か月の月次バーンレートを教えてください。",
  "marketplace.plugin.aleph.prompt.boardSummary": "取締役会の資料用に、売上と利益率の傾向の要約を下書きしてください。",
  "marketplace.plugin.algolia.tagline": "検索インデックスの管理",
  "marketplace.plugin.algolia.description":
    "Algolia を使うと、エージェントはサインイン中のユーザーがアクセスできるアプリケーションで、インデックスを検索し、インデックスの設定を読み取って更新し、検索分析を確認できます。各ユーザーはブラウザーで自分の Algolia アカウントにサインインします。",
  "marketplace.plugin.algolia.app":
    "インデックスの検索、設定、分析を、ブラウザーでサインインする Algolia の MCP サーバーで提供します。",
  "marketplace.plugin.algolia.prompt.noResults": "先週、結果が 0 件だった検索クエリはどれですか？",
  "marketplace.plugin.algolia.prompt.settings":
    "products インデックスの検索可能な属性とランキングの設定を見せてください。",
  "marketplace.plugin.algolia.prompt.testQuery":
    "products インデックスで「running shoes」を検索して、ランキングの理由を説明してください。",
  "marketplace.plugin.allo.tagline": "ビジネス用の電話と SMS",
  "marketplace.plugin.allo.description":
    "Allo を使うと、エージェントはサインイン中のワークスペースで、通話の文字起こしと SMS を読み取り、連絡先を検索して更新し、テキストメッセージを下書きできます。各ユーザーはブラウザーで自分の Allo アカウントにサインインします。",
  "marketplace.plugin.allo.app":
    "通話、SMS、連絡先のツールを、ブラウザーでサインインする Allo の MCP サーバーで提供します。",
  "marketplace.plugin.allo.prompt.missed": "今日、不在着信はどれですか？相手の用件も教えてください。",
  "marketplace.plugin.allo.prompt.transcript": "この顧客との前回の通話を要約してください。",
  "marketplace.plugin.allo.prompt.contact": "Tom Becker の連絡先を、新しい会社名に更新してください。",
  "marketplace.plugin.alphavantage.tagline": "株式と市場のデータ",
  "marketplace.plugin.alphavantage.description":
    "Alpha Vantage を使うと、エージェントは株価、企業のファンダメンタルズ、外国為替と暗号資産のレート、経済指標、テクニカル指標を調べられます。各ユーザーはブラウザーで自分の Alpha Vantage アカウントにサインインします。",
  "marketplace.plugin.alphavantage.app":
    "市場価格、ファンダメンタルズ、指標を、ブラウザーでサインインする Alpha Vantage の MCP サーバーで提供します。",
  "marketplace.plugin.alphavantage.prompt.quote": "MSFT の最新の株価と日次の変動を教えてください。",
  "marketplace.plugin.alphavantage.prompt.earnings": "AAPL と GOOGL の直近 4 四半期の決算を比較してください。",
  "marketplace.plugin.alphavantage.prompt.rsi": "NVDA の過去 1 か月の 14 日 RSI を見せてください。",
  "marketplace.plugin.amplemarket.tagline": "営業のプロスペクティングとエンリッチメント",
  "marketplace.plugin.amplemarket.description":
    "Amplemarket を使うと、エージェントはサインイン中のアカウントで、リードの検索と調査、会社と連絡先のエンリッチメント、アウトリーチ活動の確認、リストへのリードの追加ができます。各ユーザーはブラウザーで自分の Amplemarket アカウントにサインインします。",
  "marketplace.plugin.amplemarket.app":
    "リードの検索、エンリッチメント、アウトリーチのデータを、ブラウザーでサインインする Amplemarket の MCP サーバーで提供します。",
  "marketplace.plugin.amplemarket.prompt.findLeads":
    "ドイツの物流会社で、従業員が 200 人から 1,000 人の財務責任者を探してください。",
  "marketplace.plugin.amplemarket.prompt.account":
    "この会社を調べてください。技術スタック、最近の採用、資金調達について知りたいです。",
  "marketplace.plugin.amplemarket.prompt.touchpoints": "このメールアドレスとの過去の接点は何でしたか？",
  "marketplace.plugin.amplitude.tagline": "プロダクト分析",
  "marketplace.plugin.amplitude.description":
    "Amplitude を使うと、エージェントはサインイン中のユーザーがアクセスできるプロジェクトで、イベント、チャート、ダッシュボード、実験を照会できます。各ユーザーはブラウザーで自分の Amplitude アカウントにサインインします。",
  "marketplace.plugin.amplitude.app":
    "プロダクト分析のクエリとチャートを、ブラウザーでサインインする Amplitude の MCP サーバーで提供します。",
  "marketplace.plugin.amplitude.prompt.retention": "前回のリリース後、1 週目のリテンションはどう変わりましたか？",
  "marketplace.plugin.amplitude.prompt.funnel": "登録ファネルのどこでユーザーが離脱していますか？",
  "marketplace.plugin.amplitude.prompt.experiment": "実施中のチェックアウト実験の結果を要約してください。",
  "marketplace.plugin.ando.tagline": "エージェントと使うチームチャット",
  "marketplace.plugin.ando.description":
    "Ando を使うと、エージェントはメンバーとしてワークスペースに参加し、チャンネルとスレッドを読み取り、メッセージを投稿できます。各ユーザーはブラウザーで自分の Ando アカウントにサインインします。",
  "marketplace.plugin.ando.app":
    "チャンネル、スレッド、メッセージのツールを、ブラウザーでサインインする Ando の MCP サーバーで提供します。",
  "marketplace.plugin.ando.prompt.catchUp": "今日の product チャンネルで何があったか要約してください。",
  "marketplace.plugin.ando.prompt.mentions": "私がメンションされていて、まだ返事が必要なスレッドはどれですか？",
  "marketplace.plugin.ando.prompt.draftUpdate": "ローンチのスレッド用に、状況報告を下書きしてください。",
  "marketplace.plugin.apify.tagline": "ウェブスクレイピングと自動化",
  "marketplace.plugin.apify.description":
    "Apify を使うと、エージェントは Apify Store を検索し、ウェブのデータをスクレイピングして抽出する Actor を実行し、その結果を読み取れます。各ユーザーはブラウザーで自分の Apify アカウントにサインインします。",
  "marketplace.plugin.apify.app":
    "Actor の検索、実行、データセットの結果を、ブラウザーでサインインする Apify の MCP サーバーで提供します。",
  "marketplace.plugin.apify.prompt.findActor": "Google マップからレビューを抽出する Actor を探してください。",
  "marketplace.plugin.apify.prompt.scrape": "このカテゴリーのページから、商品名と価格をスクレイピングしてください。",
  "marketplace.plugin.apify.prompt.lastRun": "前回の Actor の実行結果を見せてください。",
  "marketplace.plugin.apollo.tagline": "B2B の連絡先とプロスペクティング",
  "marketplace.plugin.apollo.description":
    "Apollo を使うと、エージェントはサインイン中のアカウントで、B2B の連絡先と会社を検索し、レコードをエンリッチし、シーケンスを確認できます。各ユーザーはブラウザーで自分の Apollo アカウントにサインインします。",
  "marketplace.plugin.apollo.app":
    "連絡先の検索、エンリッチメント、シーケンスを、ブラウザーでサインインする Apollo の MCP サーバーで提供します。",
  "marketplace.plugin.apollo.prompt.findContacts":
    "ロンドンのフィンテック企業にいる、エンジニアリング担当の VP を探してください。",
  "marketplace.plugin.apollo.prompt.enrich": "この会社のリストに、規模、業種、所在地を追加してください。",
  "marketplace.plugin.apollo.prompt.sequences": "今月、返信率がいちばん高かった私のシーケンスはどれですか？",
  "marketplace.plugin.artie.tagline": "リアルタイムのデータパイプライン",
  "marketplace.plugin.artie.description":
    "Artie を使うと、エージェントはサインイン中のアカウントのリアルタイムのデータベースレプリケーションのパイプラインを、作成、確認、管理できます。各ユーザーはブラウザーで自分の Artie アカウントにサインインします。",
  "marketplace.plugin.artie.app":
    "パイプラインの設定、状態、管理を、ブラウザーでサインインする Artie の MCP サーバーで提供します。",
  "marketplace.plugin.artie.prompt.status": "今、エラーや遅延が出ている私のパイプラインはどれですか？",
  "marketplace.plugin.artie.prompt.tables":
    "Postgres のパイプラインが Snowflake にレプリケートしているテーブルを一覧表示してください。",
  "marketplace.plugin.artie.prompt.newPipeline":
    "MySQL データベースから BigQuery へのパイプラインの設定を手伝ってください。",
  "marketplace.plugin.atlan.tagline": "データカタログとリネージ",
  "marketplace.plugin.atlan.description":
    "Atlan を使うと、エージェントはサインイン中のユーザーの権限で、データアセットを検索し、リネージとオーナーを読み取り、アセットのメタデータを更新できます。各ユーザーはブラウザーで自分の Atlan アカウントにサインインします。",
  "marketplace.plugin.atlan.app":
    "アセットの検索、リネージ、メタデータを、ブラウザーでサインインする Atlan の MCP サーバーで提供します。",
  "marketplace.plugin.atlan.prompt.findTable": "認定済みの売上の数値が入っているテーブルはどれですか？",
  "marketplace.plugin.atlan.prompt.lineage": "月次の解約ダッシュボードの上流のリネージを見せてください。",
  "marketplace.plugin.atlan.prompt.owner":
    "orders テーブルのオーナーは誰ですか？これを使っているダッシュボードも教えてください。",
  "marketplace.plugin.attio.tagline": "CRM のレコードとディール",
  "marketplace.plugin.attio.description":
    "Attio を使うと、エージェントはサインイン中のアカウントのワークスペースで、レコードを検索し、ディールを更新し、メモを記録し、タスクを作成できます。各ユーザーはブラウザーで自分の Attio アカウントにサインインします。",
  "marketplace.plugin.attio.app":
    "レコードの検索、ディールの更新、メモ、タスクを、ブラウザーでサインインする Attio の MCP サーバーで提供します。",
  "marketplace.plugin.attio.prompt.staleDeals": "過去 2 週間、動きがなかった進行中のディールはどれですか？",
  "marketplace.plugin.attio.prompt.logNote": "Acme のディールに、今日の電話のポイントをメモとして記録してください。",
  "marketplace.plugin.attio.prompt.followUp": "来週の火曜にこの連絡先へフォローアップするタスクを作成してください。",
  "marketplace.plugin.awsKnowledge.tagline": "AWS ドキュメントの検索",
  "marketplace.plugin.awsKnowledge.description":
    "AWS Knowledge を使うと、エージェントは最新の AWS ドキュメントを検索して読み取り、各 AWS リージョンで利用できるサービスと機能を確認できます。アカウントもキーも不要です。",
  "marketplace.plugin.awsKnowledge.app":
    "AWS ドキュメントの検索とリージョンごとの提供状況を、サインイン不要の AWS Knowledge MCP サーバーで提供します。",
  "marketplace.plugin.awsKnowledge.prompt.region": "Amazon Bedrock は eu-central-1 で使えますか？",
  "marketplace.plugin.awsKnowledge.prompt.bestPractice":
    "S3 バケットのアクセス制御について、AWS のドキュメントは何を推奨していますか？",
  "marketplace.plugin.awsKnowledge.prompt.limits":
    "Lambda の同時実行数のデフォルトの上限は？引き上げるにはどうすればいいですか？",
  "marketplace.plugin.base44.tagline": "AI アプリビルダー",
  "marketplace.plugin.base44.description":
    "Base44 を使うと、エージェントは Base44 のプロジェクトを作成して管理し、サンドボックス内でアプリのコードを編集し、Base44 プラットフォームの API を呼び出せます。各ユーザーはブラウザーで自分の Base44 アカウントにサインインします。",
  "marketplace.plugin.base44.app":
    "プロジェクト、アプリのコード、プラットフォームのツールを、ブラウザーでサインインする Base44 の MCP サーバーで提供します。",
  "marketplace.plugin.base44.prompt.listApps": "私の Base44 のアプリを、最終更新日とあわせて一覧表示してください。",
  "marketplace.plugin.base44.prompt.newApp": "会議室を予約する Base44 のアプリを作成してください。",
  "marketplace.plugin.base44.prompt.fix": "私のアプリの登録ページで、フォームの入力チェックを修正してください。",
  "marketplace.plugin.basecamp.tagline": "プロジェクト、To Do、メッセージ",
  "marketplace.plugin.basecamp.description":
    "Basecamp を使うと、エージェントはサインイン中のユーザーがすでに持っているアクセス権の範囲で、プロジェクトとメッセージのスレッドを読み取り、To Do を追加し、更新を投稿できます。各ユーザーはブラウザーで自分の Basecamp アカウントにサインインします。",
  "marketplace.plugin.basecamp.app":
    "プロジェクト、To Do、メッセージのツールを、ブラウザーでサインインする Basecamp の MCP サーバーで提供します。",
  "marketplace.plugin.basecamp.prompt.catchUp":
    "今週のウェブサイトのリニューアルのプロジェクトについて、状況を教えてください。",
  "marketplace.plugin.basecamp.prompt.overdue": "私に割り当てられた To Do で、期限が過ぎているものはどれですか？",
  "marketplace.plugin.basecamp.prompt.addTodo":
    "木曜までにローンチのチェックリストを確認する To Do を追加してください。",
  "marketplace.plugin.beehiiv.tagline": "ニュースレターの投稿と購読者",
  "marketplace.plugin.beehiiv.description":
    "beehiiv を使うと、エージェントはサインイン中のアカウントのパブリケーションで、投稿、購読者、パフォーマンスのデータを読み取り、投稿を下書きできます。各ユーザーはブラウザーで自分の beehiiv アカウントにサインインします。",
  "marketplace.plugin.beehiiv.app":
    "投稿、購読者、分析のツールを、ブラウザーでサインインする beehiiv の MCP サーバーで提供します。",
  "marketplace.plugin.beehiiv.prompt.topPosts":
    "直近 10 件の投稿のうち、開封率とクリック率がいちばん高かったのはどれですか？",
  "marketplace.plugin.beehiiv.prompt.growth": "今月、購読者数はどう変わりましたか？どの流入元からですか？",
  "marketplace.plugin.beehiiv.prompt.draftPost": "新しい料金プランを知らせる投稿を下書きしてください。",
  "marketplace.plugin.betterstack.tagline": "稼働監視、ログ、インシデント",
  "marketplace.plugin.betterstack.description":
    "Better Stack を使うと、エージェントはサインイン中のチームで、モニターとインシデントを確認し、ログとメトリクスを照会し、オンコールのスケジュールを読み取れます。各ユーザーはブラウザーで自分の Better Stack アカウントにサインインします。",
  "marketplace.plugin.betterstack.app":
    "モニター、インシデント、ログのツールを、ブラウザーでサインインする Better Stack の MCP サーバーで提供します。",
  "marketplace.plugin.betterstack.prompt.incidents": "進行中のインシデントはどれですか？原因も教えてください。",
  "marketplace.plugin.betterstack.prompt.errors": "過去 1 時間の API ログで、最も多いエラーを見つけてください。",
  "marketplace.plugin.betterstack.prompt.onCall": "今週末のオンコール担当は誰ですか？",
  "marketplace.plugin.bird.tagline": "メール、SMS、WhatsApp の API",
  "marketplace.plugin.bird.description":
    "Bird を使うと、エージェントはサインイン中のアカウントのワークスペースで、メール、SMS、WhatsApp のメッセージを送信し、ドメインを認証し、番号を管理し、メッセージの配信状況を調べられます。各ユーザーはブラウザーで自分の Bird アカウントにサインインします。",
  "marketplace.plugin.bird.app":
    "メッセージ、ドメイン、番号、配信のツールを、ブラウザーでサインインする Bird の MCP サーバーで提供します。",
  "marketplace.plugin.bird.prompt.delivery": "このアドレスへの前回のパスワード再設定メールが失敗したのはなぜですか？",
  "marketplace.plugin.bird.prompt.domain": "送信ドメインの DNS レコードを確認して、足りないものを教えてください。",
  "marketplace.plugin.bird.prompt.testSms": "新しいテンプレートで、私の番号にテスト用の SMS を送ってください。",
  "marketplace.plugin.blotato.tagline": "SNS への投稿",
  "marketplace.plugin.blotato.description":
    "Blotato を使うと、エージェントは Blotato で接続した SNS アカウントに、投稿の下書き、予約、公開ができます。各ユーザーはブラウザーで自分の Blotato アカウントにサインインします。",
  "marketplace.plugin.blotato.app":
    "投稿の下書き、予約、公開を、ブラウザーでサインインする Blotato の MCP サーバーで提供します。",
  "marketplace.plugin.blotato.prompt.draftThread": "このブログ記事から LinkedIn の投稿を下書きしてください。",
  "marketplace.plugin.blotato.prompt.schedule":
    "この投稿を、火曜の 9:00 に私の X アカウントで公開するよう予約してください。",
  "marketplace.plugin.blotato.prompt.queue": "今週予約されている投稿はどれですか？",
  "marketplace.plugin.brex.tagline": "経費、カード、請求書",
  "marketplace.plugin.brex.description":
    "Brex を使うと、エージェントはサインイン中のユーザーのアカウントで、経費、ユーザー、カード、銀行取引、請求書を調べられます。各ユーザーはブラウザーで自分の Brex アカウントにサインインします。",
  "marketplace.plugin.brex.app":
    "経費、カード、取引、請求書の照会を、ブラウザーでサインインする Brex の MCP サーバーで提供します。",
  "marketplace.plugin.brex.prompt.missingReceipts": "今月の私の経費のうち、領収書がないものはどれですか？",
  "marketplace.plugin.brex.prompt.teamSpend": "前四半期のカード利用額を、チームごとにまとめてください。",
  "marketplace.plugin.brex.prompt.bills": "今後 2 週間が期限の請求書はどれですか？",
  "marketplace.plugin.brightdata.tagline": "ウェブ検索とスクレイピング",
  "marketplace.plugin.brightdata.description":
    "Bright Data を使うと、エージェントは Bright Data のブロック回避とブラウザーのインフラを通じて、ウェブを検索し、ページを Markdown として読み取り、公開サイトから構造化データを収集できます。各ユーザーはブラウザーで自分の Bright Data アカウントにサインインし、リクエストにはそのアカウントの利用枠が使われます。",
  "marketplace.plugin.brightdata.app":
    "ウェブ検索、ページのスクレイピング、構造化されたウェブデータを、ブラウザーでサインインする Bright Data の MCP サーバーで提供します。",
  "marketplace.plugin.brightdata.prompt.search": "この製品の最近のレビューをウェブで検索して、要約してください。",
  "marketplace.plugin.brightdata.prompt.scrape":
    "このページを Markdown として読み取り、載っている価格を一覧表示してください。",
  "marketplace.plugin.brightdata.prompt.compare":
    "この 3 社の競合の公開されている料金ページを集めて、プランを比較してください。",
  "marketplace.plugin.browserless.tagline": "エージェント用のクラウドブラウザー",
  "marketplace.plugin.browserless.description":
    "Browserless を使うと、エージェントはホスト型のブラウザーでページを開き、内容を読み取り、スクリーンショットを撮り、PDF を作成できます。JavaScript が必要なサイトでも使えます。各ユーザーはブラウザーで自分の Browserless アカウントにサインインします。",
  "marketplace.plugin.browserless.app":
    "ホスト型のブラウザーセッション、ページの内容、スクリーンショット、PDF を、ブラウザーでサインインする Browserless の MCP サーバーで提供します。",
  "marketplace.plugin.browserless.prompt.readPage": "このページをブラウザーで開いて、本文を教えてください。",
  "marketplace.plugin.browserless.prompt.screenshot": "料金ページの全体のスクリーンショットを撮ってください。",
  "marketplace.plugin.browserless.prompt.pdf": "この記事の PDF を作成してください。",
  "marketplace.plugin.buffer.tagline": "SNS 投稿の予約",
  "marketplace.plugin.buffer.description":
    "Buffer を使うと、エージェントは接続済みのチャンネル、投稿キュー、下書き、アイデアを読み取り、投稿の分析を読み取り、投稿の下書き、予約、編集ができます。各ユーザーはブラウザーで自分の Buffer アカウントにサインインします。",
  "marketplace.plugin.buffer.app":
    "チャンネル、キュー、下書き、アイデア、投稿の分析を、ブラウザーでサインインする Buffer の MCP サーバーで提供します。",
  "marketplace.plugin.buffer.prompt.queue": "今週の Buffer のキューには何が入っていますか？",
  "marketplace.plugin.buffer.prompt.draft":
    "新しいリリースについての LinkedIn の投稿を下書きして、Buffer の下書きとして保存してください。",
  "marketplace.plugin.buffer.prompt.analytics": "先月の私の投稿で、エンゲージメントがいちばん高かったのはどれですか？",
  "marketplace.plugin.buildkite.tagline": "CI のパイプラインとビルド",
  "marketplace.plugin.buildkite.description":
    "Buildkite を使うと、エージェントはサインイン中のアカウントの組織で、パイプライン、ビルド、ジョブ、ログ、テスト結果を読み取り、ビルドが失敗した理由を調べられます。各ユーザーはブラウザーで自分の Buildkite アカウントにサインインします。",
  "marketplace.plugin.buildkite.app":
    "パイプライン、ビルド、ジョブのログ、テスト結果を、ブラウザーでサインインする Buildkite の MCP サーバーで提供します。",
  "marketplace.plugin.buildkite.prompt.failedBuild": "main の最新のビルドが失敗したのはなぜですか？",
  "marketplace.plugin.buildkite.prompt.flaky": "この 1 週間のビルドで、最も多く失敗したテストはどれですか？",
  "marketplace.plugin.buildkite.prompt.status": "このブランチで実行中のビルドの状態を見せてください。",
  "marketplace.plugin.calendly.tagline": "日程調整と空き状況",
  "marketplace.plugin.calendly.description":
    "Calendly を使うと、エージェントは空き状況を確認し、予約済みのイベントと招待された人を調べ、イベントタイプと予約リンクを管理できます。各ユーザーはブラウザーで自分の Calendly アカウントにサインインします。",
  "marketplace.plugin.calendly.app":
    "空き状況、予約済みのイベント、予約リンクを、ブラウザーでサインインする Calendly の MCP サーバーで提供します。",
  "marketplace.plugin.calendly.prompt.week": "今週、Calendly で入っているミーティングはどれですか？",
  "marketplace.plugin.calendly.prompt.availability": "木曜に 30 分のミーティングができる空き時間はいつですか？",
  "marketplace.plugin.calendly.prompt.link": "初回面談のイベントタイプの予約リンクを教えてください。",
  "marketplace.plugin.cartesia.tagline": "音声と声",
  "marketplace.plugin.cartesia.description":
    "Cartesia を使うと、エージェントはテキストを音声にし、音声を文字起こしし、声の一覧表示、クローン、ローカライズができます。各ユーザーはブラウザーで自分の Cartesia アカウントにサインインし、生成のたびにそのアカウントのクレジットが使われます。",
  "marketplace.plugin.cartesia.app":
    "テキスト読み上げ、文字起こし、声の管理を、ブラウザーでサインインする Cartesia の MCP サーバーで提供します。",
  "marketplace.plugin.cartesia.prompt.speech":
    "この段落を、Cartesia の温かみのある声で読み上げて、音声を渡してください。",
  "marketplace.plugin.cartesia.prompt.voices": "ドイツ語を話す Cartesia の声を一覧表示してください。",
  "marketplace.plugin.cartesia.prompt.transcribe": "この音声ファイルを文字起こししてください。",
  "marketplace.plugin.circleback.tagline": "議事録と文字起こし",
  "marketplace.plugin.circleback.description":
    "Circleback を使うと、エージェントはミーティングを検索し、メモ、文字起こし、アクションアイテムを読み取り、そこに登場する人や会社を調べられます。各ユーザーはブラウザーで自分の Circleback アカウントにサインインします。",
  "marketplace.plugin.circleback.app":
    "ミーティング、メモ、文字起こし、アクションアイテムを、ブラウザーでサインインする Circleback の MCP サーバーで提供します。",
  "marketplace.plugin.circleback.prompt.lastMeeting":
    "Acme との前回のミーティングと、そのアクションアイテムを要約してください。",
  "marketplace.plugin.circleback.prompt.mentions":
    "今月のミーティングの文字起こしから、価格の話が出た箇所を探してください。",
  "marketplace.plugin.circleback.prompt.openItems":
    "私に割り当てられたアクションアイテムで、まだ終わっていないものはどれですか？",
  "marketplace.plugin.clarify.tagline": "産業データとシグナル",
  "marketplace.plugin.clarify.description":
    "Clarify を使うと、エージェントはサインイン中の Clarify の組織にある産業データから、シグナル、時系列、イベントを読み取れます。各ユーザーはブラウザーで自分の Clarify アカウントにサインインします。",
  "marketplace.plugin.clarify.app":
    "産業用のシグナル、時系列、イベントを、ブラウザーでサインインする Clarify の MCP サーバーで提供します。",
  "marketplace.plugin.clarify.prompt.trend": "この拠点の温度シグナルは、過去 24 時間でどう変わりましたか？",
  "marketplace.plugin.clarify.prompt.anomalies": "今週、通常の範囲を外れたシグナルはどれですか？",
  "marketplace.plugin.clarify.prompt.find": "ポンプの圧力を測定しているシグナルを探してください。",
  "marketplace.plugin.clerk.tagline": "認証とユーザー",
  "marketplace.plugin.clerk.description":
    "Clerk を使うと、エージェントは Clerk のアプリケーションを作成して設定し、認証の設定を確認し、ユーザーを管理し、本番インスタンスの DNS レコードを確認できます。各ユーザーはブラウザーで自分の Clerk アカウントにサインインします。",
  "marketplace.plugin.clerk.app":
    "アプリケーション、認証の設定、ユーザーを、ブラウザーでサインインする Clerk の MCP サーバーで提供します。",
  "marketplace.plugin.clerk.prompt.apps":
    "私の Clerk のアプリケーションを、インスタンスとあわせて一覧表示してください。",
  "marketplace.plugin.clerk.prompt.signups": "今週、開発インスタンスに登録したのは誰ですか？",
  "marketplace.plugin.clerk.prompt.dns": "本番インスタンスに、まだ必要な DNS レコードはどれですか？",
  "marketplace.plugin.clickhouse.tagline": "読み取り専用の ClickHouse Cloud クエリ",
  "marketplace.plugin.clickhouse.description":
    "ClickHouse Cloud を使うと、エージェントはサービス、データベース、テーブルを一覧表示し、読み取り専用の SELECT クエリを実行し、バックアップ、ClickPipes、コストを読み取れます。各ユーザーはブラウザーで自分の ClickHouse Cloud アカウントにサインインします。また、サービスごとにリモート MCP サーバーをオンにする必要があります。",
  "marketplace.plugin.clickhouse.app":
    "サービス、スキーマ、読み取り専用のクエリ、コストを、ブラウザーでサインインする ClickHouse Cloud の MCP サーバーで提供します。",
  "marketplace.plugin.clickhouse.prompt.tables":
    "本番サービスの analytics データベースには、どのテーブルがありますか？",
  "marketplace.plugin.clickhouse.prompt.query": "先週は 1 日あたり何件のイベントを保存しましたか？",
  "marketplace.plugin.clickhouse.prompt.cost": "先月、私の ClickHouse Cloud の組織にはいくらかかりましたか？",
  "marketplace.plugin.close.tagline": "営業用 CRM",
  "marketplace.plugin.close.description":
    "Close を使うと、エージェントはリード、連絡先、案件を検索し、活動の履歴を読み取り、メモとタスクを記録できます。各ユーザーはブラウザーで自分の Close アカウントにサインインし、サインイン時にアクセスのスコープを選びます。",
  "marketplace.plugin.close.app":
    "リード、連絡先、案件、活動を、ブラウザーでサインインする Close の MCP サーバーで提供します。",
  "marketplace.plugin.close.prompt.stale": "過去 2 週間、活動がなかった進行中の案件はどれですか？",
  "marketplace.plugin.close.prompt.lead": "Acme のリードの履歴を要約してください。",
  "marketplace.plugin.close.prompt.note": "このリードに、今日の電話のポイントをメモとして記録してください。",
  "marketplace.plugin.cloudinary.tagline": "画像と動画のアセット",
  "marketplace.plugin.cloudinary.description":
    "Cloudinary を使うと、エージェントは画像、動画、ファイルを検索、アップロード、タグ付け、整理し、変換用の URL を作成できます。各ユーザーはブラウザーで自分の Cloudinary アカウントにサインインします。",
  "marketplace.plugin.cloudinary.app":
    "アセットの検索、アップロード、タグ付け、フォルダーを、ブラウザーでサインインする Cloudinary の MCP サーバーで提供します。",
  "marketplace.plugin.cloudinary.prompt.find":
    "私の Cloudinary アカウントで、summer のタグが付いた商品画像を探してください。",
  "marketplace.plugin.cloudinary.prompt.upload": "この画像を marketing フォルダーにアップロードしてください。",
  "marketplace.plugin.cloudinary.prompt.resize": "この画像を幅 800 ピクセルにリサイズした URL を教えてください。",
  "marketplace.plugin.coda.tagline": "ドキュメント、ページ、テーブル",
  "marketplace.plugin.coda.description":
    "Coda を使うと、エージェントはサインイン中のアカウントのワークスペースで、ドキュメント、ページ、テーブルを読み書きできます。各ユーザーはブラウザーで自分の Coda アカウントにサインインします。",
  "marketplace.plugin.coda.app":
    "ドキュメント、ページ、テーブルを、ブラウザーでサインインする Coda の MCP サーバーで提供します。",
  "marketplace.plugin.coda.prompt.summary": "Coda のプロジェクト計画のドキュメントを要約してください。",
  "marketplace.plugin.coda.prompt.table": "ローンチ管理のテーブルで、まだ終わっていない行はどれですか？",
  "marketplace.plugin.coda.prompt.page":
    "今日のミーティングのメモをもとに、このドキュメントに新しいページを下書きしてください。",
  "marketplace.plugin.coingecko.tagline": "暗号資産の市場データ",
  "marketplace.plugin.coingecko.description":
    "CoinGecko を使うと、エージェントは CoinGecko API から、暗号資産の現在と過去の価格、時価総額、取引量、トークンのデータを読み取れます。公開サーバーには、アカウントもキーも不要です。",
  "marketplace.plugin.coingecko.app":
    "暗号資産の価格と市場データを、サインイン不要の CoinGecko MCP サーバーで提供します。",
  "marketplace.plugin.coingecko.prompt.price": "ビットコインとイーサリアムの現在の価格を EUR で教えてください。",
  "marketplace.plugin.coingecko.prompt.topMovers": "上位 100 のコインのうち、過去 24 時間で最も動いたのはどれですか？",
  "marketplace.plugin.coingecko.prompt.history": "過去 30 日間の Solana の日次終値を見せてください。",
  "marketplace.plugin.coinmarketcap.tagline": "暗号資産の市場データとニュース",
  "marketplace.plugin.coinmarketcap.description":
    "CoinMarketCap を使うと、エージェントは CoinMarketCap から、暗号資産の価格、市場データ、テクニカル指標、オンチェーン指標、市場センチメント、暗号資産のニュースを読み取れます。各ユーザーはブラウザーで自分の CoinMarketCap アカウントにサインインするか、API キーで接続します。無料アカウントには毎月のクレジットが含まれます。ツールはデータを読み取るだけで、取引や資金の移動はできません。",
  "marketplace.plugin.coinmarketcap.app":
    "暗号資産の価格、市場データ、指標、ニュースを、ブラウザーでのサインインまたは API キーで使う CoinMarketCap の MCP サーバーで提供します。",
  "marketplace.plugin.coinmarketcap.prompt.price":
    "ビットコインとイーサリアムの現在の価格と、過去 7 日間の変動を教えてください。",
  "marketplace.plugin.coinmarketcap.prompt.market":
    "市場の概況を教えてください。時価総額の合計、ビットコインのドミナンス、Fear and Greed 指数が知りたいです。",
  "marketplace.plugin.coinmarketcap.prompt.rsi":
    "Solana の 14 日 RSI と MACD を見せて、何を示唆しているか教えてください。",
  "marketplace.plugin.convex.tagline": "Convex アプリのセットアップガイド",
  "marketplace.plugin.convex.description":
    "Convex は、新しいアプリを始めたり既存のプロジェクトに Convex を追加したりするための Convex のランブックと、インデックス、ページネーション、スケーリングのガイダンスをエージェントに提供します。これらのガイダンスのツールには、アカウントもキーも不要です。",
  "marketplace.plugin.convex.app":
    "Convex アプリのセットアップとスケーリングのガイダンスを、サインイン不要の Convex MCP サーバーで提供します。",
  "marketplace.plugin.convex.prompt.newApp":
    "サインイン付きの共有 To Do リストの、新しい Convex アプリを始めてください。",
  "marketplace.plugin.convex.prompt.addConvex":
    "この既存の React プロジェクトに、バックエンドとして Convex を追加してください。",
  "marketplace.plugin.convex.prompt.scaling":
    "数百万行に増える messages テーブルには、どうインデックスとページネーションを設定すればいいですか？",
  "marketplace.plugin.craft.tagline": "ノート、ドキュメント、タスク",
  "marketplace.plugin.craft.description":
    "Craft を使うと、エージェントはユーザーが承認した Craft のスペースで、ドキュメントとタスクを読み取り、検索し、更新できます。各ユーザーはブラウザーで自分の Craft アカウントにサインインします。",
  "marketplace.plugin.craft.app":
    "ドキュメント、検索、タスクを、ブラウザーでサインインする Craft の MCP サーバーで提供します。",
  "marketplace.plugin.craft.prompt.search": "第 3 四半期のロードマップについての Craft のノートを探してください。",
  "marketplace.plugin.craft.prompt.summary": "今週のデイリーノートを要約してください。",
  "marketplace.plugin.craft.prompt.tasks": "これらのアクションアイテムを、Craft のタスクとして追加してください。",
  "marketplace.plugin.crustdata.tagline": "企業と人物のデータ",
  "marketplace.plugin.crustdata.description":
    "Crustdata を使うと、エージェントは企業と人物を検索してエンリッチし、求人情報を検索し、SNS の投稿を追跡できます。各ユーザーはブラウザーで自分の Crustdata アカウントにサインインし、リクエストのたびにそのアカウントのクレジットが使われます。",
  "marketplace.plugin.crustdata.app":
    "企業と人物の検索、エンリッチメント、求人、投稿を、ブラウザーでサインインする Crustdata の MCP サーバーで提供します。",
  "marketplace.plugin.crustdata.prompt.companies":
    "ベルリンにある、従業員が 50 人から 200 人のシリーズ A のフィンテック企業を探してください。",
  "marketplace.plugin.crustdata.prompt.profile":
    "この会社のプロフィールを教えてください。従業員数、資金調達、最近の採用が知りたいです。",
  "marketplace.plugin.crustdata.prompt.jobs": "この会社は今、どんなエンジニアの職種を募集していますか？",
  "marketplace.plugin.customerio.tagline": "顧客向けメッセージのデータ",
  "marketplace.plugin.customerio.description":
    "Customer.io を使うと、エージェントはユーザーが選んだワークスペースで、人、セグメント、キャンペーン、ブロードキャスト、メッセージの指標を読み取れます。各ユーザーはブラウザーで自分の Customer.io アカウントにサインインします。先に管理者が、アカウントで MCP をオンにする必要があります。",
  "marketplace.plugin.customerio.app":
    "人、セグメント、キャンペーン、メッセージの指標を、ブラウザーでサインインする Customer.io の MCP サーバーで提供します。",
  "marketplace.plugin.customerio.prompt.campaigns": "稼働中の私の Customer.io のキャンペーンは、先月どうでしたか？",
  "marketplace.plugin.customerio.prompt.segment": "トライアルユーザーのセグメントには、何人いますか？",
  "marketplace.plugin.customerio.prompt.person": "この顧客のプロフィールと最近のメッセージを見せてください。",
  "marketplace.plugin.dart.tagline": "タスクとプロジェクトのドキュメント",
  "marketplace.plugin.dart.description":
    "Dart を使うと、エージェントはサインイン中のアカウントのワークスペースで、タスク、プロジェクト、ドキュメントを読み取り、作成し、更新できます。各ユーザーはブラウザーで自分の Dart アカウントにサインインします。",
  "marketplace.plugin.dart.app":
    "タスク、プロジェクト、ドキュメントを、ブラウザーでサインインする Dart の MCP サーバーで提供します。",
  "marketplace.plugin.dart.prompt.mine": "今週、私に割り当てられている Dart のタスクはどれですか？",
  "marketplace.plugin.dart.prompt.create": "この計画の各ステップについて、Dart のタスクを作成してください。",
  "marketplace.plugin.dart.prompt.doc": "Dart のプロジェクト概要のドキュメントを要約してください。",
  "marketplace.plugin.datadog.tagline": "モニタリング、ログ、トレース",
  "marketplace.plugin.datadog.description":
    "Datadog を使うと、エージェントはサインイン中のアカウントの組織で、ログ、メトリクス、トレース、モニター、ダッシュボード、インシデントを検索できます。各ユーザーはブラウザーで、US1 サイトの自分の Datadog アカウントにサインインします。",
  "marketplace.plugin.datadog.app":
    "ログ、メトリクス、トレース、モニター、インシデントを、ブラウザーでサインインする Datadog の MCP サーバーで提供します。",
  "marketplace.plugin.datadog.prompt.errors": "過去 1 時間で、エラーが最も多かったサービスはどれですか？",
  "marketplace.plugin.datadog.prompt.monitor":
    "チェックアウトのレイテンシーのモニターがアラートを出しているのはなぜですか？",
  "marketplace.plugin.datadog.prompt.incident": "進行中のインシデントと、その状況を要約してください。",
  "marketplace.plugin.datadogEu.tagline": "モニタリング、ログ、トレース",
  "marketplace.plugin.datadogEu.description":
    "Datadog EU を使うと、エージェントはサインイン中のアカウントの組織で、ログ、メトリクス、トレース、モニター、ダッシュボード、インシデントを検索できます。各ユーザーはブラウザーで、EU サイト (datadoghq.eu) の自分の Datadog アカウントにサインインします。",
  "marketplace.plugin.datadogEu.app":
    "ログ、メトリクス、トレース、モニター、インシデントを、ブラウザーでサインインする Datadog の EU MCP サーバーで提供します。",
  "marketplace.plugin.datadogEu.prompt.errors": "過去 1 時間で、エラーが最も多かったサービスはどれですか？",
  "marketplace.plugin.datadogEu.prompt.monitor":
    "チェックアウトのレイテンシーのモニターがアラートを出しているのはなぜですか？",
  "marketplace.plugin.datadogEu.prompt.incident": "進行中のインシデントと、その状況を要約してください。",
  "marketplace.plugin.dataforseo.tagline": "SEO と検索のデータ",
  "marketplace.plugin.dataforseo.description":
    "DataForSEO を使うと、エージェントは検索結果、キーワードのボリューム、被リンク、順位、ページ内のデータを読み取れます。各ユーザーはブラウザーで自分の DataForSEO アカウントにサインインし、リクエストごとにそのアカウントの残高から支払われます。",
  "marketplace.plugin.dataforseo.app":
    "検索結果、キーワード、被リンク、順位を、ブラウザーでサインインする DataForSEO の MCP サーバーで提供します。",
  "marketplace.plugin.dataforseo.prompt.keywords":
    "これらのキーワードの、米国での月間検索ボリュームはどのくらいですか？",
  "marketplace.plugin.dataforseo.prompt.serp": "このクエリで、Google の上位 10 位に入っているのはどのサイトですか？",
  "marketplace.plugin.dataforseo.prompt.backlinks": "このドメインの被リンクのプロファイルを要約してください。",
  "marketplace.plugin.dealroom.tagline": "スタートアップと投資家のデータ",
  "marketplace.plugin.dealroom.description":
    "Dealroom を使うと、エージェントは企業、投資家、資金調達ラウンド、創業者を検索し、投資家と共同投資家を分析できます。各ユーザーはブラウザーで自分の Dealroom アカウントにサインインします。MCP を使うには、Dealroom Premium のシートが必要です。",
  "marketplace.plugin.dealroom.app":
    "企業、投資家、資金調達ラウンド、創業者を、ブラウザーでサインインする Dealroom の MCP サーバーで提供します。",
  "marketplace.plugin.dealroom.prompt.rounds":
    "今四半期にシリーズ A を調達した、ヨーロッパのクライメートテックのスタートアップはどれですか？",
  "marketplace.plugin.dealroom.prompt.investor": "この投資家は、過去 2 年間にどの企業に投資しましたか？",
  "marketplace.plugin.dealroom.prompt.company":
    "このスタートアップのプロフィールを教えてください。資金調達、投資家、従業員数が知りたいです。",
  "marketplace.plugin.deepledger.tagline": "QuickBooks と Xero の帳簿管理",
  "marketplace.plugin.deepledger.description":
    "DeepLedger を使うと、エージェントは QuickBooks Online、Xero、Bill.com の取引、レポート、売掛金、買掛金を読み取って記録し、照合と月次決算を手伝えます。各ユーザーはブラウザーで自分の DeepLedger アカウントにサインインします。",
  "marketplace.plugin.deepledger.app":
    "帳簿管理、レポート、月次決算を、ブラウザーでサインインする DeepLedger の MCP サーバーで提供します。",
  "marketplace.plugin.deepledger.prompt.pnl": "先月の損益レポートを見せてください。",
  "marketplace.plugin.deepledger.prompt.uncategorized": "まだ分類されていない銀行取引はどれですか？",
  "marketplace.plugin.deepledger.prompt.receivables": "30 日以上、支払いが遅れている請求書はどれですか？",
  "marketplace.plugin.deepwiki.tagline": "公開 GitHub リポジトリのドキュメント",
  "marketplace.plugin.deepwiki.description":
    "DeepWiki を使うと、エージェントは公開 GitHub リポジトリの生成されたドキュメントを読み取り、コードについて質問できます。アカウントもキーも不要です。",
  "marketplace.plugin.deepwiki.app":
    "リポジトリのドキュメントとコードへの質問を、サインイン不要の DeepWiki MCP サーバーで提供します。",
  "marketplace.plugin.deepwiki.prompt.architecture": "facebook/react リポジトリのアーキテクチャを説明してください。",
  "marketplace.plugin.deepwiki.prompt.whereDefined":
    "vercel/next.js では、ルーターキャッシュはどこに実装されていますか？",
  "marketplace.plugin.deepwiki.prompt.topics":
    "tokio-rs/tokio リポジトリのドキュメントのトピックを一覧表示してください。",
  "marketplace.plugin.dida365.tagline": "タスクとリスト",
  "marketplace.plugin.dida365.description":
    "DIDA (滴答清单) を使うと、エージェントはタスクとリストを読み取り、追加し、更新できます。各ユーザーはブラウザーで自分の DIDA アカウントにサインインします。",
  "marketplace.plugin.dida365.app": "タスクとリストを、ブラウザーでサインインする DIDA の MCP サーバーで提供します。",
  "marketplace.plugin.dida365.prompt.today": "今日が期限の DIDA のタスクはどれですか？",
  "marketplace.plugin.dida365.prompt.capture": "これらのアクションアイテムを、私の DIDA の受信箱に追加してください。",
  "marketplace.plugin.dida365.prompt.week": "先週、完了した DIDA のタスクはどれですか？",
  "marketplace.plugin.digitalocean.tagline": "クラウドリソースとアプリ",
  "marketplace.plugin.digitalocean.description":
    "DigitalOcean を使うと、エージェントは 1 つのルーターのアドレスを通じて、App Platform、Droplet、データベース、Kubernetes、Spaces、ネットワークのツールを見つけて実行できます。各ユーザーはブラウザーで自分の DigitalOcean アカウントにサインインします。",
  "marketplace.plugin.digitalocean.app":
    "アプリ、Droplet、データベース、その他のクラウドリソースを、ブラウザーでサインインする DigitalOcean の MCP サーバーで提供します。",
  "marketplace.plugin.digitalocean.prompt.droplets":
    "私の Droplet を、リージョンとサイズとあわせて一覧表示してください。",
  "marketplace.plugin.digitalocean.prompt.deploy":
    "私の App Platform のアプリの前回のデプロイが失敗したのはなぜですか？",
  "marketplace.plugin.digitalocean.prompt.databases":
    "私が使っているマネージドデータベースはどれですか？それぞれどのプランですか？",
  "marketplace.plugin.dropbox.tagline": "ファイルとフォルダー",
  "marketplace.plugin.dropbox.description":
    "Dropbox を使うと、エージェントはファイルとフォルダーを一覧表示、検索、読み取り、アップロードし、共有リンクを作成できます。各ユーザーはブラウザーで自分の Dropbox アカウントにサインインします。",
  "marketplace.plugin.dropbox.app":
    "ファイルの検索、読み取り、アップロード、共有を、ブラウザーでサインインする Dropbox の MCP サーバーで提供します。",
  "marketplace.plugin.dropbox.prompt.find": "私の Dropbox から、第 3 四半期のレポートの最新版を探してください。",
  "marketplace.plugin.dropbox.prompt.summary": "Contracts フォルダーにある PDF を要約してください。",
  "marketplace.plugin.dropbox.prompt.save": "この下書きを、私の Dropbox の Drafts フォルダーに保存してください。",
  "marketplace.plugin.eden.tagline": "クリエイターのコンテンツと投稿",
  "marketplace.plugin.eden.description":
    "Eden を使うと、エージェントは SNS の投稿を調べ、複数のプラットフォームにまたがる分析を読み取り、投稿の下書きと予約ができます。投稿はユーザーの承認を待ちます。各ユーザーはブラウザーで自分の Eden アカウントにサインインします。",
  "marketplace.plugin.eden.app":
    "投稿のリサーチ、分析、下書き、予約を、ブラウザーでサインインする Eden の MCP サーバーで提供します。",
  "marketplace.plugin.eden.prompt.trends": "今週、私のジャンルで最も反応が良かった投稿はどれですか？",
  "marketplace.plugin.eden.prompt.analytics": "先月の私の投稿は、プラットフォームごとにどうでしたか？",
  "marketplace.plugin.eden.prompt.draft": "この記事から投稿のアイデアを 3 つ下書きして、Eden に保存してください。",
  "marketplace.plugin.era.tagline": "個人の家計管理",
  "marketplace.plugin.era.description":
    "Era を使うと、エージェントはユーザーが Era に接続した銀行口座の、口座、取引、インサイトを読み取れます。各ユーザーはブラウザーで自分の Era アカウントにサインインします。",
  "marketplace.plugin.era.app":
    "口座、取引、インサイトを、ブラウザーでサインインする Era の MCP サーバーで提供します。",
  "marketplace.plugin.era.prompt.spending": "先月、外食にいくら使いましたか？",
  "marketplace.plugin.era.prompt.subscriptions": "私が支払っている定期購読はどれですか？",
  "marketplace.plugin.era.prompt.balances": "私の口座の残高をまとめてください。",
  "marketplace.plugin.etoro.tagline": "ポートフォリオと市場データ",
  "marketplace.plugin.etoro.description":
    "eToro を使うと、エージェントは eToro Public API を通じて、ユーザーのポートフォリオ、ポジション、市場データを読み取り、API のルートを調べられます。各ユーザーはブラウザーで自分の eToro アカウントにサインインします。サーバーは、注文のようにアカウントを変更する API ルートも呼び出せます。",
  "marketplace.plugin.etoro.app":
    "ポートフォリオ、ポジション、Public API のルートを、ブラウザーでサインインする eToro の MCP サーバーで提供します。",
  "marketplace.plugin.etoro.prompt.portfolio": "私の eToro のポートフォリオと、今日の値動きをまとめてください。",
  "marketplace.plugin.etoro.prompt.copied": "私がコピーしているトレーダーは誰ですか？調子はどうですか？",
  "marketplace.plugin.etoro.prompt.routes": "市場データを返す eToro Public API のルートはどれですか？",
  "marketplace.plugin.evernote.tagline": "ノートとノートブック",
  "marketplace.plugin.evernote.description":
    "Evernote を使うと、エージェントはノートを読み取り、検索し、作成できます。各ユーザーはブラウザーで自分の Evernote アカウントにサインインします。",
  "marketplace.plugin.evernote.app":
    "ノートの検索、読み取り、作成を、ブラウザーでサインインする Evernote の MCP サーバーで提供します。",
  "marketplace.plugin.evernote.prompt.search": "キッチンのリフォームについての Evernote のノートを探してください。",
  "marketplace.plugin.evernote.prompt.summary": "先週保存したノートを要約してください。",
  "marketplace.plugin.evernote.prompt.create": "この議事録で Evernote のノートを作成してください。",
  "marketplace.plugin.exa.tagline": "エージェント用のウェブ検索",
  "marketplace.plugin.exa.description":
    "Exa を使うと、エージェントはウェブを検索し、ページをきれいなテキストとして読み取れます。アカウントもキーも不要です。",
  "marketplace.plugin.exa.app": "ウェブ検索とページの読み取りを、サインイン不要の Exa MCP サーバーで提供します。",
  "marketplace.plugin.exa.prompt.findPapers": "検索拡張生成の評価についての、最近の論文を探してください。",
  "marketplace.plugin.exa.prompt.companyResearch": "Stripe Billing API の公式ドキュメントのページを探してください。",
  "marketplace.plugin.exa.prompt.readPage": "このブログ記事を読んで、要点を一覧表示してください。",
  "marketplace.plugin.excalidraw.tagline": "手描き風の図",
  "marketplace.plugin.excalidraw.description":
    "Excalidraw を使うと、エージェントはチャットに手描き風の図を描き、共有できるリンクとして excalidraw.com にエクスポートできます。アカウントもキーも不要です。",
  "marketplace.plugin.excalidraw.app":
    "図の作成とエクスポートを、サインイン不要の Excalidraw MCP サーバーで提供します。",
  "marketplace.plugin.excalidraw.prompt.architecture":
    "ロードバランサー、API サーバー 2 台、データベースがあるウェブアプリの図を描いてください。",
  "marketplace.plugin.excalidraw.prompt.flow":
    "ランディングページから最初のログインまでの登録の流れを、ざっと描いてください。",
  "marketplace.plugin.excalidraw.prompt.export": "この図を Excalidraw にエクスポートして、リンクを教えてください。",
  "marketplace.plugin.extend.tagline": "仮想カードと支出",
  "marketplace.plugin.extend.description":
    "Extend を使うと、エージェントはサインイン中の Extend アカウントで、仮想カード、カードの取引、領収書を調べられます。各ユーザーはブラウザーで自分の Extend アカウントにサインインします。",
  "marketplace.plugin.extend.app":
    "仮想カード、取引、領収書の照会を、ブラウザーでサインインする Extend の MCP サーバーで提供します。",
  "marketplace.plugin.extend.prompt.cardSpend": "今月、利用額がいちばん多かった仮想カードはどれですか？",
  "marketplace.plugin.extend.prompt.missingReceipts": "先週の取引のうち、領収書がないものを一覧表示してください。",
  "marketplace.plugin.extend.prompt.cardSummary": "有効な私の仮想カードの上限と残りの残高をまとめてください。",
  "marketplace.plugin.fal.tagline": "生成メディアのモデル",
  "marketplace.plugin.fal.description":
    "fal を使うと、エージェントは画像、動画、音声を生成するモデルを見つけ、サインイン中の fal アカウントで実行できます。各ユーザーはブラウザーで自分の fal アカウントにサインインします。",
  "marketplace.plugin.fal.app":
    "モデルの検索と、画像、動画、音声の生成を、ブラウザーでサインインする fal の MCP サーバーで提供します。",
  "marketplace.plugin.fal.prompt.findModel": "商品写真を短い動画にできる fal のモデルはどれですか？",
  "marketplace.plugin.fal.prompt.generateImage":
    "夜明けの灯台の正方形の画像を、フラットなイラスト風で生成してください。",
  "marketplace.plugin.fal.prompt.modelInputs": "fal の FLUX 画像モデルには、どんな入力とオプションがありますか？",
  "marketplace.plugin.fanvue.tagline": "クリエイターアカウントのインサイト",
  "marketplace.plugin.fanvue.description":
    "Fanvue を使うと、エージェントはサインイン中の Fanvue のクリエイターアカウントで、収益、購読者、メッセージ、投稿を読み取れます。各ユーザーはブラウザーで自分の Fanvue アカウントにサインインします。",
  "marketplace.plugin.fanvue.app":
    "収益、購読者、メッセージ、投稿へのアクセスを、ブラウザーでサインインする Fanvue の MCP サーバーで提供します。",
  "marketplace.plugin.fanvue.prompt.earnings": "今月の私の収益は、先月と比べてどうでしたか？",
  "marketplace.plugin.fanvue.prompt.unread": "まだ返信していない購読者からのメッセージはどれですか？",
  "marketplace.plugin.fanvue.prompt.draftPost":
    "新しい週間スケジュールを知らせる投稿のキャプションを下書きしてください。",
  "marketplace.plugin.fastmail.tagline": "メール、カレンダー、連絡先",
  "marketplace.plugin.fastmail.description":
    "Fastmail を使うと、エージェントはサインイン中の Fastmail アカウントで、メールを検索して読み取り、カレンダーを確認し、連絡先を調べられます。各ユーザーはブラウザーでサインインし、送信を含め、どのアクセスを与えるかを選びます。",
  "marketplace.plugin.fastmail.app":
    "メール、カレンダー、連絡先へのアクセスを、ブラウザーでサインインする Fastmail の MCP サーバーで提供します。",
  "marketplace.plugin.fastmail.prompt.inboxSummary": "受信トレイにある、今日の未読メールを要約してください。",
  "marketplace.plugin.fastmail.prompt.calendar": "明日のカレンダーの予定は何ですか？",
  "marketplace.plugin.fastmail.prompt.draftReply": "大家さんからの最新のメールへの返信を下書きしてください。",
  "marketplace.plugin.fathom.tagline": "議事録と文字起こし",
  "marketplace.plugin.fathom.description":
    "Fathom を使うと、エージェントは録画されたミーティングを検索し、サインイン中の Fathom アカウントで、その要約、文字起こし、アクションアイテムを読み取れます。各ユーザーはブラウザーで自分の Fathom アカウントにサインインします。",
  "marketplace.plugin.fathom.app":
    "ミーティングの検索、要約、文字起こし、アクションアイテムを、ブラウザーでサインインする Fathom の MCP サーバーで提供します。",
  "marketplace.plugin.fathom.prompt.lastCall":
    "前回の顧客との通話を要約して、アクションアイテムを一覧表示してください。",
  "marketplace.plugin.fathom.prompt.searchMeetings": "今月のミーティングで、価格の話が出たものを探してください。",
  "marketplace.plugin.fathom.prompt.followUp":
    "昨日のデザインチームとのミーティングについて、フォローアップのメールを下書きしてください。",
  "marketplace.plugin.feishu.tagline": "ドキュメント、メッセージ、グループ",
  "marketplace.plugin.feishu.description":
    "Feishu を使うと、エージェントはサインイン中の Feishu アカウントで、クラウドドキュメントを読み取って編集し、メッセージとグループを読み取れます。各ユーザーはブラウザーで自分の Feishu アカウントにサインインします。",
  "marketplace.plugin.feishu.app":
    "クラウドドキュメント、メッセージ、グループへのアクセスを、ブラウザーでサインインする Feishu の MCP サーバーで提供します。",
  "marketplace.plugin.feishu.prompt.docSummary":
    "第 3 四半期のローンチ計画についての Feishu のドキュメントを要約してください。",
  "marketplace.plugin.feishu.prompt.groupCatchup": "今日、プロジェクトのグループでは何が話し合われましたか？",
  "marketplace.plugin.feishu.prompt.draftDoc":
    "来週のチームミーティングのアジェンダを、Feishu のドキュメントに下書きしてください。",
  "marketplace.plugin.fellow.tagline": "議事録とアクション",
  "marketplace.plugin.fellow.description":
    "Fellow を使うと、エージェントはミーティングを検索し、サインイン中の Fellow ワークスペースで、その要約、文字起こし、アクションアイテムを読み取れます。ワークスペースの管理者が MCP サーバーをオンにする必要があり、各ユーザーはブラウザーでサインインします。",
  "marketplace.plugin.fellow.app":
    "ミーティングの要約、文字起こし、アクションアイテムを、ブラウザーでサインインする Fellow の MCP サーバーで提供します。",
  "marketplace.plugin.fellow.prompt.openActions":
    "今週のミーティングのアクションアイテムで、まだ終わっていないものはどれですか？",
  "marketplace.plugin.fellow.prompt.meetingSummary": "前回のプロダクトレビューのミーティングを要約してください。",
  "marketplace.plugin.fellow.prompt.prep":
    "これまでのミーティングをもとに、次の 1 対 1 で話すポイントを用意してください。",
  "marketplace.plugin.fireflies.tagline": "ミーティングの文字起こしと検索",
  "marketplace.plugin.fireflies.description":
    "Fireflies.ai を使うと、エージェントはサインイン中の Fireflies アカウントで、ミーティングの文字起こしを検索し、要約とアクションアイテムを読み取れます。各ユーザーはブラウザーで自分の Fireflies アカウントにサインインします。",
  "marketplace.plugin.fireflies.app":
    "文字起こしの検索、要約、アクションアイテムを、ブラウザーでサインインする Fireflies.ai の MCP サーバーで提供します。",
  "marketplace.plugin.fireflies.prompt.recentMeetings":
    "今週のミーティングを、それぞれ 1 行の要約を付けて一覧表示してください。",
  "marketplace.plugin.fireflies.prompt.searchTopic": "Acme との通話で、更新日について何が話されたか探してください。",
  "marketplace.plugin.fireflies.prompt.actionItems":
    "昨日のミーティングで私に割り当てられたアクションアイテムを集めてください。",
  "marketplace.plugin.floot.tagline": "ウェブアプリの作成と編集",
  "marketplace.plugin.floot.description":
    "Floot を使うと、エージェントはサインイン中の Floot アカウントで、Floot のアプリを作成、編集、実行、公開できます。各ユーザーはブラウザーで自分の Floot アカウントにサインインします。",
  "marketplace.plugin.floot.app":
    "アプリの作成、編集、実行、公開を、ブラウザーでサインインする Floot の MCP サーバーで提供します。",
  "marketplace.plugin.floot.prompt.newApp": "チームの週間目標を管理する Floot のアプリを作ってください。",
  "marketplace.plugin.floot.prompt.listApps": "私の Floot のアプリを、最終更新日とあわせて一覧表示してください。",
  "marketplace.plugin.floot.prompt.editApp": "習慣トラッカーのアプリに、ダークモードの切り替えを追加してください。",
  "marketplace.plugin.folk.tagline": "リレーションシップ CRM",
  "marketplace.plugin.folk.description":
    "folk を使うと、エージェントはサインイン中の folk ワークスペースで、人、会社、メモ、ディールを検索して更新できます。各ユーザーはブラウザーで自分の folk アカウントにサインインします。",
  "marketplace.plugin.folk.app":
    "人、会社、メモ、ディールへのアクセスを、ブラウザーでサインインする folk の MCP サーバーで提供します。",
  "marketplace.plugin.folk.prompt.findContact":
    "私の folk ワークスペースにいる Acme の人たちと、最後に話した日を教えてください。",
  "marketplace.plugin.folk.prompt.addNote":
    "Jane Doe の folk のプロフィールに、今日の初回面談についてのメモを追加してください。",
  "marketplace.plugin.folk.prompt.staleDeals": "30 日以上、動きがないディールはどれですか？",
  "marketplace.plugin.freee.tagline": "会計、人事、請求書",
  "marketplace.plugin.freee.description":
    "freee を使うと、エージェントはサインイン中の freee アカウントで、会計、請求書、人事・給与、勤怠のデータを読み取って更新できます。各ユーザーはブラウザーで自分の freee アカウントにサインインします。",
  "marketplace.plugin.freee.app":
    "会計、請求書、人事、勤怠へのアクセスを、ブラウザーでサインインする freee の MCP サーバーで提供します。",
  "marketplace.plugin.freee.prompt.monthlyPl": "freee 会計の今月の収入と支出をまとめてください。",
  "marketplace.plugin.freee.prompt.unpaidInvoices": "支払期限を過ぎている請求書を一覧表示してください。",
  "marketplace.plugin.freee.prompt.draftInvoice":
    "Example Co. 宛てに、コンサルティング 10 時間分の請求書を下書きしてください。",
  "marketplace.plugin.futu.tagline": "市場データとポートフォリオ",
  "marketplace.plugin.futu.description":
    "Futu を使うと、エージェントはサインイン中の Futu アカウントで、株価、市場データ、ポートフォリオのポジションを読み取れます。各ユーザーはブラウザーで自分の Futu アカウントにサインインします。",
  "marketplace.plugin.futu.app":
    "株価、市場データ、ポートフォリオへのアクセスを、ブラウザーでサインインする Futu の MCP サーバーで提供します。",
  "marketplace.plugin.futu.prompt.quote": "Tencent (00700) の最新の株価と、その日の値幅を教えてください。",
  "marketplace.plugin.futu.prompt.positions": "私の現在のポジションと、その損益をまとめてください。",
  "marketplace.plugin.futu.prompt.watchlist": "ウォッチリストにある銘柄の、過去 30 日間の値動きを比較してください。",
  "marketplace.plugin.gitbook.tagline": "ドキュメントスペース",
  "marketplace.plugin.gitbook.description":
    "GitBook を使うと、エージェントはサインイン中の GitBook の組織にあるドキュメントスペースで、ページを検索して読み取れます。各ユーザーはブラウザーで自分の GitBook アカウントにサインインします。",
  "marketplace.plugin.gitbook.app":
    "ドキュメントの検索とページへのアクセスを、ブラウザーでサインインする GitBook の MCP サーバーで提供します。",
  "marketplace.plugin.gitbook.prompt.searchDocs":
    "GitBook のドキュメントから、API キーのローテーション方法を探してください。",
  "marketplace.plugin.gitbook.prompt.outdated":
    "API リファレンスのスペースで、古い v1 のエンドポイントに触れているページはどれですか？",
  "marketplace.plugin.gitbook.prompt.draftPage":
    "既存のインストール手順のドキュメントから、はじめにのページを下書きしてください。",
  "marketplace.plugin.godaddy.tagline": "ドメイン名の検索",
  "marketplace.plugin.godaddy.description":
    "GoDaddy を使うと、エージェントはドメイン名が取得できるかを確認し、キーワードや事業の説明から名前を提案できます。読み取るのは公開されているドメインのデータだけで、ドメインの購入や DNS の変更はできません。アカウントもキーも不要です。",
  "marketplace.plugin.godaddy.app":
    "ドメインの空き状況の確認と名前の提案を、サインイン不要の GoDaddy MCP サーバーで提供します。",
  "marketplace.plugin.godaddy.prompt.availability":
    "northwind-bakery.com は取得できますか？.co や .shop のドメイン名も確認してください。",
  "marketplace.plugin.godaddy.prompt.suggest":
    "出張トリミングの犬の事業向けに、短いドメイン名を 10 個提案してください。",
  "marketplace.plugin.godaddy.prompt.compare":
    "brightdesk、deskly、workbay、tasknest、plannr の 5 つのうち、まだ取得できるのはどれですか？",
  "marketplace.plugin.gojiberry.tagline": "B2B リードのシグナル",
  "marketplace.plugin.gojiberry.description":
    "Gojiberry を使うと、エージェントはサインイン中の Gojiberry アカウントで、B2B のリードのシグナル、エンリッチされたリードのデータ、キャンペーンの結果を読み取れます。各ユーザーはブラウザーで自分の Gojiberry アカウントにサインインします。",
  "marketplace.plugin.gojiberry.app":
    "リードのシグナル、エンリッチメント、キャンペーンへのアクセスを、ブラウザーでサインインする Gojiberry の MCP サーバーで提供します。",
  "marketplace.plugin.gojiberry.prompt.newLeads": "今週、購入のシグナルが出たリードはどれですか？",
  "marketplace.plugin.gojiberry.prompt.leadProfile":
    "Acme のリードについて、Gojiberry が把握していることをまとめてください。",
  "marketplace.plugin.gojiberry.prompt.campaignResults": "稼働中の私のキャンペーンは、返信の面でどうですか？",
  "marketplace.plugin.grafana.tagline": "ダッシュボード、メトリクス、ログ",
  "marketplace.plugin.grafana.description":
    "Grafana Cloud を使うと、エージェントはサインイン中の Grafana Cloud のスタックで、ダッシュボードを検索し、メトリクスとログを照会し、アラートとインシデントを読み取れます。ユーザーには Cloud MCP User のロールが必要で、ブラウザーでサインインします。",
  "marketplace.plugin.grafana.app":
    "ダッシュボード、メトリクス、ログ、アラートへのアクセスを、ブラウザーでサインインする Grafana Labs の MCP サーバーで提供します。",
  "marketplace.plugin.grafana.prompt.firingAlerts": "今、発生しているアラートはどれですか？いつからですか？",
  "marketplace.plugin.grafana.prompt.errorLogs": "過去 1 時間の checkout サービスのエラーログを見せてください。",
  "marketplace.plugin.grafana.prompt.findDashboard":
    "API のレイテンシーのダッシュボードを探して、過去 24 時間をまとめてください。",
  "marketplace.plugin.granola.tagline": "議事録の検索",
  "marketplace.plugin.granola.description":
    "Granola を使うと、エージェントはサインイン中の Granola アカウントで、議事録と文字起こしを検索して読み取れます。各ユーザーはブラウザーで自分の Granola アカウントにサインインします。",
  "marketplace.plugin.granola.app":
    "議事録と文字起こしの検索を、ブラウザーでサインインする Granola の MCP サーバーで提供します。",
  "marketplace.plugin.granola.prompt.weekRecap": "今週のミーティングと、そこで決めたことを振り返ってください。",
  "marketplace.plugin.granola.prompt.findNote": "採用計画について話した通話の、私のメモを探してください。",
  "marketplace.plugin.granola.prompt.followUp":
    "前回のミーティングのメモから、フォローアップのメールを下書きしてください。",
  "marketplace.plugin.greenhouse.tagline": "採用と候補者",
  "marketplace.plugin.greenhouse.description":
    "Greenhouse を使うと、エージェントはサインイン中の Greenhouse アカウントで、求人、候補者、応募、面接のフィードバックを読み取れます。各ユーザーはブラウザーで自分の Greenhouse アカウントにサインインします。",
  "marketplace.plugin.greenhouse.app":
    "求人、候補者、応募、フィードバックへのアクセスを、ブラウザーでサインインする Greenhouse の MCP サーバーで提供します。",
  "marketplace.plugin.greenhouse.prompt.openJobs":
    "募集中の求人を、それぞれの選考中の候補者数とあわせて一覧表示してください。",
  "marketplace.plugin.greenhouse.prompt.candidateSummary":
    "最新のバックエンドエンジニアの候補者について、面接のフィードバックをまとめてください。",
  "marketplace.plugin.greenhouse.prompt.stuck": "2 週間以上、同じ選考段階にとどまっている応募はどれですか？",
  "marketplace.plugin.guru.tagline": "社内ナレッジの検索",
  "marketplace.plugin.guru.description":
    "Guru を使うと、エージェントはサインイン中の Guru ワークスペースで、確認済みの社内ナレッジを検索し、それをもとに質問に答え、新しいカードを下書きできます。各ユーザーはブラウザーで自分の Guru アカウントにサインインします。",
  "marketplace.plugin.guru.app":
    "ナレッジの検索、回答、カードの下書きを、ブラウザーでサインインする Guru の MCP サーバーで提供します。",
  "marketplace.plugin.guru.prompt.policy": "Guru によると、出張費の規定はどうなっていますか？",
  "marketplace.plugin.guru.prompt.onboarding": "新しいサポート担当が最初に読むべき Guru のカードを探してください。",
  "marketplace.plugin.guru.prompt.draftCard":
    "顧客のパスワードをリセットする方法を説明する Guru のカードを下書きしてください。",
  "marketplace.plugin.harmonic.tagline": "企業と投資家のデータ",
  "marketplace.plugin.harmonic.description":
    "Harmonic を使うと、エージェントはサインイン中の Harmonic アカウントで、企業、人物、投資家を検索し、資金調達と従業員数のデータを読み取れます。各ユーザーはブラウザーで自分の Harmonic アカウントにサインインします。",
  "marketplace.plugin.harmonic.app":
    "企業、人物、投資家の検索を、ブラウザーでサインインする Harmonic の MCP サーバーで提供します。",
  "marketplace.plugin.harmonic.prompt.findStartups":
    "過去 6 か月に資金を調達した、ヨーロッパのシード段階のクライメートテックのスタートアップを探してください。",
  "marketplace.plugin.harmonic.prompt.companyProfile":
    "Acme Robotics の資金調達の履歴と、従業員数の伸びをまとめてください。",
  "marketplace.plugin.harmonic.prompt.founders": "Acme Robotics の創業者は誰ですか？以前はどこで働いていましたか？",
  "marketplace.plugin.helium10.tagline": "Amazon セラーのリサーチ",
  "marketplace.plugin.helium10.description":
    "Helium 10 を使うと、エージェントはサインイン中の Helium 10 アカウントで、Amazon の商品とキーワードを調べ、セラーのデータを読み取れます。各ユーザーはブラウザーで自分の Helium 10 アカウントにサインインします。",
  "marketplace.plugin.helium10.app":
    "商品、キーワード、セラーのデータへのアクセスを、ブラウザーでサインインする Helium 10 の MCP サーバーで提供します。",
  "marketplace.plugin.helium10.prompt.keywords":
    "Amazon US で、ステンレスの水筒について検索ボリュームの多いキーワードを探してください。",
  "marketplace.plugin.helium10.prompt.productResearch":
    "ヨガマットの上位 10 件の出品を、売上とレビューで比較してください。",
  "marketplace.plugin.helium10.prompt.listingDraft":
    "私の竹のまな板用に、商品タイトルと 5 つの箇条書きを下書きしてください。",
  "marketplace.plugin.helpscout.tagline": "サポートの会話とレポート",
  "marketplace.plugin.helpscout.description":
    "Help Scout を使うと、エージェントはサインイン中の Help Scout アカウントで、サポートの会話を検索し、レポートを取得し、Docs の記事を検索できます。アクセスは読み取り専用で、各ユーザーはブラウザーでサインインします。",
  "marketplace.plugin.helpscout.app":
    "会話の検索、レポート、Docs の検索を、ブラウザーでサインインする Help Scout の MCP サーバーで提供します。",
  "marketplace.plugin.helpscout.prompt.topIssues": "今週、お客様から最も多かった問題は何ですか？",
  "marketplace.plugin.helpscout.prompt.report": "先月の応答時間のレポートを取得してください。",
  "marketplace.plugin.helpscout.prompt.findConversation":
    "お客様が年間プランの返金について尋ねた会話を探してください。",
  "marketplace.plugin.hevy.tagline": "ワークアウトの記録",
  "marketplace.plugin.hevy.description":
    "Hevy を使うと、エージェントはあなたのワークアウト、ルーティン、種目の履歴、体の計測値を読み取れます。ワークアウト、ルーティン、計測値の記録や変更、カスタム種目やルーティンのフォルダーの追加もできます。コミュニティ製の MCP サーバーが、OpenBot を実行しているコンピューターで、あなたの Hevy アカウントの API キーを使って動きます。API キーには Hevy Pro が必要です。エージェントは Hevy のデータを削除できません。",
  "marketplace.plugin.hevy.app":
    "ワークアウト、ルーティン、種目の履歴、体の計測値を、あなたの Hevy API キーを使うローカルの MCP サーバーで提供します。",
  "marketplace.plugin.hevy.prompt.week": "先週のワークアウトをまとめてください。",
  "marketplace.plugin.hevy.prompt.progress": "過去 3 か月で、私のベンチプレスはどう変わりましたか？",
  "marketplace.plugin.hevy.prompt.routine": "Hevy に、プッシュ、プル、レッグの 3 日間のルーティンを作ってください。",
  "marketplace.plugin.hex.tagline": "データプロジェクトと分析",
  "marketplace.plugin.hex.description":
    "Hex を使うと、エージェントはサインイン中の Hex ワークスペースで、プロジェクトを検索し、その結果を読み取り、データについて質問できます。Team または Enterprise のプランが必要で、各ユーザーはブラウザーでサインインします。",
  "marketplace.plugin.hex.app":
    "プロジェクトの検索、結果、データへの質問を、ブラウザーでサインインする Hex の MCP サーバーで提供します。",
  "marketplace.plugin.hex.prompt.findProject":
    "週間アクティブユーザーを追跡している Hex のプロジェクトを探してください。",
  "marketplace.plugin.hex.prompt.question": "前四半期の地域別の売上は、どう変わりましたか？",
  "marketplace.plugin.hex.prompt.explain":
    "解約分析のプロジェクトが何を計算していて、どのテーブルを使っているか説明してください。",
  "marketplace.plugin.heyreach.tagline": "LinkedIn のアウトリーチキャンペーン",
  "marketplace.plugin.heyreach.description":
    "HeyReach を使うと、エージェントはサインイン中の HeyReach ワークスペースで、LinkedIn のアウトリーチキャンペーン、リードのリスト、会話を読み取れます。各ユーザーはブラウザーで自分の HeyReach アカウントにサインインします。",
  "marketplace.plugin.heyreach.app":
    "キャンペーン、リードのリスト、会話へのアクセスを、ブラウザーでサインインする HeyReach の MCP サーバーで提供します。",
  "marketplace.plugin.heyreach.prompt.campaignStats": "稼働中の私のキャンペーンは、承認率と返信率でどうですか？",
  "marketplace.plugin.heyreach.prompt.replies": "今週返信してきたリードと、その内容を一覧表示してください。",
  "marketplace.plugin.heyreach.prompt.draftMessage":
    "承認したのに返信がないリードへの、LinkedIn の短いフォローアップを下書きしてください。",
  "marketplace.plugin.highlevel.tagline": "CRM とマーケティングのワークスペース",
  "marketplace.plugin.highlevel.description":
    "HighLevel を使うと、エージェントは 1 つの HighLevel サブアカウントで、連絡先、会話、案件、カレンダーを読み取って更新できます。各ユーザーは、自分のサブアカウントの Private Integration トークンとロケーション ID で接続します。",
  "marketplace.plugin.highlevel.app":
    "連絡先、会話、案件、カレンダーへのアクセスを、Private Integration トークンを使う HighLevel の MCP サーバーで提供します。",
  "marketplace.plugin.highlevel.prompt.newLeads": "今週追加された連絡先を一覧表示してください。",
  "marketplace.plugin.highlevel.prompt.pipeline": "営業パイプラインの案件を、ステージごとにまとめてください。",
  "marketplace.plugin.highlevel.prompt.appointments": "明日、私のカレンダーに入っている予約は何ですか？",
  "marketplace.plugin.hospitable.tagline": "民泊の運営",
  "marketplace.plugin.hospitable.description":
    "Hospitable を使うと、エージェントはサインイン中のホストアカウントで、物件、予約、カレンダー、取引を読み取り、ゲストのメッセージへの返信を下書きできます。各ユーザーはブラウザーで自分の Hospitable アカウントにサインインします。",
  "marketplace.plugin.hospitable.app":
    "物件、予約、カレンダー、ゲストのメッセージを、ブラウザーでサインインする Hospitable の MCP サーバーで提供します。",
  "marketplace.plugin.hospitable.prompt.checkIns": "今週チェックインするゲストは誰ですか？どの物件ですか？",
  "marketplace.plugin.hospitable.prompt.guestInbox": "まだ返信が必要なゲストのメッセージをまとめてください。",
  "marketplace.plugin.hospitable.prompt.draftReply": "駐車場についての最新のゲストの質問に、返信を下書きしてください。",
  "marketplace.plugin.hostinger.tagline": "ホスティング、ドメイン、DNS",
  "marketplace.plugin.hostinger.description":
    "Hostinger を使うと、エージェントはサインイン中の Hostinger アカウントで、ウェブサイト、ドメイン、DNS レコード、VPS インスタンスを読み取って管理できます。各ユーザーはブラウザーで自分の Hostinger アカウントにサインインします。",
  "marketplace.plugin.hostinger.app":
    "ホスティング、ドメイン、DNS、VPS の管理を、ブラウザーでサインインする Hostinger の MCP サーバーで提供します。",
  "marketplace.plugin.hostinger.prompt.domains":
    "私のドメインを一覧表示して、今後 60 日以内に期限が切れるものを教えてください。",
  "marketplace.plugin.hostinger.prompt.dns": "メインのドメインの DNS レコードを見せてください。",
  "marketplace.plugin.hostinger.prompt.vps": "私の VPS インスタンスそれぞれの状態とプランを教えてください。",
  "marketplace.plugin.hubspot.tagline": "CRM のレコード、ディール、メモ",
  "marketplace.plugin.hubspot.description":
    "HubSpot を使うと、エージェントは連絡先、会社、ディール、チケットを検索して読み取り、レコード、関連付け、メモ、タスクを作成または更新できます。HubSpot 公式のローカルサーバーが、あなたの HubSpot アカウントのサービスキーを使って動きます。キーのスコープが、エージェントが読み取れるものと変更できるものを決めます。サーバーに削除のツールはありません。",
  "marketplace.plugin.hubspot.app":
    "CRM の検索、レコードと関連付けの更新、メモ、タスクを、サービスキーを使う HubSpot のローカル MCP サーバーで提供します。",
  "marketplace.plugin.hubspot.prompt.deals": "進行中のディールを、ステージと金額でまとめてください。",
  "marketplace.plugin.hubspot.prompt.contact": "この会社の連絡先について、何がわかっていますか？",
  "marketplace.plugin.hubspot.prompt.note": "HubSpot のこの連絡先に、今日の電話についてのメモを追加してください。",
  "marketplace.plugin.ibkr.tagline": "証券口座のデータ",
  "marketplace.plugin.ibkr.description":
    "IBKR を使うと、エージェントはサインイン中の Interactive Brokers アカウントの、ポジション、残高、注文、市場データを読み取れます。各ユーザーはブラウザーで自分の Interactive Brokers アカウントにサインインします。",
  "marketplace.plugin.ibkr.app":
    "ポジション、残高、注文、市場データを、ブラウザーでサインインする Interactive Brokers の MCP サーバーで提供します。",
  "marketplace.plugin.ibkr.prompt.positions": "私の現在のポジションと、その含み損益をまとめてください。",
  "marketplace.plugin.ibkr.prompt.balances": "私の現金残高と買付余力はいくらですか？",
  "marketplace.plugin.ibkr.prompt.quote": "AAPL の最新の株価と、その日の値幅を見せてください。",
  "marketplace.plugin.ifttt.tagline": "アプリとデバイスをつなぐ",
  "marketplace.plugin.ifttt.description":
    "IFTTT を使うと、エージェントはサインイン中の IFTTT アカウントに接続されたサービスやデバイスで、Slack のメッセージやスマート照明などのアクションを実行し、アプレットを作成できます。各ユーザーはブラウザーで自分の IFTTT アカウントにサインインします。",
  "marketplace.plugin.ifttt.app":
    "接続したサービスでのアクションとアプレットの作成を、ブラウザーでサインインする IFTTT の MCP サーバーで提供します。",
  "marketplace.plugin.ifttt.prompt.services": "IFTTT を通じて、私が接続しているどのサービスを使えますか？",
  "marketplace.plugin.ifttt.prompt.ideas":
    "新しいメールの添付ファイルをクラウドストレージに保存するアプレットを提案してください。",
  "marketplace.plugin.ifttt.prompt.draftApplet": "日没に玄関の照明をつけるアプレットを設定してください。",
  "marketplace.plugin.incidentio.tagline": "インシデントとオンコール",
  "marketplace.plugin.incidentio.description":
    "incident.io を使うと、エージェントはサインイン中の組織で、インシデント、アラート、オンコールのスケジュール、カタログのエントリーを読み取り、インシデントを更新できます。管理者が Settings で MCP サーバーをオンにする必要があり、各ユーザーはブラウザーでサインインします。",
  "marketplace.plugin.incidentio.app":
    "インシデント、アラート、オンコールのスケジュール、カタログを、ブラウザーでサインインする incident.io の MCP サーバーで提供します。",
  "marketplace.plugin.incidentio.prompt.openIncidents":
    "進行中のインシデントを、重大度とあわせて一覧表示してください。",
  "marketplace.plugin.incidentio.prompt.onCall": "今、プラットフォームチームのオンコール担当は誰ですか？",
  "marketplace.plugin.incidentio.prompt.incidentSummary":
    "振り返りのために、昨日のデータベースのインシデントの要約を下書きしてください。",
  "marketplace.plugin.instantly.tagline": "コールドメールのキャンペーン",
  "marketplace.plugin.instantly.description":
    "Instantly を使うと、エージェントはサインイン中のワークスペースで、キャンペーン、リード、分析を読み取り、キャンペーンとリードのリストを下書きできます。各ユーザーはブラウザーで自分の Instantly アカウントにサインインします。",
  "marketplace.plugin.instantly.app":
    "キャンペーン、リード、分析を、ブラウザーでサインインする Instantly の MCP サーバーで提供します。",
  "marketplace.plugin.instantly.prompt.campaignStats": "稼働中の私のキャンペーンの、開封率と返信率を比較してください。",
  "marketplace.plugin.instantly.prompt.leads": "今週返信したリードは誰ですか？どのキャンペーンへの返信ですか？",
  "marketplace.plugin.instantly.prompt.draftSequence":
    "新しい SaaS のリードのリスト向けに、3 ステップのフォローアップのシーケンスを下書きしてください。開始はしないでください。",
  "marketplace.plugin.intercom.tagline": "カスタマーサポートの会話",
  "marketplace.plugin.intercom.description":
    "Intercom を使うと、エージェントはサインイン中のワークスペースで、会話、チケット、連絡先を検索して読み取れます。各ユーザーはブラウザーで自分の Intercom アカウントにサインインします。このアドレスは、米国でホストされているワークスペース用です。",
  "marketplace.plugin.intercom.app":
    "会話、チケット、連絡先の検索を、ブラウザーでサインインする Intercom の MCP サーバーで提供します。",
  "marketplace.plugin.intercom.prompt.openConversations": "過去 24 時間の進行中の会話を要約してください。",
  "marketplace.plugin.intercom.prompt.customer":
    "このお客様のメールアドレスについて、最近の会話とチケットを見せてください。",
  "marketplace.plugin.intercom.prompt.themes": "今週のサポートの会話で、最も多い話題は何ですか？",
  "marketplace.plugin.invideo.tagline": "AI による動画の生成",
  "marketplace.plugin.invideo.description":
    "invideo を使うと、エージェントはサインイン中の invideo アカウントで、台本やプロンプトから動画を生成できます。各ユーザーはブラウザーで自分の invideo アカウントにサインインします。",
  "marketplace.plugin.invideo.app":
    "台本とプロンプトからの動画の生成を、ブラウザーでサインインする invideo の MCP サーバーで提供します。",
  "marketplace.plugin.invideo.prompt.explainer":
    "私たちのアプリがファイルを同期する仕組みを説明する、60 秒の解説動画を作ってください。",
  "marketplace.plugin.invideo.prompt.script": "このブログ記事を、ナレーション付きの短い動画にしてください。",
  "marketplace.plugin.invideo.prompt.social": "春のセールを知らせる、30 秒の縦型動画を作ってください。",
  "marketplace.plugin.jobtread.tagline": "建設の現場管理",
  "marketplace.plugin.jobtread.description":
    "JobTread を使うと、エージェントはサインイン中の JobTread の組織で、ジョブ、予算、日報、タスク、ドキュメントを読み取って更新できます。各ユーザーはブラウザーで自分の JobTread アカウントにサインインします。",
  "marketplace.plugin.jobtread.app":
    "ジョブ、予算、日報、タスクを、ブラウザーでサインインする JobTread の MCP サーバーで提供します。",
  "marketplace.plugin.jobtread.prompt.activeJobs": "進行中のジョブを、現在の状態とあわせて一覧表示してください。",
  "marketplace.plugin.jobtread.prompt.budget":
    "Smith 邸のキッチンのリフォームについて、予算と実際の費用を比較してください。",
  "marketplace.plugin.jobtread.prompt.dailyLog":
    "これらのメモから、Main Street のジョブの今日の日報を下書きしてください。",
  "marketplace.plugin.kajabi.tagline": "コースとクリエイターのビジネス",
  "marketplace.plugin.kajabi.description":
    "Kajabi を使うと、エージェントはサインイン中の Kajabi のサイトで、商品、コース、連絡先、オファーを読み取って管理できます。支払いの処理やメールの一斉配信はできません。",
  "marketplace.plugin.kajabi.app":
    "商品、コース、連絡先、オファーを、ブラウザーでサインインする Kajabi の MCP サーバーで提供します。",
  "marketplace.plugin.kajabi.prompt.products":
    "私の商品とコースを、それぞれのメンバー数とあわせて一覧表示してください。",
  "marketplace.plugin.kajabi.prompt.contacts": "過去 30 日間に参加した連絡先は誰ですか？",
  "marketplace.plugin.kajabi.prompt.courseOutline":
    "価格についての新しいコースのモジュールの、アウトラインを下書きしてください。",
  "marketplace.plugin.kensho.tagline": "S&P Global の財務データ",
  "marketplace.plugin.kensho.description":
    "Kensho を使うと、エージェントは Kensho の LLM 向け API を通じて、S&P Global の企業の財務情報、決算説明会の文字起こし、市場データを読み取れます。S&P Global または Kensho の契約が必要で、各ユーザーはブラウザーでサインインします。",
  "marketplace.plugin.kensho.app":
    "企業の財務情報、文字起こし、市場データを、ブラウザーでサインインする Kensho の MCP サーバーで提供します。",
  "marketplace.plugin.kensho.prompt.financials": "Microsoft の過去 5 年間の売上と営業利益率を見せてください。",
  "marketplace.plugin.kensho.prompt.transcript": "Nvidia の最新の決算説明会を要約してください。",
  "marketplace.plugin.kensho.prompt.compare": "米国の航空会社の大手 3 社の純有利子負債を比較してください。",
  "marketplace.plugin.kit.tagline": "クリエイター向けのメールニュースレター",
  "marketplace.plugin.kit.description":
    "Kit を使うと、エージェントはサインイン中の Kit アカウントで、購読者、タグ、セグメント、シーケンス、ブロードキャストを読み取り、購読者を管理し、ブロードキャストを下書きできます。ブロードキャストを送信することはなく、有料の Kit プランが必要です。",
  "marketplace.plugin.kit.app":
    "購読者、タグ、シーケンス、ブロードキャストの下書きを、ブラウザーでサインインする Kit の MCP サーバーで提供します。",
  "marketplace.plugin.kit.prompt.growth": "今月、購読者は何人増えましたか？どのフォームからですか？",
  "marketplace.plugin.kit.prompt.broadcastStats":
    "直近 5 件のブロードキャストの、開封率とクリック率を比較してください。",
  "marketplace.plugin.kit.prompt.draftBroadcast":
    "私の新しいワークショップを知らせるブロードキャストを下書きしてください。",
  "marketplace.plugin.klaviyo.tagline": "メールと SMS のマーケティング",
  "marketplace.plugin.klaviyo.description":
    "Klaviyo を使うと、エージェントはサインイン中の Klaviyo アカウントで、キャンペーン、フロー、リスト、セグメント、プロフィール、パフォーマンスレポートを読み取り、キャンペーンを下書きできます。各ユーザーは、Owner、Admin、Manager のいずれかのロールで、ブラウザーでサインインします。",
  "marketplace.plugin.klaviyo.app":
    "キャンペーン、フロー、セグメント、レポートを、ブラウザーでサインインする Klaviyo の MCP サーバーで提供します。",
  "marketplace.plugin.klaviyo.prompt.campaignReport": "先月、売上が最も高かったメールキャンペーンはどれですか？",
  "marketplace.plugin.klaviyo.prompt.flows": "ウェルカムとカゴ落ちのフローのパフォーマンスをまとめてください。",
  "marketplace.plugin.klaviyo.prompt.draftCampaign":
    "夏の新作コレクションのメールキャンペーンを下書きしてください。予約はしないでください。",
  "marketplace.plugin.knowify.tagline": "施工業者のジョブ管理",
  "marketplace.plugin.knowify.description":
    "Knowify を使うと、エージェントはサインイン中の Knowify アカウントで、ジョブ、顧客、見積もり、請求書、勤務時間の記録を読み取れます。各ユーザーはブラウザーで自分の Knowify アカウントにサインインします。",
  "marketplace.plugin.knowify.app":
    "ジョブ、顧客、見積もり、請求書を、ブラウザーでサインインする Knowify の MCP サーバーで提供します。",
  "marketplace.plugin.knowify.prompt.activeJobs":
    "進行中のジョブを、それぞれの予算をどれだけ使ったかとあわせて一覧表示してください。",
  "marketplace.plugin.knowify.prompt.unpaid": "支払期限を過ぎている請求書はどれですか？どの顧客ですか？",
  "marketplace.plugin.knowify.prompt.estimate": "これらのメモから、浴室のリフォームの見積もりを下書きしてください。",
  "marketplace.plugin.krisp.tagline": "議事録と文字起こし",
  "marketplace.plugin.krisp.description":
    "Krisp を使うと、エージェントはサインイン中の Krisp アカウントで、ミーティングの文字起こし、要約、アクションアイテム、今後のミーティングを検索して読み取れます。各ユーザーはブラウザーで自分の Krisp アカウントにサインインします。",
  "marketplace.plugin.krisp.app":
    "ミーティングの文字起こし、要約、アクションアイテムを、ブラウザーでサインインする Krisp の MCP サーバーで提供します。",
  "marketplace.plugin.krisp.prompt.actionItems": "今週のミーティングのアクションアイテムを一覧表示してください。",
  "marketplace.plugin.krisp.prompt.meetingSummary": "昨日のデザインチームとの通話を要約してください。",
  "marketplace.plugin.krisp.prompt.upcoming":
    "明日はどんなミーティングがありますか？それぞれのグループと前回何を話したかも教えてください。",
  "marketplace.plugin.lark.tagline": "ドキュメントとチームのメッセージ",
  "marketplace.plugin.lark.description":
    "Lark を使うと、エージェントはサインイン中の Lark ワークスペースで、ドキュメントを検索し、読み取り、作成し、コメントを付け、グループチャットとメッセージを読み取り、ユーザーを探せます。各ユーザーはブラウザーで自分の Lark アカウントにサインインします。",
  "marketplace.plugin.lark.app":
    "ドキュメント、グループチャット、ユーザーの検索を、ブラウザーでサインインする Lark の MCP サーバーで提供します。",
  "marketplace.plugin.lark.prompt.findDoc": "最新のプロダクトロードマップのドキュメントを探して、要約してください。",
  "marketplace.plugin.lark.prompt.chatSummary": "プロジェクトのグループチャットの今日のメッセージを要約してください。",
  "marketplace.plugin.lark.prompt.draftDoc": "この箇条書きから、議事録のドキュメントを作成してください。",
  "marketplace.plugin.launchdarkly.tagline": "フィーチャーフラグと実験",
  "marketplace.plugin.launchdarkly.description":
    "LaunchDarkly を使うと、エージェントはサインイン中の LaunchDarkly アカウントで、フィーチャーフラグ、セグメント、AI コンフィグを読み取り、作成し、更新できます。各ユーザーはブラウザーでサインインします。EU と Federal のインスタンスには対応していません。",
  "marketplace.plugin.launchdarkly.app":
    "フィーチャーフラグ、セグメント、AI コンフィグを、ブラウザーでサインインする LaunchDarkly の MCP サーバーで提供します。",
  "marketplace.plugin.launchdarkly.prompt.staleFlags":
    "90 日間変更がなく、安全に整理できるフィーチャーフラグはどれですか？",
  "marketplace.plugin.launchdarkly.prompt.flagStatus":
    "本番環境の new-checkout フラグのターゲティングルールを見せてください。",
  "marketplace.plugin.launchdarkly.prompt.newFlag":
    "ダークモードの段階的な公開用に、すべての環境でオフにした boolean のフラグを作成してください。",
  "marketplace.plugin.lemlist.tagline": "営業のアウトリーチキャンペーン",
  "marketplace.plugin.lemlist.description":
    "lemlist を使うと、エージェントはサインイン中のチームで、キャンペーン、リード、キャンペーンの統計を読み取り、シーケンスとリードのリストを下書きできます。各ユーザーはブラウザーで自分の lemlist アカウントにサインインします。",
  "marketplace.plugin.lemlist.app":
    "キャンペーン、リード、統計を、ブラウザーでサインインする lemlist の MCP サーバーで提供します。",
  "marketplace.plugin.lemlist.prompt.campaignStats": "稼働中の私のキャンペーンの返信率を比較してください。",
  "marketplace.plugin.lemlist.prompt.interested": "今週、興味ありとされたリードはどれですか？",
  "marketplace.plugin.lemlist.prompt.draftSequence":
    "代理店の創業者向けに、4 ステップのシーケンスを下書きしてください。開始はしないでください。",
  "marketplace.plugin.littlebird.tagline": "個人の仕事の記憶",
  "marketplace.plugin.littlebird.description":
    "Littlebird を使うと、エージェントはサインイン中のユーザーの Littlebird にある、ミーティング、決定事項、過去の仕事の記憶を検索できます。Littlebird の Power プラン以上が必要で、各ユーザーはブラウザーでサインインします。",
  "marketplace.plugin.littlebird.app":
    "ミーティング、決定事項、過去の仕事の検索を、ブラウザーでサインインする Littlebird の MCP サーバーで提供します。",
  "marketplace.plugin.littlebird.prompt.decisions": "先週、価格の変更について何を決めましたか？",
  "marketplace.plugin.littlebird.prompt.recap": "昨日、私が取り組んだことをまとめてください。",
  "marketplace.plugin.littlebird.prompt.context": "ローンチ計画について Anna と話した内容を探してください。",
  "marketplace.plugin.localmcp.tagline": "お使いのコンピューターのアプリ",
  "marketplace.plugin.localmcp.description":
    "LMCP を使うと、エージェントは LMCP のリレーを通じて、ユーザー自身の Mac または Windows のコンピューターにある、メール、カレンダー、ファイルなどのアプリを使えます。ユーザーは LMCP アプリをインストールして Cloud Data Forwarding をオンにし、ブラウザーでサインインする必要があります。",
  "marketplace.plugin.localmcp.app":
    "ユーザーのコンピューターにあるメール、カレンダー、ファイルを、ブラウザーでサインインする Colibird の MCP サーバーで提供します。",
  "marketplace.plugin.localmcp.prompt.calendar": "明日のカレンダーの予定は何ですか？",
  "marketplace.plugin.localmcp.prompt.unreadMail": "今日の未読メールを要約してください。",
  "marketplace.plugin.localmcp.prompt.draftMail":
    "上司からの最後のメールへの返信を下書きしてください。送信はしないでください。",
  "marketplace.plugin.longbridge.tagline": "証券と市場データ",
  "marketplace.plugin.longbridge.description":
    "Longbridge を使うと、エージェントはサインイン中の Longbridge アカウントの、株価、市場データ、ポジション、口座の残高を読み取れます。各ユーザーはブラウザーで自分の Longbridge アカウントにサインインします。",
  "marketplace.plugin.longbridge.app":
    "株価、市場データ、ポジション、残高を、ブラウザーでサインインする Longbridge の MCP サーバーで提供します。",
  "marketplace.plugin.longbridge.prompt.positions": "私のポジションと、今日の損益をまとめてください。",
  "marketplace.plugin.longbridge.prompt.quote": "TSLA の最新の株価と出来高を見せてください。",
  "marketplace.plugin.longbridge.prompt.watch": "AAPL、MSFT、NVDA の今月の値動きを比較してください。",
  "marketplace.plugin.lovable.tagline": "プロンプトからアプリを作る",
  "marketplace.plugin.lovable.description":
    "Lovable を使うと、エージェントはサインイン中の Lovable ワークスペースで、プロジェクトを作成し、ビルドのリクエストを送り、プロジェクトの分析を読み取り、プロジェクトを公開できます。各ユーザーはブラウザーで自分の Lovable アカウントにサインインします。",
  "marketplace.plugin.lovable.app":
    "プロジェクトの作成、ビルドのリクエスト、分析を、ブラウザーでサインインする Lovable の MCP サーバーで提供します。",
  "marketplace.plugin.lovable.prompt.projects":
    "私の Lovable のプロジェクトを、最終更新日とあわせて一覧表示してください。",
  "marketplace.plugin.lovable.prompt.newApp":
    "ログインページ付きの、シンプルな習慣トラッカーの新しいプロジェクトを始めてください。",
  "marketplace.plugin.lovable.prompt.change":
    "ランディングページのプロジェクトに、3 つのプランを載せた料金セクションを追加してください。",
  "marketplace.plugin.lusha.tagline": "B2B の連絡先と企業のデータ",
  "marketplace.plugin.lusha.description":
    "Lusha を使うと、エージェントはサインイン中の Lusha アカウントの B2B データで、連絡先と企業を検索してエンリッチできます。エンリッチには、アカウントの Lusha クレジットが使われます。",
  "marketplace.plugin.lusha.app":
    "連絡先と企業の検索とエンリッチメントを、ブラウザーでサインインする Lusha の MCP サーバーで提供します。",
  "marketplace.plugin.lusha.prompt.company": "Acme Robotics という会社の、規模、業種、所在地を調べてください。",
  "marketplace.plugin.lusha.prompt.prospects":
    "ベルリンにある、従業員が 50 人から 200 人のソフトウェア企業のマーケティング責任者を探してください。",
  "marketplace.plugin.lusha.prompt.enrich": "この 5 人の連絡先のリストに、役職と会社を追加してください。",
  "marketplace.plugin.magicpatterns.tagline": "AI による UI のプロトタイプ",
  "marketplace.plugin.magicpatterns.description":
    "Magic Patterns を使うと、エージェントはサインイン中の Magic Patterns アカウントで、UI のデザインとプロトタイプを作成して読み取れます。各ユーザーはブラウザーで自分の Magic Patterns アカウントにサインインします。",
  "marketplace.plugin.magicpatterns.app":
    "UI デザインとプロトタイプの生成を、ブラウザーでサインインする Magic Patterns の MCP サーバーで提供します。",
  "marketplace.plugin.magicpatterns.prompt.dashboard": "プロジェクト管理アプリの設定ページをデザインしてください。",
  "marketplace.plugin.magicpatterns.prompt.iterate":
    "オンボーディングのデザインを、もっとシンプルにして、ステップを減らしてください。",
  "marketplace.plugin.magicpatterns.prompt.code": "最新のデザインのコードを取得してください。アプリに追加したいです。",
  "marketplace.plugin.magnific.tagline": "AI の画像・動画ツール",
  "marketplace.plugin.magnific.description":
    "Magnific を使うと、エージェントはサインイン中の Magnific アカウントで、画像と動画を生成、アップスケール、編集できます。有料の Magnific プランが必要で、アカウントのクレジットが使われます。",
  "marketplace.plugin.magnific.app":
    "画像と動画の生成とアップスケールを、ブラウザーでサインインする Magnific の MCP サーバーで提供します。",
  "marketplace.plugin.magnific.prompt.heroImage": "日の出の静かな仕事場の、ヒーロー画像を生成してください。",
  "marketplace.plugin.magnific.prompt.upscale": "この商品写真を 4K にアップスケールしてください。",
  "marketplace.plugin.magnific.prompt.variations": "このロゴのスケッチで、スタイル違いを 3 つ作ってください。",
  "marketplace.plugin.mailerlite.tagline": "メールマーケティング",
  "marketplace.plugin.mailerlite.description":
    "MailerLite を使うと、エージェントはサインイン中の MailerLite アカウントで、購読者、グループ、キャンペーン、オートメーションを読み取り、キャンペーンを下書きできます。各ユーザーはブラウザーで自分の MailerLite アカウントにサインインします。",
  "marketplace.plugin.mailerlite.app":
    "購読者、グループ、キャンペーン、オートメーションを、ブラウザーでサインインする MailerLite の MCP サーバーで提供します。",
  "marketplace.plugin.mailerlite.prompt.campaignStats":
    "直近 5 件のキャンペーンの、開封率とクリック率を比較してください。",
  "marketplace.plugin.mailerlite.prompt.groups": "それぞれのグループに、アクティブな購読者は何人いますか？",
  "marketplace.plugin.mailerlite.prompt.draftCampaign":
    "新機能についてのニュースレターを下書きしてください。送信はしないでください。",
  "marketplace.plugin.make.tagline": "ビジュアルなワークフローの自動化",
  "marketplace.plugin.make.description":
    "Make を使うと、エージェントはサインイン中の Make の組織にあるシナリオを、一覧表示、読み取り、実行できます。各ユーザーはブラウザーで自分の Make アカウントにサインインします。",
  "marketplace.plugin.make.app":
    "シナリオの検索と実行を、ブラウザーでサインインする Make の MCP サーバーで提供します。",
  "marketplace.plugin.make.prompt.scenarios": "稼働中の私のシナリオを一覧表示して、今週失敗したものを教えてください。",
  "marketplace.plugin.make.prompt.explain": "リードの受付のシナリオが何をしているか、ステップごとに説明してください。",
  "marketplace.plugin.make.prompt.inputs": "週次レポートのシナリオには、どんな入力が必要ですか？",
  "marketplace.plugin.massive.tagline": "株式と暗号資産の市場データ",
  "marketplace.plugin.massive.description":
    "Massive を使うと、エージェントはサインイン中の Massive アカウントで、価格、集計、企業の詳細など、株式、オプション、外国為替、暗号資産の市場データを読み取れます。各ユーザーはブラウザーで自分の Massive アカウントにサインインします。",
  "marketplace.plugin.massive.app":
    "株式、オプション、外国為替、暗号資産の市場データを、ブラウザーでサインインする Massive の MCP サーバーで提供します。",
  "marketplace.plugin.massive.prompt.dailyBars": "過去 1 か月の AAPL の日次終値を見せてください。",
  "marketplace.plugin.massive.prompt.compare": "SPY、QQQ、IWM の年初来のリターンを比較してください。",
  "marketplace.plugin.massive.prompt.crypto": "ビットコインの現在の価格と、24 時間の出来高を教えてください。",
  "marketplace.plugin.mem.tagline": "ノートとコレクション",
  "marketplace.plugin.mem.description":
    "Mem を使うと、エージェントはノートを検索し、読み取り、作成し、コレクションに整理できます。各ユーザーはブラウザーで自分の Mem アカウントにサインインします。",
  "marketplace.plugin.mem.app":
    "ノートの検索、読み取り、作成、コレクションを、ブラウザーでサインインする Mem の MCP サーバーで提供します。",
  "marketplace.plugin.mem.prompt.findNotes": "第 3 四半期の計画会議についての私のノートを探して、要約してください。",
  "marketplace.plugin.mem.prompt.newNote": "この会話のアクションアイテムで、ノートを作成してください。",
  "marketplace.plugin.mem.prompt.collection":
    "私の Research コレクションにある、過去 1 か月のノートを一覧表示してください。",
  "marketplace.plugin.mercury.tagline": "法人の銀行口座と取引",
  "marketplace.plugin.mercury.description":
    "Mercury を使うと、エージェントは口座の残高、取引、カード、受取人を読み取り、Mercury で承認が必要な支払いリクエストを下書きできます。各ユーザーはブラウザーで自分の Mercury アカウントにサインインします。",
  "marketplace.plugin.mercury.app":
    "残高、取引、カード、支払いリクエストを、ブラウザーでサインインする Mercury の MCP サーバーで提供します。",
  "marketplace.plugin.mercury.prompt.balances": "私の Mercury の口座の現在の残高はいくらですか？",
  "marketplace.plugin.mercury.prompt.spend": "先月のカード利用を、カテゴリー別にまとめてください。",
  "marketplace.plugin.mercury.prompt.receipts": "今月の取引のうち、領収書やメモがないものはどれですか？",
  "marketplace.plugin.metaAds.tagline": "Facebook と Instagram の広告キャンペーン",
  "marketplace.plugin.metaAds.description":
    "Meta Ads を使うと、エージェントはユーザーが管理できる広告アカウントで、キャンペーン、広告セット、広告の成果を読み取り、キャンペーンの変更を下書きできます。各ユーザーはブラウザーで自分の Meta アカウントにサインインします。",
  "marketplace.plugin.metaAds.app":
    "キャンペーンのレポートとキャンペーンの管理を、ブラウザーでサインインする Meta の MCP サーバーで提供します。",
  "marketplace.plugin.metaAds.prompt.performance":
    "先週の私のキャンペーンの成果はどうでしたか？費用、結果、結果あたりの費用を見せてください。",
  "marketplace.plugin.metaAds.prompt.underperform": "今月、結果あたりの費用が最も高い広告セットはどれですか？",
  "marketplace.plugin.metaAds.prompt.draftAd":
    "春のセールの新しい広告用に、見出しとメインテキストの案を 3 つ下書きしてください。",
  "marketplace.plugin.metricool.tagline": "SNS の分析と投稿計画",
  "marketplace.plugin.metricool.description":
    "Metricool を使うと、エージェントは接続済みのブランドの SNS と広告の分析を読み取り、コンテンツカレンダーに投稿を計画できます。各ユーザーはブラウザーで自分の Metricool アカウントにサインインします。",
  "marketplace.plugin.metricool.app":
    "SNS の分析と投稿の計画を、ブラウザーでサインインする Metricool の MCP サーバーで提供します。",
  "marketplace.plugin.metricool.prompt.bestPosts":
    "先月、私の Instagram の投稿で、エンゲージメントが最も高かったのはどれですか？",
  "marketplace.plugin.metricool.prompt.bestTime": "私のブランドが LinkedIn に投稿するのに、最適な時間帯はいつですか？",
  "marketplace.plugin.metricool.prompt.draftPost":
    "来週の火曜用に、プロダクトのアップデートについての投稿を下書きしてください。予約はしないでください。",
  "marketplace.plugin.miro.tagline": "ボード、図、ドキュメント",
  "marketplace.plugin.miro.description":
    "Miro を使うと、エージェントはユーザーがアクセスできるボードで、ボードの内容を読み取り、図、ドキュメント、テーブルを作成できます。各ユーザーはブラウザーで自分の Miro アカウントにサインインします。",
  "marketplace.plugin.miro.app":
    "ボードの読み取りと図の作成を、ブラウザーでサインインする Miro の MCP サーバーで提供します。",
  "marketplace.plugin.miro.prompt.summarizeBoard": "ふりかえりのボードにある付箋を要約してください。",
  "marketplace.plugin.miro.prompt.flowchart": "新しいボードに、ユーザー登録の流れのフローチャートを作成してください。",
  "marketplace.plugin.miro.prompt.boardToSpec": "このボードのアイデアを、短いプロダクト仕様書にしてください。",
  "marketplace.plugin.mixpanel.tagline": "プロダクト分析とレポート",
  "marketplace.plugin.mixpanel.description":
    "Mixpanel を使うと、エージェントはユーザーがアクセスできるプロジェクトで、イベント、ファネル、リテンション、保存済みのレポートを照会できます。各ユーザーはブラウザーで自分の Mixpanel アカウントにサインインします。",
  "marketplace.plugin.mixpanel.app":
    "イベント、ファネル、リテンションの照会を、ブラウザーでサインインする Mixpanel の MCP サーバーで提供します。",
  "marketplace.plugin.mixpanel.prompt.signups": "今四半期、毎週の登録数はどのくらいでしたか？",
  "marketplace.plugin.mixpanel.prompt.funnel": "オンボーディングのファネルのどこで、ユーザーが離脱していますか？",
  "marketplace.plugin.mixpanel.prompt.retention":
    "直近 2 回のリリースのユーザーについて、30 日リテンションを比較してください。",
  "marketplace.plugin.mobbin.tagline": "実際のアプリの UI リファレンス",
  "marketplace.plugin.mobbin.description":
    "Mobbin を使うと、エージェントはデザインの参考として、実際のモバイルアプリとウェブアプリの画面、フロー、UI 要素を検索できます。各ユーザーはブラウザーで自分の Mobbin アカウントにサインインします。",
  "marketplace.plugin.mobbin.app":
    "画面、フロー、UI 要素の検索を、ブラウザーでサインインする Mobbin の MCP サーバーで提供します。",
  "marketplace.plugin.mobbin.prompt.onboarding": "人気の金融アプリのオンボーディングのフローを見せてください。",
  "marketplace.plugin.mobbin.prompt.paywall": "iOS のペイウォール画面の例を探してください。",
  "marketplace.plugin.mobbin.prompt.compare": "3 つの旅行アプリの検索画面のデザインを比較してください。",
  "marketplace.plugin.monarch.tagline": "個人の家計と予算",
  "marketplace.plugin.monarch.description":
    "Monarch を使うと、エージェントはユーザーの Monarch アカウントの、口座、取引、予算、キャッシュフローを読み取れます。各ユーザーはブラウザーで自分の Monarch アカウントにサインインします。",
  "marketplace.plugin.monarch.app":
    "口座、取引、予算、キャッシュフローを、ブラウザーでサインインする Monarch の MCP サーバーで提供します。",
  "marketplace.plugin.monarch.prompt.spending": "先月、外食にいくら使いましたか？",
  "marketplace.plugin.monarch.prompt.budget": "今月、予算を超えているカテゴリーはどれですか？",
  "marketplace.plugin.monarch.prompt.cashFlow": "過去 3 か月の収入と支出をまとめてください。",
  "marketplace.plugin.monday.tagline": "ボード、アイテム、アップデート",
  "marketplace.plugin.monday.description":
    "monday.com を使うと、エージェントはユーザーがアクセスできるワークスペースで、ボードとアイテムを読み取り、アイテムを作成して更新し、アップデートを投稿できます。先にアカウントの管理者が、monday の MCP アプリをインストールする必要がある場合があります。",
  "marketplace.plugin.monday.app":
    "ボードとアイテムの読み取り、アイテムの作成、アップデートを、ブラウザーでサインインする monday.com の MCP サーバーで提供します。",
  "marketplace.plugin.monday.prompt.myItems": "私に割り当てられていて、今週が期限のアイテムは何ですか？",
  "marketplace.plugin.monday.prompt.stuck": "プロダクトのロードマップのボードで、止まっているアイテムはどれですか？",
  "marketplace.plugin.monday.prompt.newItem":
    "マーケティングのボードに、ニュースレターのローンチのアイテムを、期限を金曜にして作成してください。",
  "marketplace.plugin.moomoo.tagline": "市場の株価と証券口座",
  "marketplace.plugin.moomoo.description":
    "moomoo を使うと、エージェントはサインイン中の証券口座で、市場の株価、ポジション、注文を読み取り、注文を出せます。注文には実際の資金が使われます。",
  "marketplace.plugin.moomoo.app":
    "市場データ、ポジション、注文を、ブラウザーでサインインする moomoo の MCP サーバーで提供します。",
  "marketplace.plugin.moomoo.prompt.quote": "AAPL の最新の株価は？今日はどう動きましたか？",
  "marketplace.plugin.moomoo.prompt.positions": "私の現在のポジションと、その含み損益をまとめてください。",
  "marketplace.plugin.moomoo.prompt.orders": "未約定の注文と、最近の約定を一覧表示してください。",
  "marketplace.plugin.mural.tagline": "キャンバス、付箋、図",
  "marketplace.plugin.mural.description":
    "Mural を使うと、エージェントはユーザーがアクセスできるワークスペースで、Mural を読み取り、付箋、テキスト、図を追加できます。各ユーザーはブラウザーで自分の Mural アカウントにサインインします。",
  "marketplace.plugin.mural.app":
    "Mural の読み取りとキャンバスの編集を、ブラウザーでサインインする Mural の MCP サーバーで提供します。",
  "marketplace.plugin.mural.prompt.summarize": "ブレインストーミングの Mural にあるアイデアを要約してください。",
  "marketplace.plugin.mural.prompt.cluster": "この Mural の付箋を、テーマごとにグループ分けしてください。",
  "marketplace.plugin.mural.prompt.journey":
    "新しい Mural に、私たちのチェックアウトのカスタマージャーニーマップを作成してください。",
  "marketplace.plugin.navan.tagline": "出張と経費のデータ",
  "marketplace.plugin.navan.description":
    "Navan を使うと、エージェントは支出の概要、取引、規定の詳細など、出張と経費のデータを読み取れます。各ユーザーはブラウザーで自分の Navan アカウントにサインインします。",
  "marketplace.plugin.navan.app":
    "出張と経費のレポートを、ブラウザーでサインインする Navan の MCP サーバーで提供します。",
  "marketplace.plugin.navan.prompt.travelSpend": "前四半期、私たちのチームは出張にいくら使いましたか？",
  "marketplace.plugin.navan.prompt.outOfPolicy": "先月の経費のうち、規定から外れているものを一覧表示してください。",
  "marketplace.plugin.navan.prompt.topVendors": "今年、いちばん多く使ったホテルと航空会社はどれですか？",
  "marketplace.plugin.northbeam.tagline": "マーケティングのアトリビューションデータ",
  "marketplace.plugin.northbeam.description":
    "Northbeam を使うと、エージェントはマーケティングのチャンネルとキャンペーンにまたがる、アトリビューションされた売上、費用、広告費用対効果を読み取れます。各ユーザーはブラウザーで自分の Northbeam アカウントにサインインします。",
  "marketplace.plugin.northbeam.app":
    "アトリビューションとチャンネルごとの成果のレポートを、ブラウザーでサインインする Northbeam の MCP サーバーで提供します。",
  "marketplace.plugin.northbeam.prompt.roas": "過去 30 日間の、チャンネル別の ROAS はどうでしたか？",
  "marketplace.plugin.northbeam.prompt.campaigns":
    "先週、アトリビューションされた売上が最も多かった Meta のキャンペーンはどれですか？",
  "marketplace.plugin.northbeam.prompt.spendTrend": "今月の費用と売上を、先月と比較してください。",
  "marketplace.plugin.omneky.tagline": "AI による広告クリエイティブの生成",
  "marketplace.plugin.omneky.description":
    "Omneky を使うと、エージェントはブランドのデータを読み取り、画像と動画の広告クリエイティブを生成できます。生成には Omneky のクレジットが使われます。",
  "marketplace.plugin.omneky.app":
    "ブランドのデータと広告クリエイティブの生成を、ブラウザーでサインインする Omneky の MCP サーバーで提供します。",
  "marketplace.plugin.omneky.prompt.brand":
    "私の Omneky アカウントに保存されているブランドガイドラインを要約してください。",
  "marketplace.plugin.omneky.prompt.imageAds": "夏のセール用に、画像広告の案を 3 つ生成してください。",
  "marketplace.plugin.omneky.prompt.adCopy": "新商品の動画広告用に、見出しを下書きしてください。",
  "marketplace.plugin.openart.tagline": "AI による画像と動画",
  "marketplace.plugin.openart.description":
    "OpenArt を使うと、エージェントは AI モデルで画像と動画を生成して編集できます。生成には OpenArt のクレジットが使われます。",
  "marketplace.plugin.openart.app":
    "画像と動画の生成を、ブラウザーでサインインする OpenArt の MCP サーバーで提供します。",
  "marketplace.plugin.openart.prompt.image": "夕暮れの灯台の水彩画のイラストを生成してください。",
  "marketplace.plugin.openart.prompt.video": "この商品写真がゆっくり回転する短い動画を作ってください。",
  "marketplace.plugin.openart.prompt.variations": "直前の画像で、スタイル違いを 3 つ作ってください。",
  "marketplace.plugin.opusclip.tagline": "長い動画から短いクリップを作成",
  "marketplace.plugin.opusclip.description":
    "OpusClip を使うと、エージェントは長い動画を短いクリップにし、ユーザーのアカウントにあるクリップとプロジェクトを読み取れます。各ユーザーはブラウザーで自分の OpusClip アカウントにサインインします。",
  "marketplace.plugin.opusclip.app":
    "クリップの生成とプロジェクトへのアクセスを、ブラウザーでサインインする OpusClip の MCP サーバーで提供します。",
  "marketplace.plugin.opusclip.prompt.clip":
    "このポッドキャストのエピソードのリンクから、短いクリップを作ってください。",
  "marketplace.plugin.opusclip.prompt.projects": "最近のプロジェクトを、状態とあわせて一覧表示してください。",
  "marketplace.plugin.opusclip.prompt.bestClips":
    "前回のプロジェクトのクリップで、バイラルスコアが最も高いものはどれですか？",
  "marketplace.plugin.otter.tagline": "ミーティングの文字起こしとメモ",
  "marketplace.plugin.otter.description":
    "Otter.ai を使うと、エージェントはユーザーの Otter アカウントで、ミーティングの文字起こしと要約を検索して読み取れます。アクセスは読み取り専用です。",
  "marketplace.plugin.otter.app":
    "ミーティングの検索と文字起こしの読み取りを、ブラウザーでサインインする Otter.ai の MCP サーバーで提供します。",
  "marketplace.plugin.otter.prompt.lastMeeting":
    "前回のミーティングを要約して、アクションアイテムを一覧表示してください。",
  "marketplace.plugin.otter.prompt.search": "今月のミーティングで、価格について話したものを探してください。",
  "marketplace.plugin.otter.prompt.followUp":
    "昨日の顧客との通話について、フォローアップのメールを下書きしてください。",
  "marketplace.plugin.pandadoc.tagline": "ドキュメント、提案書、電子署名",
  "marketplace.plugin.pandadoc.description":
    "PandaDoc を使うと、エージェントはドキュメントとテンプレートを一覧表示し、ドキュメントの状態を確認し、テンプレートからドキュメントを作成できます。各ユーザーはブラウザーで自分の PandaDoc アカウントにサインインします。",
  "marketplace.plugin.pandadoc.app":
    "ドキュメントとテンプレートへのアクセスとドキュメントの作成を、ブラウザーでサインインする PandaDoc の MCP サーバーで提供します。",
  "marketplace.plugin.pandadoc.prompt.status": "署名待ちの私のドキュメントはどれですか？",
  "marketplace.plugin.pandadoc.prompt.templates": "私の提案書のテンプレートを一覧表示してください。",
  "marketplace.plugin.pandadoc.prompt.draft":
    "標準のテンプレートから、Acme Corp 向けの提案書の下書きを作成してください。",
  "marketplace.plugin.parallel.tagline": "ウェブ検索と抽出",
  "marketplace.plugin.parallel.description":
    "Parallel を使うと、エージェントはウェブを検索し、ページから内容を抽出し、最新のウェブ上の根拠をもとに質問に答えられます。検索とページの抽出には、アカウントもキーも不要です。",
  "marketplace.plugin.parallel.app":
    "ウェブ検索、ページの抽出、ウェブに基づく回答を、サインイン不要の Parallel MCP サーバーで提供します。",
  "marketplace.plugin.parallel.prompt.search": "PostgreSQL の最新のリリースノートを探して、新機能を要約してください。",
  "marketplace.plugin.parallel.prompt.extract": "このページから料金表を抽出してください。",
  "marketplace.plugin.parallel.prompt.question":
    "eIDAS 2.0 のデジタルウォレットを、これまでに導入したヨーロッパの国はどこですか？出典も示してください。",
  "marketplace.plugin.pennylane.tagline": "会計と請求書",
  "marketplace.plugin.pennylane.description":
    "Pennylane を使うと、エージェントは請求書、取引、元帳の記録などの会計データを読み取れます。アクセスは読み取り専用です。",
  "marketplace.plugin.pennylane.app":
    "請求書、取引、元帳の読み取りを、ブラウザーでサインインする Pennylane の MCP サーバーで提供します。",
  "marketplace.plugin.pennylane.prompt.unpaid": "支払期限を過ぎている顧客への請求書を一覧表示してください。",
  "marketplace.plugin.pennylane.prompt.expenses": "前四半期の仕入先への支出を、カテゴリー別にまとめてください。",
  "marketplace.plugin.pennylane.prompt.revenue": "今月の売上は、前年の同じ月と比べてどうでしたか？",
  "marketplace.plugin.picsart.tagline": "AI の画像・動画・音声ツール",
  "marketplace.plugin.picsart.description":
    "Picsart を使うと、エージェントは背景の削除やアップスケールなどの AI ツールで、画像、動画、音声を生成して編集できます。一部のツールでは Picsart のクレジットが使われます。",
  "marketplace.plugin.picsart.app":
    "画像、動画、音声の生成と編集を、ブラウザーでサインインする Picsart の MCP サーバーで提供します。",
  "marketplace.plugin.picsart.prompt.removeBg": "この商品写真の背景を削除してください。",
  "marketplace.plugin.picsart.prompt.upscale": "この画像を 2 倍のサイズにアップスケールしてください。",
  "marketplace.plugin.picsart.prompt.generate": "コーヒーショップのオープンを知らせる、バナー画像を生成してください。",
  "marketplace.plugin.pipedrive.tagline": "営業 CRM のディールと連絡先",
  "marketplace.plugin.pipedrive.description":
    "Pipedrive を使うと、エージェントはユーザーの CRM で、ディール、連絡先、活動を検索して読み取り、レコードを作成して更新できます。各ユーザーはブラウザーで自分の Pipedrive アカウントにサインインします。",
  "marketplace.plugin.pipedrive.app":
    "ディール、連絡先、活動の管理を、ブラウザーでサインインする Pipedrive の MCP サーバーで提供します。",
  "marketplace.plugin.pipedrive.prompt.pipeline": "進行中のディールを、ステージと金額でまとめてください。",
  "marketplace.plugin.pipedrive.prompt.stale": "過去 2 週間、動きがないディールはどれですか？",
  "marketplace.plugin.pipedrive.prompt.activity":
    "来週の月曜に、Acme のディールのフォローアップの電話の活動を追加してください。",
  "marketplace.plugin.planetscale.tagline": "データベース、ブランチ、クエリのインサイト",
  "marketplace.plugin.planetscale.description":
    "PlanetScale を使うと、エージェントはデータベースとブランチを一覧表示し、スキーマとクエリのインサイトを読み取り、組織の管理者が許可する範囲でクエリを実行できます。各ユーザーはブラウザーで自分の PlanetScale アカウントにサインインします。",
  "marketplace.plugin.planetscale.app":
    "データベース、ブランチ、スキーマ、クエリのインサイトへのアクセスを、ブラウザーでサインインする PlanetScale の MCP サーバーで提供します。",
  "marketplace.plugin.planetscale.prompt.databases": "私のデータベースを、ブランチとあわせて一覧表示してください。",
  "marketplace.plugin.planetscale.prompt.slowQueries": "今週、main ブランチで最も遅かったクエリはどれですか？",
  "marketplace.plugin.planetscale.prompt.schema": "main ブランチの users テーブルのスキーマを見せてください。",
  "marketplace.plugin.planningcenter.tagline": "教会の人、礼拝、グループ",
  "marketplace.plugin.planningcenter.description":
    "Planning Center を使うと、エージェントはユーザーの組織にある、人、礼拝の計画、グループ、登録、チェックイン、カレンダー、献金のデータを読み取れます。各ユーザーはブラウザーで自分の Planning Center アカウントにサインインします。",
  "marketplace.plugin.planningcenter.app":
    "人、礼拝、グループ、献金のデータを、ブラウザーでサインインする Planning Center の MCP サーバーで提供します。",
  "marketplace.plugin.planningcenter.prompt.sunday":
    "今週の日曜に奉仕する予定なのは誰ですか？まだ確認していないのは誰ですか？",
  "marketplace.plugin.planningcenter.prompt.checkins": "過去 2 か月で、チェックインの出席数はどう変わりましたか？",
  "marketplace.plugin.planningcenter.prompt.groups": "平日の夜に集まっているグループを一覧表示してください。",
  "marketplace.plugin.plaud.tagline": "録音、文字起こし、要約",
  "marketplace.plugin.plaud.description":
    "Plaud を使うと、エージェントはユーザーの Plaud アカウントで、録音を検索し、文字起こしと AI による要約を読み取れます。各ユーザーはブラウザーで自分の Plaud アカウントにサインインします。",
  "marketplace.plugin.plaud.app":
    "録音の検索、文字起こし、要約を、ブラウザーでサインインする Plaud の MCP サーバーで提供します。",
  "marketplace.plugin.plaud.prompt.latest": "いちばん新しい録音を要約してください。",
  "marketplace.plugin.plaud.prompt.search": "今週の録音で、予算に触れているものを探してください。",
  "marketplace.plugin.plaud.prompt.notes":
    "昨日の録音から、決定事項とアクションアイテムを入れた議事録を下書きしてください。",
  "marketplace.plugin.postman.tagline": "API コレクションとワークスペース",
  "marketplace.plugin.postman.description":
    "Postman を使うと、エージェントはユーザーの Postman アカウントで、ワークスペース、コレクション、環境、API 仕様を読み取って更新できます。各ユーザーはブラウザーで自分の Postman アカウントにサインインします。",
  "marketplace.plugin.postman.app":
    "ワークスペース、コレクション、環境、仕様へのアクセスを、ブラウザーでサインインする Postman の MCP サーバーで提供します。",
  "marketplace.plugin.postman.prompt.collections": "チームのワークスペースにあるコレクションを一覧表示してください。",
  "marketplace.plugin.postman.prompt.document":
    "Payments API のコレクションにあるリクエストのドキュメントを書いてください。",
  "marketplace.plugin.profound.tagline": "AI 検索での見え方の分析",
  "marketplace.plugin.profound.description":
    "Profound を使うと、エージェントは AI の回答エンジンでブランドがどう表示されるかを、見え方、引用、プロンプトのデータを含めて読み取れます。各ユーザーはブラウザーで自分の Profound アカウントにサインインします。",
  "marketplace.plugin.profound.app":
    "見え方、引用、プロンプトのレポートを、ブラウザーでサインインする Profound の MCP サーバーで提供します。",
  "marketplace.plugin.profound.prompt.visibility":
    "今月、AI の回答での私たちのブランドの見え方は、どう変わりましたか？",
  "marketplace.plugin.profound.prompt.citations":
    "私たちのカテゴリーについての回答で、最も多く引用されているドメインはどれですか？",
  "marketplace.plugin.profound.prompt.competitors": "私たちの見え方を、上位 3 社の競合と比較してください。",
  "marketplace.plugin.public.tagline": "証券口座と取引",
  "marketplace.plugin.public.description":
    "Public を使うと、エージェントは Public の顧客の、口座、ポートフォリオ、注文履歴、市場の株価を読み取り、注文のプレビューと発注ができます。各ユーザーはブラウザーで自分の Public アカウントにサインインします。これを通じて出した注文は、実際のお金を使う実際の注文です。",
  "marketplace.plugin.public.app":
    "口座、ポートフォリオ、市場データ、注文を、ブラウザーでサインインする Public の MCP サーバーで提供します。",
  "marketplace.plugin.public.prompt.portfolio": "私の Public のポートフォリオと、今日の値動きをまとめてください。",
  "marketplace.plugin.public.prompt.quotes": "AAPL と MSFT の最新の株価を教えてください。",
  "marketplace.plugin.public.prompt.orders": "今週、約定した私の注文はどれですか？",
  "marketplace.plugin.pylon.tagline": "カスタマーサポートの課題",
  "marketplace.plugin.pylon.description":
    "Pylon を使うと、エージェントはサインイン中のユーザーの Pylon ワークスペースで、サポートの課題、アカウント、連絡先を調べて更新できます。先に Pylon の管理者が、ワークスペースで MCP アクセスをオンにする必要があります。",
  "marketplace.plugin.pylon.app":
    "サポートの課題、アカウント、連絡先を、ブラウザーでサインインする Pylon の MCP サーバーで提供します。",
  "marketplace.plugin.pylon.prompt.waiting": "私たちの返信を待っている、優先度の高い課題はどれですか？",
  "marketplace.plugin.pylon.prompt.accountIssues": "Acme のアカウントの、進行中の課題をまとめてください。",
  "marketplace.plugin.pylon.prompt.draftReply": "ログインエラーについての最新の課題に、返信を下書きしてください。",
  "marketplace.plugin.qonto.tagline": "法人の銀行サービスとカード",
  "marketplace.plugin.qonto.description":
    "Qonto を使うと、エージェントは法人口座、残高、カード、取引を読み取り、サインイン中のユーザーの権限の範囲で Qonto のデータを操作できます。各ユーザーはブラウザーで自分の Qonto アカウントにサインインします。",
  "marketplace.plugin.qonto.app":
    "口座、カード、取引を、ブラウザーでサインインする Qonto の MCP サーバーで提供します。",
  "marketplace.plugin.qonto.prompt.balances": "私の Qonto の各口座の残高はいくらですか？",
  "marketplace.plugin.qonto.prompt.missingReceipts": "先月のカード取引で、領収書がないものを一覧表示してください。",
  "marketplace.plugin.qonto.prompt.spendCategories": "今四半期の支出を、カテゴリー別にまとめてください。",
  "marketplace.plugin.quo.tagline": "ビジネス用の電話とテキスト",
  "marketplace.plugin.quo.description":
    "Quo (旧 OpenPhone) を使うと、エージェントはサインイン中のユーザーの Quo ワークスペースで、通話、テキスト、通話の文字起こし、連絡先を読み取り、メッセージを送信できます。各ユーザーはブラウザーで自分の Quo アカウントにサインインします。",
  "marketplace.plugin.quo.app":
    "通話、メッセージ、文字起こし、連絡先を、ブラウザーでサインインする Quo の MCP サーバーで提供します。",
  "marketplace.plugin.quo.prompt.missedCalls": "昨日の不在着信をまとめてください。",
  "marketplace.plugin.quo.prompt.lastCall": "Jordan との前回の通話で、お客様は何と言っていましたか？",
  "marketplace.plugin.quo.prompt.draftText": "最新の未読メッセージへの、テキストの返信を下書きしてください。",
  "marketplace.plugin.raindrop.tagline": "ブックマークとハイライト",
  "marketplace.plugin.raindrop.description":
    "Raindrop.io を使うと、エージェントはサインイン中のユーザーの、ブックマーク、コレクション、タグ、ハイライトを検索、保存、整理できます。MCP サーバーはベータ版で、Raindrop.io の Pro プランが必要です。",
  "marketplace.plugin.raindrop.app":
    "ブックマーク、コレクション、タグ、ハイライトを、ブラウザーでサインインする Raindrop.io の MCP サーバーで提供します。",
  "marketplace.plugin.raindrop.prompt.findSaved":
    "TypeScript のパフォーマンスについて、私が保存した記事を探してください。",
  "marketplace.plugin.raindrop.prompt.untagged": "Unsorted コレクションのブックマークで、タグがないものはどれですか？",
  "marketplace.plugin.raindrop.prompt.highlights": "今月保存したハイライトを要約してください。",
  "marketplace.plugin.ramp.tagline": "支出、カード、請求書",
  "marketplace.plugin.ramp.description":
    "Ramp を使うと、エージェントはサインイン中のユーザーとして、そのユーザーの権限の範囲で、取引、カード、請求書などの支出データを扱えます。サインイン時に、ユーザーはフルアクセスか読み取り専用かを選びます。",
  "marketplace.plugin.ramp.app":
    "取引、カード、請求書を、ブラウザーでサインインする Ramp の MCP サーバーで提供します。",
  "marketplace.plugin.ramp.prompt.missingReceipts": "今月の私のカード取引で、領収書がないものはどれですか？",
  "marketplace.plugin.ramp.prompt.departmentSpend": "前四半期の会社のカードの利用額を、部署別にまとめてください。",
  "marketplace.plugin.ramp.prompt.bills": "今後 2 週間が期限の請求書はどれですか？",
  "marketplace.plugin.readai.tagline": "ミーティングのレポートと文字起こし",
  "marketplace.plugin.readai.description":
    "Read AI を使うと、エージェントはサインイン中のユーザーの、ミーティングのレポート、要約、文字起こし、アクションアイテムを検索して読み取れます。各ユーザーはブラウザーで自分の Read AI アカウントにサインインします。",
  "marketplace.plugin.readai.app":
    "ミーティングのレポート、文字起こし、アクションアイテムを、ブラウザーでサインインする Read AI の MCP サーバーで提供します。",
  "marketplace.plugin.readai.prompt.yesterday": "昨日のミーティングを要約してください。",
  "marketplace.plugin.readai.prompt.actionItems": "今週、私に割り当てられたアクションアイテムは何ですか？",
  "marketplace.plugin.readai.prompt.decision": "前回のプロダクトの定例で、ローンチ日について何を決めましたか？",
  "marketplace.plugin.readwise.tagline": "ハイライトと保存した読み物",
  "marketplace.plugin.readwise.description":
    "Readwise を使うと、エージェントはサインイン中のユーザーのハイライトを検索し、Readwise Reader に保存したドキュメントを読み取れます。各ユーザーはブラウザーで自分の Readwise アカウントにサインインします。",
  "marketplace.plugin.readwise.app":
    "ハイライトと Reader のドキュメントを、ブラウザーでサインインする Readwise の MCP サーバーで提供します。",
  "marketplace.plugin.readwise.prompt.topicHighlights": "習慣づくりについての私のハイライトを探してください。",
  "marketplace.plugin.readwise.prompt.unread": "今週 Reader に保存して、まだ読んでいないものは何ですか？",
  "marketplace.plugin.readwise.prompt.bookSummary": "最後に読み終えた本のハイライトを要約してください。",
  "marketplace.plugin.refero.tagline": "UI デザインのリファレンス",
  "marketplace.plugin.refero.description":
    "Refero を使うと、エージェントはデザインの参考として、実際のアプリとウェブサイトの画面、フロー、スタイルのライブラリを検索できます。Refero Pro の契約が必要です。",
  "marketplace.plugin.refero.app":
    "デザインのリファレンスの検索を、ブラウザーでサインインする Refero の MCP サーバーで提供します。",
  "marketplace.plugin.refero.prompt.onboarding": "フィンテックアプリのオンボーディング画面を探してください。",
  "marketplace.plugin.refero.prompt.pricing": "月額と年額の切り替えがある料金ページを見せてください。",
  "marketplace.plugin.refero.prompt.emptyStates": "タスク管理アプリの、空の状態のデザインを探してください。",
  "marketplace.plugin.restream.tagline": "ライブ配信と録画",
  "marketplace.plugin.restream.description":
    "Restream を使うと、エージェントはサインイン中のユーザーのアカウントで、配信イベント、配信先、録画、クリップ、配信の分析を読み取って管理できます。各ユーザーはブラウザーで自分の Restream アカウントにサインインします。",
  "marketplace.plugin.restream.app":
    "イベント、配信先、録画、分析を、ブラウザーでサインインする Restream の MCP サーバーで提供します。",
  "marketplace.plugin.restream.prompt.upcoming": "予約している今後の配信を一覧表示してください。",
  "marketplace.plugin.restream.prompt.viewers": "前回の配信で、視聴者が最も多かった配信先はどれですか？",
  "marketplace.plugin.restream.prompt.recordings": "先週の私の配信の録画を探してください。",
  "marketplace.plugin.riverside.tagline": "録画、クリップ、文字起こし",
  "marketplace.plugin.riverside.description":
    "Riverside を使うと、エージェントはサインイン中のユーザーのスタジオで、録画の文字起こしを検索し、クリップを作り、録画を編集できます。Riverside の Grow プラン以上が必要です。",
  "marketplace.plugin.riverside.app":
    "録画、クリップ、文字起こしを、ブラウザーでサインインする Riverside の MCP サーバーで提供します。",
  "marketplace.plugin.riverside.prompt.findTopic":
    "先週のエピソードで、ゲストが価格について話した箇所を探してください。",
  "marketplace.plugin.riverside.prompt.clipIdeas": "最新の録画から、短いクリップを 3 つ提案してください。",
  "marketplace.plugin.riverside.prompt.transcriptSummary": "いちばん新しい録画の文字起こしを要約してください。",
  "marketplace.plugin.roam.tagline": "グラフ形式のノートとページ",
  "marketplace.plugin.roam.description":
    "Roam Research を使うと、エージェントはサインイン中のユーザーの Roam のグラフで、ブロックとページを検索、読み取り、追加できます。各ユーザーはブラウザーで自分の Roam アカウントにサインインします。",
  "marketplace.plugin.roam.app":
    "グラフの検索、ページ、ブロックを、ブラウザーでサインインする Roam Research の MCP サーバーで提供します。",
  "marketplace.plugin.roam.prompt.dailyNotes": "今週、デイリーノートに何を書きましたか？",
  "marketplace.plugin.roam.prompt.backlinks": "[[Project Atlas]] にリンクしているブロックをすべて探してください。",
  "marketplace.plugin.roam.prompt.addNotes":
    "今日のミーティングのメモを、デイリーページにブロックとして追加してください。",
  "marketplace.plugin.runpod.tagline": "GPU ポッドとサーバーレス",
  "marketplace.plugin.runpod.description":
    "Runpod を使うと、エージェントはサインイン中のユーザーのアカウントで、ポッド、サーバーレスのエンドポイント、テンプレート、ネットワークボリュームを一覧表示して管理できます。エージェントが作成したポッドとエンドポイントには、アカウントのクレジットが使われます。",
  "marketplace.plugin.runpod.app":
    "ポッド、サーバーレスのエンドポイント、テンプレート、ボリュームを、ブラウザーでサインインする Runpod の MCP サーバーで提供します。",
  "marketplace.plugin.runpod.prompt.runningPods": "稼働中の私のポッドを、GPU の種類とあわせて一覧表示してください。",
  "marketplace.plugin.runpod.prompt.volumes":
    "私のネットワークボリュームはどれですか？どのデータセンターにありますか？",
  "marketplace.plugin.runpod.prompt.templates": "私が作成したテンプレートを見せてください。",
  "marketplace.plugin.runway.tagline": "AI による画像と動画の生成",
  "marketplace.plugin.runway.description":
    "Runway を使うと、エージェントはサインイン中のユーザーのアカウントで、Runway のモデルを使って画像と動画を生成できます。生成のたびに、アカウントのクレジットが使われます。",
  "marketplace.plugin.runway.app":
    "画像と動画の生成を、ブラウザーでサインインする Runway の MCP サーバーで提供します。",
  "marketplace.plugin.runway.prompt.productImage":
    "木のテーブルに置いた陶器のマグカップの、正方形の商品画像を生成してください。",
  "marketplace.plugin.runway.prompt.shortVideo": "雨の中の紙の舟の、5 秒の動画を作ってください。",
  "marketplace.plugin.runway.prompt.imageToVideo": "この画像を、ゆっくりカメラがパンする短い動画にしてください。",
  "marketplace.plugin.ryze.tagline": "広告キャンペーンの分析",
  "marketplace.plugin.ryze.description":
    "Ryze AI を使うと、エージェントはサインイン中のユーザーが Ryze AI に接続した広告アカウントで、Google Ads と Meta Ads のキャンペーンの成果を読み取って分析できます。",
  "marketplace.plugin.ryze.app":
    "Google Ads と Meta Ads の分析を、ブラウザーでサインインする Ryze AI の MCP サーバーで提供します。",
  "marketplace.plugin.ryze.prompt.costPerConversion":
    "先週、コンバージョンあたりの費用が最も高かった Google Ads のキャンペーンはどれですか？",
  "marketplace.plugin.ryze.prompt.metaRoas": "過去 30 日間の Meta Ads の費用と ROAS を比較してください。",
  "marketplace.plugin.ryze.prompt.lowPerformers": "成果が悪く、見直したほうがいい広告セットはどれですか？",
  "marketplace.plugin.salesloft.tagline": "営業パイプラインとケイデンス",
  "marketplace.plugin.salesloft.description":
    "Salesloft を使うと、エージェントはサインイン中のユーザーの Salesloft ワークスペースで、人、アカウント、ケイデンス、通話、ディールを読み取れます。各ユーザーはブラウザーで自分の Salesloft アカウントにサインインします。",
  "marketplace.plugin.salesloft.app":
    "人、アカウント、ケイデンス、通話、ディールを、ブラウザーでサインインする Salesloft の MCP サーバーで提供します。",
  "marketplace.plugin.salesloft.prompt.staleDeals": "2 週間、動きがない私のディールはどれですか？",
  "marketplace.plugin.salesloft.prompt.callSummary": "Acme のアカウントとの前回の通話を要約してください。",
  "marketplace.plugin.salesloft.prompt.replies": "私のケイデンスにいる人のうち、今週返信したのは誰ですか？",
  "marketplace.plugin.sanity.tagline": "コンテンツのクエリとドキュメント",
  "marketplace.plugin.sanity.description":
    "Sanity を使うと、エージェントはサインイン中のユーザーのプロジェクトで、GROQ クエリを実行し、ドキュメントを読み取って編集し、Sanity のドキュメントを検索できます。各ユーザーはブラウザーで自分の Sanity アカウントにサインインします。",
  "marketplace.plugin.sanity.app":
    "GROQ クエリ、ドキュメント、ドキュメントの検索を、ブラウザーでサインインする Sanity の MCP サーバーで提供します。",
  "marketplace.plugin.sanity.prompt.recentPosts":
    "本番のデータセットで、今月公開されたブログ記事を一覧表示してください。",
  "marketplace.plugin.sanity.prompt.groq": "画像がないすべての商品を取得する GROQ クエリを書いてください。",
  "marketplace.plugin.sanity.prompt.draftDoc":
    "「Spring release notes」というタイトルの、新しい記事のドキュメントを下書きしてください。",
  "marketplace.plugin.scrapecreators.tagline": "SNS の公開データ",
  "marketplace.plugin.scrapecreators.description":
    "Scrape Creators を使うと、エージェントは TikTok、Instagram、YouTube などの SNS から、公開されているプロフィール、投稿、コメントを読み取れます。サインイン時に、ユーザーはブラウザーで Scrape Creators の API キーを入力します。リクエストのたびに、アカウントのクレジットが使われます。",
  "marketplace.plugin.scrapecreators.app":
    "SNS の公開プロフィールと投稿を、ブラウザーでサインインする Scrape Creators の MCP サーバーで提供します。",
  "marketplace.plugin.scrapecreators.prompt.latestPosts":
    "Instagram の @nasa アカウントの、最新の 10 件の投稿を取得してください。",
  "marketplace.plugin.scrapecreators.prompt.followers":
    "@nike と @adidas の、TikTok のフォロワー数を比較してください。",
  "marketplace.plugin.scrapecreators.prompt.channelVideos":
    "YouTube の MKBHD チャンネルの最新の動画を要約してください。",
  "marketplace.plugin.searchatlas.tagline": "SEO、コンテンツ、広告のデータ",
  "marketplace.plugin.searchatlas.description":
    "Search Atlas を使うと、エージェントはサインイン中のユーザーの Search Atlas アカウントで、SEO、サイト監査、コンテンツ、PPC のデータを読み取れます。",
  "marketplace.plugin.searchatlas.app":
    "SEO、サイト監査、コンテンツ、PPC のデータを、ブラウザーでサインインする Search Atlas の MCP サーバーで提供します。",
  "marketplace.plugin.searchatlas.prompt.lostRank": "今週、私のサイトのキーワードで順位が下がったものはどれですか？",
  "marketplace.plugin.searchatlas.prompt.audit": "最新のサイト監査で、上位の課題をまとめてください。",
  "marketplace.plugin.searchatlas.prompt.outline":
    "ローカル SEO についてのブログ記事の、アウトラインを下書きしてください。",
  "marketplace.plugin.semrush.tagline": "SEO とトラフィックのデータ",
  "marketplace.plugin.semrush.description":
    "Semrush を使うと、エージェントはサインイン中のユーザーの Semrush アカウントで、キーワード、ドメイン、被リンク、トラフィックのデータを読み取れます。リクエストには、そのアカウントの API ユニットが使われます。",
  "marketplace.plugin.semrush.app":
    "キーワード、ドメイン、被リンク、トラフィックのデータを、ブラウザーでサインインする Semrush の MCP サーバーで提供します。",
  "marketplace.plugin.semrush.prompt.competitors": "オーガニック検索で notion.so と競合しているドメインはどれですか？",
  "marketplace.plugin.semrush.prompt.longTail":
    "ランニングシューズについての、難易度が低いロングテールのキーワードを探してください。",
  "marketplace.plugin.semrush.prompt.backlinks": "asana.com と monday.com の被リンクのプロファイルを比較してください。",
  "marketplace.plugin.seranking.tagline": "SEO データとサイト監査",
  "marketplace.plugin.seranking.description":
    "SE Ranking を使うと、エージェントはサインイン中のユーザーの SE Ranking アカウントで、キーワード、被リンク、競合、サイト監査のデータを読み取れます。",
  "marketplace.plugin.seranking.app":
    "キーワード、被リンク、競合、監査のデータを、ブラウザーでサインインする SE Ranking の MCP サーバーで提供します。",
  "marketplace.plugin.seranking.prompt.rankings": "今週、私が追跡しているキーワードの順位はどう動きましたか？",
  "marketplace.plugin.seranking.prompt.competitorKeywords":
    "最大の競合が上位に入っていて、私が入っていないキーワードはどれですか？",
  "marketplace.plugin.seranking.prompt.auditErrors": "最新のサイト監査で、最も深刻なエラーを一覧表示してください。",
  "marketplace.plugin.servicem8.tagline": "現場サービスのジョブ",
  "marketplace.plugin.servicem8.description":
    "ServiceM8 を使うと、エージェントはサインイン中のユーザーの ServiceM8 アカウントで、ジョブ、顧客、見積もり、スケジュールを調べて更新できます。",
  "marketplace.plugin.servicem8.app":
    "ジョブ、顧客、見積もり、スケジュールを、ブラウザーでサインインする ServiceM8 の MCP サーバーで提供します。",
  "marketplace.plugin.servicem8.prompt.tomorrow": "明日予定されているジョブはどれですか？",
  "marketplace.plugin.servicem8.prompt.openQuotes":
    "今月送った見積もりで、まだ承認されていないものを一覧表示してください。",
  "marketplace.plugin.servicem8.prompt.jobNote":
    "12 King Street の配管修理について、ジョブのメモを下書きしてください。",
  "marketplace.plugin.smartlead.tagline": "コールドメールのキャンペーン",
  "marketplace.plugin.smartlead.description":
    "Smartlead を使うと、エージェントはサインイン中のユーザーの Smartlead アカウントで、メールのキャンペーン、リード、送信アカウントを読み取って管理し、キャンペーンの統計と到達率を確認できます。",
  "marketplace.plugin.smartlead.app":
    "キャンペーン、リード、到達率を、ブラウザーでサインインする Smartlead の MCP サーバーで提供します。",
  "marketplace.plugin.smartlead.prompt.replyRates": "先週、返信率が最も高かったキャンペーンはどれですか？",
  "marketplace.plugin.smartlead.prompt.warmup": "ウォームアップに問題がある私のメールアカウントはどれですか？",
  "marketplace.plugin.smartlead.prompt.draftSequence":
    "新しいキャンペーン用に、3 ステップのフォローアップのシーケンスを下書きしてください。開始はしないでください。",
  "marketplace.plugin.snaptrade.tagline": "証券ポートフォリオのデータ",
  "marketplace.plugin.snaptrade.description":
    "SnapTrade を使うと、エージェントはサインイン中のユーザーが SnapTrade に接続した証券口座から、残高、ポジション、注文、口座の動きを読み取れます。このサーバーは読み取り専用で、取引はできません。",
  "marketplace.plugin.snaptrade.app":
    "残高、ポジション、注文、動きを、ブラウザーでサインインする SnapTrade の MCP サーバーで提供します。",
  "marketplace.plugin.snaptrade.prompt.positions":
    "接続しているすべての証券口座にわたる、私のポジションをまとめてください。",
  "marketplace.plugin.snaptrade.prompt.balances": "私の各証券口座に、現金はいくらありますか？",
  "marketplace.plugin.snaptrade.prompt.activity": "先月、どんな配当を受け取りましたか？",
  "marketplace.plugin.sonarqube.tagline": "コード品質とセキュリティの問題",
  "marketplace.plugin.sonarqube.description":
    "SonarQube Cloud を使うと、エージェントはサインイン中のユーザーの組織にあるプロジェクトの、問題、セキュリティホットスポット、クオリティゲートの状態、メトリクスを読み取れます。このアドレスは、SonarQube Cloud の EU リージョン用です。",
  "marketplace.plugin.sonarqube.app":
    "問題、セキュリティホットスポット、クオリティゲートを、ブラウザーでサインインする SonarQube Cloud の MCP サーバーで提供します。",
  "marketplace.plugin.sonarqube.prompt.qualityGate":
    "私のプロジェクトの main ブランチで、クオリティゲートは通りましたか？",
  "marketplace.plugin.sonarqube.prompt.criticalIssues":
    "私のプロジェクトで、まだ未解決の重大な問題を一覧表示してください。",
  "marketplace.plugin.sonarqube.prompt.hotspot":
    "私のプロジェクトの最新のセキュリティホットスポットを説明して、修正案を提案してください。",
  "marketplace.plugin.spacefast.tagline": "ページを Space として公開",
  "marketplace.plugin.spacefast.description":
    "Spacefast を使うと、エージェントはウェブサイト、レポート、ダッシュボードを Space として公開し、サインイン中のユーザーの Space を一覧表示して更新できます。",
  "marketplace.plugin.spacefast.app":
    "Space の公開と更新を、ブラウザーでサインインする Spacefast の MCP サーバーで提供します。",
  "marketplace.plugin.spacefast.prompt.publishReport": "このレポートを Space として公開してください。",
  "marketplace.plugin.spacefast.prompt.listSpaces": "私の Space を、最終更新日とあわせて一覧表示してください。",
  "marketplace.plugin.spacefast.prompt.bakerySite":
    "私のパン屋の 1 ページのウェブサイトを作って、Space として公開してください。",
  "marketplace.plugin.speko.tagline": "音声 AI エージェント",
  "marketplace.plugin.speko.description":
    "Speko を使うと、エージェントはサインイン中のユーザーの Speko アカウントで、音声 AI エージェントを作成して管理し、その通話、セッション、ナレッジベース、評価を読み取れます。",
  "marketplace.plugin.speko.app":
    "音声エージェント、通話、ナレッジベースを、ブラウザーでサインインする Speko の MCP サーバーで提供します。",
  "marketplace.plugin.speko.prompt.listAgents": "私の音声エージェントを、電話番号とあわせて一覧表示してください。",
  "marketplace.plugin.speko.prompt.todayCalls": "今日、サポートのエージェントが対応した通話をまとめてください。",
  "marketplace.plugin.speko.prompt.draftPrompt":
    "歯科の予約を受け付ける音声エージェント用の、システムプロンプトを下書きしてください。",
  "marketplace.plugin.square.tagline": "決済、注文、カタログ",
  "marketplace.plugin.square.description":
    "Square を使うと、エージェントはサインイン中の販売者の Square アカウントで、決済、注文、カタログの商品、顧客、在庫を読み取って管理できます。",
  "marketplace.plugin.square.app":
    "決済、注文、カタログ、顧客を、ブラウザーでサインインする Square の MCP サーバーで提供します。",
  "marketplace.plugin.square.prompt.sales": "昨日の売上の合計はいくらでしたか？",
  "marketplace.plugin.square.prompt.lowStock": "在庫が少なくなっているカタログの商品はどれですか？",
  "marketplace.plugin.square.prompt.regulars": "今月、5 回より多く来店した顧客は誰ですか？",
  "marketplace.plugin.statsig.tagline": "フィーチャーゲートと実験",
  "marketplace.plugin.statsig.description":
    "Statsig を使うと、エージェントは Statsig のプロジェクトで、フィーチャーゲート、ダイナミックコンフィグ、実験、メトリクスを調べ、プロジェクトのレビュールールが引き続き適用される変更を下書きできます。各ユーザーはブラウザーで自分の Statsig アカウントにサインインします。",
  "marketplace.plugin.statsig.app":
    "フィーチャーゲート、実験、メトリクスの照会と編集を、ブラウザーでサインインする Statsig の MCP サーバーで提供します。",
  "marketplace.plugin.statsig.prompt.staleGates":
    "1 か月以上前に全面公開されていて、整理できるフィーチャーゲートはどれですか？",
  "marketplace.plugin.statsig.prompt.experimentResults": "チェックアウトの実験のこれまでの結果をまとめてください。",
  "marketplace.plugin.statsig.prompt.gateDraft":
    "ベータ版の検索ページ用に、社内ユーザーだけを対象にした新しいフィーチャーゲートを下書きしてください。",
  "marketplace.plugin.sunsama.tagline": "1 日の計画とタスク",
  "marketplace.plugin.sunsama.description":
    "Sunsama を使うと、エージェントは 1 日の計画を読み取り、タスクとサブタスクを作成して更新し、チャンネルに整理できます。各ユーザーはブラウザーで自分の Sunsama アカウントにサインインします。",
  "marketplace.plugin.sunsama.app":
    "1 日の計画、タスク、サブタスクの管理を、ブラウザーでサインインする Sunsama の MCP サーバーで提供します。",
  "marketplace.plugin.sunsama.prompt.today": "今日の計画には何が入っていますか？時間はどのくらい計画されていますか？",
  "marketplace.plugin.sunsama.prompt.backlog": "バックログのタスクで、時間の見積もりがないものはどれですか？",
  "marketplace.plugin.sunsama.prompt.addTask":
    "明日、四半期の予算を確認するタスクを、見積もり 30 分で追加してください。",
  "marketplace.plugin.superhuman.tagline": "メールとカレンダー",
  "marketplace.plugin.superhuman.description":
    "Superhuman Mail を使うと、エージェントはサインイン中の Superhuman アカウントで、受信トレイを検索し、スレッドを読み取り、返信を下書きし、カレンダーの予定を調べられます。下書きは Superhuman Mail に表示され、ユーザーが確認できます。",
  "marketplace.plugin.superhuman.app":
    "受信トレイの検索、スレッドの読み取り、返信の下書き、カレンダーの照会を、ブラウザーでサインインする Superhuman の MCP サーバーで提供します。",
  "marketplace.plugin.superhuman.prompt.inboxSummary": "今朝の未読メールで、返信が必要なものを要約してください。",
  "marketplace.plugin.superhuman.prompt.findThread":
    "ローンチ日についての、デザイン会社との最新のスレッドを探してください。",
  "marketplace.plugin.superhuman.prompt.draftReply":
    "木曜の午後のミーティングを提案する、Anna への返信を下書きしてください。",
  "marketplace.plugin.superme.tagline": "経験豊富な人からのアドバイス",
  "marketplace.plugin.superme.description":
    "SuperMe を使うと、エージェントは専門家が自分の文章や仕事で学習させた AI プロフィールに質問し、その経験に基づく回答を得られます。各ユーザーはブラウザーで自分の SuperMe アカウントにサインインします。",
  "marketplace.plugin.superme.app":
    "専門家の AI プロフィールへの質問を、ブラウザーでサインインする SuperMe の MCP サーバーで提供します。",
  "marketplace.plugin.superme.prompt.pricingAdvice":
    "B2B のスタートアップを運営した人たちに、最初の価格をどう決めたか聞いてください。",
  "marketplace.plugin.superme.prompt.hiring":
    "最初のプラットフォームエンジニアの採用について、経験豊富なエンジニアリングマネージャーは何と言っていますか？",
  "marketplace.plugin.superme.prompt.fundraise":
    "シードラウンドを調達した人を探して、投資家向けの報告についてのアドバイスをまとめてください。",
  "marketplace.plugin.supermemory.tagline": "会話をまたぐ記憶",
  "marketplace.plugin.supermemory.description":
    "Supermemory を使うと、エージェントは事実や好みを保存し、あとで別の会話やツールで思い出せます。各ユーザーはブラウザーで自分の Supermemory アカウントにサインインします。",
  "marketplace.plugin.supermemory.app":
    "記憶の保存と呼び出しを、ブラウザーでサインインする Supermemory の MCP サーバーで提供します。",
  "marketplace.plugin.supermemory.prompt.recall": "コードレビューについての私の好みで、覚えていることは何ですか？",
  "marketplace.plugin.supermemory.prompt.save":
    "ステージングのデータベースが、来週、新しいリージョンに移ることを覚えておいてください。",
  "marketplace.plugin.supermemory.prompt.project": "先月、オンボーディングのプロジェクトについて何を決めましたか？",
  "marketplace.plugin.svelte.tagline": "Svelte と SvelteKit のドキュメント",
  "marketplace.plugin.svelte.description":
    "Svelte を使うと、エージェントは最新の Svelte 5 と SvelteKit のドキュメントを参照し、Svelte のコンポーネントの問題をチェックし、Playground のリンクを作れます。アカウントもキーも不要です。",
  "marketplace.plugin.svelte.app":
    "Svelte のドキュメント、コンポーネントのチェック、Playground のリンクを、サインイン不要の Svelte MCP サーバーで提供します。",
  "marketplace.plugin.svelte.prompt.runes":
    "このコンポーネントを、ストアから runes に移行するにはどうすればいいですか？",
  "marketplace.plugin.svelte.prompt.autofix":
    "この Svelte のコンポーネントに問題がないかチェックして、修正案を提案してください。",
  "marketplace.plugin.svelte.prompt.load":
    "SvelteKit のページで、サーバー側でデータを読み込むにはどうすればいいですか？",
  "marketplace.plugin.syncro.tagline": "MSP のチケットと資産",
  "marketplace.plugin.syncro.description":
    "Syncro を使うと、エージェントは Syncro の PSA と RMM のアカウントで、チケット、顧客、資産、請求書を読み取って更新できます。各ユーザーはブラウザーで自分の Syncro アカウントにサインインします。",
  "marketplace.plugin.syncro.app":
    "チケット、顧客、資産、請求書へのアクセスを、ブラウザーでサインインする Syncro の MCP サーバーで提供します。",
  "marketplace.plugin.syncro.prompt.openTickets": "3 日間、更新がない未解決のチケットはどれですか？",
  "marketplace.plugin.syncro.prompt.customerAssets":
    "顧客 Acme Dental の資産を、最後のチェックインとあわせて一覧表示してください。",
  "marketplace.plugin.syncro.prompt.ticketNote":
    "プリンターのチケットに、ここまでに行った手順をまとめたメモを下書きしてください。",
  "marketplace.plugin.tableau.tagline": "Tableau Cloud の分析",
  "marketplace.plugin.tableau.description":
    "Tableau を使うと、エージェントは Tableau Cloud で、サインイン中のユーザーの権限で、公開されているデータソースを見つけて照会し、ワークブック、ビュー、Pulse のメトリクスを読み取れます。各ユーザーはブラウザーで自分の Tableau Cloud のサイトにサインインします。",
  "marketplace.plugin.tableau.app":
    "データソースの照会、ワークブックとビューの検索、Pulse のメトリクスを、ブラウザーでサインインする Tableau の MCP サーバーで提供します。",
  "marketplace.plugin.tableau.prompt.salesRegion":
    "Superstore のデータソースで、前四半期に売上が最も高かった地域はどこですか？",
  "marketplace.plugin.tableau.prompt.findDashboard":
    "顧客の解約についてのダッシュボードを探して、オーナーを教えてください。",
  "marketplace.plugin.tableau.prompt.metricTrend":
    "週間アクティブユーザーのメトリクスは、過去 1 か月でどう変わりましたか？",
  "marketplace.plugin.tavily.tagline": "エージェント用のウェブ検索",
  "marketplace.plugin.tavily.description":
    "Tavily を使うと、エージェントはウェブを検索し、ページの内容を抽出し、サイトをクロールしたりマップにしたりできます。各ユーザーはブラウザーで自分の Tavily アカウントにサインインし、検索にはそのアカウントのクレジットが使われます。",
  "marketplace.plugin.tavily.app":
    "ウェブ検索、ページの抽出、サイトのクロールを、ブラウザーでサインインする Tavily の MCP サーバーで提供します。",
  "marketplace.plugin.tavily.prompt.news":
    "EU の AI 規制についての今週のニュースを検索して、出典付きで要約してください。",
  "marketplace.plugin.tavily.prompt.extract": "ベンダーの料金ページから、料金表を抽出してください。",
  "marketplace.plugin.tavily.prompt.siteMap":
    "ドキュメントのサイトをマップにして、認証についてのページを一覧表示してください。",
  "marketplace.plugin.tessie.tagline": "Tesla 車両のデータ",
  "marketplace.plugin.tessie.description":
    "Tessie を使うと、エージェントはユーザーの Tesla 車両の、バッテリー、充電、位置情報、走行履歴などの状態を読み取り、アカウントで許可されている車両のコマンドを送信できます。各ユーザーは、自分の Tessie アカウントのアクセストークンで接続します。トークンは車両を操作できるので、信頼できるエージェントにだけ渡してください。",
  "marketplace.plugin.tessie.app":
    "車両の状態、走行履歴、車両のコマンドを、アクセストークンを使う Tessie の MCP サーバーで提供します。",
  "marketplace.plugin.tessie.prompt.battery": "今、私の車のバッテリー残量と航続距離はどのくらいですか？",
  "marketplace.plugin.tessie.prompt.drives": "先週の走行を、距離と使った電力量とあわせてまとめてください。",
  "marketplace.plugin.tessie.prompt.charging": "今月、自宅でどのくらい充電しましたか？",
  "marketplace.plugin.tinyfish.tagline": "ウェブ検索とブラウジング",
  "marketplace.plugin.tinyfish.description":
    "TinyFish を使うと、エージェントはウェブを検索し、ページを取得し、サイトを操作してデータを抽出するブラウザーエージェントを実行できます。各ユーザーはブラウザーで自分の TinyFish アカウントにサインインし、ブラウザーとエージェントの実行にはそのアカウントのクレジットが使われます。",
  "marketplace.plugin.tinyfish.app":
    "ウェブ検索、ページの取得、ブラウザーエージェントを、ブラウザーでサインインする TinyFish の MCP サーバーで提供します。",
  "marketplace.plugin.tinyfish.prompt.comparePrices":
    "このノートパソコンのモデルの表示価格を、3 つの小売サイトで比較してください。",
  "marketplace.plugin.tinyfish.prompt.extractList":
    "このカンファレンスのサイトから、今後のイベントの名前と日付を集めてください。",
  "marketplace.plugin.tinyfish.prompt.search": "スタンディングデスクの最近のレビューを検索して、要約してください。",
  "marketplace.plugin.tradingview.tagline": "市場データと分析",
  "marketplace.plugin.tradingview.description":
    "TradingView を使うと、エージェントはサインイン中の TradingView アカウントで、価格やテクニカル指標など、銘柄の市場データと分析を読み取れます。取引はできません。",
  "marketplace.plugin.tradingview.app":
    "市場データとテクニカル分析を、ブラウザーでサインインする TradingView の MCP サーバーで提供します。",
  "marketplace.plugin.tradingview.prompt.symbolOverview": "AAPL の過去 1 か月の値動きの概要を教えてください。",
  "marketplace.plugin.tradingview.prompt.indicators": "BTCUSD の日足チャートで、RSI と移動平均線は何を示していますか？",
  "marketplace.plugin.tradingview.prompt.compare": "S&P 500 と Nasdaq 100 の年初来のパフォーマンスを比較してください。",
  "marketplace.plugin.transcriptapi.tagline": "YouTube の文字起こし",
  "marketplace.plugin.transcriptapi.description":
    "TranscriptAPI を使うと、エージェントは YouTube 動画の文字起こしを取得し、YouTube の動画とチャンネルを検索できます。各ユーザーはブラウザーで自分の TranscriptAPI アカウントにサインインし、リクエストにはそのアカウントのクレジットが使われます。",
  "marketplace.plugin.transcriptapi.app":
    "YouTube の文字起こしと動画の検索を、ブラウザーでサインインする TranscriptAPI の MCP サーバーで提供します。",
  "marketplace.plugin.transcriptapi.prompt.summarizeVideo":
    "この YouTube 動画の文字起こしを取得して、要点を要約してください。",
  "marketplace.plugin.transcriptapi.prompt.quotes":
    "この講演で、話し手が価格について話している箇所を、タイムスタンプ付きで探してください。",
  "marketplace.plugin.transcriptapi.prompt.channelVideos":
    "このチャンネルの最新の動画を、トピックとあわせて一覧表示してください。",
  "marketplace.plugin.truthifi.tagline": "投資口座のインサイト",
  "marketplace.plugin.truthifi.description":
    "Truthifi を使うと、エージェントはユーザーが連携した投資口座、保有資産、手数料、運用成績を読み取れます。アクセスは読み取り専用で、各ユーザーはブラウザーで自分の Truthifi アカウントにサインインします。",
  "marketplace.plugin.truthifi.app":
    "読み取り専用の投資口座のデータを、ブラウザーでサインインする Truthifi の MCP サーバーで提供します。",
  "marketplace.plugin.truthifi.prompt.allocation":
    "すべての口座にわたる、現在のアセットアロケーションはどうなっていますか？",
  "marketplace.plugin.truthifi.prompt.fees": "手数料が最も高い私のファンドはどれですか？",
  "marketplace.plugin.truthifi.prompt.performance": "今年の私のポートフォリオは、昨年と比べてどうでしたか？",
  "marketplace.plugin.turso.tagline": "Turso Cloud のデータベース",
  "marketplace.plugin.turso.description":
    "Turso を使うと、エージェントは Turso Cloud アカウントのデータベースを一覧表示して管理し、SQL を実行できます。各ユーザーはブラウザーで自分の Turso アカウントにサインインします。",
  "marketplace.plugin.turso.app":
    "データベースの管理と SQL クエリを、ブラウザーでサインインする Turso の MCP サーバーで提供します。",
  "marketplace.plugin.turso.prompt.listDbs":
    "私の Turso のデータベースを、稼働しているリージョンとあわせて一覧表示してください。",
  "marketplace.plugin.turso.prompt.schema": "app データベースのテーブルのスキーマを見せてください。",
  "marketplace.plugin.turso.prompt.query": "users テーブルから、過去 7 日間に登録したユーザーは何人か教えてください。",
  "marketplace.plugin.twilioDocs.tagline": "Twilio API のドキュメント",
  "marketplace.plugin.twilioDocs.description":
    "Twilio Docs を使うと、エージェントは Twilio のドキュメントを検索し、Messaging、Voice、Verify など、Twilio API の操作のパラメーターのスキーマを全文で読み取れます。アカウントもキーも不要です。",
  "marketplace.plugin.twilioDocs.app":
    "Twilio のドキュメントと API スキーマの検索を、サインイン不要の Twilio MCP サーバーで提供します。",
  "marketplace.plugin.twilioDocs.prompt.sendSms":
    "ステータスコールバック付きで SMS を送るには、Twilio API にどんなパラメーターが必要ですか？",
  "marketplace.plugin.twilioDocs.prompt.verify":
    "Twilio Verify で、電話番号の認証を開始して確認するにはどうすればいいですか？",
  "marketplace.plugin.twilioDocs.prompt.a2p": "米国で A2P 10DLC のメッセージを使うには、何を登録する必要がありますか？",
  "marketplace.plugin.typeform.tagline": "フォームと回答",
  "marketplace.plugin.typeform.description":
    "Typeform を使うと、エージェントはサインイン中のアカウントで、フォームを作成して編集し、フォームの回答を読み取って分析できます。各ユーザーはブラウザーで自分の Typeform アカウントにサインインします。",
  "marketplace.plugin.typeform.app":
    "フォームの作成と回答の分析を、ブラウザーでサインインする Typeform の MCP サーバーで提供します。",
  "marketplace.plugin.typeform.prompt.summarizeResponses":
    "今月の顧客フィードバックのフォームの回答を要約してください。",
  "marketplace.plugin.typeform.prompt.draftForm": "5 つの質問があるイベント登録フォームを下書きしてください。",
  "marketplace.plugin.typeform.prompt.lowScores": "6 点未満をつけた回答者は誰ですか？何と書いていましたか？",
  "marketplace.plugin.typefully.tagline": "SNS 投稿の下書き",
  "marketplace.plugin.typefully.description":
    "Typefully を使うと、エージェントはサインイン中のユーザーの SNS アカウント向けに、下書きの作成と編集、投稿キューの管理、投稿の予約ができます。各ユーザーはブラウザーで自分の Typefully アカウントにサインインします。",
  "marketplace.plugin.typefully.app":
    "下書きの作成、キューの管理、予約を、ブラウザーでサインインする Typefully の MCP サーバーで提供します。",
  "marketplace.plugin.typefully.prompt.threadDraft":
    "このリリースノートから、今週リリースしたことについてのスレッドを下書きしてください。",
  "marketplace.plugin.typefully.prompt.queue": "今後 7 日間の私のキューには、どんな投稿が入っていますか？",
  "marketplace.plugin.typefully.prompt.rewrite": "私の最新の下書きを、もっと短くわかりやすく書き直してください。",
  "marketplace.plugin.ubersuggest.tagline": "SEO のキーワードリサーチ",
  "marketplace.plugin.ubersuggest.description":
    "Ubersuggest を使うと、エージェントはキーワードのアイデア、検索ボリューム、ドメインのトラフィック、被リンク、サイト監査のデータを読み取れます。アクセスは読み取り専用で、各ユーザーはブラウザーで自分の Ubersuggest アカウントにサインインします。",
  "marketplace.plugin.ubersuggest.app":
    "キーワード、トラフィック、被リンク、サイト監査のデータを、ブラウザーでサインインする NP Digital の MCP サーバーで提供します。",
  "marketplace.plugin.ubersuggest.prompt.keywords":
    "プロジェクト管理ソフトのキーワードのアイデアを、検索ボリュームとあわせて探してください。",
  "marketplace.plugin.ubersuggest.prompt.competitor":
    "競合のドメインで、推定トラフィックが多い上位のページはどれですか？",
  "marketplace.plugin.ubersuggest.prompt.backlinks":
    "私のサイトの被リンクと、最も強い参照元のドメインをまとめてください。",
  "marketplace.plugin.upwork.tagline": "フリーランスの仕事と人材",
  "marketplace.plugin.upwork.description":
    "Upwork を使うと、エージェントはサインイン中の Upwork アカウントで、仕事とフリーランサーを検索し、求人の投稿を下書きし、提案と契約を確認できます。各ユーザーはブラウザーで自分の Upwork アカウントにサインインします。",
  "marketplace.plugin.upwork.app":
    "仕事と人材の検索、求人の投稿の下書き、提案の確認を、ブラウザーでサインインする Upwork の MCP サーバーで提供します。",
  "marketplace.plugin.upwork.prompt.findTalent":
    "レビューの評価が高く、時給が 80 ドル未満のフリーランスの React 開発者を探してください。",
  "marketplace.plugin.upwork.prompt.draftJob": "2 週間のロゴデザインのプロジェクトの、求人の投稿を下書きしてください。",
  "marketplace.plugin.upwork.prompt.proposals": "私のデータ入力の仕事への提案をまとめて、順位をつけてください。",
  "marketplace.plugin.videogen.tagline": "AI による動画の作成",
  "marketplace.plugin.videogen.description":
    "VideoGen を使うと、エージェントはサインイン中の VideoGen アカウントで、台本やプロンプトから、動画、画像、ナレーション、音楽を作成できます。各ユーザーはブラウザーで自分の VideoGen アカウントにサインインします。",
  "marketplace.plugin.videogen.app":
    "動画、画像、ナレーションの生成を、ブラウザーでサインインする VideoGen の MCP サーバーで提供します。",
  "marketplace.plugin.videogen.prompt.explainer": "この商品の説明から、60 秒の解説動画を作ってください。",
  "marketplace.plugin.videogen.prompt.voiceover":
    "この台本のナレーションを、落ち着いたわかりやすい声で作成してください。",
  "marketplace.plugin.videogen.prompt.socialClip": "このブログ記事を、SNS 向けの短い縦型動画にしてください。",
  "marketplace.plugin.vidiq.tagline": "YouTube のリサーチと分析",
  "marketplace.plugin.vidiq.description":
    "vidIQ を使うと、エージェントは YouTube のチャンネルと動画の統計、キーワードのデータ、トレンドを読み取れます。アクセスは読み取り専用で、各ユーザーはブラウザーで自分の vidIQ アカウントにサインインします。",
  "marketplace.plugin.vidiq.app":
    "YouTube のチャンネル分析とキーワードリサーチを、ブラウザーでサインインする vidIQ の MCP サーバーで提供します。",
  "marketplace.plugin.vidiq.prompt.topVideos": "過去 90 日間で、再生回数が最も多かった私の動画はどれですか？",
  "marketplace.plugin.vidiq.prompt.keywords":
    "家庭用エスプレッソについての動画の、キーワードのアイデアを、競合状況とあわせて探してください。",
  "marketplace.plugin.vidiq.prompt.competitors": "私のチャンネルの成長を、似た 2 つのチャンネルと比較してください。",
  "marketplace.plugin.webflow.tagline": "サイトと CMS のコンテンツ",
  "marketplace.plugin.webflow.description":
    "Webflow を使うと、エージェントはサインイン中のユーザーが許可した Webflow のワークスペースで、サイト、ページ、CMS コレクションを読み取って更新できます。各ユーザーはブラウザーで自分の Webflow アカウントにサインインします。",
  "marketplace.plugin.webflow.app":
    "サイト、ページ、CMS の管理を、ブラウザーでサインインする Webflow の MCP サーバーで提供します。",
  "marketplace.plugin.webflow.prompt.cmsItems":
    "ブログのコレクションにある下書きのアイテムを、最終編集日とあわせて一覧表示してください。",
  "marketplace.plugin.webflow.prompt.seoCheck": "私のサイトで、メタディスクリプションがないページはどれですか？",
  "marketplace.plugin.webflow.prompt.draftPost": "これらのメモから、CMS にブログ記事の下書きを作成してください。",
  "marketplace.plugin.wellnessproject.tagline": "フィットネスと健康のデータ",
  "marketplace.plugin.wellnessproject.description":
    "Wellness Project を使うと、エージェントはサインイン中のアカウントで、ワークアウト、栄養、睡眠、体の指標、ウェアラブルのデータを読み取り、記録できます。各ユーザーはブラウザーで自分の Wellness Project アカウントにサインインします。",
  "marketplace.plugin.wellnessproject.app":
    "ワークアウト、栄養、睡眠、ウェアラブルのデータを、ブラウザーでサインインする Wellness Project の MCP サーバーで提供します。",
  "marketplace.plugin.wellnessproject.prompt.trainingWeek": "今週のトレーニング量を、先週と比べてまとめてください。",
  "marketplace.plugin.wellnessproject.prompt.sleepTrend": "過去 1 か月で、私の睡眠はどう変わりましたか？",
  "marketplace.plugin.wellnessproject.prompt.logWorkout":
    "今日のワークアウトを記録してください。スクワットを 100 kg で 5 回を 5 セットです。",
  "marketplace.plugin.whop.tagline": "デジタル商品とメンバーシップ",
  "marketplace.plugin.whop.description":
    "Whop を使うと、エージェントはサインイン中の Whop アカウントで、商品、メンバーシップ、支払いなどのライブデータを読み取って変更し、Whop の開発者向けドキュメントを検索できます。各ユーザーはブラウザーで自分の Whop アカウントにサインインします。",
  "marketplace.plugin.whop.app":
    "Whop のライブデータとドキュメントの検索を、ブラウザーでサインインする Whop の MCP サーバーで提供します。",
  "marketplace.plugin.whop.prompt.members": "私の各商品に、有効なメンバーシップはいくつありますか？",
  "marketplace.plugin.whop.prompt.revenue": "過去 30 日間の支払いを、商品別にまとめてください。",
  "marketplace.plugin.whop.prompt.apiDocs":
    "私のアプリで、Whop の Webhook を検証するにはどうすればいいですか？ドキュメントを確認してください。",
  "marketplace.plugin.windsor.tagline": "複数のソースからのマーケティングデータ",
  "marketplace.plugin.windsor.description":
    "Windsor.ai を使うと、エージェントはユーザーの Windsor.ai アカウントに接続された Google Ads、Meta Ads、GA4、HubSpot などのソースから、マーケティングと分析のデータを照会できます。各ユーザーはブラウザーで自分の Windsor.ai アカウントにサインインします。",
  "marketplace.plugin.windsor.app":
    "マーケティングと分析のデータの照会を、ブラウザーでサインインする Windsor.ai の MCP サーバーで提供します。",
  "marketplace.plugin.windsor.prompt.adSpend":
    "先月の広告費とコンバージョンを、Google Ads と Meta Ads で比較してください。",
  "marketplace.plugin.windsor.prompt.campaigns": "今四半期、獲得単価が最も高かったキャンペーンはどれですか？",
  "marketplace.plugin.windsor.prompt.traffic": "過去 30 日間の GA4 のセッションを、チャンネル別にまとめてください。",
  "marketplace.plugin.withings.tagline": "健康の測定値",
  "marketplace.plugin.withings.description":
    "Withings を使うと、エージェントはユーザーの体重、体組成、血圧、睡眠、活動のデータを読み取り、ユーザーが承認したあとで測定値を記録できます。有効な Withings+ のメンバーシップが必要で、各ユーザーはブラウザーで自分の Withings アカウントにサインインします。",
  "marketplace.plugin.withings.app":
    "体重、血圧、睡眠、活動のデータを、ブラウザーでサインインする Withings の MCP サーバーで提供します。",
  "marketplace.plugin.withings.prompt.weightTrend": "過去 3 か月で、私の体重はどう変わりましたか？",
  "marketplace.plugin.withings.prompt.bloodPressure": "先月の私の血圧の測定値を、医師に見せるためにまとめてください。",
  "marketplace.plugin.withings.prompt.sleepSteps": "8,000 歩より多く歩いた日は、よく眠れていましたか？",
  "marketplace.plugin.wix.tagline": "Wix のサイトと開発者向けドキュメント",
  "marketplace.plugin.wix.description":
    "Wix を使うと、エージェントは Wix の開発者向けドキュメントを検索し、サインイン中のアカウントのサイトを一覧表示し、選んだサイトで Wix の API を呼び出せます。各ユーザーはブラウザーで自分の Wix アカウントにサインインします。",
  "marketplace.plugin.wix.app":
    "Wix のドキュメントの検索、サイトの検索、サイトの API の呼び出しを、ブラウザーでサインインする Wix の MCP サーバーで提供します。",
  "marketplace.plugin.wix.prompt.listSites":
    "私の Wix アカウントのサイトを、最終公開日とあわせて一覧表示してください。",
  "marketplace.plugin.wix.prompt.apiDocs":
    "Wix の REST API で、ストアの商品を照会するにはどうすればいいですか？リクエストの例を見せてください。",
  "marketplace.plugin.wix.prompt.bookings":
    "私のサイトでは、どの Bookings のサービスを提供していますか？料金はそれぞれいくらですか？",
  "marketplace.plugin.wordpress.tagline": "WordPress.com のサイトと投稿",
  "marketplace.plugin.wordpress.description":
    "WordPress.com を使うと、エージェントはサインイン中のアカウントのサイトで、投稿、ページ、コメント、サイトの設定を読み取り、コンテンツを下書きできます。各ユーザーはブラウザーで自分の WordPress.com アカウントにサインインし、フルアクセスか読み取り専用かを選びます。",
  "marketplace.plugin.wordpress.app":
    "サイト、投稿、コメントへのアクセスを、ブラウザーでサインインする WordPress.com の MCP サーバーで提供します。",
  "marketplace.plugin.wordpress.prompt.recentPosts": "最近の私の投稿を 10 件、公開状況とあわせて一覧表示してください。",
  "marketplace.plugin.wordpress.prompt.comments": "私のサイトで、承認待ちのコメントはどれですか？",
  "marketplace.plugin.wordpress.prompt.draftPost":
    "春の営業時間についての投稿を下書きしてください。公開はしないでください。",
  "marketplace.plugin.workable.tagline": "採用パイプラインと人事",
  "marketplace.plugin.workable.description":
    "Workable を使うと、エージェントはサインイン中のアカウントで、求人、候補者、パイプラインの段階を調べ、従業員と休暇の記録を読み取れます。エージェントが見られるものと操作できるものは、サインイン中のユーザーの Workable の権限で制限されます。",
  "marketplace.plugin.workable.app":
    "求人、候補者、人事の記録へのアクセスを、ブラウザーでサインインする Workable の MCP サーバーで提供します。",
  "marketplace.plugin.workable.prompt.openJobs": "募集中の求人を、各段階の候補者数とあわせて一覧表示してください。",
  "marketplace.plugin.workable.prompt.candidateSummary":
    "バックエンドエンジニアの求人で、面接の段階にいる候補者をまとめてください。",
  "marketplace.plugin.workable.prompt.timeOff": "来週、チームで休暇を取っているのは誰ですか？",
  "marketplace.plugin.workos.tagline": "認証と SSO の管理",
  "marketplace.plugin.workos.description":
    "WorkOS を使うと、エージェントはサインイン中の WorkOS ワークスペースで、組織、ユーザー、SSO 接続、ディレクトリを管理し、最近のサインインの動きを確認できます。エージェントはユーザー自身のダッシュボードのロールで動作し、デフォルトではサンドボックス環境を使います。",
  "marketplace.plugin.workos.app":
    "組織、ユーザー、SSO、ディレクトリの管理を、ブラウザーでサインインする WorkOS の MCP サーバーで提供します。",
  "marketplace.plugin.workos.prompt.draftSso": "まだ下書きの状態の SSO 接続はどれですか？どの組織のものですか？",
  "marketplace.plugin.workos.prompt.directorySync": "過去 1 週間、同期されていないディレクトリはどれですか？",
  "marketplace.plugin.workos.prompt.signInActivity": "過去 24 時間の、不審なサインインの試行を見せてください。",
  "marketplace.plugin.wpvibe.tagline": "セルフホストの WordPress の管理",
  "marketplace.plugin.wpvibe.description":
    "WPVibe を使うと、エージェントは WPVibe プラグインを実行しているセルフホストの WordPress サイトで、投稿、メディア、SEO のフィールド、WooCommerce のデータ、テーマのファイルを読み取って編集できます。各ユーザーはブラウザーで自分の WPVibe アカウントにサインインし、自分のサイトを承認します。",
  "marketplace.plugin.wpvibe.app":
    "WordPress のコンテンツ、メディア、ストアへのアクセスを、ブラウザーでサインインする WPVibe の MCP サーバーで提供します。",
  "marketplace.plugin.wpvibe.prompt.seoAudit": "公開済みの投稿で、メタディスクリプションがないものはどれですか？",
  "marketplace.plugin.wpvibe.prompt.draftPage":
    "これらのメモから会社概要のページを下書きして、下書きとして保存してください。",
  "marketplace.plugin.wpvibe.prompt.lowStock": "在庫が 5 個未満の WooCommerce の商品を一覧表示してください。",
  "marketplace.plugin.ynab.tagline": "予算と支出の見直し",
  "marketplace.plugin.ynab.description":
    "YNAB を使うと、エージェントはサインイン中のアカウントの、予算、カテゴリー、口座、取引を読み取り、支出や計画についての質問に答えられます。各ユーザーはブラウザーで自分の YNAB アカウントにサインインします。",
  "marketplace.plugin.ynab.app":
    "予算、カテゴリー、取引の照会を、ブラウザーでサインインする YNAB の MCP サーバーで提供します。",
  "marketplace.plugin.ynab.prompt.overspent": "今月、使いすぎているカテゴリーはどれですか？",
  "marketplace.plugin.ynab.prompt.dining": "過去 3 か月、それぞれの月に外食にいくら使いましたか？",
  "marketplace.plugin.ynab.prompt.uncategorized": "過去 2 週間の取引で、カテゴリーがないものを一覧表示してください。",
  "marketplace.plugin.you.tagline": "ウェブ検索とリサーチ",
  "marketplace.plugin.you.description":
    "You.com を使うと、エージェントはウェブを検索し、ページの内容を読み取り、出典付きで複数ステップのリサーチを実行できます。各ユーザーはブラウザーで自分の You.com アカウントにサインインします。",
  "marketplace.plugin.you.app":
    "ウェブ検索、ページの内容、リサーチを、ブラウザーでサインインする You.com の MCP サーバーで提供します。",
  "marketplace.plugin.you.prompt.news": "今月、EU の AI 規制で何が変わりましたか？出典も示してください。",
  "marketplace.plugin.you.prompt.compare":
    "マネージドの Postgres を提供する大手 3 社の、現在の料金を比較してください。",
  "marketplace.plugin.you.prompt.readPage": "この記事を読んで、主な主張を要約してください。",
  "marketplace.plugin.zapier.tagline": "連携したアプリをまたぐアクション",
  "marketplace.plugin.zapier.description":
    "Zapier を使うと、エージェントはサインイン中のユーザーが Zapier で連携したアプリで、スプレッドシートの行を探したり、メールを下書きしたりといったアクションを実行できます。各ユーザーはブラウザーで自分の Zapier アカウントにサインインし、エージェントが使えるアクションを選びます。",
  "marketplace.plugin.zapier.app":
    "連携したアプリでのアクションを、ブラウザーでサインインする Zapier の MCP サーバーで提供します。",
  "marketplace.plugin.zapier.prompt.listActions": "今、私のために使える Zapier のアクションはどれですか？",
  "marketplace.plugin.zapier.prompt.findRow": "注文のスプレッドシートから、注文 1042 の行を探してください。",
  "marketplace.plugin.zapier.prompt.draftEmail":
    "デザインチームからの最新のメッセージへの Gmail の返信を下書きしてください。送信はしないでください。",
  "marketplace.plugin.zoominfo.tagline": "B2B の企業と連絡先のデータ",
  "marketplace.plugin.zoominfo.description":
    "ZoomInfo を使うと、エージェントは ZoomInfo のデータで、企業と連絡先を調べ、アカウントのレコードをエンリッチし、購買のシグナルを見つけられます。各ユーザーはブラウザーで自分の ZoomInfo アカウントにサインインし、データはアカウントのプランと権限の範囲に限られます。",
  "marketplace.plugin.zoominfo.app":
    "企業と連絡先の検索とエンリッチメントを、ブラウザーでサインインする ZoomInfo の MCP サーバーで提供します。",
  "marketplace.plugin.zoominfo.prompt.companyProfile":
    "Acme Robotics のプロフィールを教えてください。規模、業種、最近の資金調達が知りたいです。",
  "marketplace.plugin.zoominfo.prompt.findContacts":
    "ポーランドにある、従業員が 500 人より多い物流会社の IT 責任者を探してください。",
  "marketplace.plugin.zoominfo.prompt.intent":
    "私のリストのアカウントで、データウェアハウスのツールに関心を示しているのはどれですか？",
  "marketplace.plugin.figma.auth.desktopApp": "Figma デスクトップアプリ",
  "marketplace.plugin.render.hint.apiKey": "Render Account settings → API keys",
  "marketplace.plugin.posthog.hint.apiKey": "PostHog Project settings → Personal API keys",
  "marketplace.plugin.openpanel.hint.mcpToken":
    "OpenPanel Settings → API Clients で、読み取りまたはルートのクライアントを作成し、その MCP トークンをコピーしてください。",
  "marketplace.plugin.airtable.hint.apiKey": "Airtable account page → API",
  "marketplace.plugin.firecrawl.hint.apiKey": "Firecrawl dashboard → API keys",
  "marketplace.plugin.braveSearch.hint.apiKey": "Brave Search API dashboard → API keys",
  "marketplace.plugin.resend.hint.apiKey": "Resend dashboard → API keys",
  "marketplace.plugin.postiz.hint.apiKey": "Postiz Settings › Developers › Your API key",
  "marketplace.plugin.coinmarketcap.hint.apiKey":
    "CoinMarketCap で API > Dashboard > API Keys を開き、キーをコピーしてください。",
  "marketplace.plugin.hevy.hint.apiKey":
    "hevy.com で Settings > Developer を開き、API キーを作成してください。Hevy Pro が必要です。",
  "marketplace.plugin.highlevel.hint.token":
    "HighLevel のサブアカウントで Settings > Private Integrations を開き、トークンを作成してください。",
  "marketplace.plugin.highlevel.hint.locationId":
    "HighLevel のサブアカウントで Settings > Business Profile を開き、Location ID をコピーしてください。",
  "marketplace.plugin.hubspot.hint.serviceKey":
    "HubSpot で Development > Keys > Service keys を開き、必要な CRM スコープでキーを作成してコピーしてください。プライベートアプリのアクセストークンも使えます。",
  "marketplace.plugin.tessie.hint.accessToken":
    "Tessie で Settings > Developer を開き、アクセストークンを作成してください。",
  "marketplace.auth.apiKey": "API キー",
  "marketplace.auth.personalApiKey": "個人用 API キー",
  "marketplace.auth.createKey": "キーを作成",
  "marketplace.auth.mcpToken": "MCP トークン",
  "marketplace.auth.getToken": "トークンを取得",
  "marketplace.auth.privateIntegrationToken": "Private Integration トークン",
  "marketplace.auth.createToken": "トークンを作成",
  "marketplace.auth.locationId": "ロケーション ID",
  "marketplace.auth.serviceKey": "サービスキー",
  "marketplace.auth.accessToken": "アクセストークン",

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
} as const satisfies PartialTranslation<typeof source>;

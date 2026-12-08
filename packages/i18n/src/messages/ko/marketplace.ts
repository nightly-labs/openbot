import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/marketplace";

export const messages = {
  "marketplace.category.coding": "코딩",
  "marketplace.category.design": "디자인",
  "marketplace.category.dataAnalytics": "데이터 및 분석",
  "marketplace.category.documents": "문서",
  "marketplace.category.productivity": "생산성",
  "marketplace.category.research": "리서치",
  "marketplace.category.automation": "자동화",
  "marketplace.category.other": "기타",
  "marketplace.loadFailed": "마켓플레이스를 불러올 수 없어요.",
  "marketplace.loading.skills": "스킬 불러오는 중",
  "marketplace.loading.agents": "에이전트 불러오는 중",
  "marketplace.noMatch.skills": "검색과 일치하는 스킬이 없어요.",
  "marketplace.noMatch.agents": "검색과 일치하는 에이전트가 없어요.",
  "marketplace.loadMore": "더 보기",
  "marketplace.version": "버전 {version}",
  "marketplace.title": "마켓플레이스",
  "marketplace.kinds": "마켓플레이스 콘텐츠 유형",
  "marketplace.tab.agents": "에이전트",
  "marketplace.tab.skills": "스킬",
  "marketplace.description.apps": "에이전트가 사용하는 도구와 서비스를 연결하세요.",
  "marketplace.description.agents": "자체 지침과 스킬을 갖춘 바로 사용할 수 있는 에이전트입니다.",
  "marketplace.description.skills": "에이전트에게 작업이나 도구 사용법을 알려 주는 지침입니다.",
  "marketplace.plugins.missing": "이 플러그인은 OpenBot 카탈로그에 없어요.",
  "marketplace.agents.loadingDetail": "에이전트 상세 정보 불러오는 중…",
  "marketplace.agents.skills": "스킬",
  "marketplace.agents.routines": "루틴",
  "marketplace.agents.routineInactive": "비활성",
  "marketplace.agents.by": "제작: {name}",
  "marketplace.agents.routineCount": { other: "루틴 {count}개" },
  "marketplace.agents.yours": "내 에이전트",
  "marketplace.agents.all": "모든 에이전트",
  "marketplace.agents.missing": "이 에이전트는 마켓플레이스에 없어요.",
  "marketplace.agents.trust.reviewed": "다른 OpenBot 사용자가 만들었어요. 공개 전에 OpenBot이 검토했어요.",
  "marketplace.agents.trust.reviewedBeforeAdd":
    "다른 OpenBot 사용자가 만들었어요. 공개 전에 OpenBot이 검토했어요.추가하면 나를 대신해 작업할 수 있어요.",
  "marketplace.agents.trust.pending": "OpenBot이 검토하기 전에 제작자가 공유했어요.",
  "marketplace.agents.trust.pendingBeforeAdd":
    "OpenBot이 검토하기 전에 제작자가 공유했어요.추가하면 나를 대신해 작업할 수 있어요.",
  "marketplace.agents.source.pending": "아직 검토 안 됨",
  "marketplace.skill.loading": "스킬 불러오는 중",
  "marketplace.try.readFailed": "OpenBot이 이 에이전트의 스킬을 읽지 못했어요. 다시 시도해 주세요.",
  "marketplace.try.enable": "체험하려면 에이전트 설정에서 이 스킬을 켜 주세요.",
  "marketplace.try.repair": "체험하려면 에이전트 설정에서 이 스킬을 복구해 주세요.",
  "marketplace.try.update": "이 버전을 체험하려면 스킬을 업데이트해 주세요.",
  "marketplace.try.composerUnavailable": "에이전트 입력창을 사용할 수 없어요.",
  "marketplace.open": "{name} 열기",
  "marketplace.tab.apps": "앱",
  "marketplace.crumbs.label": "위치",
  "marketplace.search.label": "마켓플레이스 검색",
  "marketplace.search.placeholder": "검색",
  "marketplace.installs": { other: "설치 {installs}회" },
  "marketplace.filter.clear": "필터 지우기",
  "marketplace.noMatch.apps": "검색과 일치하는 앱이 없어요.",
  "marketplace.noMatch.filters": "필터와 일치하는 항목이 없어요.",
  "marketplace.noMatch.showAgents": { other: "에이전트 {count}개 보기" },
  "marketplace.noMatch.showApps": { other: "앱 {count}개 보기" },
  "marketplace.noMatch.showSkills": { other: "스킬 {count}개 보기" },
  "marketplace.empty.agents": "마켓플레이스에 에이전트가 아직 없어요.",
  "marketplace.empty.apps": "마켓플레이스에 앱이 아직 없어요.",
  "marketplace.empty.skills": "마켓플레이스에 스킬이 아직 없어요.",
  "marketplace.properties.creator": "제작자",
  "marketplace.properties.category": "카테고리",
  "marketplace.properties.version": "버전",
  "marketplace.properties.updated": "업데이트",
  "marketplace.properties.installs": "설치 수",
  "marketplace.agent.add": "추가",
  "marketplace.agent.addNamed": "{name} 추가",
  "marketplace.agent.addAgent": "에이전트 추가",
  "marketplace.agent.added": "추가됨",
  "marketplace.agent.updateAvailable": "업데이트 가능",
  "marketplace.agent.update": "업데이트",
  "marketplace.agent.openChat": "채팅 열기",
  "marketplace.app.connect": "연결",
  "marketplace.app.reconnect": "다시 연결",
  "marketplace.app.connectNamed": "{name} 연결",
  "marketplace.app.reconnectNamed": "{name} 다시 연결",
  "marketplace.app.connected": "연결됨",
  "marketplace.app.attention": "확인 필요",
  "marketplace.app.partialTitle": "{name}이(가) 완료되지 않았어요",
  "marketplace.app.partialDescription": "일부 앱 또는 스킬이 설치되지 않았어요. 다시 연결하면 설치돼요.",
  "marketplace.app.pausedTitle": "{name}이(가) 꺼져 있어요",
  "marketplace.app.pausedDescription": "에이전트가 {name}의 도구를 받지 못해요. 다시 연결하면 켜져요.",
  "marketplace.app.notConnected": "연결 안 됨",
  "marketplace.app.paused": "일시 중지됨",
  "marketplace.app.custom": "MCP 서버",
  "marketplace.app.githubTagline": "저장소, 이슈, 풀 리퀘스트",
  "marketplace.app.onePasswordTagline": "공유한 로그인 정보로 사이트에 로그인",
  "marketplace.app.slackTagline": "Slack 멘션 및 다이렉트 메시지",
  "marketplace.app.discordTagline": "Discord 멘션 및 다이렉트 메시지",
  "marketplace.app.telegramTagline": "Telegram 그룹 및 다이렉트 채팅",
  "marketplace.app.whatsappTagline": "WhatsApp의 내 채팅 및 허용한 사람",
  "marketplace.app.bitwardenTagline": "공유 폴더의 로그인 정보로 사이트에 로그인",
  "marketplace.app.protonPassTagline": "공유 보관함의 로그인 정보로 사이트에 로그인",
  "marketplace.xApp.title": "X",
  "marketplace.xApp.tagline": "X에서 @openbot_을 멘션해 게시물에 답글을 달면 에이전트가 작업합니다",
  "marketplace.xApp.description":
    "X는 이 서버에 에이전트 하나를 추가하며, 이 에이전트의 이름도 X입니다. X에서 아무 게시물에나 답글을 달고 @openbot_을 멘션해 원하는 작업을 적으세요. 요약, 번역, 답글 초안 작성, 메모 저장, 리마인더 설정을 할 수 있습니다. Chrome용 OpenBot 확장 프로그램이 게시물을 읽어 X 에이전트에 보내고, 내 답글은 평소처럼 X에 게시됩니다. 응답은 OpenBot의 X 채팅에서 기다립니다. X 에이전트는 X에서 게시, 좋아요, 팔로우, 메시지 전송을 하지 않습니다.",
  "marketplace.xApp.developer": "OpenBot",
  "marketplace.xApp.notSetUp": "설정 안 됨",
  "marketplace.xApp.setUp": "설정",
  "marketplace.xApp.howTitle": "작동 방식",
  "marketplace.xApp.howReplyTitle": "X에서 답글 달기.",
  "marketplace.xApp.howReply":
    "아무 게시물에나 답글을 달고 @openbot_을 멘션해 원하는 작업을 적으세요. 예: “@openbot_ 이거 요약해 줘”.",
  "marketplace.xApp.howSendTitle": "확장 프로그램이 보냅니다.",
  "marketplace.xApp.howSend":
    "Chrome용 OpenBot이 게시물과 그 위의 게시물을 읽어 X 에이전트에 보냅니다. 내 답글은 평소처럼 X에 게시됩니다.",
  "marketplace.xApp.howWorkTitle": "X가 작업합니다.",
  "marketplace.xApp.howWork": "응답은 OpenBot의 X 채팅에서 기다립니다. X에는 OpenBot의 내용이 표시되지 않습니다.",
  "marketplace.xApp.agentTitle": "에이전트",
  "marketplace.xApp.agentDescription": "X는 X에서 보낸 각 게시물에 자체 채팅에서 답합니다.",
  "marketplace.xApp.extensionTitle": "Chrome에서",
  "marketplace.xApp.extensionDescription": "X는 Chrome용 OpenBot 확장 프로그램을 통해서만 작동합니다.",
  "marketplace.xApp.extensionName": "Chrome용 OpenBot",
  "marketplace.xApp.extensionNote":
    "사이드 패널을 열고 이 서버에 로그인하세요. @openbot_으로 답글을 달 때만 게시물을 읽습니다.",
  "marketplace.xApp.getExtension": "확장 프로그램 받기",
  "marketplace.xApp.stepExtension": "확장 프로그램",
  "marketplace.xApp.stepAgent": "에이전트",
  "marketplace.xApp.next": "다음",
  "marketplace.xApp.extensionStepTitle": "Chrome에 OpenBot 추가",
  "marketplace.xApp.extensionStepDescription":
    "확장 프로그램은 @openbot_으로 답글을 달 때 X의 게시물을 읽어 이 서버로 보냅니다.",
  "marketplace.xApp.extensionStepStore": "Chrome Web Store에서 OpenBot 페이지 열기",
  "marketplace.xApp.extensionStepAdd": "“Chrome에 추가” 클릭",
  "marketplace.xApp.extensionStepSignIn": "OpenBot 사이드 패널을 열고 이 서버에 로그인",
  "marketplace.xApp.agentStepTitle": "X 에이전트 추가",
  "marketplace.xApp.agentStepDescription": "X는 X에서 보낸 게시물을 받습니다. OpenBot이 이 서버에 추가합니다.",
  "marketplace.xApp.agentDoesReceive": "X에서 @openbot_으로 답글을 단 모든 게시물을 받습니다",
  "marketplace.xApp.agentDoesWork": "요약, 번역, 답글 초안 작성, 메모 저장, 리마인더 설정",
  "marketplace.xApp.agentDoesNoPost": "X에 게시하지 않습니다. 응답은 채팅에서 기다립니다",
  "marketplace.xApp.addAgent": "에이전트 추가",
  "marketplace.xApp.doneTitle": "X 준비 완료",
  "marketplace.xApp.doneDescription":
    "X에서 게시물에 답글을 달고 @openbot_을 멘션하세요. 응답은 X 채팅에서 기다립니다.",
  "marketplace.app.onePasswordCategory": "로그인 및 자격 증명 관리",
  "marketplace.app.yourApps": "내 앱",
  "marketplace.app.off": "꺼짐",
  "marketplace.app.addCustom": "사용자 지정 추가",
  "marketplace.app.server": "서버",
  "marketplace.app.command": "명령",
  "marketplace.app.address": "주소",
  "marketplace.app.disconnect.title": "{name} 연결 해제",
  "marketplace.app.disconnect.description":
    "이 컴퓨터에서 {name}과(와) 해당 스킬을 제거해요. 나중에 다시 연결할 수 있어요.",
  "marketplace.app.disconnect.action": "연결 해제",
  "marketplace.app.remove.title": "서버 제거",
  "marketplace.app.remove.description": "에이전트가 더 이상 이 서버를 사용할 수 없어요. 서버 설정은 삭제돼요.",
  "marketplace.app.remove.action": "제거",
  "marketplace.app.remove.confirmTitle": "{name}을(를) 제거할까요?",
  "marketplace.app.remove.keep": "유지",
  "marketplace.app.replace.title": "{server}을(를) 바꿀까요?",
  "marketplace.app.replace.description":
    "{server}(이)라는 서버가 이미 있지만 {name}이(가) 아닙니다. {name}(으)로 바꿀까요? 주소와 저장된 키가 삭제됩니다.",
  "marketplace.app.replace.action": "바꾸기",
  "marketplace.app.connection": "연결",
  "marketplace.app.access.use": "사용 가능",
  "marketplace.app.access.noAgents": "에이전트 없음",
  "marketplace.app.access.agentsOf": "{name}을(를) 사용할 수 있는 에이전트",
  "marketplace.app.access.chooseAgents": "{name}: {summary}. 에이전트 선택",
  "marketplace.app.access.level": "{name}에 대한 {role}의 접근 권한",
  "marketplace.app.setup.account": "브라우저에서 {name} 계정으로 로그인해요.",
  "marketplace.app.setup.key": "{name} 계정의 API 키가 필요해요.",
  "marketplace.app.setup.keySaved": "{field}: {host}에 저장돼 있어요.",
  "marketplace.app.account.removeDescription": "OpenBot이 {host}에 있는 이 계정의 로그인 정보를 삭제해요.",
  "marketplace.app.setup.desktop": "{name} 데스크톱 앱의 {address}에서 실행돼요.",
  "marketplace.app.setup.desktopConnected": "{address}에 연결됐어요.",
  "marketplace.app.setup.open": "로그인이나 키가 필요 없어요.",
  "marketplace.app.blocked.update":
    "{host}의 OpenBot 버전이 오래되어 앱을 연결할 수 없습니다. {host}의 OpenBot을 업데이트하거나 소유자에게 업데이트를 요청하세요.",
  "marketplace.app.blocked.member":
    "{host}에서는 소유자나 관리자만 앱을 연결할 수 있습니다. 이들에게 {name} 연결을 요청하거나, 멤버도 앱을 연결할 수 있도록 {host}의 OpenBot 업데이트를 요청하세요.",
  "marketplace.app.blocked.mac": "{name}은(는) OpenBot을 실행하는 Mac에서만 작동합니다.",
  "marketplace.app.connectAgain": "다시 연결",
  "marketplace.app.automation.askOnInstall": "설치할 때 macOS에 접근 요청",
  "marketplace.app.automation.title": "Apple 앱 접근",
  "marketplace.app.automation.description":
    "macOS가 앱마다 확인 창을 하나씩 보여 줘요. 닫혀 있는 앱은 잠깐 열렸다가 종료돼요.",
  "marketplace.app.automation.request": "접근 요청",
  "marketplace.app.automation.allowed": "이제 OpenBot이 모든 Apple 앱을 제어할 수 있어요.",
  "marketplace.app.automation.refused":
    "macOS가 {apps}에 대한 접근을 허용하지 않았어요. 시스템 설정 › 개인정보 보호 및 보안 › 자동화에서 OpenBot을 허용하세요.",
  "marketplace.app.automation.failed": "OpenBot이 {apps}에 대해 macOS에 요청하지 못했어요. 다시 시도하세요.",
  "marketplace.app.automation.app.calendar": "캘린더",
  "marketplace.app.automation.app.contacts": "연락처",
  "marketplace.app.automation.app.mail": "Mail",
  "marketplace.app.automation.app.notes": "메모",
  "marketplace.app.automation.app.reminders": "미리 알림",
  "marketplace.app.automation.app.messages": "메시지",
  "marketplace.app.automation.app.safari": "Safari",
  "marketplace.app.signInTitle": "{name}에 다시 로그인하세요",
  "marketplace.app.signInDescription":
    "{name}이(가) 저장된 로그인을 거부했어요. 다시 로그인할 때까지 에이전트가 이 앱을 사용할 수 없어요.",
  "marketplace.plugin.aave.tagline": "Aave 데이터 및 트랜잭션",
  "marketplace.plugin.aave.description":
    "Aave를 사용하면 실시간 Aave V3 및 V4 마켓을 살펴보고, 지갑 포지션과 DAO 거버넌스를 검토하고, 대출 작업을 시뮬레이션하고, 비수탁 트랜잭션을 준비할 수 있어요. 모든 트랜잭션은 서명되지 않은 상태로 반환돼요. 플러그인은 마켓을 읽고 호출을 작성하며, 지갑은 사용자가 계속 보유해요.",
  "marketplace.plugin.aave.app":
    "실시간 V3 및 V4 마켓, 지갑 포지션, DAO 거버넌스, 준비된 트랜잭션을 MCP 서버 하나로 제공해요.",
  "marketplace.plugin.aave.prompt.stablecoinYield":
    "지금 Aave 전체에서 스테이블코인으로 가장 많이 벌 수 있는 곳이 어디야?",
  "marketplace.plugin.aave.prompt.usdcRates": "지금 이더리움에서 USDC는 Aave V3와 V4 중 어디가 더 많이 지급해?",
  "marketplace.plugin.aave.prompt.healthFactor":
    "0x0a42b2f3a0d54157dbd7cc346335a4f1909fc02c의 헬스 팩터는 얼마고, 청산까지 얼마나 남았어?",
  "marketplace.plugin.canva.tagline": "디자인, 에셋, 내보내기",
  "marketplace.plugin.canva.description":
    "Canva를 사용하면 말로 디자인을 만들고 편집하고, 내 디자인 라이브러리를 검색하고, 에셋을 업로드하고 정리하고, 채널에 필요한 형식으로 내보내고, 작업 위치에 댓글을 남길 수 있어요. 사용자는 각자 자신의 Canva 계정으로 로그인하며, 에이전트는 그 계정으로 할 수 있는 작업을 할 수 있어요.",
  "marketplace.plugin.canva.app":
    "디자인 생성 및 편집, 라이브러리 검색, 에셋 및 브랜드 관리, 내보내기, 댓글을 MCP 서버 하나로 제공해요.",
  "marketplace.plugin.canva.prompt.recentDesign": "가장 최근에 편집한 Canva 디자인을 보여 줘.",
  "marketplace.plugin.canva.prompt.socialResize":
    "출시 포스터를 Instagram에 맞게 크기를 조절하고 둘 다 PNG로 내보내 줘.",
  "marketplace.plugin.canva.prompt.deckFromNotes": "이 릴리스 노트를 6장짜리 Canva 프레젠테이션으로 만들어 줘.",
  "marketplace.plugin.linear.tagline": "이슈 및 프로젝트 분류",
  "marketplace.plugin.linear.description":
    "Linear를 사용하면 에이전트가 로그인한 계정이 속한 워크스페이스에서 할당된 이슈를 나열하고, 백로그를 분류하고, 상태를 업데이트하고, 새 이슈 초안을 작성할 수 있어요. 사용자는 각자 브라우저에서 자신의 Linear 계정으로 로그인해요.",
  "marketplace.plugin.linear.app":
    "이슈 검색, 분류, 상태 업데이트, 이슈 생성을 브라우저 로그인 방식의 Linear MCP 서버로 제공해요.",
  "marketplace.plugin.linear.prompt.myWeek": "이번 주에 나한테 할당된 건 뭐야?",
  "marketplace.plugin.linear.prompt.backlog": "백로그를 분류해 줘. 오래됐거나, 막혀 있거나, 담당자가 없는 건 뭐야?",
  "marketplace.plugin.linear.prompt.newIssue": "동기화 대기열 충돌 건을 재현 단계와 함께 이슈로 등록해 줘.",
  "marketplace.plugin.notion.tagline": "문서 및 지식 베이스",
  "marketplace.plugin.notion.description":
    "Notion을 사용하면 에이전트가 페이지를 읽고 쓰고, 워크스페이스를 검색하고, 팀이 이미 일하는 곳에 회의록과 명세서를 보관할 수 있어요. 사용자는 각자 브라우저에서 자신의 Notion 계정으로 로그인해요.",
  "marketplace.plugin.notion.app":
    "페이지 검색, 읽기, 쓰기, 워크스페이스 탐색을 브라우저 로그인 방식의 Notion MCP 서버로 제공해요.",
  "marketplace.plugin.notion.prompt.findSpec": "현재 출시 명세서를 찾아서 남은 질문을 요약해 줘.",
  "marketplace.plugin.notion.prompt.meetingNotes": "이 글머리 기호를 우리 팀 공간의 구조화된 회의록으로 만들어 줘.",
  "marketplace.plugin.notion.prompt.updateDoc": "온보딩 문서를 새 릴리스 체크리스트로 업데이트해 줘.",
  "marketplace.plugin.cobrain.tagline": "AI 에이전트를 위한 공유 메모리",
  "marketplace.plugin.cobrain.description":
    "Cobrain은 연결한 모든 AI가 읽고 쓸 수 있는 Markdown 메모리예요. 에이전트는 작업하기 전에 고객이나 프로젝트의 컨텍스트를 불러오고, 과거 노트와 결정을 검색하고, 배운 내용을 저장해서 다음 스레드가 이전 스레드가 끝난 곳에서 시작되도록 해요. 사용자는 각자 자신의 Cobrain 계정으로 로그인해요.",
  "marketplace.plugin.cobrain.app": "Cobrain 브레인의 노트를 MCP 서버 하나로 읽고, 검색하고, 작성해요.",
  "marketplace.plugin.cobrain.prompt.startSession": "시작하기 전에 이 프로젝트의 Cobrain 컨텍스트를 불러와 줘.",
  "marketplace.plugin.cobrain.prompt.searchDecision": "가격에 대해 우리가 뭘 결정했는지 Cobrain 노트에서 검색해 줘.",
  "marketplace.plugin.cobrain.prompt.saveNote": "오늘 한 일과 남은 일을 Cobrain에 노트로 저장해 줘.",
  "marketplace.plugin.honcho.tagline": "모든 AI 도구에 걸친 나의 기억",
  "marketplace.plugin.honcho.description":
    "Plastic Labs의 Honcho는 연결한 다른 AI 도구와 공유할 수 있는, 나에 대한 장기 기억을 에이전트에게 제공합니다. 에이전트는 배운 내용을 저장하고, Honcho는 이를 바탕으로 추론하여 나의 선호, 목표, 일하는 방식에 대한 모델을 만듭니다. 에이전트는 시작하기 전에 Honcho에게 질문합니다. OpenBot 에이전트에도 자체 기억이 있습니다. Honcho는 다른 도구에서도 나를 따라오는 기억입니다. 에이전트가 저장한 메시지는 내 Honcho 계정으로 전송됩니다.",
  "marketplace.plugin.honcho.app": "하나의 MCP 서버로 Honcho 워크스페이스에 장기 기억을 저장하고 조회합니다.",
  "marketplace.plugin.honcho.prompt.recall":
    "시작하기 전에 내가 어떻게 일하는 것을 좋아하는지 Honcho가 무엇을 알고 있는지 물어봐 주세요.",
  "marketplace.plugin.honcho.prompt.save": "이 스레드의 결정 사항을 Honcho에 저장해 주세요.",
  "marketplace.plugin.honcho.prompt.preferences":
    "Honcho는 내 글쓰기 스타일에 대해 뭐라고 하나요? 이 초안에 반영해 주세요.",
  "marketplace.plugin.honcho.hint.apiKey": "app.honcho.dev에서 키를 만드세요.",
  "marketplace.plugin.hindsight.tagline": "시간이 지나며 배우는 기억",
  "marketplace.plugin.hindsight.description":
    "Vectorize의 Hindsight는 Hindsight Cloud에 있는 장기 기억을 에이전트에게 제공합니다. 에이전트는 사실과 사건을 보존하고, 의미, 시간, 엔터티로 불러오며, 이를 되돌아보며 멘털 모델을 만듭니다. 기억은 뱅크에 보관되며, 에이전트는 프로젝트나 사람마다 뱅크를 만들 수 있습니다. OpenBot 에이전트에도 자체 기억이 있습니다. Hindsight는 연결한 다른 AI 도구와 공유할 수 있는 기억입니다. 에이전트가 보존한 내용은 내 Hindsight Cloud 계정으로 전송됩니다.",
  "marketplace.plugin.hindsight.app":
    "하나의 MCP 서버로 Hindsight Cloud 뱅크의 기억을 보존하고, 불러오고, 되돌아봅니다.",
  "marketplace.plugin.hindsight.prompt.recall":
    "시작하기 전에 이 프로젝트에 대해 알고 있는 내용을 Hindsight에서 불러와 주세요.",
  "marketplace.plugin.hindsight.prompt.retain": "이 스레드의 결정 사항과 남은 질문을 Hindsight에 보존해 주세요.",
  "marketplace.plugin.hindsight.prompt.reflect":
    "내 Hindsight 기억을 되돌아봐 주세요. 지난 한 달 동안 내 작업에서 어떤 패턴이 보이나요?",
  "marketplace.plugin.hindsight.hint.apiKey": "Hindsight Cloud의 Connect 페이지에서 키를 만드세요.",
  "marketplace.plugin.figma.tagline": "디자인 및 프로토타입",
  "marketplace.plugin.figma.description":
    "Figma를 사용하면 에이전트가 디자인 파일을 읽고, 컴포넌트, 스타일, 변수를 살펴보고, 개발자에게 제작 명세를 전달할 수 있어요. 이 컴퓨터의 Figma 데스크톱 앱에 있는 MCP 서버에 연결해요. 서버는 디자인을 읽기만 할 수 있고, 쓰기 지원은 준비 중이에요.",
  "marketplace.plugin.figma.app":
    "디자인 컨텍스트, 메타데이터, 변수, 스크린샷을 Figma 데스크톱 앱의 MCP 서버로 제공해요. 현재는 읽기 전용이에요.",
  "marketplace.plugin.figma.prompt.handoff": "결제 파일을 인계해 줘. 화면, 컴포넌트, 스타일을 나열해 줘.",
  "marketplace.plugin.figma.prompt.audit": "이 파일에서 간격과 색상 사용이 일관되지 않은 곳을 점검해 줘.",
  "marketplace.plugin.figma.prompt.assets": "앱 번들에 넣을 마케팅 아이콘을 2x로 추출해 줘.",
  "marketplace.plugin.paper.tagline": "HTML과 CSS 기반 디자인 캔버스",
  "marketplace.plugin.paper.description":
    "Paper를 사용하면 에이전트가 Paper Desktop에서 열려 있는 디자인 파일을 읽고 쓸 수 있어요. 아트보드, 선택 영역, 계산된 스타일, JSX, 토큰을 살펴보고 프레임, 텍스트, 스타일을 만들거나 바꿀 수 있어요. 시작하기 전에 Paper Desktop을 설치하고, 한 번 실행한 다음 파일을 열어 주세요. OpenBot은 Paper Desktop이 설치하는 Paper CLI를 실행해요. Paper는 키가 필요 없어요. 쓰기 도구는 열려 있는 파일을 변경하므로, 승인하기 전에 각 쓰기 작업을 검토해 주세요.",
  "marketplace.plugin.paper.app":
    "Paper CLI가 중계하는 로컬 MCP 서버로 열려 있는 Paper Desktop 파일을 읽고 써요. 파일이 열린 Paper Desktop이 필요해요.",
  "marketplace.plugin.paper.prompt.implement":
    "선택한 Paper 프레임을 우리 코드 컨벤션에 맞게 이 코드베이스에 구현해 줘.",
  "marketplace.plugin.paper.prompt.codeToDesign": "이 저장소의 스타일을 사용해서 Paper에서 설정 페이지를 디자인해 줘.",
  "marketplace.plugin.paper.prompt.tokens": "열려 있는 Paper 파일의 디자인 토큰을 나열하고 우리 테마와 비교해 줘.",
  "marketplace.plugin.higgsfield.tagline": "AI 이미지, 동영상, 오디오",
  "marketplace.plugin.higgsfield.description":
    "Higgsfield를 사용하면 에이전트가 Seedance, Kling, Veo, MiniMax Hailuo 같은 Higgsfield 모델로 이미지, 동영상, 캐릭터, 오디오를 생성하고, 크레딧 잔액을 확인하고, Asset Library를 둘러볼 수 있습니다. 결과는 사용자의 Higgsfield Assets에 저장됩니다. 각 사용자는 브라우저에서 자신의 Higgsfield 계정에 로그인합니다. 모든 생성은 무제한 요금제에서도 그 계정의 크레딧을 표준 요금으로 사용합니다.",
  "marketplace.plugin.higgsfield.app":
    "Higgsfield MCP 서버를 통한 이미지·동영상·오디오 생성, 캐릭터, 크레딧, 에셋. 브라우저에서 로그인합니다.",
  "marketplace.plugin.higgsfield.prompt.credits": "Higgsfield 크레딧이 얼마나 남았어?",
  "marketplace.plugin.higgsfield.prompt.productShot":
    "Higgsfield로 나무 테이블 위 세라믹 머그잔의 제품 사진을 만들어 줘.",
  "marketplace.plugin.higgsfield.prompt.clip": "Higgsfield로 해 질 녘 파도의 5초 동영상을 만들어 줘.",
  "marketplace.plugin.sunra.tagline": "AI 이미지, 동영상, 오디오, 3D",
  "marketplace.plugin.sunra.description":
    "Sunra를 사용하면 에이전트가 GPT Image, Nano Banana, Seedream, FLUX, Seedance, Kling, Veo 같은 모델로 이미지, 동영상, 오디오, 3D 모델을 만들고, 크레딧 잔액을 확인하고, 결과를 가져올 수 있습니다. 결과는 사용자의 Sunra 계정에 있는 프로젝트에 저장됩니다. 각 사용자는 브라우저에서 자신의 Sunra 계정에 로그인합니다. Sunra는 생성할 때마다 먼저 비용을 알려 주고, 확인을 받은 뒤에만 그 계정의 크레딧을 사용합니다.",
  "marketplace.plugin.sunra.app":
    "Sunra MCP 서버를 통한 이미지·동영상·오디오·3D 생성, 크레딧, 결과. 브라우저에서 로그인합니다.",
  "marketplace.plugin.sunra.prompt.balance": "Sunra 크레딧이 얼마나 남았어?",
  "marketplace.plugin.sunra.prompt.poster": "Sunra로 비 오는 야시장 포스터를 세로 형식으로 만들어 줘.",
  "marketplace.plugin.sunra.prompt.clip": "Sunra로 강 위에 떠 있는 종이배의 5초 동영상을 만들어 줘. 비용부터 알려 줘.",
  "marketplace.plugin.elevenlabs.tagline": "음성, 보이스, 음성 에이전트",
  "marketplace.plugin.elevenlabs.description":
    "ElevenLabs로 에이전트가 텍스트를 음성으로 바꾸고, 보이스를 다루고, ElevenLabs 음성 에이전트와 그 대화를 만들고 테스트하고 검토할 수 있습니다. 생성된 오디오는 잠시만 유효한 다운로드 링크로 돌아옵니다. 각 사용자는 브라우저에서 자신의 ElevenLabs 계정에 로그인하며, 생성할 때마다 그 계정의 크레딧을 사용합니다.",
  "marketplace.plugin.elevenlabs.app":
    "텍스트 음성 변환, 보이스, 음성 에이전트 관리. 브라우저 로그인을 쓰는 ElevenLabs MCP 서버를 통해 작동합니다.",
  "marketplace.plugin.elevenlabs.prompt.speech": "이 문단을 차분한 ElevenLabs 보이스로 읽어 주고 오디오를 줘.",
  "marketplace.plugin.elevenlabs.prompt.agents": "내 ElevenLabs 음성 에이전트와 각각이 쓰는 보이스를 보여 줘.",
  "marketplace.plugin.elevenlabs.prompt.conversations": "지원용 음성 에이전트의 최근 대화 10개를 요약해 줘.",
  "marketplace.plugin.appleApps.tagline": "Mac의 Mail, 캘린더 등",
  "marketplace.plugin.appleApps.description":
    "Apple apps를 사용하면 에이전트가 이 Mac의 Mail, 캘린더, 연락처, 미리 알림, 메모, 메시지, Safari를 사용할 수 있어요. macOS에서만 작동해요. OpenBot은 mcp-icloud를 시작해요. Apple이나 OpenBot이 만들지 않은 커뮤니티 서버예요. 서버는 이 컴퓨터에서 AppleScript로 앱을 제어하며, 계정이나 키가 필요 없어요. 설치할 때 OpenBot이 이 모든 앱에 대한 접근을 macOS에 한 번에 요청할 수 있어요. 앱마다 확인 창이 하나씩 떠요. 요청하지 않으면 에이전트가 앱을 처음 사용할 때 macOS가 물어요. 나중에 바꾸려면 시스템 설정 › 개인정보 보호 및 보안 › 자동화를 여세요. 에이전트는 이메일과 iMessage를 보내고 이벤트, 연락처, 미리 알림을 변경하거나 삭제할 수 있으니, 승인하기 전에 각 쓰기를 확인하세요. 이메일 본문처럼 도구가 읽은 내용은 에이전트의 모델 제공자에게 전송돼요.",
  "marketplace.plugin.appleApps.app":
    "Mail, 캘린더, 연락처, 미리 알림, 메모, 메시지, Safari를 로컬 mcp-icloud 서버로 사용해요. macOS와 자동화 권한이 필요해요.",
  "marketplace.plugin.appleApps.prompt.unread": "Apple Mail에서 오늘 읽지 않은 이메일을 요약해 줘.",
  "marketplace.plugin.appleApps.prompt.today": "오늘과 내일 Apple 캘린더에 뭐가 있어?",
  "marketplace.plugin.appleApps.prompt.schedule":
    "프로젝트 회의에 관한 최신 이메일을 찾아서 그 회의를 내 캘린더에 추가해 줘.",
  "marketplace.plugin.sentry.tagline": "오류 및 크래시 분류",
  "marketplace.plugin.sentry.description":
    "Sentry를 사용하면 에이전트가 최근 오류를 검색하고, 스택 트레이스와 영향받은 릴리스를 살펴보고, 배포 후 무엇이 문제였는지 요약할 수 있어요. 사용자는 각자 브라우저에서 자신의 Sentry 계정으로 로그인해요.",
  "marketplace.plugin.sentry.app":
    "오류 검색, 이슈 조사, 릴리스 상태를 브라우저 로그인 방식의 Sentry MCP 서버로 제공해요.",
  "marketplace.plugin.sentry.prompt.newErrors": "어제 배포 이후 새로 나타난 오류가 뭐야?",
  "marketplace.plugin.sentry.prompt.topCrash": "모바일 프로젝트에서 가장 많은 크래시와 그 추정 원인을 설명해 줘.",
  "marketplace.plugin.sentry.prompt.releaseHealth": "현재 릴리스는 지난 릴리스와 비교해서 얼마나 안정적이야?",
  "marketplace.plugin.gitlab.tagline": "이슈, 머지 리퀘스트, 파이프라인",
  "marketplace.plugin.gitlab.description":
    "GitLab을 사용하면 에이전트가 GitLab.com에서 프로젝트를 검색하고, 이슈를 읽고 만들고, 머지 리퀘스트를 리뷰하고 업데이트하고, 저장소의 파일과 커밋을 읽고, CI 파이프라인과 작업을 확인할 수 있어요. 사용자는 각자 브라우저에서 자신의 GitLab 계정으로 로그인해요. 에이전트는 사용자와 같은 권한을 가져요. 커밋을 푸시하고, 이슈와 머지 리퀘스트를 변경하고, 머지할 수 있어요. 자체 호스팅 GitLab은 MCP 서버 설정에서 GitLab 주소 뒤에 /api/v4/mcp를 붙인 서버를 추가하고 거기서 로그인하세요.",
  "marketplace.plugin.gitlab.app":
    "프로젝트, 이슈, 머지 리퀘스트, 저장소, CI 파이프라인을 브라우저 로그인 방식의 GitLab MCP 서버로 제공해요.",
  "marketplace.plugin.gitlab.prompt.reviewQueue": "내 리뷰를 기다리는 머지 리퀘스트는 뭐야?",
  "marketplace.plugin.gitlab.prompt.failedPipeline": "기본 브랜치의 마지막 파이프라인은 왜 실패했어?",
  "marketplace.plugin.gitlab.prompt.newIssue": "동기화 대기열 충돌 건을 재현 단계와 함께 이슈로 등록해 줘.",
  "marketplace.plugin.vercel.tagline": "배포, 빌드 로그, 프로젝트",
  "marketplace.plugin.vercel.description":
    "Vercel을 사용하면 에이전트가 프로젝트와 최근 배포를 나열하고, 빌드 및 런타임 로그를 읽고, 빌드가 실패한 이유를 찾을 수 있어요. 사용자는 각자 브라우저에서 자신의 Vercel 계정으로 로그인하고 에이전트가 사용할 수 있는 팀을 선택해요. 해당 팀에서 에이전트는 사용자 계정과 같은 권한을 가져요. 환경 변수, 도메인, DNS 레코드, 배포를 변경하고 도메인을 구매할 수도 있어요.",
  "marketplace.plugin.vercel.app":
    "프로젝트, 배포, 빌드 로그, 런타임 로그를 브라우저 로그인 방식의 Vercel MCP 서버로 제공해요.",
  "marketplace.plugin.vercel.prompt.failedBuild": "마지막 프로덕션 배포가 왜 실패했어?",
  "marketplace.plugin.vercel.prompt.recentDeployments": "오늘 배포 목록과 상태를 알려 줘.",
  "marketplace.plugin.vercel.prompt.runtimeErrors": "지난 한 시간 동안 런타임 오류가 발생한 라우트가 뭐야?",
  "marketplace.plugin.cloudflare.tagline": "Workers, DNS, 스토리지, 로그",
  "marketplace.plugin.cloudflare.description":
    "Cloudflare를 사용하면 에이전트가 Cloudflare API로 Workers, DNS 레코드, R2, D1, KV를 나열하고 관리하고, Workers 로그를 조회하고, Cloudflare 문서를 검색할 수 있어요. 사용자는 각자 브라우저에서 자신의 Cloudflare 계정으로 로그인해요. Cloudflare 동의 페이지에서 Read only를 선택하세요. 기본값인 Minimal로는 에이전트가 Workers, 로그, DNS 레코드를 볼 수 없어요. 쓰기 권한이 있으면 에이전트가 Workers를 배포하고 삭제하고, DNS 레코드와 기타 계정 설정을 변경할 수 있어요.",
  "marketplace.plugin.cloudflare.app":
    "Workers, DNS, 스토리지, 로그를 브라우저 로그인 방식의 Cloudflare API MCP 서버로 제공해요.",
  "marketplace.plugin.cloudflare.prompt.workers": "내 Cloudflare 계정에 배포된 Workers가 뭐야?",
  "marketplace.plugin.cloudflare.prompt.errors": "지난 한 시간 동안 오류를 기록한 Cloudflare Workers가 뭐야?",
  "marketplace.plugin.cloudflare.prompt.dns": "내 Cloudflare 계정의 각 영역에 있는 DNS 레코드를 나열해 줘.",
  "marketplace.plugin.supabase.tagline": "데이터베이스, 로그, Edge Functions",
  "marketplace.plugin.supabase.description":
    "Supabase를 사용하면 에이전트가 프로젝트를 나열하고, SQL을 실행하고, 테이블 스키마와 로그를 읽고, advisors의 보안 및 성능 권고를 확인하고, Edge Functions와 브랜치를 관리하고, Supabase 문서를 검색할 수 있어요. 사용자는 각자 브라우저에서 자신의 Supabase 계정으로 로그인하고 조직을 선택해요. 에이전트는 전체 권한을 받아요. 데이터를 변경하거나 삭제하는 SQL을 실행하고, 마이그레이션을 적용하고, Edge Functions를 배포하고, 프로젝트를 만들거나 일시 중지할 수 있어요.",
  "marketplace.plugin.supabase.app":
    "데이터베이스, 로그, Edge Functions를 브라우저 로그인 방식의 Supabase MCP 서버로 제공해요.",
  "marketplace.plugin.supabase.prompt.projects": "내 Supabase 조직에 있는 프로젝트가 뭐야?",
  "marketplace.plugin.supabase.prompt.tables": "내 Supabase 데이터베이스의 테이블과 열을 나열해 줘.",
  "marketplace.plugin.supabase.prompt.errors": "지난 한 시간 동안 내 Supabase 프로젝트가 기록한 오류가 뭐야?",
  "marketplace.plugin.context7.tagline": "최신 라이브러리 문서",
  "marketplace.plugin.context7.description":
    "Context7은 라이브러리와 프레임워크의 최신 문서와 API 레퍼런스를 가져와서, 프로젝트가 실제로 사용하는 버전에 맞는 답변을 제공해요. 계정도 키도 필요 없어요.",
  "marketplace.plugin.context7.app": "로그인 없이 Context7 MCP 서버로 최신 라이브러리 문서를 찾아봐요.",
  "marketplace.plugin.context7.prompt.apiCheck": "이 프레임워크에서 가상화된 목록의 현재 API는 뭐야?",
  "marketplace.plugin.context7.prompt.migrate": "이 라우터의 v2와 v3 사이에 뭐가 바뀌었어?",
  "marketplace.plugin.context7.prompt.example": "인증된 파일 업로드의 최신 예제를 보여 줘.",
  "marketplace.plugin.stripe.tagline": "결제 및 청구 검토",
  "marketplace.plugin.stripe.description":
    "Stripe를 사용하면 에이전트가 로그인한 사용자가 접근할 수 있는 계정에서 결제, 고객, 청구서를 조회하고 결제 링크 초안을 작성할 수 있어요. 사용자는 각자 브라우저에서 자신의 Stripe 계정으로 로그인해요.",
  "marketplace.plugin.stripe.app": "결제, 고객, 청구서 조회를 브라우저 로그인 방식의 Stripe MCP 서버로 제공해요.",
  "marketplace.plugin.stripe.prompt.payment": "이 결제를 조회하고 왜 실패했는지 설명해 줘.",
  "marketplace.plugin.stripe.prompt.customer": "이 고객의 청구서와 미납 잔액을 요약해 줘.",
  "marketplace.plugin.stripe.prompt.link": "Pro 요금제의 월 49 결제 링크 초안을 작성해 줘.",
  "marketplace.plugin.revenuecat.tagline": "구독, 상품, 페이월",
  "marketplace.plugin.revenuecat.description":
    "RevenueCat을 사용하면 에이전트가 인앱 구독 설정을 읽고 변경할 수 있습니다. 대상은 앱, 상품, 엔타이틀먼트, 오퍼링, 패키지, 페이월, 실험입니다. 에이전트는 고객과 구매 내역을 조회하고 차트와 지표를 읽을 수도 있습니다. RevenueCat 비밀 API 키는 하나의 Authorization 헤더에 들어갑니다. 키는 하나의 프로젝트에 접근합니다. 읽기 전용 키로는 에이전트가 읽기만 할 수 있습니다. 쓰기 키로는 에이전트가 상품을 App Store 심사에 제출하고, 고객에게 엔타이틀먼트를 부여하고, 패키지, 타기팅 규칙, 웹훅을 삭제할 수 있습니다.",
  "marketplace.plugin.revenuecat.app":
    "RevenueCat의 MCP 서버와 비밀 API 키로 사용하는 상품, 엔타이틀먼트, 오퍼링, 페이월, 지표.",
  "marketplace.plugin.revenuecat.prompt.offerings": "내 RevenueCat 프로젝트에는 어떤 오퍼링과 패키지가 있나요?",
  "marketplace.plugin.revenuecat.prompt.revenue": "이번 달 RevenueCat 매출과 활성 구독은 어떻게 바뀌었나요?",
  "marketplace.plugin.revenuecat.prompt.customer":
    "이 RevenueCat 고객에게는 어떤 엔타이틀먼트가 있고, 언제 만료되나요?",
  "marketplace.plugin.revenuecat.hint.apiKey":
    "RevenueCat 대시보드에서 프로젝트의 API keys를 열고 비밀 API 키를 만드세요. 데이터를 보기만 하려면 읽기 전용 키로 충분합니다.",
  "marketplace.plugin.posthog.tagline": "제품 분석 및 플래그",
  "marketplace.plugin.posthog.description":
    "PostHog를 사용하면 에이전트가 이벤트와 퍼널을 쿼리하고, 기능 플래그를 살펴보고, 릴리스 후 무엇이 바뀌었는지 요약할 수 있어요. 프로젝트 설정의 개인 API 키를 Authorization 헤더 하나에 넣어요.",
  "marketplace.plugin.posthog.app": "이벤트, 퍼널, 기능 플래그 접근을 개인 API 키 방식의 PostHog MCP 서버로 제공해요.",
  "marketplace.plugin.posthog.prompt.funnel": "최근 14일간 가입 퍼널은 어때?",
  "marketplace.plugin.posthog.prompt.flag": "이 사용자에게 켜져 있는 기능 플래그는 뭐야?",
  "marketplace.plugin.posthog.prompt.release": "지난주 릴리스 이후 활성화율이 바뀌었어?",
  "marketplace.plugin.airtable.tagline": "베이스 및 레코드",
  "marketplace.plugin.airtable.description":
    "Airtable을 사용하면 에이전트가 베이스를 나열하고, 레코드를 읽고 업데이트하고, 테이블 내용을 요약할 수 있어요. 계정 페이지의 API 키는 환경 변수 하나로 로컬 서버에 전달돼요.",
  "marketplace.plugin.airtable.app": "베이스 목록과 레코드 접근을 Airtable API 키를 사용하는 로컬 MCP 서버로 제공해요.",
  "marketplace.plugin.airtable.prompt.bases": "내가 접근할 수 있는 베이스가 뭐야?",
  "marketplace.plugin.airtable.prompt.records": "출시 트래커 테이블을 요약해 줘.",
  "marketplace.plugin.airtable.prompt.update": "로드맵 베이스에서 출시된 기능을 완료로 표시해 줘.",
  "marketplace.plugin.firecrawl.tagline": "웹 추출 및 검색",
  "marketplace.plugin.firecrawl.description":
    "Firecrawl을 사용하면 에이전트가 API 하나로 페이지를 스크랩하고, 구조화된 데이터를 추출하고, 웹을 검색할 수 있어요. Firecrawl 대시보드의 API 키는 환경 변수 하나로 로컬 서버에 전달돼요.",
  "marketplace.plugin.firecrawl.app":
    "페이지 스크랩, 추출, 웹 검색을 Firecrawl API 키를 사용하는 로컬 MCP 서버로 제공해요.",
  "marketplace.plugin.firecrawl.prompt.scrape": "이 페이지의 가격표를 구조화된 데이터로 추출해 줘.",
  "marketplace.plugin.firecrawl.prompt.research": "경쟁사 가격을 조사하고 각 출처 페이지를 인용해 줘.",
  "marketplace.plugin.firecrawl.prompt.monitor": "이번 달에 우리 변경 로그 페이지에서 뭐가 바뀌었어?",
  "marketplace.plugin.braveSearch.tagline": "프라이빗 웹 검색",
  "marketplace.plugin.braveSearch.description":
    "Brave Search를 사용하면 에이전트가 추적 없이 웹과 로컬 결과를 검색할 수 있어요. Brave Search API 대시보드의 API 키는 환경 변수 하나로 로컬 서버에 전달돼요.",
  "marketplace.plugin.braveSearch.app": "웹 및 로컬 검색을 Brave API 키를 사용하는 로컬 MCP 서버로 제공해요.",
  "marketplace.plugin.braveSearch.prompt.search": "이 프레임워크 버전에 대해 리뷰어들은 뭐라고 해?",
  "marketplace.plugin.braveSearch.prompt.news": "이 제품 분야의 오늘 발표를 찾아 줘.",
  "marketplace.plugin.braveSearch.prompt.compare": "이 두 업체를 출처와 함께 비교해 줘.",
  "marketplace.plugin.obsidian.tagline": "보관함의 노트",
  "marketplace.plugin.obsidian.description":
    "Obsidian을 사용하면 에이전트가 보관함의 노트를 검색하고 읽고 쓸 수 있어서, 보관함을 에이전트의 기억으로 쓸 수 있어요. 로컬 서버는 이 컴퓨터의 Obsidian 앱에 있는 Local REST API 플러그인에 연결돼요. 플러그인의 API 키는 환경 변수 하나로 로컬 서버에 전달돼요. 에이전트가 사용하는 동안 Obsidian을 열어 두세요.",
  "marketplace.plugin.obsidian.app": "Local REST API 플러그인 키를 쓰는 로컬 MCP 서버로 노트를 검색, 읽기, 편집해요.",
  "marketplace.plugin.obsidian.prompt.recall": "이 프로젝트의 결정 사항에 대해 내 노트에는 뭐라고 적혀 있어?",
  "marketplace.plugin.obsidian.prompt.save": "이 결정을 내 보관함에 새 노트로 저장해 줘.",
  "marketplace.plugin.obsidian.prompt.log": "오늘 한 작업 요약을 내 작업 로그 노트에 추가해 줘.",
  "marketplace.plugin.obsidian.hint.apiKey": "Obsidian에서 Settings > Local REST API를 열고 API 키를 복사하세요.",
  "marketplace.plugin.resend.tagline": "트랜잭션 이메일",
  "marketplace.plugin.resend.description":
    "Resend를 사용하면 에이전트가 API 하나로 트랜잭션 이메일을 보내고 전송 상태를 확인할 수 있어요. Resend 대시보드의 API 키는 환경 변수 하나로 로컬 서버에 전달돼요.",
  "marketplace.plugin.resend.app": "이메일 발송과 전송 확인을 Resend API 키를 사용하는 로컬 MCP 서버로 제공해요.",
  "marketplace.plugin.resend.prompt.send": "출시 공지 초안을 베타 목록에 보내 줘.",
  "marketplace.plugin.resend.prompt.status": "청구서 이메일이 고객에게 도착했어?",
  "marketplace.plugin.resend.prompt.template": "새 플로우에 맞는 비밀번호 재설정 이메일 초안을 작성해 줘.",
  "marketplace.plugin.omnisend.tagline": "이메일 및 SMS 마케팅",
  "marketplace.plugin.omnisend.description":
    "Omnisend를 사용하면 에이전트가 캠페인과 양식 보고서를 읽고, 연락처와 세그먼트를 찾고, 캠페인, 자동화, 이메일 템플릿, 양식, 상품을 만들고 수정할 수 있습니다. 각 사용자는 자신의 Omnisend 계정에서 받은 API 키로 연결합니다. 에이전트는 키가 허용하는 작업을 할 수 있으며, 여기에는 캠페인 발송과 데이터 삭제가 포함될 수 있습니다.",
  "marketplace.plugin.omnisend.app":
    "캠페인, 자동화, 연락처, 세그먼트, 양식, 보고서. API 키로 Omnisend MCP 서버를 통해 사용합니다.",
  "marketplace.plugin.omnisend.prompt.lastCampaign": "지난주 캠페인 성과는 그 전 주와 비교해 어땠어?",
  "marketplace.plugin.omnisend.prompt.segment": "VIP 세그먼트에 연락처가 몇 개 있고, 이번 달에 어떻게 바뀌었어?",
  "marketplace.plugin.omnisend.prompt.draftCampaign": "새 컬렉션용 캠페인 초안을 작성해 줘. 단, 보내지는 마.",
  "marketplace.plugin.postiz.tagline": "소셜 미디어 예약",
  "marketplace.plugin.omnisend.hint.apiKey": "Omnisend에서 Store settings > API keys를 열고 키를 만드세요.",
  "marketplace.plugin.postiz.description":
    "Postiz를 사용하면 에이전트가 소셜 미디어 채널을 나열하고 X, LinkedIn, Instagram, TikTok 등 30개 이상의 네트워크에서 게시물 초안 작성, 예약, 게시를 할 수 있습니다. 미디어를 업로드하고 AI 이미지와 동영상을 만들 수도 있습니다. 브라우저에서 Postiz 계정에 로그인하거나 Postiz의 Settings › Developers에서 API 키를 붙여 넣으세요. 모든 Postiz 클라우드 요금제에 API 액세스가 포함됩니다. 에이전트가 게시물을 바로 게시할 수 있으므로 승인하기 전에 각 게시물을 검토하세요.",
  "marketplace.plugin.postiz.app":
    "브라우저 로그인 또는 API 키로 Postiz의 MCP 서버를 통해 채널, 초안, 예약 게시물, 미디어를 다룹니다.",
  "marketplace.plugin.postiz.prompt.channels": "Postiz에 연결된 소셜 미디어 채널은 무엇인가요?",
  "marketplace.plugin.postiz.prompt.week": "다음 주에 예약된 게시물은 무엇인가요?",
  "marketplace.plugin.postiz.prompt.draft": "새 릴리스에 대한 LinkedIn 게시물 초안을 작성해 줘. 단, 예약하지는 마.",
  "marketplace.plugin.trypost.tagline": "소셜 미디어 예약",
  "marketplace.plugin.trypost.description":
    "TryPost를 사용하면 에이전트가 연결된 채널을 확인하고 X, LinkedIn, Instagram, Facebook, TikTok, YouTube, Threads, Bluesky, Mastodon, Pinterest 등에 게시물을 작성, 예약, 대기열에 추가, 게시할 수 있습니다. 에이전트는 분석을 읽고, 아이디어와 승인을 관리하고, 게시 시간을 설정할 수도 있습니다. 브라우저에서 TryPost 계정에 로그인하고 워크스페이스를 선택하세요. 에이전트가 게시물을 바로 게시할 수 있으므로 승인하기 전에 각 게시물을 검토하세요.",
  "marketplace.plugin.trypost.app":
    "브라우저 로그인을 사용하는 TryPost MCP 서버를 통한 채널, 게시물, 대기열, 아이디어, 분석.",
  "marketplace.plugin.trypost.prompt.week": "이번 주에 예약된 게시물은 무엇인가요?",
  "marketplace.plugin.trypost.prompt.draft": "새 릴리스에 대한 LinkedIn 게시물 초안을 작성하되, 예약하지는 마세요.",
  "marketplace.plugin.trypost.prompt.analytics": "지난달 내 게시물 중 참여가 가장 많았던 것은 무엇인가요?",
  "marketplace.plugin.composio.tagline": "Gmail, Slack, GitHub 외 1,000개 이상의 앱",
  "marketplace.plugin.composio.description":
    "Composio는 MCP 서버 하나로 에이전트를 Gmail, Slack, GitHub 등 1,000개 이상의 앱에 연결해요. Composio 계정으로 로그인하세요. 에이전트에게 앱이 필요하면 그 앱을 연결해 달라고 요청해요.",
  "marketplace.plugin.composio.app":
    "Composio 계정에서 연결한 앱이에요. 에이전트는 앱이 필요할 때 연결해 달라고 요청해요.",
  "marketplace.plugin.composio.prompt.inbox": "읽지 않은 이메일을 요약하고 급한 메일에는 답장 초안을 작성해 줘.",
  "marketplace.plugin.composio.prompt.handoff": "이 풀 리퀘스트의 요약을 우리 팀 채널에 올려 줘.",
  "marketplace.plugin.composio.prompt.apps": "Composio로 어떤 앱과 작업을 사용할 수 있어?",
  "marketplace.plugin.composio.hint.apiKey":
    "ck_로 시작하는 Composio Connect 키를 사용하세요. Composio 계정의 Settings > Sessions & API Key에서 찾을 수 있어요. ak_로 시작하는 프로젝트 키는 전용 세션 주소가 필요해서 여기서는 작동하지 않아요.",
  "marketplace.plugin.neon.tagline": "Postgres 프로젝트, 브랜치, 마이그레이션",
  "marketplace.plugin.neon.description":
    "Neon을 사용하면 에이전트가 프로젝트와 브랜치를 나열하고, SQL을 실행하고, 테이블 스키마를 읽고, 임시 브랜치에서 스키마 변경을 테스트하고, 느린 쿼리를 찾고, Neon 문서를 검색할 수 있어요. 사용자는 각자 브라우저에서 자신의 Neon 계정으로 로그인하고, 권한을 부여할 때 읽기 전용 액세스를 선택할 수 있어요. 전체 액세스에서는 에이전트가 데이터를 변경하거나 삭제하는 SQL을 실행하고, 브랜치, 데이터베이스, 프로젝트를 생성, 재설정, 삭제할 수 있어요. Neon은 MCP 서버를 프로덕션 데이터베이스가 아닌 개발과 테스트에 사용하도록 권장해요.",
  "marketplace.plugin.neon.app":
    "Postgres 프로젝트, 브랜치, SQL, 마이그레이션을 브라우저 로그인 방식의 Neon MCP 서버로 제공해요.",
  "marketplace.plugin.neon.prompt.projects": "내 Neon 계정에 어떤 프로젝트와 브랜치가 있어?",
  "marketplace.plugin.neon.prompt.slowQueries": "내 Neon 데이터베이스에서 가장 느린 쿼리는 뭐고, 왜 느려?",
  "marketplace.plugin.neon.prompt.migration":
    "임시 브랜치에서 orders 테이블에 인덱스를 추가하고, 적용하기 전에 결과를 보여 줘.",
  "marketplace.plugin.prisma.tagline": "Postgres 데이터베이스, 백업, Compute 앱",
  "marketplace.plugin.prisma.description":
    "Prisma를 사용하면 에이전트가 Prisma Postgres 데이터베이스를 나열하고 생성하고, 스키마를 읽고, SQL을 실행하고, 백업을 나열해 새 데이터베이스로 복원하고, Object Storage 버킷을 관리하고, Compute 빌드와 로그를 읽고, Prisma 문서를 검색할 수 있어요. 사용자는 각자 브라우저에서 자신의 Prisma 계정으로 로그인하고 워크스페이스를 선택해요. 에이전트는 전체 액세스 권한을 가져요. 데이터를 변경하거나 삭제하는 SQL을 실행하고, 스키마를 업데이트하고, 데이터베이스와 버킷을 삭제하고, Compute 배포를 중지, 롤백, 삭제할 수 있어요.",
  "marketplace.plugin.prisma.app":
    "데이터베이스, SQL, 백업, Compute 앱을 브라우저 로그인 방식의 Prisma MCP 서버로 제공해요.",
  "marketplace.plugin.prisma.prompt.databases": "내 Prisma 워크스페이스에 어떤 데이터베이스가 있어?",
  "marketplace.plugin.prisma.prompt.backups": "내 데이터베이스에서 사용할 수 있는 백업을 모두 보여 줘.",
  "marketplace.plugin.prisma.prompt.logs": "최근 Compute 배포의 런타임 로그를 보여 줘.",
  "marketplace.plugin.netlify.tagline": "프로젝트, 배포, 요청 로그",
  "marketplace.plugin.netlify.description":
    "Netlify를 사용하면 에이전트가 프로젝트와 배포를 나열하고, 엣지 요청 로그를 읽고, 프로젝트를 생성하고, 기존 프로젝트에 코드를 배포할 수 있어요. 사용자는 각자 브라우저에서 자신의 Netlify 계정으로 로그인해요. 에이전트는 사용자 계정과 같은 권한을 가져요. 환경 변수, 폼, 방문자 액세스를 변경하고, 확장 프로그램을 설치하거나 제거하고, 폼 제출 데이터와 환경 변수를 삭제할 수 있어요.",
  "marketplace.plugin.netlify.app":
    "프로젝트, 배포, 요청 로그, 사이트 설정을 브라우저 로그인 방식의 Netlify MCP 서버로 제공해요.",
  "marketplace.plugin.netlify.prompt.latestDeploy": "내 Netlify 프로젝트마다 최신 배포 상태가 어때?",
  "marketplace.plugin.netlify.prompt.errors": "지난 하루 동안 내 사이트에서 서버 오류를 반환한 URL이 뭐야?",
  "marketplace.plugin.netlify.prompt.deploy": "이 폴더를 기존 Netlify 프로젝트에 배포해 줘.",
  "marketplace.plugin.railway.tagline": "프로젝트, 서비스 및 배포",
  "marketplace.plugin.railway.description":
    "Railway를 사용하면 에이전트가 프로젝트와 서비스를 나열하고, 프로젝트를 만들고, 서비스를 다시 배포하고, 기능 플래그를 관리할 수 있어요. 여러 단계가 필요한 작업은 Railway Agent에게 맡길 수도 있어요. Railway Agent는 로그를 읽고, 배포가 실패한 이유를 찾고, 서비스를 만들고, 변수를 설정해요. 사용자는 각자 브라우저에서 자신의 Railway 계정으로 로그인하고 에이전트가 사용할 수 있는 워크스페이스와 프로젝트를 선택해요. 해당 프로젝트에서 에이전트는 전체 접근 권한을 가져요. 준비된 변경 사항을 배포하고, 기능 플래그를 삭제하고, Railway Agent를 통해 서비스, 변수, 데이터베이스, 네트워크를 변경할 수 있어요.",
  "marketplace.plugin.railway.app": "프로젝트, 서비스, 배포를 브라우저 로그인 방식의 Railway MCP 서버로 제공해요.",
  "marketplace.plugin.railway.prompt.projects": "내 Railway 워크스페이스에는 어떤 프로젝트와 서비스가 있나요?",
  "marketplace.plugin.railway.prompt.crash": "Railway의 백엔드 서비스가 배포할 때 왜 중단되나요?",
  "marketplace.plugin.railway.prompt.redeploy": "내 Railway 프로젝트의 API 서비스를 다시 배포해 줘.",
  "marketplace.plugin.render.tagline": "서비스, 배포 및 로그",
  "marketplace.plugin.render.description":
    "Render를 사용하면 에이전트가 워크스페이스와 서비스를 나열하고, 로그, 이벤트, 지표를 읽고, 배포 기록을 보고, 배포를 시작하고, Render Postgres에서 읽기 전용 SQL을 실행할 수 있어요. Render API 키는 Authorization 헤더 하나에 들어가요. 이 키는 Render 계정의 모든 워크스페이스에 접근해요. 에이전트는 웹 서비스, 정적 사이트, 크론 작업, Postgres 데이터베이스, Key Value 인스턴스를 만들 수 있고, 이때 비용이 들 수 있어요. 서비스의 환경 변수를 바꿀 수도 있어요. 서버는 리소스를 삭제할 수 없어요.",
  "marketplace.plugin.render.app": "서비스, 배포, 로그, 지표를 API 키 방식의 Render MCP 서버로 제공해요.",
  "marketplace.plugin.render.prompt.services": "내 Render 워크스페이스에는 어떤 서비스가 있나요?",
  "marketplace.plugin.render.prompt.logs": "내 Render 웹 서비스가 지난 1시간 동안 기록한 오류는 무엇인가요?",
  "marketplace.plugin.render.prompt.deploy": "내 Render 서비스의 마지막 배포가 왜 실패했나요?",
  "marketplace.plugin.atlassian.tagline": "Jira 업무 항목 및 Confluence 페이지",
  "marketplace.plugin.atlassian.description":
    "Atlassian을 사용하면 에이전트가 Jira 업무 항목, Confluence 페이지, Bitbucket 풀 리퀘스트를 검색하고 읽고, 업무 항목, 페이지, 댓글을 만들거나 업데이트할 수 있어요. 사용자는 각자 브라우저에서 자신의 Atlassian 계정으로 로그인하고 동의 화면에서 접근을 승인해요. 에이전트는 사용자와 같은 권한을 가져요. 업무 항목과 페이지를 변경하고, 페이지 권한을 변경하고, 풀 리퀘스트를 병합할 수 있어요. Jira 데이터를 삭제하는 도구는 조직 관리자가 켤 때까지 꺼져 있어요. 도구를 호출할 때마다 Rovo 크레딧을 사용해요.",
  "marketplace.plugin.atlassian.app":
    "Jira, Confluence, Bitbucket을 브라우저 로그인 방식의 Atlassian MCP 서버로 제공해요.",
  "marketplace.plugin.atlassian.prompt.assigned": "나에게 할당된 열린 Jira 업무 항목은 무엇인가요?",
  "marketplace.plugin.atlassian.prompt.releasePage": "릴리스 절차에 관한 Confluence 페이지를 찾아서 요약해 줘.",
  "marketplace.plugin.atlassian.prompt.newItem": "로그인 버그에 대해 재현 단계를 포함한 Jira 업무 항목을 만들어 줘.",
  "marketplace.plugin.todoist.tagline": "작업, 프로젝트, 리마인더",
  "marketplace.plugin.todoist.description":
    "Todoist를 사용하면 에이전트가 날짜, 텍스트, 라벨, 필터로 작업을 찾고, 작업을 추가하고 일정을 변경하며, 프로젝트, 섹션, 라벨, 댓글, 리마인더를 관리할 수 있어요. 사용자는 각자 브라우저에서 자신의 Todoist 계정으로 로그인해요. 에이전트는 읽기 및 쓰기 권한을 가지며, 작업, 프로젝트 및 기타 항목을 변경, 완료, 삭제할 수 있어요.",
  "marketplace.plugin.todoist.app": "작업, 프로젝트, 리마인더를 브라우저 로그인 방식의 Todoist MCP 서버로 제공해요.",
  "marketplace.plugin.todoist.prompt.today": "오늘 마감인 Todoist 작업은 뭐야?",
  "marketplace.plugin.todoist.prompt.capture": "이 실행 항목들을 내 Todoist 관리함에 추가해 줘.",
  "marketplace.plugin.todoist.prompt.overdue": "기한이 지난 Todoist 작업을 내일로 옮겨 줘.",
  "marketplace.plugin.ticktick.tagline": "작업, 목록, 습관, 집중",
  "marketplace.plugin.ticktick.description":
    "TickTick을 사용하면 에이전트가 작업을 검색하고 필터링하고, 작업을 추가하고 변경하며, 목록, 섹션, 폴더, 태그, 댓글을 관리할 수 있습니다. 에이전트는 습관과 집중 기록을 읽고 변경할 수 있으며, TickTick에 연결된 캘린더의 일정도 읽을 수 있습니다. 각 사용자는 브라우저에서 자신의 TickTick 계정에 로그인합니다. 에이전트는 읽기 및 쓰기 권한을 받아 작업을 완료, 이동, 삭제하고 태그와 집중 기록을 삭제할 수 있습니다.",
  "marketplace.plugin.ticktick.app":
    "작업, 목록, 습관, 집중 기록을 브라우저 로그인으로 TickTick의 MCP 서버를 통해 다룹니다.",
  "marketplace.plugin.ticktick.prompt.today": "오늘 마감인 TickTick 작업은 뭐야?",
  "marketplace.plugin.ticktick.prompt.capture": "이 실행 항목들을 내 TickTick 받은편지함에 추가해 줘.",
  "marketplace.plugin.ticktick.prompt.week": "지난주에 완료한 TickTick 작업은 뭐야?",
  "marketplace.plugin.trello.tagline": "보드, 리스트, 카드",
  "marketplace.plugin.trello.description":
    "Trello를 사용하면 에이전트가 보드, 리스트, 카드, 체크리스트, 댓글을 검색하고 읽으며, 보드와 카드를 만들고, 리스트와 카드를 옮기고, 카드를 완료로 표시하고, 체크리스트, 댓글, 라벨을 추가할 수 있어요. 또한 사용자의 Trello 받은 편지함에서 카드를 읽고 추가하며, 연결된 Google 또는 Outlook 캘린더에서 올 수 있는 Planner 일정을 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Trello 계정으로 로그인하고 동의 화면에서 워크스페이스를 선택해요. 에이전트는 그 워크스페이스에서 사용자와 같은 권한을 가져요. 카드와 리스트를 보관할 수 있지만, 서버는 어떤 것도 영구 삭제할 수 없어요.",
  "marketplace.plugin.trello.app": "보드, 리스트, 카드를 브라우저 로그인 방식의 Trello MCP 서버로 제공해요.",
  "marketplace.plugin.trello.prompt.myCards": "나에게 배정된 Trello 카드는 뭐야?",
  "marketplace.plugin.trello.prompt.board": "내 Trello 보드에서 진행 중인 작업을 요약해 줘.",
  "marketplace.plugin.trello.prompt.newCards": "이 실행 항목들을 내 Trello 보드에 카드로 추가해 줘.",
  "marketplace.plugin.gmail.tagline": "이메일 검색, 초안, 라벨",
  "marketplace.plugin.gmail.description":
    "Gmail을 사용하면 에이전트가 이메일 스레드와 메일을 검색하고 읽으며, 초안을 작성하고, 라벨을 붙이거나 떼고, 라벨을 만들고, 이메일을 휴지통으로 옮기거나 되돌리고, 이메일을 스팸으로 표시할 수 있어요. 에이전트는 승인을 받아야만 이메일을 보내요. 에이전트가 초안을 작성하면 OpenBot이 받는 사람, 제목, 본문을 보여 주고, 서버 소유자나 관리자가 보내기를 눌러야만 이메일이 전송돼요. 에이전트는 이메일을 영구 삭제할 수 없어요. Google이 공식으로 제공하는 Gmail MCP 서버이며 Developer Preview 단계예요. 사용자는 각자 브라우저에서 자신의 Google 계정으로 로그인하고 Google 동의 화면에서 액세스를 허용해요. OpenBot에는 자체 Google 로그인 앱이 있어서 사용자가 Google Cloud를 설정할 필요가 없어요. 다른 사람이 보낸 이메일에 에이전트를 위한 지시가 들어 있을 수 있으니, 신뢰할 수 없는 이메일을 읽은 뒤 에이전트가 하는 일을 확인하세요.",
  "marketplace.plugin.gmail.app":
    "이메일 검색, 초안, 라벨, 휴지통을 브라우저 로그인 방식의 Google Gmail MCP 서버로 제공해요.",
  "marketplace.plugin.gmail.prompt.unread": "오늘 온 읽지 않은 이메일을 요약해 줘.",
  "marketplace.plugin.gmail.prompt.thread":
    "이번 주에 온 읽지 않은 뉴스레터에 뉴스레터 라벨을 붙이고 휴지통으로 옮겨 줘.",
  "marketplace.plugin.gmail.prompt.draft": "내 매니저가 보낸 최신 이메일에 대한 답장 초안을 작성해 줘.",
  "marketplace.plugin.googleDrive.tagline": "파일 검색, 읽기, 추가",
  "marketplace.plugin.googleDrive.description":
    "Google Drive를 사용하면 에이전트가 파일을 검색하고, 최근 파일 목록을 보고, 파일 내용과 세부 정보를 읽고, 파일에 액세스할 수 있는 사람을 확인하고, 파일을 만들고 복사할 수 있어요. 에이전트는 사용자가 열 수 있는 모든 파일을 읽을 수 있어요. 파일을 만들 수 있고, 읽을 수 있는 파일은 모두 복사할 수 있어요. Google의 Drive 서버에는 파일을 변경, 이동, 삭제하는 도구가 없어요. Google이 공식으로 제공하는 Google Drive MCP 서버이며 Developer Preview 단계예요. 사용자는 각자 브라우저에서 자신의 Google 계정으로 로그인하고 Google 동의 화면에서 액세스를 허용해요. OpenBot에는 자체 Google 로그인 앱이 있어서 사용자가 Google Cloud를 설정할 필요가 없어요. 다른 사람이 보낸 파일에 에이전트를 위한 지시가 들어 있을 수 있으니, 신뢰할 수 없는 파일을 읽은 뒤 에이전트가 하는 일을 확인하세요.",
  "marketplace.plugin.googleDrive.app":
    "파일 검색, 읽기, 파일 생성을 브라우저 로그인 방식의 Google Drive MCP 서버로 제공해요.",
  "marketplace.plugin.googleDrive.prompt.find": "내 Google Drive에서 마케팅 계획을 찾아서 요약해 줘.",
  "marketplace.plugin.googleDrive.prompt.recent": "Google Drive에서 최근에 사용한 파일 목록을 보여 줘.",
  "marketplace.plugin.googleDrive.prompt.access": "내 Google Drive에 있는 예산 파일을 내년용으로 복사해 줘.",
  "marketplace.plugin.googleDocs.tagline": "문서 읽기와 편집",
  "marketplace.plugin.googleDocs.description":
    "Google Docs를 사용하면 에이전트가 문서를 읽고 내용을 변경할 수 있어요. 에이전트는 사용자가 열 수 있는 모든 문서를 읽고, 사용자가 편집할 수 있는 문서를 편집할 수 있어요. Google이 공식으로 제공하는 Google Docs MCP 서버이며 Developer Preview 단계예요. 사용자는 각자 브라우저에서 자신의 Google 계정으로 로그인하고 Google 동의 화면에서 액세스를 허용해요. OpenBot에는 자체 Google 로그인 앱이 있어서 사용자가 Google Cloud를 설정할 필요가 없어요. 다른 사람이 보낸 문서에 에이전트를 위한 지시가 들어 있을 수 있으니, 신뢰할 수 없는 문서를 읽은 뒤 에이전트가 하는 일을 확인하세요.",
  "marketplace.plugin.googleDocs.app": "문서 읽기와 편집을 브라우저 로그인 방식의 Google Docs MCP 서버로 제공해요.",
  "marketplace.plugin.googleDocs.prompt.summarize": "출시 계획 문서에 있는 미해결 질문을 요약해 줘.",
  "marketplace.plugin.googleDocs.prompt.edit": "회의록 문서 맨 위에 짧은 요약을 추가해 줘.",
  "marketplace.plugin.googleDocs.prompt.review": "프로젝트 제안서 문서에서 불분명한 문장을 찾아 줘.",
  "marketplace.plugin.googleSheets.tagline": "스프레드시트 읽기와 업데이트",
  "marketplace.plugin.googleSheets.description":
    "Google Sheets를 사용하면 에이전트가 스프레드시트와 셀 값을 읽고, 값과 수식을 쓰고, 행과 열을 추가하고, 스프레드시트를 변경할 수 있어요. 에이전트는 사용자가 열 수 있는 모든 스프레드시트를 읽고, 사용자가 편집할 수 있는 스프레드시트를 변경할 수 있어요. Google이 공식으로 제공하는 Google Sheets MCP 서버이며 Developer Preview 단계예요. 사용자는 각자 브라우저에서 자신의 Google 계정으로 로그인하고 Google 동의 화면에서 액세스를 허용해요. OpenBot에는 자체 Google 로그인 앱이 있어서 사용자가 Google Cloud를 설정할 필요가 없어요. 다른 사람이 보낸 스프레드시트에 에이전트를 위한 지시가 들어 있을 수 있으니, 신뢰할 수 없는 스프레드시트를 읽은 뒤 에이전트가 하는 일을 확인하세요.",
  "marketplace.plugin.googleSheets.app":
    "스프레드시트 값, 수식, 업데이트를 브라우저 로그인 방식의 Google Sheets MCP 서버로 제공해요.",
  "marketplace.plugin.googleSheets.prompt.summarize": "예산 스프레드시트의 합계를 요약해 줘.",
  "marketplace.plugin.googleSheets.prompt.addRows": "이 경비들을 경비 스프레드시트에 새 행으로 추가해 줘.",
  "marketplace.plugin.googleSheets.prompt.formula": "매출 스프레드시트에 각 행의 합계를 보여 주는 열을 추가해 줘.",
  "marketplace.plugin.googleSlides.tagline": "프레젠테이션 읽기 및 편집",
  "marketplace.plugin.googleSlides.description":
    "Google Slides를 사용하면 에이전트가 프레젠테이션, 슬라이드, 슬라이드 미리보기 이미지를 읽고 프레젠테이션 내용을 바꿀 수 있어요. 슬라이드, 텍스트, 도형, 이미지를 추가, 변경, 삭제할 수 있어요. 에이전트는 사용자가 열 수 있는 모든 프레젠테이션을 읽고, 사용자가 편집할 수 있는 프레젠테이션을 편집할 수 있어요. Google의 Slides 서버에는 프레젠테이션을 만들거나 삭제하는 도구가 없어요. 이 서버는 Google의 공식 Google Slides MCP 서버이며 Developer Preview 단계예요. 각 사용자는 브라우저에서 자신의 Google 계정에 로그인하고 Google 동의 페이지에서 액세스를 허용해요. OpenBot에는 자체 Google 로그인 앱이 있어서 사용자가 Google Cloud를 설정할 필요가 없어요. 다른 사람의 프레젠테이션에는 에이전트에 대한 지시가 들어 있을 수 있으니, 신뢰할 수 없는 프레젠테이션을 읽은 뒤 에이전트가 무엇을 하는지 확인하세요.",
  "marketplace.plugin.googleSlides.app":
    "브라우저 로그인을 사용하는 Google Slides MCP 서버로 프레젠테이션을 읽고 편집해요.",
  "marketplace.plugin.googleSlides.prompt.summary": "분기 검토 프레젠테이션을 슬라이드별로 요약해 줘.",
  "marketplace.plugin.googleSlides.prompt.agenda":
    "팀 회의 프레젠테이션의 제목 슬라이드 뒤에 안건 슬라이드를 추가해 줘.",
  "marketplace.plugin.googleSlides.prompt.typos": "제품 출시 프레젠테이션에서 맞춤법 오류를 찾아서 고쳐 줘.",
  "marketplace.plugin.googleCalendar.tagline": "일정, 캘린더, 빈 시간",
  "marketplace.plugin.googleCalendar.description":
    "Google Calendar를 사용하면 에이전트가 캘린더 목록을 보고, 일정을 읽고 검색하고, 사람들이 시간이 되는 때를 찾고, 일정을 만들고 변경하고 삭제하고, 초대에 응답할 수 있어요. Google이 공식으로 제공하는 Google Calendar MCP 서버이며 Developer Preview 단계예요. 사용자는 각자 브라우저에서 자신의 Google 계정으로 로그인하고 Google 동의 화면에서 액세스를 허용해요. OpenBot에는 자체 Google 로그인 앱이 있어서 사용자가 Google Cloud를 설정할 필요가 없어요. 다른 사람이 보낸 일정에 에이전트를 위한 지시가 들어 있을 수 있으니, 신뢰할 수 없는 일정을 읽은 뒤 에이전트가 하는 일을 확인하세요.",
  "marketplace.plugin.googleCalendar.app":
    "캘린더, 일정, 빈 시간을 브라우저 로그인 방식의 Google Calendar MCP 서버로 제공해요.",
  "marketplace.plugin.googleCalendar.prompt.today": "오늘 내 Google Calendar에 뭐가 있어?",
  "marketplace.plugin.googleCalendar.prompt.week": "이번 주 회의를 요약해 줘.",
  "marketplace.plugin.googleCalendar.prompt.freeTime":
    "다음 주에 빈 시간 한 시간을 찾아서 Alex와의 회의를 내 캘린더에 추가해 줘.",
  "marketplace.plugin.clickup.tagline": "작업, 문서, 팀 업데이트",
  "marketplace.plugin.clickup.description":
    "ClickUp을 사용하면 에이전트가 작업, 문서, 댓글, 채팅을 검색하고, 작업, 목록, 문서를 만들고 수정하며, 댓글을 달고, 채팅 메시지를 보내고, 시간을 기록할 수 있습니다. 각 사용자는 브라우저에서 자신의 ClickUp 계정에 로그인합니다. 에이전트는 사용자와 같은 권한을 가집니다. 작업을 휴지통으로 옮기고 댓글을 삭제할 수 있습니다.",
  "marketplace.plugin.clickup.app":
    "작업, 문서, 댓글, 채팅, 시간 기록을 ClickUp MCP 서버와 브라우저 로그인으로 사용합니다.",
  "marketplace.plugin.clickup.prompt.findTasks": "이번 주 마감인 내 미완료 ClickUp 작업을 찾아 줘.",
  "marketplace.plugin.clickup.prompt.createTask": "이 실행 항목들로 ClickUp 작업을 만들고 나에게 할당해 줘.",
  "marketplace.plugin.clickup.prompt.summarizeDoc":
    "ClickUp에서 최신 프로젝트 업데이트를 찾아 미해결 질문을 요약해 줘.",
  "marketplace.plugin.coinbase.tagline": "암호화폐 시세, 포트폴리오, 거래",
  "marketplace.plugin.coinbase.description":
    "Coinbase를 사용하면 에이전트가 Coinbase Advanced Trade의 시세, 잔액, 포트폴리오, 주문, 수수료를 읽고, 주문을 미리 보고 넣고, 자산 간에 전환하고, 포트폴리오 간에 자금을 옮길 수 있습니다. 각 사용자는 브라우저에서 자신의 Coinbase 계정으로 로그인합니다. 에이전트는 사용자와 같은 권한을 가집니다. 주문과 전환에는 실제 자금이 쓰이며, 에이전트는 USDC 잔액으로 x402 요청 비용을 낼 수 있습니다.",
  "marketplace.plugin.coinbase.app":
    "시세, 잔액, 포트폴리오, 주문, 전환. Coinbase의 MCP 서버와 브라우저 로그인을 사용합니다.",
  "marketplace.plugin.coinbase.prompt.balances": "포트폴리오별 내 Coinbase 잔액은 얼마인가요?",
  "marketplace.plugin.coinbase.prompt.price": "Coinbase의 BTC-USD 시세와 이번 주 움직임을 보여 주세요.",
  "marketplace.plugin.coinbase.prompt.previewOrder":
    "Coinbase에서 ETH 50 USD 시장가 매수를 미리 보여 주세요. 주문은 넣지 마세요.",
  "marketplace.plugin.robinhood.tagline": "증권 계좌와 에이전트 거래",
  "marketplace.plugin.robinhood.description":
    "Robinhood를 사용하면 에이전트가 Robinhood 고객의 계좌, 포지션, 잔액, 거래 내역, 관심 종목과 시장 데이터를 읽고 주식, 옵션, 암호화폐 주문을 넣을 수 있습니다. 각 사용자는 브라우저에서 자신의 Robinhood 계정으로 로그인합니다. 처음 로그인할 때 Robinhood는 별도의 Agentic 계좌를 열도록 요청합니다. 에이전트는 그 계좌에서만 거래할 수 있으며, 기본 설정에서는 주문마다 사용자 승인을 받지 않고 주문합니다.",
  "marketplace.plugin.robinhood.app":
    "계좌, 포지션, 시장 데이터, 거래. Robinhood의 MCP 서버와 브라우저 로그인을 사용합니다.",
  "marketplace.plugin.robinhood.prompt.positions": "내 Robinhood 포지션과 오늘의 움직임을 요약해 주세요.",
  "marketplace.plugin.robinhood.prompt.watchlist": "내 Robinhood 관심 종목은 이번 주에 각각 어떻게 움직였나요?",
  "marketplace.plugin.robinhood.prompt.agenticCash": "내 Robinhood Agentic 계좌에 현금이 얼마 있나요?",
  "marketplace.plugin.huggingface.tagline": "Hub의 모델, 데이터셋, 논문",
  "marketplace.plugin.huggingface.description":
    "Hugging Face를 사용하면 에이전트가 Hugging Face Hub에서 모델, 데이터셋, Spaces, 컬렉션, 논문을 검색하고, 모델 카드와 저장소 파일을 읽고, 데이터셋을 미리 보고, Hugging Face 문서를 검색할 수 있어요. 공개 Hub 데이터를 사용하므로 계정도 키도 필요 없어요. 도구는 읽기만 해요. 에이전트는 저장소를 만들거나 작업(Jobs)을 실행할 수 없어요.",
  "marketplace.plugin.huggingface.app":
    "로그인 없이 Hugging Face MCP 서버로 모델, 데이터셋, Spaces, 논문, 문서를 검색해요.",
  "marketplace.plugin.huggingface.prompt.models": "Hugging Face에서 음성 인식용 작은 오픈 모델을 찾아 줘.",
  "marketplace.plugin.huggingface.prompt.papers": "오늘 Hugging Face에서 인기 있는 논문은 뭐야?",
  "marketplace.plugin.huggingface.prompt.dataset": "날씨 시계열 데이터셋을 찾아서 열을 보여 줘.",
  "marketplace.plugin.mem0.tagline": "AI 에이전트를 위한 메모리 계층",
  "marketplace.plugin.mem0.description":
    "Mem0는 에이전트에게 내 Mem0 계정의 장기 기억을 제공해요. 에이전트는 사실과 선호를 추가하고, 의미로 검색하고, 업데이트하거나 삭제할 수 있어요. Mem0에 연결한 다른 AI 도구도 같은 기억을 공유해요. Mem0를 에이전트의 유일한 기억으로 쓰려면 에이전트 설정에서 OpenBot 메모리를 끄세요. 에이전트가 저장하는 내용은 내 Mem0 계정으로 가요.",
  "marketplace.plugin.mem0.app":
    "브라우저 로그인 방식의 Mem0 MCP 서버로 내 Mem0 계정의 기억을 추가, 검색, 업데이트, 삭제해요.",
  "marketplace.plugin.mem0.prompt.recall": "시작하기 전에 Mem0에서 내 현재 프로젝트에 대해 알고 있는 내용을 검색해 줘.",
  "marketplace.plugin.mem0.prompt.save": "나는 열린 질문이 먼저 나오는 짧은 상황 보고를 선호한다고 Mem0에 추가해 줘.",
  "marketplace.plugin.mem0.prompt.clean": "예전 사무실에 대한 Mem0 기억을 나열하고, 오래된 건 삭제해 줘.",
  "marketplace.plugin.appsignal.tagline": "오류, 성능, 로그",
  "marketplace.plugin.appsignal.description":
    "AppSignal을 사용하면 에이전트가 오류 인시던트와 스택 트레이스를 검색하고, 느린 액션과 트레이스를 찾고, 로그, 지표, 체크인, 가동 시간 모니터를 읽고, 대시보드를 만들 수 있어요. 사용자는 각자 브라우저에서 자신의 AppSignal 계정으로 로그인해요. 로그인하면 읽기와 쓰기 도구를 모두 쓸 수 있어서, 에이전트가 인시던트의 상태, 심각도, 담당자를 바꾸고 메모를 추가할 수도 있어요.",
  "marketplace.plugin.appsignal.app":
    "오류 인시던트, 성능, 로그, 지표, 대시보드를 브라우저 로그인 방식의 AppSignal MCP 서버로 제공해요.",
  "marketplace.plugin.appsignal.prompt.newErrors": "마지막 배포 이후 운영 앱에 새로 생긴 오류는 뭐야?",
  "marketplace.plugin.appsignal.prompt.slowActions": "이번 주에 가장 느렸던 액션은 뭐고, 왜 느렸어?",
  "marketplace.plugin.appsignal.prompt.uptime": "지난 24시간 동안 실패한 가동 시간 모니터나 체크인이 있어?",
  "marketplace.plugin.cloud66.tagline": "애플리케이션, 배포, 서버",
  "marketplace.plugin.cloud66.description":
    "Cloud 66을 사용하면 에이전트가 계정, 애플리케이션, 서버, 클라우드를 나열하고, 배포와 배포 로그를 읽고, 배포를 시작하고, 배포 프로필을 관리하고, Deploy v3 클러스터를 만들 수 있어요. 사용자는 각자 브라우저에서 자신의 Cloud 66 계정으로 로그인하고 동의 페이지에서 권한을 선택해요. 에이전트는 사용자의 Cloud 66 역할이 허용하는 범위를 넘을 수 없어요. 배포와 서버 생성에는 비용이 들 수 있어요. 애플리케이션이나 배포 프로필을 삭제하거나 클라우드를 추가하려면, Cloud 66이 에이전트에게 확인 링크를 보여 달라고 요청해요. 채팅에서 링크를 보여 줄 수 없으면 Cloud 66 대시보드에서 직접 하세요.",
  "marketplace.plugin.cloud66.app":
    "애플리케이션, 배포, 서버, 클라우드, 클러스터를 브라우저 로그인 방식의 Cloud 66 MCP 서버로 제공해요.",
  "marketplace.plugin.cloud66.prompt.applications": "내 Cloud 66 계정에 어떤 애플리케이션이 있어?",
  "marketplace.plugin.cloud66.prompt.failedDeploy": "내 앱의 마지막 배포가 왜 실패했어? 로그를 읽어 줘.",
  "marketplace.plugin.cloud66.prompt.deploy": "스테이징 애플리케이션을 배포하고, 끝나면 알려 줘.",
  "marketplace.plugin.openpanel.tagline": "오픈소스 웹 및 제품 분석",
  "marketplace.plugin.openpanel.description":
    "OpenPanel을 사용하면 에이전트가 이벤트, 세션, 프로필, 퍼널, 리텐션, 인기 페이지, 유입 경로를 조회하고, OpenPanel의 대시보드와 리포트를 읽을 수 있어요. 읽기 클라이언트는 프로젝트 하나를 볼 수 있어요. 루트 클라이언트는 조직의 모든 프로젝트를 볼 수 있고 대시보드와 리포트도 바꿀 수 있어요. Settings → API Clients의 MCP 토큰은 Authorization 헤더 하나에 넣어요.",
  "marketplace.plugin.openpanel.app":
    "이벤트, 세션, 프로필, 퍼널, 리텐션, 대시보드를 MCP 토큰 방식의 OpenPanel MCP 서버로 제공해요.",
  "marketplace.plugin.openpanel.prompt.overview":
    "최근 7일 동안 방문자와 세션이 몇 명이었고, 그 전 주와 비교하면 어때?",
  "marketplace.plugin.openpanel.prompt.funnel": "최근 30일의 가입 퍼널을 보여 주고, 가장 많이 이탈한 단계를 알려 줘.",
  "marketplace.plugin.openpanel.prompt.retention": "이번 달에 가입한 사용자의 주간 리텐션은 어때?",
  "marketplace.plugin.bulkpublish.tagline": "소셜 미디어 예약 게시",
  "marketplace.plugin.bulkpublish.description":
    "BulkPublish를 사용하면 에이전트가 연결된 소셜 미디어 채널을 나열하고, 이미지와 동영상을 업로드하고, Instagram, TikTok, YouTube, LinkedIn, X, Pinterest 등 15개 네트워크에 게시물 초안을 쓰거나 예약하거나 게시할 수 있어요. 게시물 분석을 읽고, 받은편지함의 댓글, 다이렉트 메시지, 리뷰를 읽고 답할 수도 있어요. 브라우저에서 BulkPublish 계정으로 로그인하세요. 에이전트가 게시물을 바로 게시할 수 있으니, 승인하기 전에 각 게시물을 확인하세요.",
  "marketplace.plugin.bulkpublish.app":
    "채널, 게시물, 미디어, 분석, 받은편지함을 브라우저 로그인 방식의 BulkPublish MCP 서버로 제공해요.",
  "marketplace.plugin.bulkpublish.prompt.channels": "BulkPublish에 연결된 소셜 미디어 채널이 어떤 게 있어?",
  "marketplace.plugin.bulkpublish.prompt.week": "다음 주에 예약된 게시물은 뭐야?",
  "marketplace.plugin.bulkpublish.prompt.draft":
    "이번 신규 릴리스에 대한 LinkedIn 게시물 초안을 써 줘. 예약은 하지 마.",
  "marketplace.plugin.1inch.tagline": "API 문서와 SDK 예제",
  "marketplace.plugin.1inch.description":
    "1inch를 사용하면 에이전트가 1inch Business API 문서를 검색하고, 스왑, 지정가 주문 등 연동용 SDK 코드 예제를 읽을 수 있어요. 문서 검색과 SDK 예제에는 계정도 키도 필요 없어요.",
  "marketplace.plugin.1inch.app": "1inch 문서 검색과 SDK 예제를 로그인 없이 1inch MCP 서버로 제공해요.",
  "marketplace.plugin.1inch.prompt.swapApi": "1inch API로 스왑 견적을 받으려면 어떻게 해? 요청 파라미터를 보여 줘.",
  "marketplace.plugin.1inch.prompt.sdkExample": "지정가 주문을 만드는 SDK 예제를 보여 줘.",
  "marketplace.plugin.1inch.prompt.chains": "1inch Swap API는 어떤 체인을 지원해?",
  "marketplace.plugin.21st.tagline": "React UI 컴포넌트 카탈로그",
  "marketplace.plugin.21st.description":
    "21st를 사용하면 에이전트가 React UI 컴포넌트 카탈로그를 검색하고, 고른 컴포넌트를 프로젝트에 추가할 수 있어요. 사용자는 각자 브라우저에서 자신의 21st 계정으로 로그인해요.",
  "marketplace.plugin.21st.app": "UI 컴포넌트 검색과 설치를 브라우저 로그인 방식의 21st MCP 서버로 제공해요.",
  "marketplace.plugin.21st.prompt.pricingTable": "이 랜딩 페이지에 어울리는 요금표 컴포넌트를 찾아 줘.",
  "marketplace.plugin.21st.prompt.navbar": "헤더에 반응형 내비게이션 바 컴포넌트를 추가해 줘.",
  "marketplace.plugin.21st.prompt.compare": "날짜 선택 컴포넌트 세 개를 보여 주고, props를 비교해 줘.",
  "marketplace.plugin.2chat.tagline": "WhatsApp, SMS, 음성",
  "marketplace.plugin.2chat.description":
    "2Chat을 사용하면 에이전트가 로그인한 계정의 2Chat 번호로 WhatsApp과 SMS 대화를 읽고, 연락처를 조회하고 추가하고, 답장 초안을 쓸 수 있어요. 사용자는 각자 브라우저에서 자신의 2Chat 계정으로 로그인해요.",
  "marketplace.plugin.2chat.app":
    "WhatsApp, SMS, 연락처, 통화 도구를 브라우저 로그인 방식의 2Chat MCP 서버로 제공해요.",
  "marketplace.plugin.2chat.prompt.unread": "아직 답장하지 않은 WhatsApp 대화를 요약해 줘.",
  "marketplace.plugin.2chat.prompt.contact": "Ana Ruiz의 전화번호와 회사를 넣어서 연락처를 추가해 줘.",
  "marketplace.plugin.2chat.prompt.draftReply": "이 고객이 보낸 마지막 메시지에 배송 날짜에 대한 답장 초안을 써 줘.",
  "marketplace.plugin.adobeAnalytics.tagline": "웹 분석 리포트와 세그먼트",
  "marketplace.plugin.adobeAnalytics.description":
    "Adobe Analytics를 사용하면 에이전트가 리포트 스위트, 디멘션, 지표, 세그먼트, Workspace 프로젝트를 찾고, 순위 리포트와 추세 리포트를 실행할 수 있어요. 사용자는 각자 브라우저에서 자신의 Adobe ID로 로그인하고 조직을 선택해요. 먼저 Adobe 관리자가 계정에 MCP Read-only Access나 MCP Full Access를 부여해야 해요. MCP Full Access가 있으면 에이전트가 세그먼트, 계산된 지표, 날짜 범위, Workspace 프로젝트를 만들고 업데이트할 수도 있어요.",
  "marketplace.plugin.adobeAnalytics.app":
    "리포트 스위트, 리포트, 세그먼트, Workspace 프로젝트를 브라우저 로그인 방식의 Adobe MCP 서버로 제공해요.",
  "marketplace.plugin.adobeAnalytics.prompt.topPages": "지난주에 방문이 가장 많았던 페이지는 어디야?",
  "marketplace.plugin.adobeAnalytics.prompt.trend": "이번 달 일별 주문을 보여 주고, 지난달과 비교해 줘.",
  "marketplace.plugin.adobeAnalytics.prompt.segment":
    "모바일 방문자용 세그먼트가 어떤 게 있고, 각각 어떻게 정의돼 있어?",
  "marketplace.plugin.adspirer.tagline": "광고 캠페인 리포트",
  "marketplace.plugin.adspirer.description":
    "Adspirer를 사용하면 에이전트가 사용자가 Adspirer에 연결한 Google Ads, Meta Ads, LinkedIn Ads, TikTok Ads 계정의 캠페인 성과를 읽고 캠페인 변경 초안을 쓸 수 있어요. 사용자는 각자 브라우저에서 자신의 Adspirer 계정으로 로그인해요.",
  "marketplace.plugin.adspirer.app":
    "광고 계정 리포트와 캠페인 관리를 브라우저 로그인 방식의 Adspirer MCP 서버로 제공해요.",
  "marketplace.plugin.adspirer.prompt.weekly": "내 Google Ads 캠페인의 지난주 성과는 그 전 주와 비교하면 어때?",
  "marketplace.plugin.adspirer.prompt.waste": "이번 달에 전환 없이 비용을 가장 많이 쓴 키워드는 뭐야?",
  "marketplace.plugin.adspirer.prompt.draftAds": "봄 세일 캠페인용 새 광고 제목 세 개를 써 줘.",
  "marketplace.plugin.affinity.tagline": "딜메이킹을 위한 관계 CRM",
  "marketplace.plugin.affinity.description":
    "Affinity를 사용하면 에이전트가 로그인한 계정의 CRM에서 사람, 회사, 기회를 검색하고, 메모와 상호작용 기록을 읽고, 리스트를 업데이트할 수 있어요. 사용자는 각자 브라우저에서 자신의 Affinity 계정으로 로그인해요.",
  "marketplace.plugin.affinity.app":
    "CRM 검색, 메모, 리스트 업데이트를 브라우저 로그인 방식의 Affinity MCP 서버로 제공해요.",
  "marketplace.plugin.affinity.prompt.whoKnows": "우리 팀에서 이 회사와 가장 연결이 강한 사람은 누구야?",
  "marketplace.plugin.affinity.prompt.pipeline": "파이프라인 리스트에서 30일 동안 연락이 없었던 딜을 요약해 줘.",
  "marketplace.plugin.affinity.prompt.meetingPrep":
    "우리 메모와 지난 이메일을 바탕으로 이 창업자에 대한 브리핑을 준비해 줘.",
  "marketplace.plugin.agentmail.tagline": "에이전트용 이메일 받은편지함",
  "marketplace.plugin.agentmail.description":
    "AgentMail을 사용하면 에이전트가 이메일 받은편지함을 만들고, 스레드를 읽고, 그 받은편지함에서 메시지 초안을 쓰고 보낼 수 있어요. 사용자는 각자 브라우저에서 자신의 AgentMail 계정으로 로그인해요.",
  "marketplace.plugin.agentmail.app":
    "받은편지함, 스레드, 메시지 도구를 브라우저 로그인 방식의 AgentMail MCP 서버로 제공해요.",
  "marketplace.plugin.agentmail.prompt.newInbox": "지원 에이전트용 받은편지함을 만들어 줘.",
  "marketplace.plugin.agentmail.prompt.summarize": "지원 받은편지함의 읽지 않은 스레드를 요약해 줘.",
  "marketplace.plugin.agentmail.prompt.draft": "결제 스레드의 가장 최근 메시지에 대한 답장 초안을 써 줘.",
  "marketplace.plugin.ahrefs.tagline": "SEO 및 키워드 데이터",
  "marketplace.plugin.ahrefs.description":
    "Ahrefs를 사용하면 에이전트가 Ahrefs 데이터로 키워드, 백링크, 오가닉 트래픽, 경쟁 사이트를 조사할 수 있어요. 사용자는 각자 브라우저에서 자신의 Ahrefs 계정으로 로그인해요.",
  "marketplace.plugin.ahrefs.app": "키워드, 백링크, 사이트 조사를 브라우저 로그인 방식의 Ahrefs MCP 서버로 제공해요.",
  "marketplace.plugin.ahrefs.prompt.keywords": "가정용 에스프레소 머신에 대한 난이도가 낮은 키워드를 찾아 줘.",
  "marketplace.plugin.ahrefs.prompt.competitors": "이 경쟁사에서 오가닉 트래픽이 가장 많은 페이지는 어디야?",
  "marketplace.plugin.ahrefs.prompt.backlinks": "최근 30일 동안 우리 사이트에 새로 생긴 백링크를 나열해 줘.",
  "marketplace.plugin.airwallex.tagline": "비즈니스 계좌와 카드",
  "marketplace.plugin.airwallex.description":
    "Airwallex를 사용하면 에이전트가 로그인한 사용자의 운영 계정에서 잔액과 거래 내역을 읽고, 현금 흐름 리포트를 만들고, 수취인을 만들고, 카드를 발급할 수 있어요. 사용자는 각자 브라우저에서 자신의 Airwallex 계정으로 로그인해요.",
  "marketplace.plugin.airwallex.app":
    "잔액, 거래 내역, 리포트, 수취인, 카드를 브라우저 로그인 방식의 Airwallex MCP 서버로 제공해요.",
  "marketplace.plugin.airwallex.prompt.balances": "오늘 통화별 내 잔액은 얼마야?",
  "marketplace.plugin.airwallex.prompt.cashflow": "지난달 현금 흐름 리포트를 만들어 줘.",
  "marketplace.plugin.airwallex.prompt.cardSpend": "이번 분기에 지출이 가장 많았던 카드는 어떤 거야?",
  "marketplace.plugin.akiflow.tagline": "할 일과 캘린더 계획",
  "marketplace.plugin.akiflow.description":
    "Akiflow를 사용하면 에이전트가 로그인한 계정에서 할 일을 읽고 추가하고, 하루를 계획하고, 캘린더 일정을 확인할 수 있어요. 사용자는 각자 브라우저에서 자신의 Akiflow 계정으로 로그인해요.",
  "marketplace.plugin.akiflow.app": "할 일, 캘린더, 계획 도구를 브라우저 로그인 방식의 Akiflow MCP 서버로 제공해요.",
  "marketplace.plugin.akiflow.prompt.today": "오늘 내 계획에 뭐가 있어?",
  "marketplace.plugin.akiflow.prompt.addTask": "금요일 아침에 계약서 초안을 검토하는 할 일을 추가해 줘.",
  "marketplace.plugin.akiflow.prompt.freeTime": "이번 주에 집중 작업용으로 두 시간 비는 때가 언제야?",
  "marketplace.plugin.aleph.tagline": "FP&A용 재무 데이터",
  "marketplace.plugin.aleph.description":
    "Aleph를 사용하면 에이전트가 로그인한 사용자의 Aleph 워크스페이스에서 재무 데이터, 리포트, 모델을 조회할 수 있어요. 사용자는 각자 브라우저에서 자신의 Aleph 계정으로 로그인해요.",
  "marketplace.plugin.aleph.app": "재무 데이터와 리포트 조회를 브라우저 로그인 방식의 Aleph MCP 서버로 제공해요.",
  "marketplace.plugin.aleph.prompt.variance": "지난 분기 예산과 실적의 차이를 설명해 줘.",
  "marketplace.plugin.aleph.prompt.burn": "최근 6개월 동안 우리의 월간 번레이트는 얼마야?",
  "marketplace.plugin.aleph.prompt.boardSummary": "이사회 자료에 넣을 매출과 마진 추세 요약을 써 줘.",
  "marketplace.plugin.algolia.tagline": "검색 인덱스 관리",
  "marketplace.plugin.algolia.description":
    "Algolia를 사용하면 에이전트가 로그인한 사용자가 접근할 수 있는 애플리케이션에서 인덱스를 검색하고, 인덱스 설정을 읽고 업데이트하고, 검색 분석을 확인할 수 있어요. 사용자는 각자 브라우저에서 자신의 Algolia 계정으로 로그인해요.",
  "marketplace.plugin.algolia.app": "인덱스 검색, 설정, 분석을 브라우저 로그인 방식의 Algolia MCP 서버로 제공해요.",
  "marketplace.plugin.algolia.prompt.noResults": "지난주에 결과가 없었던 검색어는 뭐야?",
  "marketplace.plugin.algolia.prompt.settings": "products 인덱스의 검색 가능한 속성과 랭킹 설정을 보여 줘.",
  "marketplace.plugin.algolia.prompt.testQuery":
    "products 인덱스에서 'running shoes'를 검색하고, 순위가 어떻게 정해졌는지 설명해 줘.",
  "marketplace.plugin.allo.tagline": "비즈니스 전화와 SMS",
  "marketplace.plugin.allo.description":
    "Allo를 사용하면 에이전트가 로그인한 워크스페이스에서 통화 녹취록과 SMS를 읽고, 연락처를 조회하고 업데이트하고, 문자 메시지 초안을 쓸 수 있어요. 사용자는 각자 브라우저에서 자신의 Allo 계정으로 로그인해요.",
  "marketplace.plugin.allo.app": "통화, SMS, 연락처 도구를 브라우저 로그인 방식의 Allo MCP 서버로 제공해요.",
  "marketplace.plugin.allo.prompt.missed": "오늘 못 받은 전화가 어떤 거야? 전화한 사람들이 원한 게 뭐였어?",
  "marketplace.plugin.allo.prompt.transcript": "이 고객과 마지막으로 한 통화를 요약해 줘.",
  "marketplace.plugin.allo.prompt.contact": "Tom Becker의 연락처를 새 회사 이름으로 업데이트해 줘.",
  "marketplace.plugin.alphavantage.tagline": "주식 및 시장 데이터",
  "marketplace.plugin.alphavantage.description":
    "Alpha Vantage를 사용하면 에이전트가 주가, 기업 펀더멘털, 외환과 암호화폐 시세, 경제 지표, 기술적 지표를 조회할 수 있어요. 사용자는 각자 브라우저에서 자신의 Alpha Vantage 계정으로 로그인해요.",
  "marketplace.plugin.alphavantage.app":
    "시장 가격, 펀더멘털, 지표를 브라우저 로그인 방식의 Alpha Vantage MCP 서버로 제공해요.",
  "marketplace.plugin.alphavantage.prompt.quote": "MSFT의 최신 가격과 일간 변동은 어때?",
  "marketplace.plugin.alphavantage.prompt.earnings": "AAPL과 GOOGL의 최근 4개 분기 실적을 비교해 줘.",
  "marketplace.plugin.alphavantage.prompt.rsi": "NVDA의 최근 한 달 14일 RSI를 보여 줘.",
  "marketplace.plugin.amplemarket.tagline": "영업 잠재 고객 발굴 및 보강",
  "marketplace.plugin.amplemarket.description":
    "Amplemarket을 사용하면 에이전트가 로그인한 계정에서 리드를 찾고 조사하고, 회사와 연락처 정보를 보강하고, 아웃리치 활동을 검토하고, 리스트에 리드를 추가할 수 있어요. 사용자는 각자 브라우저에서 자신의 Amplemarket 계정으로 로그인해요.",
  "marketplace.plugin.amplemarket.app":
    "리드 검색, 정보 보강, 아웃리치 데이터를 브라우저 로그인 방식의 Amplemarket MCP 서버로 제공해요.",
  "marketplace.plugin.amplemarket.prompt.findLeads":
    "독일의 직원 200~1,000명 규모 물류 회사에서 재무 책임자를 찾아 줘.",
  "marketplace.plugin.amplemarket.prompt.account":
    "이 회사를 조사해 줘. 기술 스택, 최근 채용, 투자 유치 내용을 알려 줘.",
  "marketplace.plugin.amplemarket.prompt.touchpoints": "이 이메일 주소와 우리가 이전에 접촉한 내역은 뭐야?",
  "marketplace.plugin.amplitude.tagline": "제품 분석",
  "marketplace.plugin.amplitude.description":
    "Amplitude를 사용하면 에이전트가 로그인한 사용자가 접근할 수 있는 프로젝트에서 이벤트, 차트, 대시보드, 실험을 조회할 수 있어요. 사용자는 각자 브라우저에서 자신의 Amplitude 계정으로 로그인해요.",
  "marketplace.plugin.amplitude.app": "제품 분석 쿼리와 차트를 브라우저 로그인 방식의 Amplitude MCP 서버로 제공해요.",
  "marketplace.plugin.amplitude.prompt.retention": "마지막 릴리스 이후 1주차 리텐션이 어떻게 달라졌어?",
  "marketplace.plugin.amplitude.prompt.funnel": "가입 퍼널에서 사용자가 어디서 이탈해?",
  "marketplace.plugin.amplitude.prompt.experiment": "진행 중인 결제 실험의 결과를 요약해 줘.",
  "marketplace.plugin.ando.tagline": "에이전트와 함께하는 팀 채팅",
  "marketplace.plugin.ando.description":
    "Ando를 사용하면 에이전트가 워크스페이스에 멤버로 참여해 채널과 스레드를 읽고 메시지를 게시할 수 있어요. 사용자는 각자 브라우저에서 자신의 Ando 계정으로 로그인해요.",
  "marketplace.plugin.ando.app": "채널, 스레드, 메시지 도구를 브라우저 로그인 방식의 Ando MCP 서버로 제공해요.",
  "marketplace.plugin.ando.prompt.catchUp": "오늘 제품 채널에서 있었던 일을 요약해 줘.",
  "marketplace.plugin.ando.prompt.mentions": "나를 언급했는데 아직 답하지 않은 스레드가 어떤 게 있어?",
  "marketplace.plugin.ando.prompt.draftUpdate": "출시 스레드에 올릴 상황 업데이트 초안을 써 줘.",
  "marketplace.plugin.apify.tagline": "웹 스크래핑 및 자동화",
  "marketplace.plugin.apify.description":
    "Apify를 사용하면 에이전트가 Apify Store를 검색하고, 웹 데이터를 스크래핑하고 추출하는 Actor를 실행하고, 결과를 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Apify 계정으로 로그인해요.",
  "marketplace.plugin.apify.app": "Actor 검색, 실행, 데이터셋 결과를 브라우저 로그인 방식의 Apify MCP 서버로 제공해요.",
  "marketplace.plugin.apify.prompt.findActor": "Google Maps에서 리뷰를 추출하는 Actor를 찾아 줘.",
  "marketplace.plugin.apify.prompt.scrape": "이 카테고리 페이지에서 제품 이름과 가격을 스크래핑해 줘.",
  "marketplace.plugin.apify.prompt.lastRun": "내 마지막 Actor 실행 결과를 보여 줘.",
  "marketplace.plugin.apollo.tagline": "B2B 연락처 및 영업 발굴",
  "marketplace.plugin.apollo.description":
    "Apollo를 사용하면 에이전트가 로그인한 계정에서 B2B 연락처와 회사를 검색하고, 레코드 정보를 보강하고, 시퀀스를 검토할 수 있어요. 사용자는 각자 브라우저에서 자신의 Apollo 계정으로 로그인해요.",
  "marketplace.plugin.apollo.app":
    "연락처 검색, 정보 보강, 시퀀스를 브라우저 로그인 방식의 Apollo MCP 서버로 제공해요.",
  "marketplace.plugin.apollo.prompt.findContacts": "런던의 핀테크 회사에서 엔지니어링 VP를 찾아 줘.",
  "marketplace.plugin.apollo.prompt.enrich": "이 회사 목록에 규모, 업종, 위치 정보를 채워 줘.",
  "marketplace.plugin.apollo.prompt.sequences": "이번 달에 내 시퀀스 중 응답률이 가장 높은 건 뭐야?",
  "marketplace.plugin.artie.tagline": "실시간 데이터 파이프라인",
  "marketplace.plugin.artie.description":
    "Artie를 사용하면 에이전트가 로그인한 계정의 실시간 데이터베이스 복제 파이프라인을 만들고, 확인하고, 관리할 수 있어요. 사용자는 각자 브라우저에서 자신의 Artie 계정으로 로그인해요.",
  "marketplace.plugin.artie.app": "파이프라인 설정, 상태, 관리를 브라우저 로그인 방식의 Artie MCP 서버로 제공해요.",
  "marketplace.plugin.artie.prompt.status": "지금 오류가 있거나 지연되는 파이프라인은 어떤 거야?",
  "marketplace.plugin.artie.prompt.tables": "Postgres 파이프라인이 Snowflake로 복제하는 테이블을 나열해 줘.",
  "marketplace.plugin.artie.prompt.newPipeline":
    "우리 MySQL 데이터베이스에서 BigQuery로 가는 파이프라인 설정을 도와줘.",
  "marketplace.plugin.atlan.tagline": "데이터 카탈로그와 리니지",
  "marketplace.plugin.atlan.description":
    "Atlan을 사용하면 에이전트가 로그인한 사용자의 권한으로 데이터 자산을 검색하고, 리니지와 소유자를 읽고, 자산 메타데이터를 업데이트할 수 있어요. 사용자는 각자 브라우저에서 자신의 Atlan 계정으로 로그인해요.",
  "marketplace.plugin.atlan.app": "자산 검색, 리니지, 메타데이터를 브라우저 로그인 방식의 Atlan MCP 서버로 제공해요.",
  "marketplace.plugin.atlan.prompt.findTable": "인증된 매출 수치가 들어 있는 테이블은 어떤 거야?",
  "marketplace.plugin.atlan.prompt.lineage": "월간 이탈 대시보드의 상위 리니지를 보여 줘.",
  "marketplace.plugin.atlan.prompt.owner": "orders 테이블은 누가 소유하고 있고, 어떤 대시보드가 이걸 써?",
  "marketplace.plugin.attio.tagline": "CRM 레코드와 딜",
  "marketplace.plugin.attio.description":
    "Attio를 사용하면 에이전트가 로그인한 계정의 워크스페이스에서 레코드를 검색하고, 딜을 업데이트하고, 메모를 남기고, 할 일을 만들 수 있어요. 사용자는 각자 브라우저에서 자신의 Attio 계정으로 로그인해요.",
  "marketplace.plugin.attio.app":
    "레코드 검색, 딜 업데이트, 메모, 할 일을 브라우저 로그인 방식의 Attio MCP 서버로 제공해요.",
  "marketplace.plugin.attio.prompt.staleDeals": "최근 2주 동안 활동이 없었던 진행 중인 딜은 어떤 거야?",
  "marketplace.plugin.attio.prompt.logNote": "Acme 딜에 오늘 통화에서 나온 내용을 메모로 남겨 줘.",
  "marketplace.plugin.attio.prompt.followUp": "다음 주 화요일에 이 연락처에 후속 연락을 하는 할 일을 만들어 줘.",
  "marketplace.plugin.awsKnowledge.tagline": "AWS 문서 조회",
  "marketplace.plugin.awsKnowledge.description":
    "AWS Knowledge를 사용하면 에이전트가 최신 AWS 문서를 검색하고 읽고, 각 AWS 리전에서 어떤 서비스와 기능을 쓸 수 있는지 확인할 수 있어요. 계정도 키도 필요 없어요.",
  "marketplace.plugin.awsKnowledge.app":
    "AWS 문서 검색과 리전별 사용 가능 여부를 로그인 없이 AWS Knowledge MCP 서버로 제공해요.",
  "marketplace.plugin.awsKnowledge.prompt.region": "Amazon Bedrock을 eu-central-1에서 쓸 수 있어?",
  "marketplace.plugin.awsKnowledge.prompt.bestPractice": "S3 버킷 접근 제어에 대해 AWS 문서는 뭘 권장해?",
  "marketplace.plugin.awsKnowledge.prompt.limits": "Lambda 기본 동시성 한도는 얼마고, 어떻게 올려?",
  "marketplace.plugin.base44.tagline": "AI 앱 빌더",
  "marketplace.plugin.base44.description":
    "Base44를 사용하면 에이전트가 Base44 프로젝트를 만들고 관리하고, 샌드박스에서 앱 코드를 수정하고, Base44 플랫폼 API를 호출할 수 있어요. 사용자는 각자 브라우저에서 자신의 Base44 계정으로 로그인해요.",
  "marketplace.plugin.base44.app":
    "프로젝트, 앱 코드, 플랫폼 도구를 브라우저 로그인 방식의 Base44 MCP 서버로 제공해요.",
  "marketplace.plugin.base44.prompt.listApps": "내 Base44 앱과 각각 마지막으로 바뀐 시점을 나열해 줘.",
  "marketplace.plugin.base44.prompt.newApp": "회의실 예약용 Base44 앱을 만들어 줘.",
  "marketplace.plugin.base44.prompt.fix": "내 앱 가입 페이지의 폼 검증을 고쳐 줘.",
  "marketplace.plugin.basecamp.tagline": "프로젝트, 할 일, 메시지",
  "marketplace.plugin.basecamp.description":
    "Basecamp를 사용하면 에이전트가 로그인한 사용자가 이미 가진 권한으로 프로젝트와 메시지 스레드를 읽고, 할 일을 추가하고, 업데이트를 게시할 수 있어요. 사용자는 각자 브라우저에서 자신의 Basecamp 계정으로 로그인해요.",
  "marketplace.plugin.basecamp.app":
    "프로젝트, 할 일, 메시지 도구를 브라우저 로그인 방식의 Basecamp MCP 서버로 제공해요.",
  "marketplace.plugin.basecamp.prompt.catchUp": "이번 주 웹사이트 리디자인 프로젝트 소식을 알려 줘.",
  "marketplace.plugin.basecamp.prompt.overdue": "나한테 할당된 할 일 중 기한이 지난 건 뭐야?",
  "marketplace.plugin.basecamp.prompt.addTodo": "목요일까지 출시 체크리스트를 검토하는 할 일을 추가해 줘.",
  "marketplace.plugin.beehiiv.tagline": "뉴스레터 게시물과 구독자",
  "marketplace.plugin.beehiiv.description":
    "beehiiv를 사용하면 에이전트가 로그인한 계정의 발행물에서 게시물, 구독자, 성과 데이터를 읽고 게시물 초안을 쓸 수 있어요. 사용자는 각자 브라우저에서 자신의 beehiiv 계정으로 로그인해요.",
  "marketplace.plugin.beehiiv.app": "게시물, 구독자, 분석 도구를 브라우저 로그인 방식의 beehiiv MCP 서버로 제공해요.",
  "marketplace.plugin.beehiiv.prompt.topPosts": "최근 게시물 10개 중 열람률과 클릭률이 가장 좋았던 건 뭐야?",
  "marketplace.plugin.beehiiv.prompt.growth": "이번 달 구독자 수가 어떻게 달라졌고, 어떤 경로에서 늘었어?",
  "marketplace.plugin.beehiiv.prompt.draftPost": "새 요금제를 알리는 게시물 초안을 써 줘.",
  "marketplace.plugin.betterstack.tagline": "가동 시간, 로그, 인시던트",
  "marketplace.plugin.betterstack.description":
    "Better Stack을 사용하면 에이전트가 로그인한 팀의 모니터와 인시던트를 확인하고, 로그와 지표를 조회하고, 온콜 일정을 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Better Stack 계정으로 로그인해요.",
  "marketplace.plugin.betterstack.app":
    "모니터, 인시던트, 로그 도구를 브라우저 로그인 방식의 Better Stack MCP 서버로 제공해요.",
  "marketplace.plugin.betterstack.prompt.incidents": "열려 있는 인시던트가 뭐고, 원인은 뭐야?",
  "marketplace.plugin.betterstack.prompt.errors": "최근 1시간 동안 API 로그에서 가장 자주 발생한 오류를 찾아 줘.",
  "marketplace.plugin.betterstack.prompt.onCall": "이번 주말 온콜은 누구야?",
  "marketplace.plugin.bird.tagline": "이메일, SMS, WhatsApp API",
  "marketplace.plugin.bird.description":
    "Bird를 사용하면 에이전트가 로그인한 계정의 워크스페이스에서 이메일, SMS, WhatsApp 메시지를 보내고, 도메인을 인증하고, 번호를 관리하고, 메시지 전달 상태를 확인할 수 있어요. 사용자는 각자 브라우저에서 자신의 Bird 계정으로 로그인해요.",
  "marketplace.plugin.bird.app": "메시징, 도메인, 번호, 전달 도구를 브라우저 로그인 방식의 Bird MCP 서버로 제공해요.",
  "marketplace.plugin.bird.prompt.delivery": "이 주소로 보낸 마지막 비밀번호 재설정 이메일이 왜 실패했어?",
  "marketplace.plugin.bird.prompt.domain": "우리 발신 도메인의 DNS 레코드를 확인하고, 빠진 게 뭔지 알려 줘.",
  "marketplace.plugin.bird.prompt.testSms": "새 템플릿으로 내 번호에 테스트 SMS를 보내 줘.",
  "marketplace.plugin.blotato.tagline": "소셜 미디어 게시",
  "marketplace.plugin.blotato.description":
    "Blotato를 사용하면 에이전트가 사용자가 Blotato에 연결한 소셜 계정에 게시물 초안을 쓰고, 예약하고, 게시할 수 있어요. 사용자는 각자 브라우저에서 자신의 Blotato 계정으로 로그인해요.",
  "marketplace.plugin.blotato.app":
    "게시물 초안 작성, 예약, 게시를 브라우저 로그인 방식의 Blotato MCP 서버로 제공해요.",
  "marketplace.plugin.blotato.prompt.draftThread": "이 블로그 글로 LinkedIn 게시물 초안을 써 줘.",
  "marketplace.plugin.blotato.prompt.schedule": "이 게시물을 화요일 9:00에 내 X 계정으로 예약해 줘.",
  "marketplace.plugin.blotato.prompt.queue": "이번 주에 예약된 게시물은 뭐야?",
  "marketplace.plugin.brex.tagline": "경비, 카드, 청구서",
  "marketplace.plugin.brex.description":
    "Brex를 사용하면 에이전트가 로그인한 사용자의 계정에서 경비, 사용자, 카드, 은행 거래, 청구서를 조회할 수 있어요. 사용자는 각자 브라우저에서 자신의 Brex 계정으로 로그인해요.",
  "marketplace.plugin.brex.app": "경비, 카드, 거래, 청구서 조회를 브라우저 로그인 방식의 Brex MCP 서버로 제공해요.",
  "marketplace.plugin.brex.prompt.missingReceipts": "이번 달 내 경비 중 영수증이 빠진 건 뭐야?",
  "marketplace.plugin.brex.prompt.teamSpend": "지난 분기 카드 지출을 팀별로 요약해 줘.",
  "marketplace.plugin.brex.prompt.bills": "앞으로 2주 안에 기한이 되는 청구서는 뭐야?",
  "marketplace.plugin.brightdata.tagline": "웹 검색과 스크래핑",
  "marketplace.plugin.brightdata.description":
    "Bright Data를 사용하면 에이전트가 Bright Data의 차단 우회 및 브라우저 인프라를 통해 웹을 검색하고, 페이지를 Markdown으로 읽고, 공개 사이트에서 구조화된 데이터를 수집할 수 있어요. 사용자는 각자 브라우저에서 자신의 Bright Data 계정으로 로그인하며, 요청은 그 계정의 할당량을 사용해요.",
  "marketplace.plugin.brightdata.app":
    "웹 검색, 페이지 스크래핑, 구조화된 웹 데이터를 브라우저 로그인 방식의 Bright Data MCP 서버로 제공해요.",
  "marketplace.plugin.brightdata.prompt.search": "이 제품의 최근 리뷰를 웹에서 검색하고 요약해 줘.",
  "marketplace.plugin.brightdata.prompt.scrape": "이 페이지를 Markdown으로 읽고, 표시된 가격을 나열해 줘.",
  "marketplace.plugin.brightdata.prompt.compare": "이 경쟁사 세 곳의 공개 요금제 페이지를 수집해서 요금제를 비교해 줘.",
  "marketplace.plugin.browserless.tagline": "에이전트용 클라우드 브라우저",
  "marketplace.plugin.browserless.description":
    "Browserless를 사용하면 에이전트가 호스팅된 브라우저에서 페이지를 열고, 내용을 읽고, 스크린샷을 찍고, PDF를 만들 수 있어요. JavaScript가 필요한 사이트도 가능해요. 사용자는 각자 브라우저에서 자신의 Browserless 계정으로 로그인해요.",
  "marketplace.plugin.browserless.app":
    "호스팅 브라우저 세션, 페이지 내용, 스크린샷, PDF를 브라우저 로그인 방식의 Browserless MCP 서버로 제공해요.",
  "marketplace.plugin.browserless.prompt.readPage": "이 페이지를 브라우저에서 열고 본문 텍스트를 알려 줘.",
  "marketplace.plugin.browserless.prompt.screenshot": "우리 요금제 페이지를 전체 페이지 스크린샷으로 찍어 줘.",
  "marketplace.plugin.browserless.prompt.pdf": "이 글을 PDF로 만들어 줘.",
  "marketplace.plugin.buffer.tagline": "소셜 미디어 예약 게시",
  "marketplace.plugin.buffer.description":
    "Buffer를 사용하면 에이전트가 연결된 채널, 게시물 대기열, 초안, 아이디어를 읽고, 게시물 분석을 읽고, 게시물 초안을 쓰고 예약하거나 수정할 수 있어요. 사용자는 각자 브라우저에서 자신의 Buffer 계정으로 로그인해요.",
  "marketplace.plugin.buffer.app":
    "채널, 대기열, 초안, 아이디어, 게시물 분석을 브라우저 로그인 방식의 Buffer MCP 서버로 제공해요.",
  "marketplace.plugin.buffer.prompt.queue": "이번 주 내 Buffer 대기열에 뭐가 있어?",
  "marketplace.plugin.buffer.prompt.draft":
    "이번 신규 릴리스에 대한 LinkedIn 게시물 초안을 써서 Buffer 초안으로 저장해 줘.",
  "marketplace.plugin.buffer.prompt.analytics": "지난달 내 게시물 중 참여도가 가장 높았던 건 뭐야?",
  "marketplace.plugin.buildkite.tagline": "CI 파이프라인과 빌드",
  "marketplace.plugin.buildkite.description":
    "Buildkite를 사용하면 에이전트가 로그인한 계정의 조직에서 파이프라인, 빌드, 작업, 로그, 테스트 결과를 읽고 빌드가 실패한 이유를 찾을 수 있어요. 사용자는 각자 브라우저에서 자신의 Buildkite 계정으로 로그인해요.",
  "marketplace.plugin.buildkite.app":
    "파이프라인, 빌드, 작업 로그, 테스트 결과를 브라우저 로그인 방식의 Buildkite MCP 서버로 제공해요.",
  "marketplace.plugin.buildkite.prompt.failedBuild": "main의 최신 빌드가 왜 실패했어?",
  "marketplace.plugin.buildkite.prompt.flaky": "지난 한 주의 빌드에서 가장 자주 실패한 테스트는 뭐야?",
  "marketplace.plugin.buildkite.prompt.status": "이 브랜치의 진행 중인 빌드 상태를 보여 줘.",
  "marketplace.plugin.calendly.tagline": "일정 예약과 가능 시간",
  "marketplace.plugin.calendly.description":
    "Calendly를 사용하면 에이전트가 가능한 시간을 확인하고, 예약된 일정과 초대받은 사람을 조회하고, 이벤트 유형과 예약 링크를 관리할 수 있어요. 사용자는 각자 브라우저에서 자신의 Calendly 계정으로 로그인해요.",
  "marketplace.plugin.calendly.app":
    "가능한 시간, 예약된 일정, 예약 링크를 브라우저 로그인 방식의 Calendly MCP 서버로 제공해요.",
  "marketplace.plugin.calendly.prompt.week": "이번 주에 Calendly 미팅이 뭐가 있어?",
  "marketplace.plugin.calendly.prompt.availability": "목요일에 30분 미팅이 가능한 시간이 언제야?",
  "marketplace.plugin.calendly.prompt.link": "내 소개 통화 이벤트 유형의 예약 링크를 알려 줘.",
  "marketplace.plugin.cartesia.tagline": "음성과 목소리",
  "marketplace.plugin.cartesia.description":
    "Cartesia를 사용하면 에이전트가 텍스트를 음성으로 바꾸고, 오디오를 받아쓰고, 목소리를 나열하고 복제하고 현지화할 수 있어요. 사용자는 각자 브라우저에서 자신의 Cartesia 계정으로 로그인하며, 생성할 때마다 그 계정의 크레딧을 사용해요.",
  "marketplace.plugin.cartesia.app":
    "텍스트 음성 변환, 받아쓰기, 목소리 관리를 브라우저 로그인 방식의 Cartesia MCP 서버로 제공해요.",
  "marketplace.plugin.cartesia.prompt.speech": "이 문단을 따뜻한 Cartesia 목소리로 읽어 주고 오디오를 줘.",
  "marketplace.plugin.cartesia.prompt.voices": "독일어를 말하는 Cartesia 목소리를 나열해 줘.",
  "marketplace.plugin.cartesia.prompt.transcribe": "이 오디오 파일을 받아써 줘.",
  "marketplace.plugin.circleback.tagline": "회의록과 녹취록",
  "marketplace.plugin.circleback.description":
    "Circleback을 사용하면 에이전트가 미팅을 검색하고, 회의록, 녹취록, 액션 아이템을 읽고, 미팅에 나온 사람과 회사를 조회할 수 있어요. 사용자는 각자 브라우저에서 자신의 Circleback 계정으로 로그인해요.",
  "marketplace.plugin.circleback.app":
    "미팅, 회의록, 녹취록, 액션 아이템을 브라우저 로그인 방식의 Circleback MCP 서버로 제공해요.",
  "marketplace.plugin.circleback.prompt.lastMeeting": "Acme와 한 마지막 미팅과 액션 아이템을 요약해 줘.",
  "marketplace.plugin.circleback.prompt.mentions": "이번 달 미팅 녹취록에서 가격 이야기가 나온 곳을 찾아 줘.",
  "marketplace.plugin.circleback.prompt.openItems": "나한테 할당된 액션 아이템 중 아직 열려 있는 건 뭐야?",
  "marketplace.plugin.clarify.tagline": "산업 데이터와 신호",
  "marketplace.plugin.clarify.description":
    "Clarify를 사용하면 에이전트가 로그인한 Clarify 조직의 산업 데이터에서 신호, 시계열, 이벤트를 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Clarify 계정으로 로그인해요.",
  "marketplace.plugin.clarify.app": "산업 신호, 시계열, 이벤트를 브라우저 로그인 방식의 Clarify MCP 서버로 제공해요.",
  "marketplace.plugin.clarify.prompt.trend": "최근 24시간 동안 이 현장의 온도 신호가 어떻게 달라졌어?",
  "marketplace.plugin.clarify.prompt.anomalies": "이번 주에 정상 범위를 벗어난 신호는 뭐야?",
  "marketplace.plugin.clarify.prompt.find": "펌프 압력을 측정하는 신호를 찾아 줘.",
  "marketplace.plugin.clerk.tagline": "인증과 사용자",
  "marketplace.plugin.clerk.description":
    "Clerk를 사용하면 에이전트가 Clerk 애플리케이션을 만들고 설정하고, 인증 설정을 보고, 사용자를 관리하고, 운영 인스턴스의 DNS 레코드를 확인할 수 있어요. 사용자는 각자 브라우저에서 자신의 Clerk 계정으로 로그인해요.",
  "marketplace.plugin.clerk.app": "애플리케이션, 인증 설정, 사용자를 브라우저 로그인 방식의 Clerk MCP 서버로 제공해요.",
  "marketplace.plugin.clerk.prompt.apps": "내 Clerk 애플리케이션과 인스턴스를 나열해 줘.",
  "marketplace.plugin.clerk.prompt.signups": "이번 주에 내 개발 인스턴스에 가입한 사람은 누구야?",
  "marketplace.plugin.clerk.prompt.dns": "내 운영 인스턴스에 아직 필요한 DNS 레코드는 뭐야?",
  "marketplace.plugin.clickhouse.tagline": "읽기 전용 ClickHouse Cloud 쿼리",
  "marketplace.plugin.clickhouse.description":
    "ClickHouse Cloud를 사용하면 에이전트가 서비스, 데이터베이스, 테이블을 나열하고, 읽기 전용 SELECT 쿼리를 실행하고, 백업, ClickPipes, 비용을 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 ClickHouse Cloud 계정으로 로그인하며, 서비스마다 원격 MCP 서버를 켜야 해요.",
  "marketplace.plugin.clickhouse.app":
    "서비스, 스키마, 읽기 전용 쿼리, 비용을 브라우저 로그인 방식의 ClickHouse Cloud MCP 서버로 제공해요.",
  "marketplace.plugin.clickhouse.prompt.tables": "내 운영 서비스의 analytics 데이터베이스에 어떤 테이블이 있어?",
  "marketplace.plugin.clickhouse.prompt.query": "지난주에 하루에 이벤트를 몇 개씩 저장했어?",
  "marketplace.plugin.clickhouse.prompt.cost": "지난달 내 ClickHouse Cloud 조직에 비용이 얼마 들었어?",
  "marketplace.plugin.close.tagline": "영업 CRM",
  "marketplace.plugin.close.description":
    "Close를 사용하면 에이전트가 리드, 연락처, 기회를 검색하고, 활동 기록을 읽고, 메모와 할 일을 남길 수 있어요. 사용자는 각자 브라우저에서 자신의 Close 계정으로 로그인하며, 로그인할 때 접근 범위를 직접 선택해요.",
  "marketplace.plugin.close.app": "리드, 연락처, 기회, 활동을 브라우저 로그인 방식의 Close MCP 서버로 제공해요.",
  "marketplace.plugin.close.prompt.stale": "최근 2주 동안 활동이 없었던 진행 중인 기회는 뭐야?",
  "marketplace.plugin.close.prompt.lead": "Acme 리드의 기록을 요약해 줘.",
  "marketplace.plugin.close.prompt.note": "이 리드에 오늘 통화에서 나온 내용을 메모로 남겨 줘.",
  "marketplace.plugin.cloudinary.tagline": "이미지와 동영상 에셋",
  "marketplace.plugin.cloudinary.description":
    "Cloudinary를 사용하면 에이전트가 이미지, 동영상, 파일을 검색하고, 업로드하고, 태그를 달고, 정리하고, 변환 URL을 만들 수 있어요. 사용자는 각자 브라우저에서 자신의 Cloudinary 계정으로 로그인해요.",
  "marketplace.plugin.cloudinary.app":
    "에셋 검색, 업로드, 태그, 폴더를 브라우저 로그인 방식의 Cloudinary MCP 서버로 제공해요.",
  "marketplace.plugin.cloudinary.prompt.find": "내 Cloudinary 계정에서 summer 태그가 붙은 제품 이미지를 찾아 줘.",
  "marketplace.plugin.cloudinary.prompt.upload": "이 이미지를 marketing 폴더에 업로드해 줘.",
  "marketplace.plugin.cloudinary.prompt.resize": "이 이미지를 가로 800픽셀로 줄인 URL을 줘.",
  "marketplace.plugin.coda.tagline": "문서, 페이지, 테이블",
  "marketplace.plugin.coda.description":
    "Coda를 사용하면 에이전트가 로그인한 계정의 워크스페이스에서 문서, 페이지, 테이블을 읽고 쓸 수 있어요. 사용자는 각자 브라우저에서 자신의 Coda 계정으로 로그인해요.",
  "marketplace.plugin.coda.app": "문서, 페이지, 테이블을 브라우저 로그인 방식의 Coda MCP 서버로 제공해요.",
  "marketplace.plugin.coda.prompt.summary": "Coda의 프로젝트 계획 문서를 요약해 줘.",
  "marketplace.plugin.coda.prompt.table": "출시 트래커 테이블에서 아직 열려 있는 행은 뭐야?",
  "marketplace.plugin.coda.prompt.page": "오늘 미팅 메모로 이 문서에 새 페이지 초안을 써 줘.",
  "marketplace.plugin.coingecko.tagline": "암호화폐 시장 데이터",
  "marketplace.plugin.coingecko.description":
    "CoinGecko를 사용하면 에이전트가 CoinGecko API에서 현재와 과거의 암호화폐 가격, 시가총액, 거래량, 토큰 데이터를 읽을 수 있어요. 공개 서버라서 계정도 키도 필요 없어요.",
  "marketplace.plugin.coingecko.app": "암호화폐 가격과 시장 데이터를 로그인 없이 CoinGecko MCP 서버로 제공해요.",
  "marketplace.plugin.coingecko.prompt.price": "비트코인과 이더리움의 현재 가격이 EUR로 얼마야?",
  "marketplace.plugin.coingecko.prompt.topMovers": "상위 100개 코인 중 최근 24시간 동안 가장 많이 움직인 건 뭐야?",
  "marketplace.plugin.coingecko.prompt.history": "최근 30일 동안 솔라나의 일별 종가를 보여 줘.",
  "marketplace.plugin.coinmarketcap.tagline": "암호화폐 시장 데이터와 뉴스",
  "marketplace.plugin.coinmarketcap.description":
    "CoinMarketCap을 사용하면 에이전트가 CoinMarketCap에서 암호화폐 가격, 시장 데이터, 기술적 지표, 온체인 지표, 시장 심리, 암호화폐 뉴스를 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 CoinMarketCap 계정으로 로그인하거나 API 키로 연결해요. 무료 계정에는 월별 크레딧이 포함돼요. 도구는 데이터를 읽기만 해요. 거래하거나 자금을 옮길 수 없어요.",
  "marketplace.plugin.coinmarketcap.app":
    "암호화폐 가격, 시장 데이터, 지표, 뉴스를 브라우저 로그인이나 API 키 방식의 CoinMarketCap MCP 서버로 제공해요.",
  "marketplace.plugin.coinmarketcap.prompt.price":
    "비트코인과 이더리움의 현재 가격이 얼마고, 최근 7일 동안 어떻게 변했어?",
  "marketplace.plugin.coinmarketcap.prompt.market":
    "시장 개요를 알려 줘. 전체 시가총액, 비트코인 점유율, 공포 탐욕 지수를 포함해서.",
  "marketplace.plugin.coinmarketcap.prompt.rsi": "솔라나의 14일 RSI와 MACD를 보여 주고, 어떤 의미인지 알려 줘.",
  "marketplace.plugin.convex.tagline": "Convex 앱 설정 가이드",
  "marketplace.plugin.convex.description":
    "Convex는 에이전트에게 새 앱을 시작하거나 기존 프로젝트에 Convex를 추가하는 Convex 런북을 제공하고, 인덱스, 페이지네이션, 확장에 대한 가이드도 제공해요. 이 가이드 도구에는 계정도 키도 필요 없어요.",
  "marketplace.plugin.convex.app": "Convex 앱 설정과 확장 가이드를 로그인 없이 Convex MCP 서버로 제공해요.",
  "marketplace.plugin.convex.prompt.newApp": "로그인이 있는 공유 할 일 목록용 새 Convex 앱을 시작해 줘.",
  "marketplace.plugin.convex.prompt.addConvex": "이 기존 React 프로젝트의 백엔드로 Convex를 추가해 줘.",
  "marketplace.plugin.convex.prompt.scaling":
    "수백만 행으로 커지는 messages 테이블은 인덱스와 페이지네이션을 어떻게 해야 해?",
  "marketplace.plugin.craft.tagline": "노트, 문서, 할 일",
  "marketplace.plugin.craft.description":
    "Craft를 사용하면 에이전트가 사용자가 승인한 Craft 스페이스에서 문서와 할 일을 읽고, 검색하고, 업데이트할 수 있어요. 사용자는 각자 브라우저에서 자신의 Craft 계정으로 로그인해요.",
  "marketplace.plugin.craft.app": "문서, 검색, 할 일을 브라우저 로그인 방식의 Craft MCP 서버로 제공해요.",
  "marketplace.plugin.craft.prompt.search": "3분기 로드맵에 대한 내 Craft 노트를 찾아 줘.",
  "marketplace.plugin.craft.prompt.summary": "이번 주 일일 노트를 요약해 줘.",
  "marketplace.plugin.craft.prompt.tasks": "이 액션 아이템을 Craft의 할 일로 추가해 줘.",
  "marketplace.plugin.crustdata.tagline": "회사 및 인물 데이터",
  "marketplace.plugin.crustdata.description":
    "Crustdata를 사용하면 에이전트가 회사와 인물을 검색하고 정보를 보강하고, 채용 공고를 검색하고, 소셜 게시물을 추적할 수 있어요. 사용자는 각자 브라우저에서 자신의 Crustdata 계정으로 로그인하며, 요청할 때마다 그 계정의 크레딧을 사용해요.",
  "marketplace.plugin.crustdata.app":
    "회사와 인물 검색, 정보 보강, 채용, 게시물을 브라우저 로그인 방식의 Crustdata MCP 서버로 제공해요.",
  "marketplace.plugin.crustdata.prompt.companies": "베를린에 있는 직원 50~200명 규모의 시리즈 A 핀테크 회사를 찾아 줘.",
  "marketplace.plugin.crustdata.prompt.profile":
    "이 회사의 프로필을 알려 줘. 직원 수, 투자 유치, 최근 채용을 포함해서.",
  "marketplace.plugin.crustdata.prompt.jobs": "이 회사가 지금 어떤 엔지니어링 직무를 채용 중이야?",
  "marketplace.plugin.customerio.tagline": "고객 메시징 데이터",
  "marketplace.plugin.customerio.description":
    "Customer.io를 사용하면 에이전트가 사용자가 고른 워크스페이스에서 사람, 세그먼트, 캠페인, 브로드캐스트, 메시지 지표를 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Customer.io 계정으로 로그인하며, 먼저 관리자가 계정에서 MCP를 켜야 해요.",
  "marketplace.plugin.customerio.app":
    "사람, 세그먼트, 캠페인, 메시지 지표를 브라우저 로그인 방식의 Customer.io MCP 서버로 제공해요.",
  "marketplace.plugin.customerio.prompt.campaigns": "지난달 내 활성 Customer.io 캠페인의 성과는 어땠어?",
  "marketplace.plugin.customerio.prompt.segment": "체험 사용자 세그먼트에 몇 명이 있어?",
  "marketplace.plugin.customerio.prompt.person": "이 고객의 프로필과 최근 메시지를 보여 줘.",
  "marketplace.plugin.dart.tagline": "할 일과 프로젝트 문서",
  "marketplace.plugin.dart.description":
    "Dart를 사용하면 에이전트가 로그인한 계정의 워크스페이스에서 할 일, 프로젝트, 문서를 읽고, 만들고, 업데이트할 수 있어요. 사용자는 각자 브라우저에서 자신의 Dart 계정으로 로그인해요.",
  "marketplace.plugin.dart.app": "할 일, 프로젝트, 문서를 브라우저 로그인 방식의 Dart MCP 서버로 제공해요.",
  "marketplace.plugin.dart.prompt.mine": "이번 주에 나한테 할당된 Dart 할 일은 뭐야?",
  "marketplace.plugin.dart.prompt.create": "이 계획의 각 단계마다 Dart 할 일을 만들어 줘.",
  "marketplace.plugin.dart.prompt.doc": "Dart의 프로젝트 개요 문서를 요약해 줘.",
  "marketplace.plugin.datadog.tagline": "모니터링, 로그, 트레이스",
  "marketplace.plugin.datadog.description":
    "Datadog를 사용하면 에이전트가 로그인한 계정의 조직에서 로그, 지표, 트레이스, 모니터, 대시보드, 인시던트를 검색할 수 있어요. 사용자는 각자 브라우저에서 US1 사이트의 자신의 Datadog 계정으로 로그인해요.",
  "marketplace.plugin.datadog.app":
    "로그, 지표, 트레이스, 모니터, 인시던트를 브라우저 로그인 방식의 Datadog MCP 서버로 제공해요.",
  "marketplace.plugin.datadog.prompt.errors": "최근 1시간 동안 오류가 가장 많았던 서비스는 뭐야?",
  "marketplace.plugin.datadog.prompt.monitor": "결제 지연 시간 모니터가 왜 알림을 보내고 있어?",
  "marketplace.plugin.datadog.prompt.incident": "열려 있는 인시던트와 상태를 요약해 줘.",
  "marketplace.plugin.datadogEu.tagline": "모니터링, 로그, 트레이스",
  "marketplace.plugin.datadogEu.description":
    "Datadog EU를 사용하면 에이전트가 로그인한 계정의 조직에서 로그, 지표, 트레이스, 모니터, 대시보드, 인시던트를 검색할 수 있어요. 사용자는 각자 브라우저에서 EU 사이트(datadoghq.eu)의 자신의 Datadog 계정으로 로그인해요.",
  "marketplace.plugin.datadogEu.app":
    "로그, 지표, 트레이스, 모니터, 인시던트를 브라우저 로그인 방식의 Datadog EU MCP 서버로 제공해요.",
  "marketplace.plugin.datadogEu.prompt.errors": "최근 1시간 동안 오류가 가장 많았던 서비스는 뭐야?",
  "marketplace.plugin.datadogEu.prompt.monitor": "결제 지연 시간 모니터가 왜 알림을 보내고 있어?",
  "marketplace.plugin.datadogEu.prompt.incident": "열려 있는 인시던트와 상태를 요약해 줘.",
  "marketplace.plugin.dataforseo.tagline": "SEO 및 검색 데이터",
  "marketplace.plugin.dataforseo.description":
    "DataForSEO를 사용하면 에이전트가 검색 결과, 키워드 검색량, 백링크, 순위, 온페이지 데이터를 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 DataForSEO 계정으로 로그인하며, 요청마다 그 계정의 잔액에서 비용이 나가요.",
  "marketplace.plugin.dataforseo.app":
    "검색 결과, 키워드, 백링크, 순위를 브라우저 로그인 방식의 DataForSEO MCP 서버로 제공해요.",
  "marketplace.plugin.dataforseo.prompt.keywords": "이 키워드들의 미국 월간 검색량은 얼마야?",
  "marketplace.plugin.dataforseo.prompt.serp": "이 검색어로 Google 상위 10위에 오른 곳은 어디야?",
  "marketplace.plugin.dataforseo.prompt.backlinks": "이 도메인의 백링크 프로필을 요약해 줘.",
  "marketplace.plugin.dealroom.tagline": "스타트업 및 투자자 데이터",
  "marketplace.plugin.dealroom.description":
    "Dealroom을 사용하면 에이전트가 회사, 투자자, 투자 라운드, 창업자를 검색하고 투자자와 공동 투자자를 분석할 수 있어요. 사용자는 각자 브라우저에서 자신의 Dealroom 계정으로 로그인하며, MCP 접근에는 Dealroom Premium 좌석이 필요해요.",
  "marketplace.plugin.dealroom.app":
    "회사, 투자자, 투자 라운드, 창업자를 브라우저 로그인 방식의 Dealroom MCP 서버로 제공해요.",
  "marketplace.plugin.dealroom.prompt.rounds": "이번 분기에 시리즈 A를 유치한 유럽의 기후 기술 스타트업은 어디야?",
  "marketplace.plugin.dealroom.prompt.investor": "이 투자자가 최근 2년 동안 투자한 회사는 어디야?",
  "marketplace.plugin.dealroom.prompt.company":
    "이 스타트업의 프로필을 알려 줘. 투자 유치, 투자자, 직원 수를 포함해서.",
  "marketplace.plugin.deepledger.tagline": "QuickBooks와 Xero용 장부 관리",
  "marketplace.plugin.deepledger.description":
    "DeepLedger를 사용하면 에이전트가 QuickBooks Online, Xero, Bill.com의 거래, 리포트, 미수금, 미지급금을 읽고 기록하고, 대사와 월말 마감을 도울 수 있어요. 사용자는 각자 브라우저에서 자신의 DeepLedger 계정으로 로그인해요.",
  "marketplace.plugin.deepledger.app":
    "장부 관리, 리포트, 월말 마감을 브라우저 로그인 방식의 DeepLedger MCP 서버로 제공해요.",
  "marketplace.plugin.deepledger.prompt.pnl": "지난달 손익 리포트를 보여 줘.",
  "marketplace.plugin.deepledger.prompt.uncategorized": "아직 분류하지 않은 은행 거래는 뭐야?",
  "marketplace.plugin.deepledger.prompt.receivables": "30일 넘게 연체된 청구서는 뭐야?",
  "marketplace.plugin.deepwiki.tagline": "공개 GitHub 저장소 문서",
  "marketplace.plugin.deepwiki.description":
    "DeepWiki를 사용하면 에이전트가 공개 GitHub 저장소의 자동 생성 문서를 읽고 코드에 대해 질문할 수 있어요. 계정도 키도 필요 없어요.",
  "marketplace.plugin.deepwiki.app": "저장소 문서와 코드 질문을 로그인 없이 DeepWiki MCP 서버로 제공해요.",
  "marketplace.plugin.deepwiki.prompt.architecture": "facebook/react 저장소의 아키텍처를 설명해 줘.",
  "marketplace.plugin.deepwiki.prompt.whereDefined": "vercel/next.js에서 라우터 캐시는 어디에 구현돼 있어?",
  "marketplace.plugin.deepwiki.prompt.topics": "tokio-rs/tokio 저장소의 문서 주제를 나열해 줘.",
  "marketplace.plugin.dida365.tagline": "할 일과 목록",
  "marketplace.plugin.dida365.description":
    "DIDA(滴答清单)를 사용하면 에이전트가 할 일과 목록을 읽고, 추가하고, 업데이트할 수 있어요. 사용자는 각자 브라우저에서 자신의 DIDA 계정으로 로그인해요.",
  "marketplace.plugin.dida365.app": "할 일과 목록을 브라우저 로그인 방식의 DIDA MCP 서버로 제공해요.",
  "marketplace.plugin.dida365.prompt.today": "오늘 기한인 DIDA 할 일은 뭐야?",
  "marketplace.plugin.dida365.prompt.capture": "이 액션 아이템을 내 DIDA 받은편지함에 추가해 줘.",
  "marketplace.plugin.dida365.prompt.week": "지난주에 내가 완료한 DIDA 할 일은 뭐야?",
  "marketplace.plugin.digitalocean.tagline": "클라우드 리소스와 앱",
  "marketplace.plugin.digitalocean.description":
    "DigitalOcean을 사용하면 에이전트가 라우터 주소 하나로 App Platform, Droplets, 데이터베이스, Kubernetes, Spaces, 네트워킹용 도구를 찾고 실행할 수 있어요. 사용자는 각자 브라우저에서 자신의 DigitalOcean 계정으로 로그인해요.",
  "marketplace.plugin.digitalocean.app":
    "앱, Droplets, 데이터베이스 등 클라우드 리소스를 브라우저 로그인 방식의 DigitalOcean MCP 서버로 제공해요.",
  "marketplace.plugin.digitalocean.prompt.droplets": "내 Droplets와 각각의 리전, 크기를 나열해 줘.",
  "marketplace.plugin.digitalocean.prompt.deploy": "내 App Platform 앱의 마지막 배포가 왜 실패했어?",
  "marketplace.plugin.digitalocean.prompt.databases": "내가 가진 관리형 데이터베이스가 뭐고, 각각 어떤 요금제를 써?",
  "marketplace.plugin.dropbox.tagline": "파일과 폴더",
  "marketplace.plugin.dropbox.description":
    "Dropbox를 사용하면 에이전트가 파일과 폴더를 나열하고, 검색하고, 읽고, 업로드하고, 공유 링크를 만들 수 있어요. 사용자는 각자 브라우저에서 자신의 Dropbox 계정으로 로그인해요.",
  "marketplace.plugin.dropbox.app":
    "파일 검색, 읽기, 업로드, 공유를 브라우저 로그인 방식의 Dropbox MCP 서버로 제공해요.",
  "marketplace.plugin.dropbox.prompt.find": "내 Dropbox에서 3분기 보고서의 최신 버전을 찾아 줘.",
  "marketplace.plugin.dropbox.prompt.summary": "Contracts 폴더에 있는 PDF를 요약해 줘.",
  "marketplace.plugin.dropbox.prompt.save": "이 초안을 내 Dropbox의 Drafts 폴더에 저장해 줘.",
  "marketplace.plugin.eden.tagline": "크리에이터 콘텐츠와 게시물",
  "marketplace.plugin.eden.description":
    "Eden을 사용하면 에이전트가 소셜 게시물을 조사하고, 여러 플랫폼의 분석을 읽고, 게시물 초안을 쓰고 예약할 수 있어요. 게시물은 사용자의 승인을 기다려요. 사용자는 각자 브라우저에서 자신의 Eden 계정으로 로그인해요.",
  "marketplace.plugin.eden.app": "게시물 조사, 분석, 초안, 예약을 브라우저 로그인 방식의 Eden MCP 서버로 제공해요.",
  "marketplace.plugin.eden.prompt.trends": "이번 주에 내 분야에서 반응이 가장 좋았던 게시물은 뭐야?",
  "marketplace.plugin.eden.prompt.analytics": "지난달 내 게시물이 플랫폼별로 어떤 성과를 냈어?",
  "marketplace.plugin.eden.prompt.draft": "이 글로 게시물 아이디어 세 개를 써서 Eden에 저장해 줘.",
  "marketplace.plugin.era.tagline": "개인 재무",
  "marketplace.plugin.era.description":
    "Era를 사용하면 에이전트가 사용자가 Era에 연결한 은행 계좌의 계좌, 거래, 인사이트를 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Era 계정으로 로그인해요.",
  "marketplace.plugin.era.app": "계좌, 거래, 인사이트를 브라우저 로그인 방식의 Era MCP 서버로 제공해요.",
  "marketplace.plugin.era.prompt.spending": "지난달에 식당에서 얼마나 썼어?",
  "marketplace.plugin.era.prompt.subscriptions": "내가 내고 있는 정기 구독은 뭐야?",
  "marketplace.plugin.era.prompt.balances": "내 계좌 잔액을 요약해 줘.",
  "marketplace.plugin.etoro.tagline": "포트폴리오와 시장 데이터",
  "marketplace.plugin.etoro.description":
    "eToro를 사용하면 에이전트가 eToro Public API로 사용자의 포트폴리오, 포지션, 시장 데이터를 읽고, API의 경로를 조회할 수 있어요. 사용자는 각자 브라우저에서 자신의 eToro 계정으로 로그인하며, 서버는 주문처럼 계정을 바꾸는 API 경로도 호출할 수 있어요.",
  "marketplace.plugin.etoro.app":
    "포트폴리오, 포지션, Public API 경로를 브라우저 로그인 방식의 eToro MCP 서버로 제공해요.",
  "marketplace.plugin.etoro.prompt.portfolio": "내 eToro 포트폴리오와 오늘의 변동을 요약해 줘.",
  "marketplace.plugin.etoro.prompt.copied": "내가 따라 하는 트레이더는 누구고, 성과는 어때?",
  "marketplace.plugin.etoro.prompt.routes": "시장 데이터를 반환하는 eToro Public API 경로는 뭐야?",
  "marketplace.plugin.evernote.tagline": "노트와 노트북",
  "marketplace.plugin.evernote.description":
    "Evernote를 사용하면 에이전트가 노트를 읽고, 검색하고, 만들 수 있어요. 사용자는 각자 브라우저에서 자신의 Evernote 계정으로 로그인해요.",
  "marketplace.plugin.evernote.app": "노트 검색, 읽기, 작성을 브라우저 로그인 방식의 Evernote MCP 서버로 제공해요.",
  "marketplace.plugin.evernote.prompt.search": "주방 리모델링에 대한 내 Evernote 노트를 찾아 줘.",
  "marketplace.plugin.evernote.prompt.summary": "지난주에 저장한 노트를 요약해 줘.",
  "marketplace.plugin.evernote.prompt.create": "이 회의록으로 Evernote 노트를 만들어 줘.",
  "marketplace.plugin.exa.tagline": "에이전트용 웹 검색",
  "marketplace.plugin.exa.description":
    "Exa를 사용하면 에이전트가 웹을 검색하고 페이지를 깔끔한 텍스트로 읽을 수 있어요. 계정도 키도 필요 없어요.",
  "marketplace.plugin.exa.app": "웹 검색과 페이지 읽기를 로그인 없이 Exa MCP 서버로 제공해요.",
  "marketplace.plugin.exa.prompt.findPapers": "검색 증강 생성 평가에 대한 최근 논문을 찾아 줘.",
  "marketplace.plugin.exa.prompt.companyResearch": "Stripe Billing API의 공식 문서 페이지를 찾아 줘.",
  "marketplace.plugin.exa.prompt.readPage": "이 블로그 글을 읽고 핵심 내용을 나열해 줘.",
  "marketplace.plugin.excalidraw.tagline": "손으로 그린 듯한 다이어그램",
  "marketplace.plugin.excalidraw.description":
    "Excalidraw를 사용하면 에이전트가 채팅에서 손으로 그린 스타일의 다이어그램을 그리고, excalidraw.com으로 내보내 공유 링크로 만들 수 있어요. 계정도 키도 필요 없어요.",
  "marketplace.plugin.excalidraw.app": "다이어그램 그리기와 내보내기를 로그인 없이 Excalidraw MCP 서버로 제공해요.",
  "marketplace.plugin.excalidraw.prompt.architecture":
    "로드 밸런서, API 서버 두 대, 데이터베이스가 있는 웹 앱 다이어그램을 그려 줘.",
  "marketplace.plugin.excalidraw.prompt.flow": "랜딩 페이지에서 첫 로그인까지의 가입 흐름을 스케치해 줘.",
  "marketplace.plugin.excalidraw.prompt.export": "이 다이어그램을 Excalidraw로 내보내고 링크를 줘.",
  "marketplace.plugin.extend.tagline": "가상 카드와 지출",
  "marketplace.plugin.extend.description":
    "Extend를 사용하면 에이전트가 로그인한 Extend 계정에서 가상 카드, 카드 거래, 영수증을 조회할 수 있어요. 사용자는 각자 브라우저에서 자신의 Extend 계정으로 로그인해요.",
  "marketplace.plugin.extend.app": "가상 카드, 거래, 영수증 조회를 브라우저 로그인 방식의 Extend MCP 서버로 제공해요.",
  "marketplace.plugin.extend.prompt.cardSpend": "이번 달에 지출이 가장 많았던 가상 카드는 어떤 거야?",
  "marketplace.plugin.extend.prompt.missingReceipts": "지난주 거래 중 영수증이 없는 건 나열해 줘.",
  "marketplace.plugin.extend.prompt.cardSummary": "사용 중인 가상 카드의 한도와 남은 잔액을 요약해 줘.",
  "marketplace.plugin.fal.tagline": "생성형 미디어 모델",
  "marketplace.plugin.fal.description":
    "fal을 사용하면 에이전트가 이미지, 동영상, 오디오 생성 모델을 찾고 로그인한 fal 계정으로 실행할 수 있어요. 사용자는 각자 브라우저에서 자신의 fal 계정으로 로그인해요.",
  "marketplace.plugin.fal.app":
    "모델 검색과 이미지, 동영상, 오디오 생성을 브라우저 로그인 방식의 fal MCP 서버로 제공해요.",
  "marketplace.plugin.fal.prompt.findModel": "제품 사진을 짧은 동영상으로 바꿀 수 있는 fal 모델은 뭐야?",
  "marketplace.plugin.fal.prompt.generateImage": "새벽의 등대를 플랫 일러스트 스타일의 정사각형 이미지로 만들어 줘.",
  "marketplace.plugin.fal.prompt.modelInputs": "fal의 FLUX 이미지 모델은 어떤 입력과 옵션을 받아?",
  "marketplace.plugin.fanvue.tagline": "크리에이터 계정 인사이트",
  "marketplace.plugin.fanvue.description":
    "Fanvue를 사용하면 에이전트가 로그인한 Fanvue 크리에이터 계정의 수익, 구독자, 메시지, 게시물을 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Fanvue 계정으로 로그인해요.",
  "marketplace.plugin.fanvue.app":
    "수익, 구독자, 메시지, 게시물 접근을 브라우저 로그인 방식의 Fanvue MCP 서버로 제공해요.",
  "marketplace.plugin.fanvue.prompt.earnings": "이번 달 수익은 지난달과 비교하면 어때?",
  "marketplace.plugin.fanvue.prompt.unread": "아직 답장을 기다리는 구독자 메시지는 뭐야?",
  "marketplace.plugin.fanvue.prompt.draftPost": "새 주간 일정을 알리는 게시물의 캡션 초안을 써 줘.",
  "marketplace.plugin.fastmail.tagline": "메일, 캘린더, 연락처",
  "marketplace.plugin.fastmail.description":
    "Fastmail을 사용하면 에이전트가 로그인한 Fastmail 계정에서 이메일을 검색하고 읽고, 캘린더를 확인하고, 연락처를 조회할 수 있어요. 사용자는 브라우저에서 로그인하고, 발송을 포함해 어떤 접근 권한을 줄지 직접 선택해요.",
  "marketplace.plugin.fastmail.app": "메일, 캘린더, 연락처 접근을 브라우저 로그인 방식의 Fastmail MCP 서버로 제공해요.",
  "marketplace.plugin.fastmail.prompt.inboxSummary": "오늘 받은편지함에 온 읽지 않은 이메일을 요약해 줘.",
  "marketplace.plugin.fastmail.prompt.calendar": "내일 캘린더에 뭐가 있어?",
  "marketplace.plugin.fastmail.prompt.draftReply": "집주인에게서 온 최신 이메일에 대한 답장 초안을 써 줘.",
  "marketplace.plugin.fathom.tagline": "회의록과 녹취록",
  "marketplace.plugin.fathom.description":
    "Fathom을 사용하면 에이전트가 로그인한 Fathom 계정에서 녹화된 미팅을 검색하고 요약, 녹취록, 액션 아이템을 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Fathom 계정으로 로그인해요.",
  "marketplace.plugin.fathom.app":
    "미팅 검색, 요약, 녹취록, 액션 아이템을 브라우저 로그인 방식의 Fathom MCP 서버로 제공해요.",
  "marketplace.plugin.fathom.prompt.lastCall": "마지막 고객 통화를 요약하고 액션 아이템을 나열해 줘.",
  "marketplace.plugin.fathom.prompt.searchMeetings": "이번 달에 가격 이야기가 나온 미팅을 찾아 줘.",
  "marketplace.plugin.fathom.prompt.followUp": "어제 디자인 팀과 한 미팅으로 후속 이메일 초안을 써 줘.",
  "marketplace.plugin.feishu.tagline": "문서, 메시지, 그룹",
  "marketplace.plugin.feishu.description":
    "Feishu를 사용하면 에이전트가 로그인한 Feishu 계정에서 클라우드 문서를 읽고 편집하고, 메시지와 그룹을 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Feishu 계정으로 로그인해요.",
  "marketplace.plugin.feishu.app":
    "클라우드 문서, 메시지, 그룹 접근을 브라우저 로그인 방식의 Feishu MCP 서버로 제공해요.",
  "marketplace.plugin.feishu.prompt.docSummary": "3분기 출시 계획에 대한 Feishu 문서를 요약해 줘.",
  "marketplace.plugin.feishu.prompt.groupCatchup": "프로젝트 그룹에서 오늘 무슨 이야기가 오갔어?",
  "marketplace.plugin.feishu.prompt.draftDoc": "다음 주 팀 미팅 안건으로 Feishu 문서 초안을 써 줘.",
  "marketplace.plugin.fellow.tagline": "회의록과 액션",
  "marketplace.plugin.fellow.description":
    "Fellow를 사용하면 에이전트가 로그인한 Fellow 워크스페이스에서 미팅을 검색하고 요약, 녹취록, 액션 아이템을 읽을 수 있어요. 워크스페이스 관리자가 MCP 서버를 켜야 하고, 사용자는 각자 브라우저에서 로그인해요.",
  "marketplace.plugin.fellow.app":
    "미팅 요약, 녹취록, 액션 아이템을 브라우저 로그인 방식의 Fellow MCP 서버로 제공해요.",
  "marketplace.plugin.fellow.prompt.openActions": "이번 주 내 미팅의 액션 아이템 중 아직 열려 있는 건 뭐야?",
  "marketplace.plugin.fellow.prompt.meetingSummary": "마지막 제품 리뷰 미팅을 요약해 줘.",
  "marketplace.plugin.fellow.prompt.prep": "지난 미팅 내용을 바탕으로 다음 1:1에서 이야기할 내용을 준비해 줘.",
  "marketplace.plugin.fireflies.tagline": "미팅 녹취록과 검색",
  "marketplace.plugin.fireflies.description":
    "Fireflies.ai를 사용하면 에이전트가 로그인한 Fireflies 계정에서 미팅 녹취록을 검색하고 요약과 액션 아이템을 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Fireflies 계정으로 로그인해요.",
  "marketplace.plugin.fireflies.app":
    "녹취록 검색, 요약, 액션 아이템을 브라우저 로그인 방식의 Fireflies.ai MCP 서버로 제공해요.",
  "marketplace.plugin.fireflies.prompt.recentMeetings": "이번 주 내 미팅을 각각 한 줄 요약과 함께 나열해 줘.",
  "marketplace.plugin.fireflies.prompt.searchTopic": "Acme와 한 통화에서 갱신 날짜에 대해 뭐라고 했는지 찾아 줘.",
  "marketplace.plugin.fireflies.prompt.actionItems": "어제 미팅에서 나한테 할당된 액션 아이템을 모아 줘.",
  "marketplace.plugin.floot.tagline": "웹 앱 만들기와 편집",
  "marketplace.plugin.floot.description":
    "Floot를 사용하면 에이전트가 로그인한 Floot 계정에서 Floot 앱을 만들고, 편집하고, 실행하고, 게시할 수 있어요. 사용자는 각자 브라우저에서 자신의 Floot 계정으로 로그인해요.",
  "marketplace.plugin.floot.app": "앱 생성, 편집, 실행, 게시를 브라우저 로그인 방식의 Floot MCP 서버로 제공해요.",
  "marketplace.plugin.floot.prompt.newApp": "우리 팀의 주간 목표를 추적하는 Floot 앱을 만들어 줘.",
  "marketplace.plugin.floot.prompt.listApps": "내 Floot 앱과 각각 마지막으로 바뀐 시점을 나열해 줘.",
  "marketplace.plugin.floot.prompt.editApp": "내 습관 트래커 앱에 다크 모드 토글을 추가해 줘.",
  "marketplace.plugin.folk.tagline": "관계 CRM",
  "marketplace.plugin.folk.description":
    "folk를 사용하면 에이전트가 로그인한 folk 워크스페이스에서 사람, 회사, 메모, 딜을 검색하고 업데이트할 수 있어요. 사용자는 각자 브라우저에서 자신의 folk 계정으로 로그인해요.",
  "marketplace.plugin.folk.app": "사람, 회사, 메모, 딜 접근을 브라우저 로그인 방식의 folk MCP 서버로 제공해요.",
  "marketplace.plugin.folk.prompt.findContact":
    "내 folk 워크스페이스에서 Acme 사람들을 찾고, 마지막으로 이야기한 때를 알려 줘.",
  "marketplace.plugin.folk.prompt.addNote": "Jane Doe의 folk 프로필에 오늘 소개 통화에 대한 메모를 추가해 줘.",
  "marketplace.plugin.folk.prompt.staleDeals": "30일 넘게 활동이 없는 딜은 뭐야?",
  "marketplace.plugin.freee.tagline": "회계, 인사, 청구서",
  "marketplace.plugin.freee.description":
    "freee를 사용하면 에이전트가 로그인한 freee 계정에서 회계, 청구서, 인사 및 급여, 근태 데이터를 읽고 업데이트할 수 있어요. 사용자는 각자 브라우저에서 자신의 freee 계정으로 로그인해요.",
  "marketplace.plugin.freee.app": "회계, 청구서, 인사, 근태 접근을 브라우저 로그인 방식의 freee MCP 서버로 제공해요.",
  "marketplace.plugin.freee.prompt.monthlyPl": "freee 회계에서 이번 달 수입과 지출을 요약해 줘.",
  "marketplace.plugin.freee.prompt.unpaidInvoices": "기한이 지난 청구서를 나열해 줘.",
  "marketplace.plugin.freee.prompt.draftInvoice": "Example Co.에 컨설팅 10시간에 대한 청구서 초안을 써 줘.",
  "marketplace.plugin.futu.tagline": "시장 데이터와 포트폴리오",
  "marketplace.plugin.futu.description":
    "Futu를 사용하면 에이전트가 로그인한 Futu 계정에서 주식 시세, 시장 데이터, 포트폴리오 포지션을 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Futu 계정으로 로그인해요.",
  "marketplace.plugin.futu.app":
    "시세, 시장 데이터, 포트폴리오 접근을 브라우저 로그인 방식의 Futu MCP 서버로 제공해요.",
  "marketplace.plugin.futu.prompt.quote": "Tencent(00700)의 최신 시세와 당일 변동 폭은 어때?",
  "marketplace.plugin.futu.prompt.positions": "내 현재 포지션과 손익을 요약해 줘.",
  "marketplace.plugin.futu.prompt.watchlist": "관심 종목 목록에 있는 주식의 30일 성과를 비교해 줘.",
  "marketplace.plugin.gitbook.tagline": "문서 스페이스",
  "marketplace.plugin.gitbook.description":
    "GitBook을 사용하면 에이전트가 로그인한 GitBook 조직의 문서 스페이스에서 페이지를 검색하고 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 GitBook 계정으로 로그인해요.",
  "marketplace.plugin.gitbook.app": "문서 검색과 페이지 접근을 브라우저 로그인 방식의 GitBook MCP 서버로 제공해요.",
  "marketplace.plugin.gitbook.prompt.searchDocs": "우리 GitBook 문서에서 API 키를 교체하는 방법을 검색해 줘.",
  "marketplace.plugin.gitbook.prompt.outdated":
    "API 레퍼런스 스페이스에서 예전 v1 엔드포인트를 언급하는 페이지는 뭐야?",
  "marketplace.plugin.gitbook.prompt.draftPage": "기존 설치 문서로 시작하기 페이지 초안을 써 줘.",
  "marketplace.plugin.godaddy.tagline": "도메인 이름 검색",
  "marketplace.plugin.godaddy.description":
    "GoDaddy를 사용하면 에이전트가 도메인 이름을 쓸 수 있는지 확인하고, 키워드나 사업 설명으로 이름을 제안할 수 있어요. 공개 도메인 데이터만 읽으며, 도메인을 구매하거나 DNS를 바꿀 수 없어요. 계정도 키도 필요 없어요.",
  "marketplace.plugin.godaddy.app": "도메인 사용 가능 여부 확인과 이름 제안을 로그인 없이 GoDaddy MCP 서버로 제공해요.",
  "marketplace.plugin.godaddy.prompt.availability":
    "northwind-bakery.com을 쓸 수 있어? .com, .co, .shop 이름도 확인해 줘.",
  "marketplace.plugin.godaddy.prompt.suggest": "이동식 반려견 미용 사업에 어울리는 짧은 도메인 이름 열 개를 제안해 줘.",
  "marketplace.plugin.godaddy.prompt.compare":
    "brightdesk, deskly, workbay, tasknest, plannr 중 아직 쓸 수 있는 이름은 뭐야?",
  "marketplace.plugin.gojiberry.tagline": "B2B 리드 신호",
  "marketplace.plugin.gojiberry.description":
    "Gojiberry를 사용하면 에이전트가 로그인한 Gojiberry 계정에서 B2B 리드 신호, 보강된 리드 데이터, 캠페인 결과를 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Gojiberry 계정으로 로그인해요.",
  "marketplace.plugin.gojiberry.app":
    "리드 신호, 정보 보강, 캠페인 접근을 브라우저 로그인 방식의 Gojiberry MCP 서버로 제공해요.",
  "marketplace.plugin.gojiberry.prompt.newLeads": "이번 주에 구매 신호를 보인 리드는 누구야?",
  "marketplace.plugin.gojiberry.prompt.leadProfile": "Gojiberry가 Acme의 리드에 대해 알고 있는 내용을 요약해 줘.",
  "marketplace.plugin.gojiberry.prompt.campaignResults": "진행 중인 캠페인의 응답 성과는 어때?",
  "marketplace.plugin.grafana.tagline": "대시보드, 지표, 로그",
  "marketplace.plugin.grafana.description":
    "Grafana Cloud를 사용하면 에이전트가 로그인한 Grafana Cloud 스택에서 대시보드를 검색하고, 지표와 로그를 조회하고, 알림과 인시던트를 읽을 수 있어요. 사용자에게 Cloud MCP User 역할이 필요하고, 브라우저에서 로그인해요.",
  "marketplace.plugin.grafana.app":
    "대시보드, 지표, 로그, 알림 접근을 브라우저 로그인 방식의 Grafana Labs MCP 서버로 제공해요.",
  "marketplace.plugin.grafana.prompt.firingAlerts": "지금 울리고 있는 알림은 뭐고, 언제부터였어?",
  "marketplace.plugin.grafana.prompt.errorLogs": "최근 1시간 동안 checkout 서비스의 오류 로그를 보여 줘.",
  "marketplace.plugin.grafana.prompt.findDashboard": "API 지연 시간 대시보드를 찾아서 최근 24시간을 요약해 줘.",
  "marketplace.plugin.granola.tagline": "회의록 검색",
  "marketplace.plugin.granola.description":
    "Granola를 사용하면 에이전트가 로그인한 Granola 계정에서 회의록과 녹취록을 검색하고 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Granola 계정으로 로그인해요.",
  "marketplace.plugin.granola.app": "회의록과 녹취록 검색을 브라우저 로그인 방식의 Granola MCP 서버로 제공해요.",
  "marketplace.plugin.granola.prompt.weekRecap": "이번 주 내 미팅과 우리가 내린 결정을 정리해 줘.",
  "marketplace.plugin.granola.prompt.findNote": "채용 계획을 논의했던 통화의 내 노트를 찾아 줘.",
  "marketplace.plugin.granola.prompt.followUp": "내 마지막 회의록으로 후속 이메일 초안을 써 줘.",
  "marketplace.plugin.greenhouse.tagline": "채용과 지원자",
  "marketplace.plugin.greenhouse.description":
    "Greenhouse를 사용하면 에이전트가 로그인한 Greenhouse 계정에서 채용 공고, 지원자, 지원서, 면접 피드백을 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Greenhouse 계정으로 로그인해요.",
  "marketplace.plugin.greenhouse.app":
    "채용 공고, 지원자, 지원서, 피드백 접근을 브라우저 로그인 방식의 Greenhouse MCP 서버로 제공해요.",
  "marketplace.plugin.greenhouse.prompt.openJobs": "내 열려 있는 채용 공고와 각각의 진행 중인 지원자 수를 나열해 줘.",
  "marketplace.plugin.greenhouse.prompt.candidateSummary": "최근 백엔드 엔지니어 지원자의 면접 피드백을 요약해 줘.",
  "marketplace.plugin.greenhouse.prompt.stuck": "2주 넘게 같은 단계에 머물러 있는 지원서는 뭐야?",
  "marketplace.plugin.guru.tagline": "회사 지식 검색",
  "marketplace.plugin.guru.description":
    "Guru를 사용하면 에이전트가 로그인한 Guru 워크스페이스에서 검증된 회사 지식을 검색하고, 그 내용으로 질문에 답하고, 새 카드 초안을 쓸 수 있어요. 사용자는 각자 브라우저에서 자신의 Guru 계정으로 로그인해요.",
  "marketplace.plugin.guru.app": "지식 검색, 답변, 카드 초안을 브라우저 로그인 방식의 Guru MCP 서버로 제공해요.",
  "marketplace.plugin.guru.prompt.policy": "Guru에 따르면 우리 출장 경비 정책은 뭐야?",
  "marketplace.plugin.guru.prompt.onboarding": "새 지원 담당자가 가장 먼저 읽어야 할 Guru 카드를 찾아 줘.",
  "marketplace.plugin.guru.prompt.draftCard": "고객 비밀번호를 재설정하는 방법을 설명하는 Guru 카드 초안을 써 줘.",
  "marketplace.plugin.harmonic.tagline": "회사 및 투자자 데이터",
  "marketplace.plugin.harmonic.description":
    "Harmonic을 사용하면 에이전트가 로그인한 Harmonic 계정으로 회사, 인물, 투자자를 검색하고 투자 유치와 직원 수 데이터를 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Harmonic 계정으로 로그인해요.",
  "marketplace.plugin.harmonic.app": "회사, 인물, 투자자 검색을 브라우저 로그인 방식의 Harmonic MCP 서버로 제공해요.",
  "marketplace.plugin.harmonic.prompt.findStartups":
    "최근 6개월 안에 투자를 유치한 유럽의 시드 단계 기후 스타트업을 찾아 줘.",
  "marketplace.plugin.harmonic.prompt.companyProfile": "Acme Robotics의 투자 유치 이력과 직원 수 증가를 요약해 줘.",
  "marketplace.plugin.harmonic.prompt.founders": "Acme Robotics의 창업자는 누구고, 이전에 어디서 일했어?",
  "marketplace.plugin.helium10.tagline": "Amazon 판매자 리서치",
  "marketplace.plugin.helium10.description":
    "Helium 10을 사용하면 에이전트가 로그인한 Helium 10 계정으로 Amazon 제품과 키워드를 조사하고 판매자 데이터를 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Helium 10 계정으로 로그인해요.",
  "marketplace.plugin.helium10.app":
    "제품, 키워드, 판매자 데이터 접근을 브라우저 로그인 방식의 Helium 10 MCP 서버로 제공해요.",
  "marketplace.plugin.helium10.prompt.keywords": "Amazon US에서 스테인리스 물병의 검색량이 높은 키워드를 찾아 줘.",
  "marketplace.plugin.helium10.prompt.productResearch":
    "요가 매트 상위 10개 리스팅을 판매량과 리뷰 기준으로 비교해 줘.",
  "marketplace.plugin.helium10.prompt.listingDraft": "내 대나무 도마의 제품 제목과 글머리 기호 5개 초안을 써 줘.",
  "marketplace.plugin.helpscout.tagline": "지원 대화와 리포트",
  "marketplace.plugin.helpscout.description":
    "Help Scout를 사용하면 에이전트가 로그인한 Help Scout 계정에서 지원 대화를 검색하고, 리포트를 가져오고, Docs 문서를 검색할 수 있어요. 접근은 읽기 전용이고, 사용자는 각자 브라우저에서 로그인해요.",
  "marketplace.plugin.helpscout.app":
    "대화 검색, 리포트, Docs 검색을 브라우저 로그인 방식의 Help Scout MCP 서버로 제공해요.",
  "marketplace.plugin.helpscout.prompt.topIssues": "이번 주에 가장 흔했던 고객 문제는 뭐야?",
  "marketplace.plugin.helpscout.prompt.report": "지난달 응답 시간 리포트를 가져와 줘.",
  "marketplace.plugin.helpscout.prompt.findConversation": "고객이 연간 요금제 환불에 대해 물어본 대화를 찾아 줘.",
  "marketplace.plugin.hevy.tagline": "운동 기록",
  "marketplace.plugin.hevy.description":
    "Hevy를 사용하면 에이전트가 내 운동, 루틴, 운동 기록, 신체 측정값을 읽을 수 있어요. 에이전트는 운동, 루틴, 측정값을 기록하거나 바꾸고, 사용자 지정 운동과 루틴 폴더를 추가할 수도 있어요. 커뮤니티 MCP 서버가 OpenBot을 실행하는 컴퓨터에서 내 Hevy 계정의 API 키로 실행돼요. API 키에는 Hevy Pro가 필요해요. 에이전트는 Hevy의 데이터를 삭제할 수 없어요.",
  "marketplace.plugin.hevy.app": "운동, 루틴, 운동 기록, 신체 측정값을 내 Hevy API 키 방식의 로컬 MCP 서버로 제공해요.",
  "marketplace.plugin.hevy.prompt.week": "지난주 내 운동을 요약해 줘.",
  "marketplace.plugin.hevy.prompt.progress": "지난 3개월 동안 내 벤치 프레스가 어떻게 변했어?",
  "marketplace.plugin.hevy.prompt.routine": "Hevy에서 3일 분할 푸시, 풀, 레그 루틴을 만들어 줘.",
  "marketplace.plugin.hex.tagline": "데이터 프로젝트와 분석",
  "marketplace.plugin.hex.description":
    "Hex를 사용하면 에이전트가 로그인한 Hex 워크스페이스에서 프로젝트를 검색하고, 결과를 읽고, 데이터 질문을 할 수 있어요. Team 또는 Enterprise 요금제가 필요하고, 사용자는 각자 브라우저에서 로그인해요.",
  "marketplace.plugin.hex.app": "프로젝트 검색, 결과, 데이터 질문을 브라우저 로그인 방식의 Hex MCP 서버로 제공해요.",
  "marketplace.plugin.hex.prompt.findProject": "주간 활성 사용자를 추적하는 Hex 프로젝트를 찾아 줘.",
  "marketplace.plugin.hex.prompt.question": "지난 분기 지역별 매출이 어떻게 달라졌어?",
  "marketplace.plugin.hex.prompt.explain": "이탈 분석 프로젝트가 무엇을 계산하고 어떤 테이블을 쓰는지 설명해 줘.",
  "marketplace.plugin.heyreach.tagline": "LinkedIn 아웃리치 캠페인",
  "marketplace.plugin.heyreach.description":
    "HeyReach를 사용하면 에이전트가 로그인한 HeyReach 워크스페이스에서 LinkedIn 아웃리치 캠페인, 리드 목록, 대화를 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 HeyReach 계정으로 로그인해요.",
  "marketplace.plugin.heyreach.app":
    "캠페인, 리드 목록, 대화 접근을 브라우저 로그인 방식의 HeyReach MCP 서버로 제공해요.",
  "marketplace.plugin.heyreach.prompt.campaignStats": "진행 중인 캠페인의 수락률과 응답률은 어때?",
  "marketplace.plugin.heyreach.prompt.replies": "이번 주에 답장한 리드와 그들이 한 말을 나열해 줘.",
  "marketplace.plugin.heyreach.prompt.draftMessage":
    "수락했지만 답장하지 않은 리드에게 보낼 짧은 LinkedIn 후속 메시지 초안을 써 줘.",
  "marketplace.plugin.highlevel.tagline": "CRM 및 마케팅 워크스페이스",
  "marketplace.plugin.highlevel.description":
    "HighLevel을 사용하면 에이전트가 HighLevel 하위 계정 하나에서 연락처, 대화, 기회, 캘린더를 읽고 업데이트할 수 있어요. 사용자는 각자 자신의 하위 계정의 Private Integration 토큰과 위치 ID로 연결해요.",
  "marketplace.plugin.highlevel.app":
    "연락처, 대화, 기회, 캘린더 접근을 Private Integration 토큰 방식의 HighLevel MCP 서버로 제공해요.",
  "marketplace.plugin.highlevel.prompt.newLeads": "이번 주에 추가된 연락처를 나열해 줘.",
  "marketplace.plugin.highlevel.prompt.pipeline": "내 영업 파이프라인의 기회를 단계별로 요약해 줘.",
  "marketplace.plugin.highlevel.prompt.appointments": "내일 내 캘린더에 예약된 약속은 뭐야?",
  "marketplace.plugin.hospitable.tagline": "단기 임대 운영",
  "marketplace.plugin.hospitable.description":
    "Hospitable을 사용하면 에이전트가 로그인한 호스트 계정에서 숙소, 예약, 캘린더, 거래를 읽고 게스트 메시지에 대한 답장 초안을 쓸 수 있어요. 사용자는 각자 브라우저에서 자신의 Hospitable 계정으로 로그인해요.",
  "marketplace.plugin.hospitable.app":
    "숙소, 예약, 캘린더, 게스트 메시지를 브라우저 로그인 방식의 Hospitable MCP 서버로 제공해요.",
  "marketplace.plugin.hospitable.prompt.checkIns": "이번 주에 체크인하는 게스트는 누구고, 어느 숙소야?",
  "marketplace.plugin.hospitable.prompt.guestInbox": "아직 답장이 필요한 게스트 메시지를 요약해 줘.",
  "marketplace.plugin.hospitable.prompt.draftReply": "주차에 대한 최근 게스트 질문에 답장 초안을 써 줘.",
  "marketplace.plugin.hostinger.tagline": "호스팅, 도메인, DNS",
  "marketplace.plugin.hostinger.description":
    "Hostinger를 사용하면 에이전트가 로그인한 Hostinger 계정에서 웹사이트, 도메인, DNS 레코드, VPS 인스턴스를 읽고 관리할 수 있어요. 사용자는 각자 브라우저에서 자신의 Hostinger 계정으로 로그인해요.",
  "marketplace.plugin.hostinger.app":
    "호스팅, 도메인, DNS, VPS 관리를 브라우저 로그인 방식의 Hostinger MCP 서버로 제공해요.",
  "marketplace.plugin.hostinger.prompt.domains": "내 도메인을 나열하고, 60일 안에 만료되는 것을 알려 줘.",
  "marketplace.plugin.hostinger.prompt.dns": "내 메인 도메인의 DNS 레코드를 보여 줘.",
  "marketplace.plugin.hostinger.prompt.vps": "내 VPS 인스턴스마다 상태와 요금제가 어떻게 돼?",
  "marketplace.plugin.hubspot.tagline": "CRM 레코드, 딜, 메모",
  "marketplace.plugin.hubspot.description":
    "HubSpot을 사용하면 에이전트가 연락처, 회사, 딜, 티켓을 검색하고 읽고, 레코드, 연결, 메모, 할 일을 만들거나 업데이트할 수 있어요. HubSpot의 자체 로컬 서버가 내 HubSpot 계정의 서비스 키로 실행돼요. 키의 범위가 에이전트가 읽고 바꿀 수 있는 내용을 정해요. 이 서버에는 삭제 도구가 없어요.",
  "marketplace.plugin.hubspot.app":
    "CRM 검색, 레코드와 연결 업데이트, 메모, 할 일을 서비스 키 방식의 HubSpot 로컬 MCP 서버로 제공해요.",
  "marketplace.plugin.hubspot.prompt.deals": "진행 중인 딜을 단계와 금액별로 요약해 줘.",
  "marketplace.plugin.hubspot.prompt.contact": "이 회사의 연락처에 대해 우리가 아는 내용은 뭐야?",
  "marketplace.plugin.hubspot.prompt.note": "HubSpot에서 이 연락처에 오늘 통화에 대한 메모를 추가해 줘.",
  "marketplace.plugin.ibkr.tagline": "증권 계좌 데이터",
  "marketplace.plugin.ibkr.description":
    "IBKR을 사용하면 에이전트가 로그인한 Interactive Brokers 계좌의 포지션, 잔액, 주문, 시장 데이터를 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Interactive Brokers 계정으로 로그인해요.",
  "marketplace.plugin.ibkr.app":
    "포지션, 잔액, 주문, 시장 데이터를 브라우저 로그인 방식의 Interactive Brokers MCP 서버로 제공해요.",
  "marketplace.plugin.ibkr.prompt.positions": "내 현재 포지션과 미실현 손익을 요약해 줘.",
  "marketplace.plugin.ibkr.prompt.balances": "내 현금 잔액과 매수 가능 금액은 얼마야?",
  "marketplace.plugin.ibkr.prompt.quote": "AAPL의 최신 시세와 일간 변동 폭을 보여 줘.",
  "marketplace.plugin.ifttt.tagline": "앱과 기기 연결",
  "marketplace.plugin.ifttt.description":
    "IFTTT를 사용하면 에이전트가 로그인한 IFTTT 계정에 연결된 서비스와 기기에서 Slack 메시지나 스마트 조명 같은 동작을 실행하고, 애플릿을 만들 수 있어요. 사용자는 각자 브라우저에서 자신의 IFTTT 계정으로 로그인해요.",
  "marketplace.plugin.ifttt.app":
    "연결된 서비스의 동작과 애플릿 생성을 브라우저 로그인 방식의 IFTTT MCP 서버로 제공해요.",
  "marketplace.plugin.ifttt.prompt.services": "IFTTT로 네가 쓸 수 있는 내 연결 서비스는 뭐야?",
  "marketplace.plugin.ifttt.prompt.ideas": "새 이메일 첨부 파일을 클라우드 저장소에 저장하는 애플릿을 제안해 줘.",
  "marketplace.plugin.ifttt.prompt.draftApplet": "해가 질 때 현관 조명을 켜는 애플릿을 설정해 줘.",
  "marketplace.plugin.incidentio.tagline": "인시던트와 온콜",
  "marketplace.plugin.incidentio.description":
    "incident.io를 사용하면 에이전트가 로그인한 조직의 인시던트, 알림, 온콜 일정, 카탈로그 항목을 읽고 인시던트를 업데이트할 수 있어요. 관리자가 Settings에서 MCP 서버를 켜야 하고, 사용자는 각자 브라우저에서 로그인해요.",
  "marketplace.plugin.incidentio.app":
    "인시던트, 알림, 온콜 일정, 카탈로그를 브라우저 로그인 방식의 incident.io MCP 서버로 제공해요.",
  "marketplace.plugin.incidentio.prompt.openIncidents": "열려 있는 인시던트와 심각도를 나열해 줘.",
  "marketplace.plugin.incidentio.prompt.onCall": "지금 플랫폼 팀의 온콜은 누구야?",
  "marketplace.plugin.incidentio.prompt.incidentSummary":
    "사후 분석용으로 어제 데이터베이스 인시던트의 요약 초안을 써 줘.",
  "marketplace.plugin.instantly.tagline": "콜드 이메일 캠페인",
  "marketplace.plugin.instantly.description":
    "Instantly를 사용하면 에이전트가 로그인한 워크스페이스에서 캠페인, 리드, 분석을 읽고 캠페인과 리드 목록 초안을 쓸 수 있어요. 사용자는 각자 브라우저에서 자신의 Instantly 계정으로 로그인해요.",
  "marketplace.plugin.instantly.app": "캠페인, 리드, 분석을 브라우저 로그인 방식의 Instantly MCP 서버로 제공해요.",
  "marketplace.plugin.instantly.prompt.campaignStats": "진행 중인 캠페인의 열람률과 응답률을 비교해 줘.",
  "marketplace.plugin.instantly.prompt.leads": "이번 주에 답장한 리드는 누구고, 어느 캠페인이야?",
  "marketplace.plugin.instantly.prompt.draftSequence":
    "새 SaaS 리드 목록용 3단계 후속 시퀀스 초안을 써 줘. 시작은 하지 마.",
  "marketplace.plugin.intercom.tagline": "고객 지원 대화",
  "marketplace.plugin.intercom.description":
    "Intercom을 사용하면 에이전트가 로그인한 워크스페이스에서 대화, 티켓, 연락처를 검색하고 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Intercom 계정으로 로그인해요. 이 주소는 미국에 호스팅된 워크스페이스용이에요.",
  "marketplace.plugin.intercom.app": "대화, 티켓, 연락처 검색을 브라우저 로그인 방식의 Intercom MCP 서버로 제공해요.",
  "marketplace.plugin.intercom.prompt.openConversations": "최근 24시간 동안 열려 있는 대화를 요약해 줘.",
  "marketplace.plugin.intercom.prompt.customer": "이 고객 이메일의 최근 대화와 티켓을 보여 줘.",
  "marketplace.plugin.intercom.prompt.themes": "이번 주 지원 대화에서 가장 흔한 주제는 뭐야?",
  "marketplace.plugin.invideo.tagline": "AI 동영상 생성",
  "marketplace.plugin.invideo.description":
    "invideo를 사용하면 에이전트가 로그인한 invideo 계정에서 스크립트나 프롬프트로 동영상을 만들 수 있어요. 사용자는 각자 브라우저에서 자신의 invideo 계정으로 로그인해요.",
  "marketplace.plugin.invideo.app":
    "스크립트와 프롬프트로 동영상 생성을 브라우저 로그인 방식의 invideo MCP 서버로 제공해요.",
  "marketplace.plugin.invideo.prompt.explainer":
    "우리 앱이 파일을 동기화하는 방법에 대한 60초짜리 설명 영상을 만들어 줘.",
  "marketplace.plugin.invideo.prompt.script": "이 블로그 글을 내레이션이 있는 짧은 영상으로 만들어 줘.",
  "marketplace.plugin.invideo.prompt.social": "봄 세일을 알리는 30초짜리 세로 영상을 만들어 줘.",
  "marketplace.plugin.jobtread.tagline": "건설 작업 관리",
  "marketplace.plugin.jobtread.description":
    "JobTread를 사용하면 에이전트가 로그인한 JobTread 조직에서 작업, 예산, 일일 로그, 할 일, 문서를 읽고 업데이트할 수 있어요. 사용자는 각자 브라우저에서 자신의 JobTread 계정으로 로그인해요.",
  "marketplace.plugin.jobtread.app":
    "작업, 예산, 일일 로그, 할 일을 브라우저 로그인 방식의 JobTread MCP 서버로 제공해요.",
  "marketplace.plugin.jobtread.prompt.activeJobs": "진행 중인 작업과 현재 상태를 나열해 줘.",
  "marketplace.plugin.jobtread.prompt.budget": "Smith 주방 리모델링의 예산과 실제 비용을 비교해 줘.",
  "marketplace.plugin.jobtread.prompt.dailyLog": "이 메모로 Main Street 작업의 오늘 일일 로그 초안을 써 줘.",
  "marketplace.plugin.kajabi.tagline": "강의와 크리에이터 비즈니스",
  "marketplace.plugin.kajabi.description":
    "Kajabi를 사용하면 에이전트가 로그인한 Kajabi 사이트에서 상품, 강의, 연락처, 오퍼를 읽고 관리할 수 있어요. 결제를 받거나 이메일 브로드캐스트를 보낼 수는 없어요.",
  "marketplace.plugin.kajabi.app": "상품, 강의, 연락처, 오퍼를 브라우저 로그인 방식의 Kajabi MCP 서버로 제공해요.",
  "marketplace.plugin.kajabi.prompt.products": "내 상품과 강의를 나열하고, 각각 회원이 몇 명인지 알려 줘.",
  "marketplace.plugin.kajabi.prompt.contacts": "최근 30일 안에 가입한 연락처는 누구야?",
  "marketplace.plugin.kajabi.prompt.courseOutline": "가격에 대한 새 강의 모듈의 개요 초안을 써 줘.",
  "marketplace.plugin.kensho.tagline": "S&P Global 금융 데이터",
  "marketplace.plugin.kensho.description":
    "Kensho를 사용하면 에이전트가 Kensho의 LLM용 API로 S&P Global 기업 재무, 실적 발표 녹취록, 시장 데이터를 읽을 수 있어요. S&P Global 또는 Kensho 구독이 필요하고, 사용자는 각자 브라우저에서 로그인해요.",
  "marketplace.plugin.kensho.app":
    "기업 재무, 녹취록, 시장 데이터를 브라우저 로그인 방식의 Kensho MCP 서버로 제공해요.",
  "marketplace.plugin.kensho.prompt.financials": "Microsoft의 최근 5년 매출과 영업 이익률을 보여 줘.",
  "marketplace.plugin.kensho.prompt.transcript": "Nvidia의 최근 실적 발표를 요약해 줘.",
  "marketplace.plugin.kensho.prompt.compare": "미국 최대 항공사 세 곳의 순부채를 비교해 줘.",
  "marketplace.plugin.kit.tagline": "크리에이터용 이메일 뉴스레터",
  "marketplace.plugin.kit.description":
    "Kit를 사용하면 에이전트가 로그인한 Kit 계정에서 구독자, 태그, 세그먼트, 시퀀스, 브로드캐스트를 읽고, 구독자를 관리하고, 브로드캐스트 초안을 쓸 수 있어요. 브로드캐스트를 보내지는 않으며, 유료 Kit 요금제가 필요해요.",
  "marketplace.plugin.kit.app":
    "구독자, 태그, 시퀀스, 브로드캐스트 초안을 브라우저 로그인 방식의 Kit MCP 서버로 제공해요.",
  "marketplace.plugin.kit.prompt.growth": "이번 달에 구독자가 몇 명 늘었고, 어떤 폼에서 왔어?",
  "marketplace.plugin.kit.prompt.broadcastStats": "내 최근 브로드캐스트 5개의 열람률과 클릭률을 비교해 줘.",
  "marketplace.plugin.kit.prompt.draftBroadcast": "내 새 워크숍을 알리는 브로드캐스트 초안을 써 줘.",
  "marketplace.plugin.klaviyo.tagline": "이메일 및 SMS 마케팅",
  "marketplace.plugin.klaviyo.description":
    "Klaviyo를 사용하면 에이전트가 로그인한 Klaviyo 계정에서 캠페인, 플로우, 리스트, 세그먼트, 프로필, 성과 리포트를 읽고 캠페인 초안을 쓸 수 있어요. 사용자는 Owner, Admin, Manager 역할로 브라우저에서 로그인해요.",
  "marketplace.plugin.klaviyo.app":
    "캠페인, 플로우, 세그먼트, 리포트를 브라우저 로그인 방식의 Klaviyo MCP 서버로 제공해요.",
  "marketplace.plugin.klaviyo.prompt.campaignReport": "지난달에 매출이 가장 높았던 이메일 캠페인은 뭐야?",
  "marketplace.plugin.klaviyo.prompt.flows": "내 환영 플로우와 장바구니 이탈 플로우의 성과를 요약해 줘.",
  "marketplace.plugin.klaviyo.prompt.draftCampaign": "새 여름 컬렉션용 이메일 캠페인 초안을 써 줘. 예약은 하지 마.",
  "marketplace.plugin.knowify.tagline": "시공업체 작업 관리",
  "marketplace.plugin.knowify.description":
    "Knowify를 사용하면 에이전트가 로그인한 Knowify 계정에서 작업, 고객, 견적, 청구서, 시간 기록을 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Knowify 계정으로 로그인해요.",
  "marketplace.plugin.knowify.app": "작업, 고객, 견적, 청구서를 브라우저 로그인 방식의 Knowify MCP 서버로 제공해요.",
  "marketplace.plugin.knowify.prompt.activeJobs": "진행 중인 작업과 각각 예산을 얼마나 썼는지 나열해 줘.",
  "marketplace.plugin.knowify.prompt.unpaid": "기한이 지난 청구서는 뭐고, 어느 고객이야?",
  "marketplace.plugin.knowify.prompt.estimate": "이 메모로 욕실 리모델링 견적 초안을 써 줘.",
  "marketplace.plugin.krisp.tagline": "회의록과 녹취록",
  "marketplace.plugin.krisp.description":
    "Krisp를 사용하면 에이전트가 로그인한 Krisp 계정에서 미팅 녹취록, 요약, 액션 아이템, 예정된 미팅을 검색하고 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Krisp 계정으로 로그인해요.",
  "marketplace.plugin.krisp.app": "미팅 녹취록, 요약, 액션 아이템을 브라우저 로그인 방식의 Krisp MCP 서버로 제공해요.",
  "marketplace.plugin.krisp.prompt.actionItems": "이번 주 내 미팅의 액션 아이템을 나열해 줘.",
  "marketplace.plugin.krisp.prompt.meetingSummary": "어제 디자인 팀과 한 통화를 요약해 줘.",
  "marketplace.plugin.krisp.prompt.upcoming": "내일 미팅이 뭐가 있고, 각 그룹과 지난번에 무슨 이야기를 했어?",
  "marketplace.plugin.lark.tagline": "문서와 팀 메시징",
  "marketplace.plugin.lark.description":
    "Lark를 사용하면 에이전트가 로그인한 Lark 워크스페이스에서 문서를 검색하고, 읽고, 만들고, 댓글을 달고, 그룹 채팅과 메시지를 읽고, 사용자를 찾을 수 있어요. 사용자는 각자 브라우저에서 자신의 Lark 계정으로 로그인해요.",
  "marketplace.plugin.lark.app": "문서, 그룹 채팅, 사용자 검색을 브라우저 로그인 방식의 Lark MCP 서버로 제공해요.",
  "marketplace.plugin.lark.prompt.findDoc": "최신 제품 로드맵 문서를 찾아서 요약해 줘.",
  "marketplace.plugin.lark.prompt.chatSummary": "프로젝트 그룹 채팅의 오늘 메시지를 요약해 줘.",
  "marketplace.plugin.lark.prompt.draftDoc": "이 글머리 기호로 회의록 문서를 만들어 줘.",
  "marketplace.plugin.launchdarkly.tagline": "기능 플래그와 실험",
  "marketplace.plugin.launchdarkly.description":
    "LaunchDarkly를 사용하면 에이전트가 로그인한 LaunchDarkly 계정에서 기능 플래그, 세그먼트, AI 설정을 읽고, 만들고, 업데이트할 수 있어요. 사용자는 브라우저에서 로그인해요. EU와 Federal 인스턴스는 지원하지 않아요.",
  "marketplace.plugin.launchdarkly.app":
    "기능 플래그, 세그먼트, AI 설정을 브라우저 로그인 방식의 LaunchDarkly MCP 서버로 제공해요.",
  "marketplace.plugin.launchdarkly.prompt.staleFlags": "90일 동안 바뀌지 않아서 정리해도 안전한 기능 플래그는 뭐야?",
  "marketplace.plugin.launchdarkly.prompt.flagStatus": "운영 환경에서 new-checkout 플래그의 타기팅 규칙을 보여 줘.",
  "marketplace.plugin.launchdarkly.prompt.newFlag":
    "다크 모드 롤아웃용 불리언 플래그를 모든 환경에서 꺼진 상태로 만들어 줘.",
  "marketplace.plugin.lemlist.tagline": "영업 아웃리치 캠페인",
  "marketplace.plugin.lemlist.description":
    "lemlist를 사용하면 에이전트가 로그인한 팀에서 캠페인, 리드, 캠페인 통계를 읽고 시퀀스와 리드 목록 초안을 쓸 수 있어요. 사용자는 각자 브라우저에서 자신의 lemlist 계정으로 로그인해요.",
  "marketplace.plugin.lemlist.app": "캠페인, 리드, 통계를 브라우저 로그인 방식의 lemlist MCP 서버로 제공해요.",
  "marketplace.plugin.lemlist.prompt.campaignStats": "진행 중인 캠페인의 응답률을 비교해 줘.",
  "marketplace.plugin.lemlist.prompt.interested": "이번 주에 관심 있음으로 표시된 리드는 누구야?",
  "marketplace.plugin.lemlist.prompt.draftSequence": "에이전시 창업자용 4단계 시퀀스 초안을 써 줘. 시작은 하지 마.",
  "marketplace.plugin.littlebird.tagline": "개인 업무 기억",
  "marketplace.plugin.littlebird.description":
    "Littlebird를 사용하면 에이전트가 로그인한 사용자의 Littlebird 기억에서 미팅, 결정, 지난 작업을 검색할 수 있어요. Littlebird Power 이상의 요금제가 필요하고, 사용자는 각자 브라우저에서 로그인해요.",
  "marketplace.plugin.littlebird.app":
    "미팅, 결정, 지난 작업 검색을 브라우저 로그인 방식의 Littlebird MCP 서버로 제공해요.",
  "marketplace.plugin.littlebird.prompt.decisions": "지난주에 가격 변경에 대해 뭘 결정했어?",
  "marketplace.plugin.littlebird.prompt.recap": "어제 내가 한 일을 요약해 줘.",
  "marketplace.plugin.littlebird.prompt.context": "출시 계획에 대해 Anna와 나눈 이야기를 찾아 줘.",
  "marketplace.plugin.localmcp.tagline": "내 컴퓨터의 앱",
  "marketplace.plugin.localmcp.description":
    "LMCP를 사용하면 에이전트가 LMCP 릴레이를 통해 사용자의 Mac이나 Windows 컴퓨터에 있는 메일, 캘린더, 파일 등의 앱을 사용할 수 있어요. 사용자는 LMCP 앱을 설치하고 Cloud Data Forwarding을 켠 뒤 브라우저에서 로그인해야 해요.",
  "marketplace.plugin.localmcp.app":
    "사용자 컴퓨터의 메일, 캘린더, 파일을 브라우저 로그인 방식의 Colibird MCP 서버로 제공해요.",
  "marketplace.plugin.localmcp.prompt.calendar": "내일 내 캘린더에 뭐가 있어?",
  "marketplace.plugin.localmcp.prompt.unreadMail": "오늘 받은 읽지 않은 이메일을 요약해 줘.",
  "marketplace.plugin.localmcp.prompt.draftMail": "매니저가 보낸 마지막 이메일에 대한 답장 초안을 써 줘. 보내지는 마.",
  "marketplace.plugin.longbridge.tagline": "증권 및 시장 데이터",
  "marketplace.plugin.longbridge.description":
    "Longbridge를 사용하면 에이전트가 로그인한 Longbridge 계정의 시세, 시장 데이터, 포지션, 계좌 잔액을 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Longbridge 계정으로 로그인해요.",
  "marketplace.plugin.longbridge.app":
    "시세, 시장 데이터, 포지션, 잔액을 브라우저 로그인 방식의 Longbridge MCP 서버로 제공해요.",
  "marketplace.plugin.longbridge.prompt.positions": "내 포지션과 오늘의 손익을 요약해 줘.",
  "marketplace.plugin.longbridge.prompt.quote": "TSLA의 최신 시세와 거래량을 보여 줘.",
  "marketplace.plugin.longbridge.prompt.watch": "AAPL, MSFT, NVDA의 이번 달 가격 변동을 비교해 줘.",
  "marketplace.plugin.lovable.tagline": "프롬프트로 앱 만들기",
  "marketplace.plugin.lovable.description":
    "Lovable을 사용하면 에이전트가 로그인한 Lovable 워크스페이스에서 프로젝트를 만들고, 빌드 요청을 보내고, 프로젝트 분석을 읽고, 프로젝트를 게시할 수 있어요. 사용자는 각자 브라우저에서 자신의 Lovable 계정으로 로그인해요.",
  "marketplace.plugin.lovable.app":
    "프로젝트 생성, 빌드 요청, 분석을 브라우저 로그인 방식의 Lovable MCP 서버로 제공해요.",
  "marketplace.plugin.lovable.prompt.projects": "내 Lovable 프로젝트와 각각 마지막으로 바뀐 시점을 나열해 줘.",
  "marketplace.plugin.lovable.prompt.newApp": "로그인 페이지가 있는 간단한 습관 트래커 새 프로젝트를 시작해 줘.",
  "marketplace.plugin.lovable.prompt.change": "내 랜딩 페이지 프로젝트에 요금제 세 개가 있는 요금 섹션을 추가해 줘.",
  "marketplace.plugin.lusha.tagline": "B2B 연락처 및 회사 데이터",
  "marketplace.plugin.lusha.description":
    "Lusha를 사용하면 에이전트가 로그인한 Lusha 계정의 B2B 데이터로 연락처와 회사를 검색하고 정보를 보강할 수 있어요. 정보 보강에는 계정의 Lusha 크레딧을 사용해요.",
  "marketplace.plugin.lusha.app": "연락처와 회사 검색 및 정보 보강을 브라우저 로그인 방식의 Lusha MCP 서버로 제공해요.",
  "marketplace.plugin.lusha.prompt.company": "Acme Robotics 회사의 규모, 업종, 위치를 찾아 줘.",
  "marketplace.plugin.lusha.prompt.prospects":
    "베를린의 직원 50~200명 규모 소프트웨어 회사에서 마케팅 책임자를 찾아 줘.",
  "marketplace.plugin.lusha.prompt.enrich": "이 연락처 5개 목록에 직책과 회사 정보를 채워 줘.",
  "marketplace.plugin.magicpatterns.tagline": "AI UI 프로토타입",
  "marketplace.plugin.magicpatterns.description":
    "Magic Patterns를 사용하면 에이전트가 로그인한 Magic Patterns 계정에서 UI 디자인과 프로토타입을 만들고 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Magic Patterns 계정으로 로그인해요.",
  "marketplace.plugin.magicpatterns.app":
    "UI 디자인과 프로토타입 생성을 브라우저 로그인 방식의 Magic Patterns MCP 서버로 제공해요.",
  "marketplace.plugin.magicpatterns.prompt.dashboard": "프로젝트 관리 앱의 설정 페이지를 디자인해 줘.",
  "marketplace.plugin.magicpatterns.prompt.iterate": "온보딩 디자인을 더 단순하게 하고 단계를 줄여 줘.",
  "marketplace.plugin.magicpatterns.prompt.code": "내 최신 디자인의 코드를 가져와서 앱에 추가할 수 있게 해 줘.",
  "marketplace.plugin.magnific.tagline": "AI 이미지 및 동영상 도구",
  "marketplace.plugin.magnific.description":
    "Magnific을 사용하면 에이전트가 로그인한 Magnific 계정으로 이미지와 동영상을 생성하고, 업스케일하고, 편집할 수 있어요. 유료 Magnific 요금제가 필요하고 계정의 크레딧을 사용해요.",
  "marketplace.plugin.magnific.app":
    "이미지와 동영상 생성 및 업스케일을 브라우저 로그인 방식의 Magnific MCP 서버로 제공해요.",
  "marketplace.plugin.magnific.prompt.heroImage": "해가 뜰 때의 차분한 작업 공간 히어로 이미지를 만들어 줘.",
  "marketplace.plugin.magnific.prompt.upscale": "이 제품 사진을 4K로 업스케일해 줘.",
  "marketplace.plugin.magnific.prompt.variations": "이 로고 스케치로 스타일이 다른 변형 세 개를 만들어 줘.",
  "marketplace.plugin.mailerlite.tagline": "이메일 마케팅",
  "marketplace.plugin.mailerlite.description":
    "MailerLite를 사용하면 에이전트가 로그인한 MailerLite 계정에서 구독자, 그룹, 캠페인, 자동화를 읽고 캠페인 초안을 쓸 수 있어요. 사용자는 각자 브라우저에서 자신의 MailerLite 계정으로 로그인해요.",
  "marketplace.plugin.mailerlite.app":
    "구독자, 그룹, 캠페인, 자동화를 브라우저 로그인 방식의 MailerLite MCP 서버로 제공해요.",
  "marketplace.plugin.mailerlite.prompt.campaignStats": "내 최근 캠페인 5개의 열람률과 클릭률을 비교해 줘.",
  "marketplace.plugin.mailerlite.prompt.groups": "그룹마다 활성 구독자가 몇 명이야?",
  "marketplace.plugin.mailerlite.prompt.draftCampaign": "우리 새 기능에 대한 뉴스레터 초안을 써 줘. 보내지는 마.",
  "marketplace.plugin.make.tagline": "시각적 워크플로 자동화",
  "marketplace.plugin.make.description":
    "Make를 사용하면 에이전트가 로그인한 Make 조직의 시나리오를 나열하고, 읽고, 실행할 수 있어요. 사용자는 각자 브라우저에서 자신의 Make 계정으로 로그인해요.",
  "marketplace.plugin.make.app": "시나리오 검색과 실행을 브라우저 로그인 방식의 Make MCP 서버로 제공해요.",
  "marketplace.plugin.make.prompt.scenarios": "내 활성 시나리오를 나열하고, 이번 주에 실패한 건 알려 줘.",
  "marketplace.plugin.make.prompt.explain": "내 리드 접수 시나리오가 하는 일을 단계별로 설명해 줘.",
  "marketplace.plugin.make.prompt.inputs": "내 주간 리포트 시나리오에는 어떤 입력이 필요해?",
  "marketplace.plugin.massive.tagline": "주식 및 암호화폐 시장 데이터",
  "marketplace.plugin.massive.description":
    "Massive를 사용하면 에이전트가 로그인한 Massive 계정으로 가격, 집계, 회사 정보 같은 주식, 옵션, 외환, 암호화폐 시장 데이터를 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Massive 계정으로 로그인해요.",
  "marketplace.plugin.massive.app":
    "주식, 옵션, 외환, 암호화폐 시장 데이터를 브라우저 로그인 방식의 Massive MCP 서버로 제공해요.",
  "marketplace.plugin.massive.prompt.dailyBars": "AAPL의 최근 한 달 일별 종가를 보여 줘.",
  "marketplace.plugin.massive.prompt.compare": "SPY, QQQ, IWM의 연초 이후 수익률을 비교해 줘.",
  "marketplace.plugin.massive.prompt.crypto": "비트코인의 현재 가격과 24시간 거래량은 얼마야?",
  "marketplace.plugin.mem.tagline": "노트와 컬렉션",
  "marketplace.plugin.mem.description":
    "Mem을 사용하면 에이전트가 노트를 검색하고, 읽고, 만들고, 컬렉션으로 정리할 수 있어요. 사용자는 각자 브라우저에서 자신의 Mem 계정으로 로그인해요.",
  "marketplace.plugin.mem.app": "노트 검색, 읽기, 노트 생성, 컬렉션을 브라우저 로그인 방식의 Mem MCP 서버로 제공해요.",
  "marketplace.plugin.mem.prompt.findNotes": "3분기 기획 회의에 대한 내 노트를 찾아서 요약해 줘.",
  "marketplace.plugin.mem.prompt.newNote": "이 대화의 액션 아이템으로 노트를 만들어 줘.",
  "marketplace.plugin.mem.prompt.collection": "내 Research 컬렉션에서 최근 한 달의 노트를 나열해 줘.",
  "marketplace.plugin.mercury.tagline": "비즈니스 은행 계좌와 거래",
  "marketplace.plugin.mercury.description":
    "Mercury를 사용하면 에이전트가 계좌 잔액, 거래, 카드, 수취인을 읽고, Mercury에서 승인이 필요한 결제 요청 초안을 쓸 수 있어요. 사용자는 각자 브라우저에서 자신의 Mercury 계정으로 로그인해요.",
  "marketplace.plugin.mercury.app": "잔액, 거래, 카드, 결제 요청을 브라우저 로그인 방식의 Mercury MCP 서버로 제공해요.",
  "marketplace.plugin.mercury.prompt.balances": "내 Mercury 계좌의 현재 잔액은 얼마야?",
  "marketplace.plugin.mercury.prompt.spend": "지난달 카드 지출을 카테고리별로 요약해 줘.",
  "marketplace.plugin.mercury.prompt.receipts": "이번 달 거래 중 영수증이나 메모가 빠진 건 뭐야?",
  "marketplace.plugin.metaAds.tagline": "Facebook 및 Instagram 광고 캠페인",
  "marketplace.plugin.metaAds.description":
    "Meta Ads를 사용하면 에이전트가 사용자가 관리할 수 있는 광고 계정에서 캠페인, 광고 세트, 광고 성과를 읽고 캠페인 변경 초안을 쓸 수 있어요. 사용자는 각자 브라우저에서 자신의 Meta 계정으로 로그인해요.",
  "marketplace.plugin.metaAds.app": "캠페인 리포트와 캠페인 관리를 브라우저 로그인 방식의 Meta MCP 서버로 제공해요.",
  "marketplace.plugin.metaAds.prompt.performance": "지난주 내 캠페인 성과는 어땠어? 지출, 결과, 결과당 비용을 보여 줘.",
  "marketplace.plugin.metaAds.prompt.underperform": "이번 달에 결과당 비용이 가장 높은 광고 세트는 뭐야?",
  "marketplace.plugin.metaAds.prompt.draftAd": "새 봄 세일 광고의 제목과 기본 문구 옵션을 세 개씩 써 줘.",
  "marketplace.plugin.metricool.tagline": "소셜 미디어 분석과 계획",
  "marketplace.plugin.metricool.description":
    "Metricool을 사용하면 에이전트가 연결된 브랜드의 소셜 미디어와 광고 분석을 읽고 콘텐츠 캘린더에 게시물을 계획할 수 있어요. 사용자는 각자 브라우저에서 자신의 Metricool 계정으로 로그인해요.",
  "marketplace.plugin.metricool.app": "소셜 분석과 게시물 계획을 브라우저 로그인 방식의 Metricool MCP 서버로 제공해요.",
  "marketplace.plugin.metricool.prompt.bestPosts": "지난달 내 Instagram 게시물 중 참여도가 가장 높았던 건 뭐야?",
  "marketplace.plugin.metricool.prompt.bestTime": "내 브랜드는 LinkedIn에 언제 게시하는 게 가장 좋아?",
  "marketplace.plugin.metricool.prompt.draftPost":
    "다음 주 화요일에 올릴 제품 업데이트 게시물 초안을 써 줘. 예약은 하지 마.",
  "marketplace.plugin.miro.tagline": "보드, 다이어그램, 문서",
  "marketplace.plugin.miro.description":
    "Miro를 사용하면 에이전트가 사용자가 접근할 수 있는 보드의 내용을 읽고 다이어그램, 문서, 테이블을 만들 수 있어요. 사용자는 각자 브라우저에서 자신의 Miro 계정으로 로그인해요.",
  "marketplace.plugin.miro.app": "보드 읽기와 다이어그램 생성을 브라우저 로그인 방식의 Miro MCP 서버로 제공해요.",
  "marketplace.plugin.miro.prompt.summarizeBoard": "내 회고 보드의 스티커 메모를 요약해 줘.",
  "marketplace.plugin.miro.prompt.flowchart": "새 보드에 사용자 가입 과정의 플로차트를 만들어 줘.",
  "marketplace.plugin.miro.prompt.boardToSpec": "이 보드의 아이디어를 짧은 제품 명세서로 만들어 줘.",
  "marketplace.plugin.mixpanel.tagline": "제품 분석과 리포트",
  "marketplace.plugin.mixpanel.description":
    "Mixpanel을 사용하면 에이전트가 사용자가 접근할 수 있는 프로젝트에서 이벤트, 퍼널, 리텐션, 저장된 리포트를 조회할 수 있어요. 사용자는 각자 브라우저에서 자신의 Mixpanel 계정으로 로그인해요.",
  "marketplace.plugin.mixpanel.app": "이벤트, 퍼널, 리텐션 쿼리를 브라우저 로그인 방식의 Mixpanel MCP 서버로 제공해요.",
  "marketplace.plugin.mixpanel.prompt.signups": "이번 분기에 매주 가입자가 몇 명이었어?",
  "marketplace.plugin.mixpanel.prompt.funnel": "온보딩 퍼널에서 사용자가 어디서 이탈해?",
  "marketplace.plugin.mixpanel.prompt.retention": "최근 두 릴리스의 사용자 30일 리텐션을 비교해 줘.",
  "marketplace.plugin.mobbin.tagline": "실제 앱 UI 레퍼런스",
  "marketplace.plugin.mobbin.description":
    "Mobbin을 사용하면 에이전트가 디자인 레퍼런스용으로 실제 모바일 앱과 웹 앱의 화면, 플로우, UI 요소를 검색할 수 있어요. 사용자는 각자 브라우저에서 자신의 Mobbin 계정으로 로그인해요.",
  "marketplace.plugin.mobbin.app": "화면, 플로우, UI 요소 검색을 브라우저 로그인 방식의 Mobbin MCP 서버로 제공해요.",
  "marketplace.plugin.mobbin.prompt.onboarding": "인기 금융 앱의 온보딩 플로우를 보여 줘.",
  "marketplace.plugin.mobbin.prompt.paywall": "iOS의 페이월 화면 예시를 찾아 줘.",
  "marketplace.plugin.mobbin.prompt.compare": "여행 앱 세 개가 검색 화면을 어떻게 디자인했는지 비교해 줘.",
  "marketplace.plugin.monarch.tagline": "개인 재무와 예산",
  "marketplace.plugin.monarch.description":
    "Monarch를 사용하면 에이전트가 사용자의 Monarch 계정에서 계좌, 거래, 예산, 현금 흐름을 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Monarch 계정으로 로그인해요.",
  "marketplace.plugin.monarch.app": "계좌, 거래, 예산, 현금 흐름을 브라우저 로그인 방식의 Monarch MCP 서버로 제공해요.",
  "marketplace.plugin.monarch.prompt.spending": "지난달에 외식으로 얼마나 썼어?",
  "marketplace.plugin.monarch.prompt.budget": "이번 달에 예산을 초과한 카테고리는 뭐야?",
  "marketplace.plugin.monarch.prompt.cashFlow": "최근 3개월 동안의 내 수입과 지출을 요약해 줘.",
  "marketplace.plugin.monday.tagline": "보드, 아이템, 업데이트",
  "marketplace.plugin.monday.description":
    "monday.com을 사용하면 에이전트가 사용자가 접근할 수 있는 워크스페이스에서 보드와 아이템을 읽고, 아이템을 만들고 업데이트하고, 업데이트를 게시할 수 있어요. 먼저 계정 관리자가 monday MCP 앱을 설치해야 할 수 있어요.",
  "marketplace.plugin.monday.app":
    "보드와 아이템 읽기, 아이템 생성, 업데이트를 브라우저 로그인 방식의 monday.com MCP 서버로 제공해요.",
  "marketplace.plugin.monday.prompt.myItems": "나한테 할당됐고 이번 주가 기한인 아이템은 뭐야?",
  "marketplace.plugin.monday.prompt.stuck": "제품 로드맵 보드에서 막혀 있는 아이템은 뭐야?",
  "marketplace.plugin.monday.prompt.newItem": "마케팅 보드에 뉴스레터 출시 아이템을 만들고 기한을 금요일로 해 줘.",
  "marketplace.plugin.moomoo.tagline": "시장 시세와 증권 계좌",
  "marketplace.plugin.moomoo.description":
    "moomoo를 사용하면 에이전트가 로그인한 증권 계좌에서 시장 시세, 포지션, 주문을 읽고 주문을 낼 수 있어요. 주문에는 실제 자금이 사용돼요.",
  "marketplace.plugin.moomoo.app": "시장 데이터, 포지션, 주문을 브라우저 로그인 방식의 moomoo MCP 서버로 제공해요.",
  "marketplace.plugin.moomoo.prompt.quote": "AAPL의 최신 시세는 얼마고, 오늘 어떻게 움직였어?",
  "marketplace.plugin.moomoo.prompt.positions": "내 현재 포지션과 미실현 손익을 요약해 줘.",
  "marketplace.plugin.moomoo.prompt.orders": "내 미체결 주문과 최근 체결 내역을 나열해 줘.",
  "marketplace.plugin.mural.tagline": "캔버스, 스티커, 다이어그램",
  "marketplace.plugin.mural.description":
    "Mural을 사용하면 에이전트가 사용자가 접근할 수 있는 워크스페이스에서 머랄을 읽고 스티커 메모, 텍스트, 다이어그램을 추가할 수 있어요. 사용자는 각자 브라우저에서 자신의 Mural 계정으로 로그인해요.",
  "marketplace.plugin.mural.app": "머랄 읽기와 캔버스 편집을 브라우저 로그인 방식의 Mural MCP 서버로 제공해요.",
  "marketplace.plugin.mural.prompt.summarize": "내 브레인스토밍 머랄의 아이디어를 요약해 줘.",
  "marketplace.plugin.mural.prompt.cluster": "이 머랄의 스티커 메모를 주제별로 묶어 줘.",
  "marketplace.plugin.mural.prompt.journey": "새 머랄에 우리 결제 과정의 고객 여정 지도를 만들어 줘.",
  "marketplace.plugin.navan.tagline": "출장 및 경비 데이터",
  "marketplace.plugin.navan.description":
    "Navan을 사용하면 에이전트가 지출 요약, 거래, 정책 세부 정보 같은 출장 및 경비 데이터를 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Navan 계정으로 로그인해요.",
  "marketplace.plugin.navan.app": "출장 및 경비 리포트를 브라우저 로그인 방식의 Navan MCP 서버로 제공해요.",
  "marketplace.plugin.navan.prompt.travelSpend": "지난 분기에 우리 팀이 출장에 얼마를 썼어?",
  "marketplace.plugin.navan.prompt.outOfPolicy": "지난달 경비 중 정책에 어긋나는 건 나열해 줘.",
  "marketplace.plugin.navan.prompt.topVendors": "올해 우리가 가장 많이 쓴 호텔과 항공사는 어디야?",
  "marketplace.plugin.northbeam.tagline": "마케팅 어트리뷰션 데이터",
  "marketplace.plugin.northbeam.description":
    "Northbeam을 사용하면 에이전트가 마케팅 채널과 캠페인별 기여 매출, 지출, 광고 수익률을 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Northbeam 계정으로 로그인해요.",
  "marketplace.plugin.northbeam.app":
    "어트리뷰션과 채널 성과 리포트를 브라우저 로그인 방식의 Northbeam MCP 서버로 제공해요.",
  "marketplace.plugin.northbeam.prompt.roas": "최근 30일 채널별 ROAS는 어땠어?",
  "marketplace.plugin.northbeam.prompt.campaigns": "지난주에 기여 매출이 가장 많았던 Meta 캠페인은 뭐야?",
  "marketplace.plugin.northbeam.prompt.spendTrend": "이번 달 지출과 매출을 지난달과 비교해 줘.",
  "marketplace.plugin.omneky.tagline": "AI 광고 크리에이티브 생성",
  "marketplace.plugin.omneky.description":
    "Omneky를 사용하면 에이전트가 브랜드 데이터를 읽고 이미지와 동영상 광고 크리에이티브를 생성할 수 있어요. 생성에는 Omneky 크레딧을 사용해요.",
  "marketplace.plugin.omneky.app":
    "브랜드 데이터와 광고 크리에이티브 생성을 브라우저 로그인 방식의 Omneky MCP 서버로 제공해요.",
  "marketplace.plugin.omneky.prompt.brand": "내 Omneky 계정에 저장된 브랜드 가이드라인을 요약해 줘.",
  "marketplace.plugin.omneky.prompt.imageAds": "여름 세일용 이미지 광고 옵션을 세 개 만들어 줘.",
  "marketplace.plugin.omneky.prompt.adCopy": "신제품 동영상 광고의 제목을 써 줘.",
  "marketplace.plugin.openart.tagline": "AI 이미지와 동영상",
  "marketplace.plugin.openart.description":
    "OpenArt를 사용하면 에이전트가 AI 모델로 이미지와 동영상을 생성하고 편집할 수 있어요. 생성에는 OpenArt 크레딧을 사용해요.",
  "marketplace.plugin.openart.app": "이미지와 동영상 생성을 브라우저 로그인 방식의 OpenArt MCP 서버로 제공해요.",
  "marketplace.plugin.openart.prompt.image": "해 질 녘 등대를 수채화 일러스트로 만들어 줘.",
  "marketplace.plugin.openart.prompt.video": "이 제품 사진이 천천히 회전하는 짧은 영상을 만들어 줘.",
  "marketplace.plugin.openart.prompt.variations": "내 마지막 이미지로 스타일이 다른 변형 세 개를 만들어 줘.",
  "marketplace.plugin.opusclip.tagline": "긴 영상에서 짧은 클립 만들기",
  "marketplace.plugin.opusclip.description":
    "OpusClip을 사용하면 에이전트가 긴 영상을 짧은 클립으로 만들고 사용자 계정의 클립과 프로젝트를 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 OpusClip 계정으로 로그인해요.",
  "marketplace.plugin.opusclip.app": "클립 생성과 프로젝트 접근을 브라우저 로그인 방식의 OpusClip MCP 서버로 제공해요.",
  "marketplace.plugin.opusclip.prompt.clip": "이 팟캐스트 에피소드 링크로 짧은 클립을 만들어 줘.",
  "marketplace.plugin.opusclip.prompt.projects": "내 최근 프로젝트와 상태를 나열해 줘.",
  "marketplace.plugin.opusclip.prompt.bestClips": "내 마지막 프로젝트에서 바이럴 점수가 가장 높은 클립은 뭐야?",
  "marketplace.plugin.otter.tagline": "미팅 녹취록과 노트",
  "marketplace.plugin.otter.description":
    "Otter.ai를 사용하면 에이전트가 사용자의 Otter 계정에서 미팅 녹취록과 요약을 검색하고 읽을 수 있어요. 접근은 읽기 전용이에요.",
  "marketplace.plugin.otter.app": "미팅 검색과 녹취록 읽기를 브라우저 로그인 방식의 Otter.ai MCP 서버로 제공해요.",
  "marketplace.plugin.otter.prompt.lastMeeting": "마지막 미팅을 요약하고 액션 아이템을 나열해 줘.",
  "marketplace.plugin.otter.prompt.search": "이번 달에 가격을 논의한 미팅을 찾아 줘.",
  "marketplace.plugin.otter.prompt.followUp": "어제 고객 통화로 후속 이메일 초안을 써 줘.",
  "marketplace.plugin.pandadoc.tagline": "문서, 제안서, 전자 서명",
  "marketplace.plugin.pandadoc.description":
    "PandaDoc를 사용하면 에이전트가 문서와 템플릿을 나열하고, 문서 상태를 확인하고, 템플릿으로 문서를 만들 수 있어요. 사용자는 각자 브라우저에서 자신의 PandaDoc 계정으로 로그인해요.",
  "marketplace.plugin.pandadoc.app":
    "문서와 템플릿 접근, 문서 생성을 브라우저 로그인 방식의 PandaDoc MCP 서버로 제공해요.",
  "marketplace.plugin.pandadoc.prompt.status": "내 문서 중 서명을 기다리는 건 뭐야?",
  "marketplace.plugin.pandadoc.prompt.templates": "내 제안서 템플릿을 나열해 줘.",
  "marketplace.plugin.pandadoc.prompt.draft": "내 표준 템플릿으로 Acme Corp용 제안서 초안을 만들어 줘.",
  "marketplace.plugin.parallel.tagline": "웹 검색과 추출",
  "marketplace.plugin.parallel.description":
    "Parallel을 사용하면 에이전트가 웹을 검색하고, 페이지에서 내용을 추출하고, 최신 웹 근거로 질문에 답할 수 있어요. 검색과 페이지 추출에는 계정도 키도 필요 없어요.",
  "marketplace.plugin.parallel.app": "웹 검색, 페이지 추출, 웹 기반 답변을 로그인 없이 Parallel MCP 서버로 제공해요.",
  "marketplace.plugin.parallel.prompt.search": "PostgreSQL의 최신 릴리스 노트를 찾아서 새 기능을 요약해 줘.",
  "marketplace.plugin.parallel.prompt.extract": "이 페이지에서 요금표를 추출해 줘.",
  "marketplace.plugin.parallel.prompt.question":
    "지금까지 eIDAS 2.0 디지털 지갑을 도입한 유럽 국가는 어디야? 출처를 밝혀 줘.",
  "marketplace.plugin.pennylane.tagline": "회계와 청구서",
  "marketplace.plugin.pennylane.description":
    "Pennylane을 사용하면 에이전트가 청구서, 거래, 원장 항목 같은 회계 데이터를 읽을 수 있어요. 접근은 읽기 전용이에요.",
  "marketplace.plugin.pennylane.app": "청구서, 거래, 원장 읽기를 브라우저 로그인 방식의 Pennylane MCP 서버로 제공해요.",
  "marketplace.plugin.pennylane.prompt.unpaid": "기한이 지난 고객 청구서를 나열해 줘.",
  "marketplace.plugin.pennylane.prompt.expenses": "지난 분기 공급업체 비용을 카테고리별로 요약해 줘.",
  "marketplace.plugin.pennylane.prompt.revenue": "이번 달 매출은 작년 같은 달과 비교하면 어때?",
  "marketplace.plugin.picsart.tagline": "AI 이미지, 동영상, 오디오 도구",
  "marketplace.plugin.picsart.description":
    "Picsart를 사용하면 에이전트가 배경 제거, 업스케일 같은 AI 도구로 이미지, 동영상, 오디오를 생성하고 편집할 수 있어요. 일부 도구는 Picsart 크레딧을 사용해요.",
  "marketplace.plugin.picsart.app":
    "이미지, 동영상, 오디오 생성과 편집을 브라우저 로그인 방식의 Picsart MCP 서버로 제공해요.",
  "marketplace.plugin.picsart.prompt.removeBg": "이 제품 사진의 배경을 지워 줘.",
  "marketplace.plugin.picsart.prompt.upscale": "이 이미지를 두 배 크기로 업스케일해 줘.",
  "marketplace.plugin.picsart.prompt.generate": "커피숍 오픈을 알리는 배너 이미지를 만들어 줘.",
  "marketplace.plugin.pipedrive.tagline": "영업 CRM 딜과 연락처",
  "marketplace.plugin.pipedrive.description":
    "Pipedrive를 사용하면 에이전트가 딜, 연락처, 활동을 검색하고 읽고, 사용자의 CRM에서 레코드를 만들고 업데이트할 수 있어요. 사용자는 각자 브라우저에서 자신의 Pipedrive 계정으로 로그인해요.",
  "marketplace.plugin.pipedrive.app": "딜, 연락처, 활동 관리를 브라우저 로그인 방식의 Pipedrive MCP 서버로 제공해요.",
  "marketplace.plugin.pipedrive.prompt.pipeline": "진행 중인 딜을 단계와 금액별로 요약해 줘.",
  "marketplace.plugin.pipedrive.prompt.stale": "최근 2주 동안 활동이 없었던 딜은 뭐야?",
  "marketplace.plugin.pipedrive.prompt.activity": "다음 주 월요일에 Acme 딜의 후속 전화 활동을 추가해 줘.",
  "marketplace.plugin.planetscale.tagline": "데이터베이스, 브랜치, 쿼리 인사이트",
  "marketplace.plugin.planetscale.description":
    "PlanetScale을 사용하면 에이전트가 데이터베이스와 브랜치를 나열하고, 스키마와 쿼리 인사이트를 읽고, 조직 관리자가 허용하는 범위에서 쿼리를 실행할 수 있어요. 사용자는 각자 브라우저에서 자신의 PlanetScale 계정으로 로그인해요.",
  "marketplace.plugin.planetscale.app":
    "데이터베이스, 브랜치, 스키마, 쿼리 인사이트 접근을 브라우저 로그인 방식의 PlanetScale MCP 서버로 제공해요.",
  "marketplace.plugin.planetscale.prompt.databases": "내 데이터베이스와 브랜치를 나열해 줘.",
  "marketplace.plugin.planetscale.prompt.slowQueries": "이번 주 main 브랜치에서 가장 느렸던 쿼리는 뭐야?",
  "marketplace.plugin.planetscale.prompt.schema": "main 브랜치의 users 테이블 스키마를 보여 줘.",
  "marketplace.plugin.planningcenter.tagline": "교회 구성원, 예배, 그룹",
  "marketplace.plugin.planningcenter.description":
    "Planning Center를 사용하면 에이전트가 사용자의 조직에서 구성원, 예배 계획, 그룹, 등록, 체크인, 캘린더, 헌금 데이터를 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Planning Center 계정으로 로그인해요.",
  "marketplace.plugin.planningcenter.app":
    "구성원, 예배, 그룹, 헌금 데이터를 브라우저 로그인 방식의 Planning Center MCP 서버로 제공해요.",
  "marketplace.plugin.planningcenter.prompt.sunday":
    "이번 주일에 봉사하기로 한 사람은 누구고, 아직 확정하지 않은 사람은 누구야?",
  "marketplace.plugin.planningcenter.prompt.checkins": "최근 두 달 동안 체크인 출석이 어떻게 달라졌어?",
  "marketplace.plugin.planningcenter.prompt.groups": "평일 저녁에 모이는 그룹을 나열해 줘.",
  "marketplace.plugin.plaud.tagline": "녹음, 녹취록, 요약",
  "marketplace.plugin.plaud.description":
    "Plaud를 사용하면 에이전트가 사용자의 Plaud 계정에서 녹음을 검색하고 녹취록과 AI 요약을 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Plaud 계정으로 로그인해요.",
  "marketplace.plugin.plaud.app": "녹음 검색, 녹취록, 요약을 브라우저 로그인 방식의 Plaud MCP 서버로 제공해요.",
  "marketplace.plugin.plaud.prompt.latest": "가장 최근 녹음을 요약해 줘.",
  "marketplace.plugin.plaud.prompt.search": "이번 주 녹음 중 예산을 언급한 것을 찾아 줘.",
  "marketplace.plugin.plaud.prompt.notes": "어제 녹음으로 결정 사항과 액션 아이템이 있는 회의록 초안을 써 줘.",
  "marketplace.plugin.postman.tagline": "API 컬렉션과 워크스페이스",
  "marketplace.plugin.postman.description":
    "Postman을 사용하면 에이전트가 사용자의 Postman 계정에서 워크스페이스, 컬렉션, 환경, API 명세를 읽고 업데이트할 수 있어요. 사용자는 각자 브라우저에서 자신의 Postman 계정으로 로그인해요.",
  "marketplace.plugin.postman.app":
    "워크스페이스, 컬렉션, 환경, 명세 접근을 브라우저 로그인 방식의 Postman MCP 서버로 제공해요.",
  "marketplace.plugin.postman.prompt.collections": "내 팀 워크스페이스의 컬렉션을 나열해 줘.",
  "marketplace.plugin.postman.prompt.document": "내 Payments API 컬렉션의 요청에 대한 문서를 써 줘.",
  "marketplace.plugin.profound.tagline": "AI 검색 노출 분석",
  "marketplace.plugin.profound.description":
    "Profound를 사용하면 에이전트가 노출, 인용, 프롬프트 데이터를 포함해 브랜드가 AI 답변 엔진에 어떻게 나타나는지 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Profound 계정으로 로그인해요.",
  "marketplace.plugin.profound.app":
    "노출, 인용, 프롬프트 리포트를 브라우저 로그인 방식의 Profound MCP 서버로 제공해요.",
  "marketplace.plugin.profound.prompt.visibility": "이번 달 AI 답변에서 우리 브랜드 노출이 어떻게 달라졌어?",
  "marketplace.plugin.profound.prompt.citations": "우리 카테고리에 대한 답변에서 가장 자주 인용되는 도메인은 뭐야?",
  "marketplace.plugin.profound.prompt.competitors": "우리 노출을 상위 경쟁사 세 곳과 비교해 줘.",
  "marketplace.plugin.public.tagline": "증권 계좌와 거래",
  "marketplace.plugin.public.description":
    "Public을 사용하면 에이전트가 Public 고객의 계좌, 포트폴리오, 주문 내역, 시장 시세를 읽고 주문을 미리 보고 낼 수 있어요. 사용자는 각자 브라우저에서 자신의 Public 계정으로 로그인하며, 이를 통해 낸 주문은 실제 돈이 오가는 실제 주문이에요.",
  "marketplace.plugin.public.app":
    "계좌, 포트폴리오, 시장 데이터, 주문을 브라우저 로그인 방식의 Public MCP 서버로 제공해요.",
  "marketplace.plugin.public.prompt.portfolio": "내 Public 포트폴리오와 오늘의 변동을 요약해 줘.",
  "marketplace.plugin.public.prompt.quotes": "AAPL과 MSFT의 최신 시세는 얼마야?",
  "marketplace.plugin.public.prompt.orders": "이번 주에 체결된 내 주문은 뭐야?",
  "marketplace.plugin.pylon.tagline": "고객 지원 이슈",
  "marketplace.plugin.pylon.description":
    "Pylon을 사용하면 에이전트가 로그인한 사용자의 Pylon 워크스페이스에서 지원 이슈, 계정, 연락처를 조회하고 업데이트할 수 있어요. 먼저 Pylon 관리자가 워크스페이스의 MCP 접근을 켜야 해요.",
  "marketplace.plugin.pylon.app": "지원 이슈, 계정, 연락처를 브라우저 로그인 방식의 Pylon MCP 서버로 제공해요.",
  "marketplace.plugin.pylon.prompt.waiting": "우리 답장을 기다리는 우선순위 높은 이슈는 뭐야?",
  "marketplace.plugin.pylon.prompt.accountIssues": "Acme 계정의 열려 있는 이슈를 요약해 줘.",
  "marketplace.plugin.pylon.prompt.draftReply": "로그인 오류에 대한 최신 이슈에 답장 초안을 써 줘.",
  "marketplace.plugin.qonto.tagline": "비즈니스 뱅킹과 카드",
  "marketplace.plugin.qonto.description":
    "Qonto를 사용하면 에이전트가 로그인한 사용자의 권한 안에서 비즈니스 계좌, 잔액, 카드, 거래를 읽고 Qonto 데이터로 작업할 수 있어요. 사용자는 각자 브라우저에서 자신의 Qonto 계정으로 로그인해요.",
  "marketplace.plugin.qonto.app": "계좌, 카드, 거래를 브라우저 로그인 방식의 Qonto MCP 서버로 제공해요.",
  "marketplace.plugin.qonto.prompt.balances": "내 Qonto 계좌마다 잔액이 얼마야?",
  "marketplace.plugin.qonto.prompt.missingReceipts": "지난달 카드 거래 중 영수증이 없는 건 나열해 줘.",
  "marketplace.plugin.qonto.prompt.spendCategories": "이번 분기 지출을 카테고리별로 요약해 줘.",
  "marketplace.plugin.quo.tagline": "비즈니스 전화와 문자",
  "marketplace.plugin.quo.description":
    "Quo(예전 이름 OpenPhone)를 사용하면 에이전트가 로그인한 사용자의 Quo 워크스페이스에서 통화, 문자, 통화 녹취록, 연락처를 읽고 메시지를 보낼 수 있어요. 사용자는 각자 브라우저에서 자신의 Quo 계정으로 로그인해요.",
  "marketplace.plugin.quo.app": "통화, 메시지, 녹취록, 연락처를 브라우저 로그인 방식의 Quo MCP 서버로 제공해요.",
  "marketplace.plugin.quo.prompt.missedCalls": "어제 못 받은 전화를 요약해 줘.",
  "marketplace.plugin.quo.prompt.lastCall": "Jordan과 한 마지막 통화에서 고객이 뭐라고 했어?",
  "marketplace.plugin.quo.prompt.draftText": "가장 최근에 읽지 않은 메시지에 문자 답장 초안을 써 줘.",
  "marketplace.plugin.raindrop.tagline": "북마크와 하이라이트",
  "marketplace.plugin.raindrop.description":
    "Raindrop.io를 사용하면 에이전트가 로그인한 사용자의 북마크, 컬렉션, 태그, 하이라이트를 검색하고, 저장하고, 정리할 수 있어요. MCP 서버는 베타이고 Raindrop.io Pro 요금제가 필요해요.",
  "marketplace.plugin.raindrop.app":
    "북마크, 컬렉션, 태그, 하이라이트를 브라우저 로그인 방식의 Raindrop.io MCP 서버로 제공해요.",
  "marketplace.plugin.raindrop.prompt.findSaved": "TypeScript 성능에 대해 내가 저장한 글을 찾아 줘.",
  "marketplace.plugin.raindrop.prompt.untagged": "Unsorted 컬렉션에서 태그가 없는 북마크는 뭐야?",
  "marketplace.plugin.raindrop.prompt.highlights": "이번 달에 저장한 하이라이트를 요약해 줘.",
  "marketplace.plugin.ramp.tagline": "지출, 카드, 청구서",
  "marketplace.plugin.ramp.description":
    "Ramp를 사용하면 에이전트가 로그인한 사용자의 권한 안에서 그 사용자로서 거래, 카드, 청구서 같은 지출 데이터를 다룰 수 있어요. 로그인할 때 사용자가 전체 접근과 읽기 전용 접근 중에서 선택해요.",
  "marketplace.plugin.ramp.app": "거래, 카드, 청구서를 브라우저 로그인 방식의 Ramp MCP 서버로 제공해요.",
  "marketplace.plugin.ramp.prompt.missingReceipts": "이번 달 내 카드 거래 중 영수증이 빠진 건 뭐야?",
  "marketplace.plugin.ramp.prompt.departmentSpend": "지난 분기 법인 카드 지출을 부서별로 요약해 줘.",
  "marketplace.plugin.ramp.prompt.bills": "앞으로 2주 안에 기한이 되는 청구서는 뭐야?",
  "marketplace.plugin.readai.tagline": "미팅 리포트와 녹취록",
  "marketplace.plugin.readai.description":
    "Read AI를 사용하면 에이전트가 로그인한 사용자의 미팅 리포트, 요약, 녹취록, 액션 아이템을 검색하고 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Read AI 계정으로 로그인해요.",
  "marketplace.plugin.readai.app":
    "미팅 리포트, 녹취록, 액션 아이템을 브라우저 로그인 방식의 Read AI MCP 서버로 제공해요.",
  "marketplace.plugin.readai.prompt.yesterday": "어제 내 미팅을 요약해 줘.",
  "marketplace.plugin.readai.prompt.actionItems": "이번 주에 나한테 할당된 액션 아이템은 뭐야?",
  "marketplace.plugin.readai.prompt.decision": "지난 제품 싱크에서 출시 날짜를 어떻게 정했어?",
  "marketplace.plugin.readwise.tagline": "하이라이트와 저장한 읽을거리",
  "marketplace.plugin.readwise.description":
    "Readwise를 사용하면 에이전트가 로그인한 사용자의 하이라이트를 검색하고 Readwise Reader에 저장된 문서를 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Readwise 계정으로 로그인해요.",
  "marketplace.plugin.readwise.app": "하이라이트와 Reader 문서를 브라우저 로그인 방식의 Readwise MCP 서버로 제공해요.",
  "marketplace.plugin.readwise.prompt.topicHighlights": "습관 형성에 대한 내 하이라이트를 찾아 줘.",
  "marketplace.plugin.readwise.prompt.unread": "이번 주에 Reader에 저장했는데 아직 읽지 않은 건 뭐야?",
  "marketplace.plugin.readwise.prompt.bookSummary": "마지막으로 다 읽은 책의 하이라이트를 요약해 줘.",
  "marketplace.plugin.refero.tagline": "UI 디자인 레퍼런스",
  "marketplace.plugin.refero.description":
    "Refero를 사용하면 에이전트가 디자인 레퍼런스용으로 실제 앱과 웹사이트의 화면, 플로우, 스타일 라이브러리를 검색할 수 있어요. Refero Pro 구독이 필요해요.",
  "marketplace.plugin.refero.app": "디자인 레퍼런스 검색을 브라우저 로그인 방식의 Refero MCP 서버로 제공해요.",
  "marketplace.plugin.refero.prompt.onboarding": "핀테크 앱의 온보딩 화면을 찾아 줘.",
  "marketplace.plugin.refero.prompt.pricing": "월간과 연간 전환 토글이 있는 요금제 페이지를 보여 줘.",
  "marketplace.plugin.refero.prompt.emptyStates": "할 일 관리 앱의 빈 상태 디자인을 찾아 줘.",
  "marketplace.plugin.restream.tagline": "라이브 스트림과 녹화",
  "marketplace.plugin.restream.description":
    "Restream을 사용하면 에이전트가 로그인한 사용자의 계정에서 스트리밍 이벤트, 송출 대상, 녹화, 클립, 스트림 분석을 읽고 관리할 수 있어요. 사용자는 각자 브라우저에서 자신의 Restream 계정으로 로그인해요.",
  "marketplace.plugin.restream.app":
    "이벤트, 송출 대상, 녹화, 분석을 브라우저 로그인 방식의 Restream MCP 서버로 제공해요.",
  "marketplace.plugin.restream.prompt.upcoming": "예약된 내 다음 스트림을 나열해 줘.",
  "marketplace.plugin.restream.prompt.viewers": "내 마지막 스트림에서 시청자가 가장 많았던 송출 대상은 어디야?",
  "marketplace.plugin.restream.prompt.recordings": "지난주 내 스트림의 녹화를 찾아 줘.",
  "marketplace.plugin.riverside.tagline": "녹화, 클립, 녹취록",
  "marketplace.plugin.riverside.description":
    "Riverside를 사용하면 에이전트가 로그인한 사용자의 스튜디오에서 녹화 녹취록을 검색하고, 클립을 만들고, 녹화를 편집할 수 있어요. Riverside Grow 이상의 요금제가 필요해요.",
  "marketplace.plugin.riverside.app": "녹화, 클립, 녹취록을 브라우저 로그인 방식의 Riverside MCP 서버로 제공해요.",
  "marketplace.plugin.riverside.prompt.findTopic": "지난주 에피소드에서 게스트가 가격 이야기를 한 부분을 찾아 줘.",
  "marketplace.plugin.riverside.prompt.clipIdeas": "내 최신 녹화에서 짧은 클립 세 개를 제안해 줘.",
  "marketplace.plugin.riverside.prompt.transcriptSummary": "내 가장 최근 녹화의 녹취록을 요약해 줘.",
  "marketplace.plugin.roam.tagline": "그래프 노트와 페이지",
  "marketplace.plugin.roam.description":
    "Roam Research를 사용하면 에이전트가 로그인한 사용자의 Roam 그래프에서 블록과 페이지를 검색하고, 읽고, 추가할 수 있어요. 사용자는 각자 브라우저에서 자신의 Roam 계정으로 로그인해요.",
  "marketplace.plugin.roam.app":
    "그래프 검색, 페이지, 블록을 브라우저 로그인 방식의 Roam Research MCP 서버로 제공해요.",
  "marketplace.plugin.roam.prompt.dailyNotes": "이번 주 일일 노트에 내가 뭘 썼어?",
  "marketplace.plugin.roam.prompt.backlinks": "[[Project Atlas]]로 연결되는 블록을 모두 찾아 줘.",
  "marketplace.plugin.roam.prompt.addNotes": "내 일일 페이지에 오늘 회의록 블록을 추가해 줘.",
  "marketplace.plugin.runpod.tagline": "GPU 포드와 서버리스",
  "marketplace.plugin.runpod.description":
    "Runpod를 사용하면 에이전트가 로그인한 사용자의 계정에서 포드, 서버리스 엔드포인트, 템플릿, 네트워크 볼륨을 나열하고 관리할 수 있어요. 에이전트가 만드는 포드와 엔드포인트는 계정 크레딧을 사용해요.",
  "marketplace.plugin.runpod.app":
    "포드, 서버리스 엔드포인트, 템플릿, 볼륨을 브라우저 로그인 방식의 Runpod MCP 서버로 제공해요.",
  "marketplace.plugin.runpod.prompt.runningPods": "실행 중인 내 포드와 GPU 유형을 나열해 줘.",
  "marketplace.plugin.runpod.prompt.volumes": "내가 가진 네트워크 볼륨이 뭐고, 어느 데이터 센터에 있어?",
  "marketplace.plugin.runpod.prompt.templates": "내가 만든 템플릿을 보여 줘.",
  "marketplace.plugin.runway.tagline": "AI 이미지 및 동영상 생성",
  "marketplace.plugin.runway.description":
    "Runway를 사용하면 에이전트가 로그인한 사용자의 계정에서 Runway 모델로 이미지와 동영상을 생성할 수 있어요. 생성할 때마다 계정 크레딧을 사용해요.",
  "marketplace.plugin.runway.app": "이미지와 동영상 생성을 브라우저 로그인 방식의 Runway MCP 서버로 제공해요.",
  "marketplace.plugin.runway.prompt.productImage": "나무 테이블 위의 도자기 머그잔을 정사각형 제품 이미지로 만들어 줘.",
  "marketplace.plugin.runway.prompt.shortVideo": "빗속의 종이배를 5초 영상으로 만들어 줘.",
  "marketplace.plugin.runway.prompt.imageToVideo": "이 이미지를 카메라가 천천히 움직이는 짧은 영상으로 만들어 줘.",
  "marketplace.plugin.ryze.tagline": "광고 캠페인 분석",
  "marketplace.plugin.ryze.description":
    "Ryze AI를 사용하면 에이전트가 로그인한 사용자가 Ryze AI에 연결한 광고 계정의 Google Ads와 Meta Ads 캠페인 성과를 읽고 분석할 수 있어요.",
  "marketplace.plugin.ryze.app": "Google Ads와 Meta Ads 분석을 브라우저 로그인 방식의 Ryze AI MCP 서버로 제공해요.",
  "marketplace.plugin.ryze.prompt.costPerConversion": "지난주에 전환당 비용이 가장 높았던 Google Ads 캠페인은 뭐야?",
  "marketplace.plugin.ryze.prompt.metaRoas": "최근 30일의 Meta Ads 지출과 ROAS를 비교해 줘.",
  "marketplace.plugin.ryze.prompt.lowPerformers": "성과가 나빠서 검토해야 하는 광고 세트는 뭐야?",
  "marketplace.plugin.salesloft.tagline": "영업 파이프라인과 케이던스",
  "marketplace.plugin.salesloft.description":
    "Salesloft를 사용하면 에이전트가 로그인한 사용자의 Salesloft 워크스페이스에서 사람, 계정, 케이던스, 통화, 딜을 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Salesloft 계정으로 로그인해요.",
  "marketplace.plugin.salesloft.app":
    "사람, 계정, 케이던스, 통화, 딜을 브라우저 로그인 방식의 Salesloft MCP 서버로 제공해요.",
  "marketplace.plugin.salesloft.prompt.staleDeals": "2주 동안 활동이 없었던 내 딜은 뭐야?",
  "marketplace.plugin.salesloft.prompt.callSummary": "Acme 계정과 한 마지막 통화를 요약해 줘.",
  "marketplace.plugin.salesloft.prompt.replies": "내 케이던스에서 이번 주에 답장한 사람은 누구야?",
  "marketplace.plugin.sanity.tagline": "콘텐츠 쿼리와 문서",
  "marketplace.plugin.sanity.description":
    "Sanity를 사용하면 에이전트가 로그인한 사용자의 프로젝트에서 GROQ 쿼리를 실행하고, 문서를 읽고 편집하고, Sanity 문서를 검색할 수 있어요. 사용자는 각자 브라우저에서 자신의 Sanity 계정으로 로그인해요.",
  "marketplace.plugin.sanity.app": "GROQ 쿼리, 문서, 문서 검색을 브라우저 로그인 방식의 Sanity MCP 서버로 제공해요.",
  "marketplace.plugin.sanity.prompt.recentPosts": "내 production 데이터셋에서 이번 달에 게시된 블로그 글을 나열해 줘.",
  "marketplace.plugin.sanity.prompt.groq": "이미지가 없는 모든 제품을 찾는 GROQ 쿼리를 써 줘.",
  "marketplace.plugin.sanity.prompt.draftDoc": '"Spring release notes"라는 제목의 새 글 문서 초안을 써 줘.',
  "marketplace.plugin.scrapecreators.tagline": "공개 소셜 미디어 데이터",
  "marketplace.plugin.scrapecreators.description":
    "Scrape Creators를 사용하면 에이전트가 TikTok, Instagram, YouTube 같은 소셜 플랫폼의 공개 프로필, 게시물, 댓글을 읽을 수 있어요. 로그인할 때 사용자가 브라우저에서 Scrape Creators API 키를 입력하며, 요청마다 계정 크레딧을 사용해요.",
  "marketplace.plugin.scrapecreators.app":
    "공개 소셜 미디어 프로필과 게시물을 브라우저 로그인 방식의 Scrape Creators MCP 서버로 제공해요.",
  "marketplace.plugin.scrapecreators.prompt.latestPosts": "Instagram 계정 @nasa의 최신 게시물 10개를 가져와 줘.",
  "marketplace.plugin.scrapecreators.prompt.followers": "@nike와 @adidas의 TikTok 팔로워 수를 비교해 줘.",
  "marketplace.plugin.scrapecreators.prompt.channelVideos": "MKBHD YouTube 채널의 최신 영상을 요약해 줘.",
  "marketplace.plugin.searchatlas.tagline": "SEO, 콘텐츠, 광고 데이터",
  "marketplace.plugin.searchatlas.description":
    "Search Atlas를 사용하면 에이전트가 로그인한 사용자의 Search Atlas 계정에서 SEO, 사이트 감사, 콘텐츠, PPC 데이터를 읽을 수 있어요.",
  "marketplace.plugin.searchatlas.app":
    "SEO, 사이트 감사, 콘텐츠, PPC 데이터를 브라우저 로그인 방식의 Search Atlas MCP 서버로 제공해요.",
  "marketplace.plugin.searchatlas.prompt.lostRank": "이번 주에 내 사이트의 순위가 떨어진 키워드는 뭐야?",
  "marketplace.plugin.searchatlas.prompt.audit": "내 최근 사이트 감사의 주요 문제를 요약해 줘.",
  "marketplace.plugin.searchatlas.prompt.outline": "로컬 SEO에 대한 블로그 글 개요 초안을 써 줘.",
  "marketplace.plugin.semrush.tagline": "SEO 및 트래픽 데이터",
  "marketplace.plugin.semrush.description":
    "Semrush를 사용하면 에이전트가 로그인한 사용자의 Semrush 계정으로 키워드, 도메인, 백링크, 트래픽 데이터를 읽을 수 있어요. 요청은 그 계정의 API 단위를 사용해요.",
  "marketplace.plugin.semrush.app":
    "키워드, 도메인, 백링크, 트래픽 데이터를 브라우저 로그인 방식의 Semrush MCP 서버로 제공해요.",
  "marketplace.plugin.semrush.prompt.competitors": "오가닉 검색에서 notion.so와 경쟁하는 도메인은 뭐야?",
  "marketplace.plugin.semrush.prompt.longTail": "러닝화에 대한 롱테일 키워드 중 난이도가 낮은 걸 찾아 줘.",
  "marketplace.plugin.semrush.prompt.backlinks": "asana.com과 monday.com의 백링크 프로필을 비교해 줘.",
  "marketplace.plugin.seranking.tagline": "SEO 데이터와 사이트 감사",
  "marketplace.plugin.seranking.description":
    "SE Ranking을 사용하면 에이전트가 로그인한 사용자의 SE Ranking 계정으로 키워드, 백링크, 경쟁사, 사이트 감사 데이터를 읽을 수 있어요.",
  "marketplace.plugin.seranking.app":
    "키워드, 백링크, 경쟁사, 감사 데이터를 브라우저 로그인 방식의 SE Ranking MCP 서버로 제공해요.",
  "marketplace.plugin.seranking.prompt.rankings": "이번 주에 내가 추적하는 키워드가 어떻게 움직였어?",
  "marketplace.plugin.seranking.prompt.competitorKeywords":
    "나는 순위에 없는데 가장 큰 경쟁사가 순위에 오른 키워드는 뭐야?",
  "marketplace.plugin.seranking.prompt.auditErrors": "내 최근 사이트 감사에서 가장 심각한 오류를 나열해 줘.",
  "marketplace.plugin.servicem8.tagline": "현장 서비스 작업",
  "marketplace.plugin.servicem8.description":
    "ServiceM8을 사용하면 에이전트가 로그인한 사용자의 ServiceM8 계정에서 작업, 고객, 견적, 일정을 조회하고 업데이트할 수 있어요.",
  "marketplace.plugin.servicem8.app": "작업, 고객, 견적, 일정을 브라우저 로그인 방식의 ServiceM8 MCP 서버로 제공해요.",
  "marketplace.plugin.servicem8.prompt.tomorrow": "내일 예정된 작업은 뭐야?",
  "marketplace.plugin.servicem8.prompt.openQuotes": "이번 달에 보낸 견적 중 아직 수락되지 않은 건 나열해 줘.",
  "marketplace.plugin.servicem8.prompt.jobNote": "12 King Street의 배관 수리에 대한 작업 메모 초안을 써 줘.",
  "marketplace.plugin.smartlead.tagline": "콜드 이메일 캠페인",
  "marketplace.plugin.smartlead.description":
    "Smartlead를 사용하면 에이전트가 로그인한 사용자의 Smartlead 계정에서 이메일 캠페인, 리드, 발송 계정을 읽고 관리하고, 캠페인 통계와 전달률을 확인할 수 있어요.",
  "marketplace.plugin.smartlead.app": "캠페인, 리드, 전달률을 브라우저 로그인 방식의 Smartlead MCP 서버로 제공해요.",
  "marketplace.plugin.smartlead.prompt.replyRates": "지난주에 응답률이 가장 높았던 캠페인은 뭐야?",
  "marketplace.plugin.smartlead.prompt.warmup": "내 이메일 계정 중 워밍업에 문제가 있는 건 뭐야?",
  "marketplace.plugin.smartlead.prompt.draftSequence": "새 캠페인용 3단계 후속 시퀀스 초안을 써 줘. 시작은 하지 마.",
  "marketplace.plugin.snaptrade.tagline": "증권 포트폴리오 데이터",
  "marketplace.plugin.snaptrade.description":
    "SnapTrade를 사용하면 에이전트가 로그인한 사용자가 SnapTrade에 연결한 증권 계좌의 잔액, 포지션, 주문, 계좌 활동을 읽을 수 있어요. 이 서버는 읽기 전용이라 거래를 낼 수 없어요.",
  "marketplace.plugin.snaptrade.app":
    "잔액, 포지션, 주문, 활동을 브라우저 로그인 방식의 SnapTrade MCP 서버로 제공해요.",
  "marketplace.plugin.snaptrade.prompt.positions": "연결된 모든 증권 계좌의 포지션을 요약해 줘.",
  "marketplace.plugin.snaptrade.prompt.balances": "내 증권 계좌마다 현금이 얼마나 있어?",
  "marketplace.plugin.snaptrade.prompt.activity": "지난달에 받은 배당금은 뭐야?",
  "marketplace.plugin.sonarqube.tagline": "코드 품질과 보안 이슈",
  "marketplace.plugin.sonarqube.description":
    "SonarQube Cloud를 사용하면 에이전트가 로그인한 사용자의 조직에 있는 프로젝트의 이슈, 보안 핫스팟, 품질 게이트 상태, 지표를 읽을 수 있어요. 이 주소는 SonarQube Cloud의 EU 리전용이에요.",
  "marketplace.plugin.sonarqube.app":
    "이슈, 보안 핫스팟, 품질 게이트를 브라우저 로그인 방식의 SonarQube Cloud MCP 서버로 제공해요.",
  "marketplace.plugin.sonarqube.prompt.qualityGate": "내 프로젝트의 main 브랜치에서 품질 게이트를 통과했어?",
  "marketplace.plugin.sonarqube.prompt.criticalIssues": "내 프로젝트에서 아직 열려 있는 치명적인 이슈를 나열해 줘.",
  "marketplace.plugin.sonarqube.prompt.hotspot": "내 프로젝트의 최신 보안 핫스팟을 설명하고 해결 방법을 제안해 줘.",
  "marketplace.plugin.spacefast.tagline": "페이지를 Space로 게시",
  "marketplace.plugin.spacefast.description":
    "Spacefast를 사용하면 에이전트가 웹사이트, 리포트, 대시보드를 Space로 게시하고, 로그인한 사용자의 Space를 나열하고 업데이트할 수 있어요.",
  "marketplace.plugin.spacefast.app": "Space 게시와 업데이트를 브라우저 로그인 방식의 Spacefast MCP 서버로 제공해요.",
  "marketplace.plugin.spacefast.prompt.publishReport": "이 리포트를 Space로 게시해 줘.",
  "marketplace.plugin.spacefast.prompt.listSpaces": "내 Space와 각각 마지막으로 업데이트된 시점을 나열해 줘.",
  "marketplace.plugin.spacefast.prompt.bakerySite": "우리 빵집의 한 페이지짜리 웹사이트를 만들어서 Space로 게시해 줘.",
  "marketplace.plugin.speko.tagline": "음성 AI 에이전트",
  "marketplace.plugin.speko.description":
    "Speko를 사용하면 에이전트가 로그인한 사용자의 Speko 계정에서 음성 AI 에이전트를 만들고 관리하고, 통화, 세션, 지식 베이스, 평가를 읽을 수 있어요.",
  "marketplace.plugin.speko.app":
    "음성 에이전트, 통화, 지식 베이스를 브라우저 로그인 방식의 Speko MCP 서버로 제공해요.",
  "marketplace.plugin.speko.prompt.listAgents": "내 음성 에이전트와 전화번호를 나열해 줘.",
  "marketplace.plugin.speko.prompt.todayCalls": "오늘 지원 에이전트가 처리한 통화를 요약해 줘.",
  "marketplace.plugin.speko.prompt.draftPrompt": "치과 예약을 잡는 음성 에이전트용 시스템 프롬프트 초안을 써 줘.",
  "marketplace.plugin.square.tagline": "결제, 주문, 카탈로그",
  "marketplace.plugin.square.description":
    "Square를 사용하면 에이전트가 로그인한 판매자의 Square 계정에서 결제, 주문, 카탈로그 상품, 고객, 재고를 읽고 관리할 수 있어요.",
  "marketplace.plugin.square.app": "결제, 주문, 카탈로그, 고객을 브라우저 로그인 방식의 Square MCP 서버로 제공해요.",
  "marketplace.plugin.square.prompt.sales": "어제 내 총 매출은 얼마였어?",
  "marketplace.plugin.square.prompt.lowStock": "재고가 부족한 카탈로그 상품은 뭐야?",
  "marketplace.plugin.square.prompt.regulars": "이번 달에 다섯 번 넘게 방문한 고객은 누구야?",
  "marketplace.plugin.statsig.tagline": "기능 게이트와 실험",
  "marketplace.plugin.statsig.description":
    "Statsig를 사용하면 에이전트가 Statsig 프로젝트의 기능 게이트, 동적 설정, 실험, 지표를 조회하고, 프로젝트의 검토 규칙이 그대로 적용되는 변경 초안을 쓸 수 있어요. 사용자는 각자 브라우저에서 자신의 Statsig 계정으로 로그인해요.",
  "marketplace.plugin.statsig.app":
    "기능 게이트, 실험, 지표 조회와 편집을 브라우저 로그인 방식의 Statsig MCP 서버로 제공해요.",
  "marketplace.plugin.statsig.prompt.staleGates": "한 달 넘게 전체 적용돼서 정리해도 되는 기능 게이트는 뭐야?",
  "marketplace.plugin.statsig.prompt.experimentResults": "지금까지의 결제 실험 결과를 요약해 줘.",
  "marketplace.plugin.statsig.prompt.gateDraft":
    "내부 사용자만 대상으로 하는 베타 검색 페이지용 새 기능 게이트 초안을 써 줘.",
  "marketplace.plugin.sunsama.tagline": "일일 계획과 할 일",
  "marketplace.plugin.sunsama.description":
    "Sunsama를 사용하면 에이전트가 일일 계획을 읽고, 할 일과 하위 할 일을 만들고 업데이트하고, 채널로 정리할 수 있어요. 사용자는 각자 브라우저에서 자신의 Sunsama 계정으로 로그인해요.",
  "marketplace.plugin.sunsama.app":
    "일일 계획, 할 일, 하위 할 일 관리를 브라우저 로그인 방식의 Sunsama MCP 서버로 제공해요.",
  "marketplace.plugin.sunsama.prompt.today": "오늘 내 계획에 뭐가 있고, 계획된 시간은 얼마야?",
  "marketplace.plugin.sunsama.prompt.backlog": "내 백로그에서 예상 시간이 없는 할 일은 뭐야?",
  "marketplace.plugin.sunsama.prompt.addTask": "내일 분기 예산을 검토하는 할 일을 예상 시간 30분으로 추가해 줘.",
  "marketplace.plugin.superhuman.tagline": "이메일과 캘린더",
  "marketplace.plugin.superhuman.description":
    "Superhuman Mail을 사용하면 에이전트가 로그인한 Superhuman 계정에서 받은편지함을 검색하고, 스레드를 읽고, 답장 초안을 쓰고, 캘린더 일정을 조회할 수 있어요. 초안은 사용자가 검토할 수 있게 Superhuman Mail에 나타나요.",
  "marketplace.plugin.superhuman.app":
    "받은편지함 검색, 스레드 읽기, 답장 초안, 캘린더 조회를 브라우저 로그인 방식의 Superhuman MCP 서버로 제공해요.",
  "marketplace.plugin.superhuman.prompt.inboxSummary": "오늘 아침에 온 읽지 않은 이메일 중 답장이 필요한 걸 요약해 줘.",
  "marketplace.plugin.superhuman.prompt.findThread":
    "출시 날짜에 대해 디자인 에이전시와 주고받은 최신 스레드를 찾아 줘.",
  "marketplace.plugin.superhuman.prompt.draftReply": "Anna에게 목요일 오후 미팅을 제안하는 답장 초안을 써 줘.",
  "marketplace.plugin.superme.tagline": "경험 많은 사람들의 조언",
  "marketplace.plugin.superme.description":
    "SuperMe를 사용하면 에이전트가 전문가들이 자신의 글과 업무로 학습시킨 AI 프로필에 질문하고, 그들의 경험에 기반한 답을 받을 수 있어요. 사용자는 각자 브라우저에서 자신의 SuperMe 계정으로 로그인해요.",
  "marketplace.plugin.superme.app": "전문가 AI 프로필에 질문하기를 브라우저 로그인 방식의 SuperMe MCP 서버로 제공해요.",
  "marketplace.plugin.superme.prompt.pricingAdvice":
    "B2B 스타트업을 운영해 본 사람들에게 첫 가격을 어떻게 정했는지 물어봐 줘.",
  "marketplace.plugin.superme.prompt.hiring":
    "경험 많은 엔지니어링 매니저들은 첫 플랫폼 엔지니어 채용에 대해 뭐라고 해?",
  "marketplace.plugin.superme.prompt.fundraise":
    "시드 라운드를 유치한 사람들을 찾아서 투자자 업데이트에 대한 조언을 요약해 줘.",
  "marketplace.plugin.supermemory.tagline": "대화를 넘나드는 기억",
  "marketplace.plugin.supermemory.description":
    "Supermemory를 사용하면 에이전트가 사실과 선호를 저장하고, 나중에 다른 대화와 도구에서 떠올릴 수 있어요. 사용자는 각자 브라우저에서 자신의 Supermemory 계정으로 로그인해요.",
  "marketplace.plugin.supermemory.app":
    "기억 저장과 떠올리기를 브라우저 로그인 방식의 Supermemory MCP 서버로 제공해요.",
  "marketplace.plugin.supermemory.prompt.recall": "코드 리뷰에 대한 내 선호를 뭐라고 기억해?",
  "marketplace.plugin.supermemory.prompt.save":
    "스테이징 데이터베이스가 다음 주에 새 리전으로 옮겨진다는 걸 기억해 줘.",
  "marketplace.plugin.supermemory.prompt.project": "지난달에 온보딩 프로젝트에 대해 뭘 결정했어?",
  "marketplace.plugin.svelte.tagline": "Svelte 및 SvelteKit 문서",
  "marketplace.plugin.svelte.description":
    "Svelte는 에이전트에게 최신 Svelte 5와 SvelteKit 문서를 제공하고, Svelte 컴포넌트의 문제를 확인하고, Playground 링크를 만들어요. 계정도 키도 필요 없어요.",
  "marketplace.plugin.svelte.app":
    "Svelte 문서, 컴포넌트 점검, Playground 링크를 로그인 없이 Svelte MCP 서버로 제공해요.",
  "marketplace.plugin.svelte.prompt.runes": "이 컴포넌트를 스토어에서 룬으로 옮기려면 어떻게 해?",
  "marketplace.plugin.svelte.prompt.autofix": "이 Svelte 컴포넌트에 문제가 없는지 확인하고 해결 방법을 제안해 줘.",
  "marketplace.plugin.svelte.prompt.load": "SvelteKit 페이지에서 서버로 데이터를 불러오려면 어떻게 해?",
  "marketplace.plugin.syncro.tagline": "MSP 티켓과 자산",
  "marketplace.plugin.syncro.description":
    "Syncro를 사용하면 에이전트가 Syncro PSA 및 RMM 계정에서 티켓, 고객, 자산, 청구서를 읽고 업데이트할 수 있어요. 사용자는 각자 브라우저에서 자신의 Syncro 계정으로 로그인해요.",
  "marketplace.plugin.syncro.app": "티켓, 고객, 자산, 청구서 접근을 브라우저 로그인 방식의 Syncro MCP 서버로 제공해요.",
  "marketplace.plugin.syncro.prompt.openTickets": "3일 동안 업데이트가 없었던 열린 티켓은 뭐야?",
  "marketplace.plugin.syncro.prompt.customerAssets": "고객 Acme Dental의 자산과 마지막 체크인을 나열해 줘.",
  "marketplace.plugin.syncro.prompt.ticketNote": "프린터 티켓에 지금까지 한 조치를 요약한 메모 초안을 써 줘.",
  "marketplace.plugin.tableau.tagline": "Tableau Cloud 분석",
  "marketplace.plugin.tableau.description":
    "Tableau를 사용하면 에이전트가 로그인한 사용자의 권한으로 Tableau Cloud에서 게시된 데이터 소스를 찾고, 쿼리하고, 워크북, 뷰, Pulse 지표를 읽을 수 있어요. 사용자는 각자 브라우저에서 자신의 Tableau Cloud 사이트로 로그인해요.",
  "marketplace.plugin.tableau.app":
    "데이터 소스 쿼리, 워크북과 뷰 조회, Pulse 지표를 브라우저 로그인 방식의 Tableau MCP 서버로 제공해요.",
  "marketplace.plugin.tableau.prompt.salesRegion":
    "Superstore 데이터 소스에서 지난 분기에 매출이 가장 높았던 지역은 어디야?",
  "marketplace.plugin.tableau.prompt.findDashboard": "고객 이탈에 대한 대시보드를 찾아서 누가 소유하고 있는지 알려 줘.",
  "marketplace.plugin.tableau.prompt.metricTrend": "지난 한 달 동안 주간 활성 사용자 지표가 어떻게 달라졌어?",
  "marketplace.plugin.tavily.tagline": "에이전트용 웹 검색",
  "marketplace.plugin.tavily.description":
    "Tavily를 사용하면 에이전트가 웹을 검색하고, 페이지 내용을 추출하고, 사이트를 크롤링하거나 맵으로 만들 수 있어요. 사용자는 각자 브라우저에서 자신의 Tavily 계정으로 로그인하며, 검색은 그 계정의 크레딧을 사용해요.",
  "marketplace.plugin.tavily.app":
    "웹 검색, 페이지 추출, 사이트 크롤링을 브라우저 로그인 방식의 Tavily MCP 서버로 제공해요.",
  "marketplace.plugin.tavily.prompt.news": "이번 주 EU AI 규제 뉴스를 검색해서 출처와 함께 요약해 줘.",
  "marketplace.plugin.tavily.prompt.extract": "공급업체 요금제 페이지에서 요금표를 추출해 줘.",
  "marketplace.plugin.tavily.prompt.siteMap": "문서 사이트를 맵으로 만들고 인증에 대한 페이지를 나열해 줘.",
  "marketplace.plugin.tessie.tagline": "Tesla 차량 데이터",
  "marketplace.plugin.tessie.description":
    "Tessie를 사용하면 에이전트가 배터리, 충전, 위치, 주행 기록 같은 사용자의 Tesla 차량 상태를 읽고, 계정이 허용하는 차량 명령을 보낼 수 있어요. 사용자는 각자 자신의 Tessie 계정의 액세스 토큰으로 연결해요. 이 토큰으로 차량을 제어할 수 있으니, 신뢰하는 에이전트에게만 주세요.",
  "marketplace.plugin.tessie.app": "차량 상태, 주행 기록, 차량 명령을 액세스 토큰 방식의 Tessie MCP 서버로 제공해요.",
  "marketplace.plugin.tessie.prompt.battery": "지금 내 차의 배터리 잔량과 주행 가능 거리는 얼마야?",
  "marketplace.plugin.tessie.prompt.drives": "지난주 내 주행을 거리와 사용한 에너지와 함께 요약해 줘.",
  "marketplace.plugin.tessie.prompt.charging": "이번 달에 집에서 얼마나 충전했어?",
  "marketplace.plugin.tinyfish.tagline": "웹 검색과 브라우징",
  "marketplace.plugin.tinyfish.description":
    "TinyFish를 사용하면 에이전트가 웹을 검색하고, 페이지를 가져오고, 사이트를 탐색하며 데이터를 추출하는 브라우저 에이전트를 실행할 수 있어요. 사용자는 각자 브라우저에서 자신의 TinyFish 계정으로 로그인하며, 브라우저와 에이전트 실행은 그 계정의 크레딧을 사용해요.",
  "marketplace.plugin.tinyfish.app":
    "웹 검색, 페이지 가져오기, 브라우저 에이전트를 브라우저 로그인 방식의 TinyFish MCP 서버로 제공해요.",
  "marketplace.plugin.tinyfish.prompt.comparePrices": "이 노트북 모델의 표시 가격을 쇼핑몰 세 곳에서 비교해 줘.",
  "marketplace.plugin.tinyfish.prompt.extractList": "이 콘퍼런스 사이트에서 예정된 행사의 이름과 날짜를 모아 줘.",
  "marketplace.plugin.tinyfish.prompt.search": "스탠딩 데스크의 최근 리뷰를 검색해서 요약해 줘.",
  "marketplace.plugin.tradingview.tagline": "시장 데이터와 분석",
  "marketplace.plugin.tradingview.description":
    "TradingView를 사용하면 에이전트가 로그인한 TradingView 계정으로 가격, 기술적 지표 같은 심볼의 시장 데이터와 분석을 읽을 수 있어요. 거래는 하지 않아요.",
  "marketplace.plugin.tradingview.app":
    "시장 데이터와 기술적 분석을 브라우저 로그인 방식의 TradingView MCP 서버로 제공해요.",
  "marketplace.plugin.tradingview.prompt.symbolOverview": "AAPL의 최근 한 달 가격 흐름을 개괄해 줘.",
  "marketplace.plugin.tradingview.prompt.indicators": "BTCUSD 일봉 차트에서 RSI와 이동평균선은 어떻게 나와?",
  "marketplace.plugin.tradingview.prompt.compare": "S&P 500과 Nasdaq 100의 연초 이후 성과를 비교해 줘.",
  "marketplace.plugin.transcriptapi.tagline": "YouTube 녹취록",
  "marketplace.plugin.transcriptapi.description":
    "TranscriptAPI를 사용하면 에이전트가 YouTube 동영상의 녹취록을 가져오고 YouTube 동영상과 채널을 검색할 수 있어요. 사용자는 각자 브라우저에서 자신의 TranscriptAPI 계정으로 로그인하며, 요청은 그 계정의 크레딧을 사용해요.",
  "marketplace.plugin.transcriptapi.app":
    "YouTube 녹취록과 동영상 검색을 브라우저 로그인 방식의 TranscriptAPI MCP 서버로 제공해요.",
  "marketplace.plugin.transcriptapi.prompt.summarizeVideo":
    "이 YouTube 영상의 녹취록을 가져와서 핵심 내용을 요약해 줘.",
  "marketplace.plugin.transcriptapi.prompt.quotes":
    "이 강연에서 발표자가 가격에 대해 한 말을 타임스탬프와 함께 찾아 줘.",
  "marketplace.plugin.transcriptapi.prompt.channelVideos": "이 채널의 최신 영상과 주제를 나열해 줘.",
  "marketplace.plugin.truthifi.tagline": "투자 계좌 인사이트",
  "marketplace.plugin.truthifi.description":
    "Truthifi를 사용하면 에이전트가 사용자가 연결한 투자 계좌, 보유 자산, 수수료, 성과를 읽을 수 있어요. 접근은 읽기 전용이고, 사용자는 각자 브라우저에서 자신의 Truthifi 계정으로 로그인해요.",
  "marketplace.plugin.truthifi.app":
    "읽기 전용 투자 계좌 데이터를 브라우저 로그인 방식의 Truthifi MCP 서버로 제공해요.",
  "marketplace.plugin.truthifi.prompt.allocation": "모든 계좌에 걸친 내 현재 자산 배분은 어때?",
  "marketplace.plugin.truthifi.prompt.fees": "내 펀드 중 수수료가 가장 높은 건 뭐야?",
  "marketplace.plugin.truthifi.prompt.performance": "올해 내 포트폴리오 성과는 작년과 비교하면 어때?",
  "marketplace.plugin.turso.tagline": "Turso Cloud 데이터베이스",
  "marketplace.plugin.turso.description":
    "Turso를 사용하면 에이전트가 Turso Cloud 계정의 데이터베이스를 나열하고 관리하고, 그 데이터베이스에 SQL을 실행할 수 있어요. 사용자는 각자 브라우저에서 자신의 Turso 계정으로 로그인해요.",
  "marketplace.plugin.turso.app": "데이터베이스 관리와 SQL 쿼리를 브라우저 로그인 방식의 Turso MCP 서버로 제공해요.",
  "marketplace.plugin.turso.prompt.listDbs": "내 Turso 데이터베이스와 실행 중인 리전을 나열해 줘.",
  "marketplace.plugin.turso.prompt.schema": "app 데이터베이스에 있는 테이블의 스키마를 보여 줘.",
  "marketplace.plugin.turso.prompt.query": "users 테이블에서 최근 7일 동안 가입한 사용자가 몇 명이야?",
  "marketplace.plugin.twilioDocs.tagline": "Twilio API 문서",
  "marketplace.plugin.twilioDocs.description":
    "Twilio Docs를 사용하면 에이전트가 Twilio 문서를 검색하고, Messaging, Voice, Verify 같은 Twilio API 작업의 전체 파라미터 스키마를 읽을 수 있어요. 계정도 키도 필요 없어요.",
  "marketplace.plugin.twilioDocs.app": "Twilio 문서와 API 스키마 조회를 로그인 없이 Twilio MCP 서버로 제공해요.",
  "marketplace.plugin.twilioDocs.prompt.sendSms":
    "상태 콜백이 있는 SMS를 보내려면 Twilio API에 어떤 파라미터가 필요해?",
  "marketplace.plugin.twilioDocs.prompt.verify": "Twilio Verify로 전화번호 인증을 시작하고 확인하려면 어떻게 해?",
  "marketplace.plugin.twilioDocs.prompt.a2p": "미국에서 A2P 10DLC 메시징을 쓰려면 무엇을 등록해야 해?",
  "marketplace.plugin.typeform.tagline": "폼과 응답",
  "marketplace.plugin.typeform.description":
    "Typeform을 사용하면 에이전트가 로그인한 계정에서 폼을 만들고 편집하고, 폼 응답을 읽고 분석할 수 있어요. 사용자는 각자 브라우저에서 자신의 Typeform 계정으로 로그인해요.",
  "marketplace.plugin.typeform.app": "폼 생성과 응답 분석을 브라우저 로그인 방식의 Typeform MCP 서버로 제공해요.",
  "marketplace.plugin.typeform.prompt.summarizeResponses": "이번 달 고객 피드백 폼의 응답을 요약해 줘.",
  "marketplace.plugin.typeform.prompt.draftForm": "질문 다섯 개짜리 행사 등록 폼 초안을 써 줘.",
  "marketplace.plugin.typeform.prompt.lowScores": "6점 미만을 준 응답자는 누구고, 뭐라고 했어?",
  "marketplace.plugin.typefully.tagline": "소셜 게시물 초안",
  "marketplace.plugin.typefully.description":
    "Typefully를 사용하면 에이전트가 로그인한 사용자의 소셜 계정용 초안을 쓰고 편집하고, 게시 대기열을 관리하고, 게시물을 예약할 수 있어요. 사용자는 각자 브라우저에서 자신의 Typefully 계정으로 로그인해요.",
  "marketplace.plugin.typefully.app":
    "초안 작성, 대기열 관리, 예약을 브라우저 로그인 방식의 Typefully MCP 서버로 제공해요.",
  "marketplace.plugin.typefully.prompt.threadDraft":
    "이 릴리스 노트로 이번 주에 출시한 내용에 대한 스레드 초안을 써 줘.",
  "marketplace.plugin.typefully.prompt.queue": "앞으로 7일 동안 내 대기열에 어떤 게시물이 있어?",
  "marketplace.plugin.typefully.prompt.rewrite": "내 최신 초안을 더 짧고 명확하게 다시 써 줘.",
  "marketplace.plugin.ubersuggest.tagline": "SEO 키워드 리서치",
  "marketplace.plugin.ubersuggest.description":
    "Ubersuggest를 사용하면 에이전트가 키워드 아이디어, 검색량, 도메인 트래픽, 백링크, 사이트 감사 데이터를 읽을 수 있어요. 접근은 읽기 전용이고, 사용자는 각자 브라우저에서 자신의 Ubersuggest 계정으로 로그인해요.",
  "marketplace.plugin.ubersuggest.app":
    "키워드, 트래픽, 백링크, 사이트 감사 데이터를 브라우저 로그인 방식의 NP Digital MCP 서버로 제공해요.",
  "marketplace.plugin.ubersuggest.prompt.keywords":
    "프로젝트 관리 소프트웨어의 키워드 아이디어를 검색량과 함께 찾아 줘.",
  "marketplace.plugin.ubersuggest.prompt.competitor": "경쟁사 도메인에서 예상 트래픽이 가장 많은 페이지는 뭐야?",
  "marketplace.plugin.ubersuggest.prompt.backlinks": "내 사이트의 백링크와 가장 강한 참조 도메인을 요약해 줘.",
  "marketplace.plugin.upwork.tagline": "프리랜서 일감과 인재",
  "marketplace.plugin.upwork.description":
    "Upwork를 사용하면 에이전트가 로그인한 Upwork 계정에서 일감과 프리랜서를 검색하고, 구인 글 초안을 쓰고, 제안서와 계약을 검토할 수 있어요. 사용자는 각자 브라우저에서 자신의 Upwork 계정으로 로그인해요.",
  "marketplace.plugin.upwork.app":
    "일감과 인재 검색, 구인 글 초안, 제안서 검토를 브라우저 로그인 방식의 Upwork MCP 서버로 제공해요.",
  "marketplace.plugin.upwork.prompt.findTalent":
    "리뷰가 좋고 시간당 요금이 $80 미만인 React 프리랜서 개발자를 찾아 줘.",
  "marketplace.plugin.upwork.prompt.draftJob": "2주짜리 로고 디자인 프로젝트의 구인 글 초안을 써 줘.",
  "marketplace.plugin.upwork.prompt.proposals": "내 데이터 입력 일감의 제안서를 요약하고 순위를 매겨 줘.",
  "marketplace.plugin.videogen.tagline": "AI 동영상 제작",
  "marketplace.plugin.videogen.description":
    "VideoGen을 사용하면 에이전트가 로그인한 VideoGen 계정에서 스크립트나 프롬프트로 동영상, 이미지, 보이스오버, 음악을 만들 수 있어요. 사용자는 각자 브라우저에서 자신의 VideoGen 계정으로 로그인해요.",
  "marketplace.plugin.videogen.app":
    "동영상, 이미지, 보이스오버 생성을 브라우저 로그인 방식의 VideoGen MCP 서버로 제공해요.",
  "marketplace.plugin.videogen.prompt.explainer": "이 제품 설명으로 60초짜리 설명 영상을 만들어 줘.",
  "marketplace.plugin.videogen.prompt.voiceover": "이 스크립트의 보이스오버를 차분하고 또렷한 목소리로 만들어 줘.",
  "marketplace.plugin.videogen.prompt.socialClip": "이 블로그 글을 소셜 미디어용 짧은 세로 영상으로 만들어 줘.",
  "marketplace.plugin.vidiq.tagline": "YouTube 리서치와 분석",
  "marketplace.plugin.vidiq.description":
    "vidIQ를 사용하면 에이전트가 YouTube 채널과 동영상 통계, 키워드 데이터, 트렌드를 읽을 수 있어요. 접근은 읽기 전용이고, 사용자는 각자 브라우저에서 자신의 vidIQ 계정으로 로그인해요.",
  "marketplace.plugin.vidiq.app":
    "YouTube 채널 분석과 키워드 리서치를 브라우저 로그인 방식의 vidIQ MCP 서버로 제공해요.",
  "marketplace.plugin.vidiq.prompt.topVideos": "최근 90일 동안 조회수가 가장 많았던 내 영상은 뭐야?",
  "marketplace.plugin.vidiq.prompt.keywords":
    "집에서 만드는 에스프레소 영상의 키워드 아이디어를 경쟁도와 함께 찾아 줘.",
  "marketplace.plugin.vidiq.prompt.competitors": "내 채널의 성장을 비슷한 채널 두 곳과 비교해 줘.",
  "marketplace.plugin.webflow.tagline": "사이트와 CMS 콘텐츠",
  "marketplace.plugin.webflow.description":
    "Webflow를 사용하면 에이전트가 로그인한 사용자가 허용한 Webflow 워크스페이스에서 사이트, 페이지, CMS 컬렉션을 읽고 업데이트할 수 있어요. 사용자는 각자 브라우저에서 자신의 Webflow 계정으로 로그인해요.",
  "marketplace.plugin.webflow.app": "사이트, 페이지, CMS 관리를 브라우저 로그인 방식의 Webflow MCP 서버로 제공해요.",
  "marketplace.plugin.webflow.prompt.cmsItems": "블로그 컬렉션의 초안 항목과 마지막으로 편집된 시점을 나열해 줘.",
  "marketplace.plugin.webflow.prompt.seoCheck": "내 사이트에서 메타 설명이 없는 페이지는 뭐야?",
  "marketplace.plugin.webflow.prompt.draftPost": "이 메모로 CMS에 블로그 글 초안을 만들어 줘.",
  "marketplace.plugin.wellnessproject.tagline": "운동과 건강 데이터",
  "marketplace.plugin.wellnessproject.description":
    "Wellness Project를 사용하면 에이전트가 로그인한 계정에서 운동, 영양, 수면, 신체 지표, 웨어러블 데이터를 읽고 기록할 수 있어요. 사용자는 각자 브라우저에서 자신의 Wellness Project 계정으로 로그인해요.",
  "marketplace.plugin.wellnessproject.app":
    "운동, 영양, 수면, 웨어러블 데이터를 브라우저 로그인 방식의 Wellness Project MCP 서버로 제공해요.",
  "marketplace.plugin.wellnessproject.prompt.trainingWeek": "이번 주 운동량을 지난주와 비교해서 요약해 줘.",
  "marketplace.plugin.wellnessproject.prompt.sleepTrend": "지난 한 달 동안 내 수면이 어떻게 달라졌어?",
  "marketplace.plugin.wellnessproject.prompt.logWorkout": "오늘 운동을 기록해 줘. 스쿼트 100kg 5회 5세트야.",
  "marketplace.plugin.whop.tagline": "디지털 상품과 멤버십",
  "marketplace.plugin.whop.description":
    "Whop을 사용하면 에이전트가 로그인한 Whop 계정에서 상품, 멤버십, 결제 같은 라이브 데이터를 읽고 바꾸고, Whop 개발자 문서를 검색할 수 있어요. 사용자는 각자 브라우저에서 자신의 Whop 계정으로 로그인해요.",
  "marketplace.plugin.whop.app": "라이브 Whop 데이터와 문서 검색을 브라우저 로그인 방식의 Whop MCP 서버로 제공해요.",
  "marketplace.plugin.whop.prompt.members": "내 상품마다 활성 멤버십이 몇 개야?",
  "marketplace.plugin.whop.prompt.revenue": "최근 30일 결제를 상품별로 요약해 줘.",
  "marketplace.plugin.whop.prompt.apiDocs": "내 앱에서 Whop 웹훅을 검증하려면 어떻게 해? 문서를 확인해 줘.",
  "marketplace.plugin.windsor.tagline": "여러 소스의 마케팅 데이터",
  "marketplace.plugin.windsor.description":
    "Windsor.ai를 사용하면 에이전트가 사용자의 Windsor.ai 계정에 연결된 Google Ads, Meta Ads, GA4, HubSpot 같은 소스의 마케팅과 분석 데이터를 조회할 수 있어요. 사용자는 각자 브라우저에서 자신의 Windsor.ai 계정으로 로그인해요.",
  "marketplace.plugin.windsor.app":
    "마케팅과 분석 데이터 쿼리를 브라우저 로그인 방식의 Windsor.ai MCP 서버로 제공해요.",
  "marketplace.plugin.windsor.prompt.adSpend": "지난달 Google Ads와 Meta Ads의 광고 지출과 전환을 비교해 줘.",
  "marketplace.plugin.windsor.prompt.campaigns": "이번 분기에 획득당 비용이 가장 높았던 캠페인은 뭐야?",
  "marketplace.plugin.windsor.prompt.traffic": "최근 30일 GA4 세션을 채널별로 요약해 줘.",
  "marketplace.plugin.withings.tagline": "건강 측정값",
  "marketplace.plugin.withings.description":
    "Withings를 사용하면 에이전트가 사용자의 체중, 체성분, 혈압, 수면, 활동 데이터를 읽고, 사용자가 승인한 뒤 측정값을 기록할 수 있어요. 활성 Withings+ 멤버십이 필요하고, 사용자는 각자 브라우저에서 자신의 Withings 계정으로 로그인해요.",
  "marketplace.plugin.withings.app":
    "체중, 혈압, 수면, 활동 데이터를 브라우저 로그인 방식의 Withings MCP 서버로 제공해요.",
  "marketplace.plugin.withings.prompt.weightTrend": "지난 3개월 동안 내 체중이 어떻게 변했어?",
  "marketplace.plugin.withings.prompt.bloodPressure": "의사에게 보여 줄 수 있게 지난 한 달 혈압 측정값을 요약해 줘.",
  "marketplace.plugin.withings.prompt.sleepSteps": "8,000보 넘게 걸은 날에 잠을 더 잘 잤어?",
  "marketplace.plugin.wix.tagline": "Wix 사이트와 개발자 문서",
  "marketplace.plugin.wix.description":
    "Wix를 사용하면 에이전트가 Wix 개발자 문서를 검색하고, 로그인한 계정의 사이트를 나열하고, 선택한 사이트에서 Wix API를 호출할 수 있어요. 사용자는 각자 브라우저에서 자신의 Wix 계정으로 로그인해요.",
  "marketplace.plugin.wix.app":
    "Wix 문서 검색, 사이트 조회, 사이트 API 호출을 브라우저 로그인 방식의 Wix MCP 서버로 제공해요.",
  "marketplace.plugin.wix.prompt.listSites": "내 Wix 계정의 사이트와 각각 마지막으로 게시된 시점을 나열해 줘.",
  "marketplace.plugin.wix.prompt.apiDocs": "Wix REST API로 스토어 상품을 조회하려면 어떻게 해? 요청 예시를 보여 줘.",
  "marketplace.plugin.wix.prompt.bookings": "내 사이트가 제공하는 Bookings 서비스는 뭐고, 각각 얼마야?",
  "marketplace.plugin.wordpress.tagline": "WordPress.com 사이트와 게시물",
  "marketplace.plugin.wordpress.description":
    "WordPress.com을 사용하면 에이전트가 로그인한 계정의 사이트에서 게시물, 페이지, 댓글, 사이트 설정을 읽고 콘텐츠 초안을 쓸 수 있어요. 사용자는 각자 브라우저에서 자신의 WordPress.com 계정으로 로그인하고 전체 접근과 읽기 전용 접근 중에서 선택해요.",
  "marketplace.plugin.wordpress.app":
    "사이트, 게시물, 댓글 접근을 브라우저 로그인 방식의 WordPress.com MCP 서버로 제공해요.",
  "marketplace.plugin.wordpress.prompt.recentPosts": "내 최근 게시물 10개와 게시 상태를 나열해 줘.",
  "marketplace.plugin.wordpress.prompt.comments": "내 사이트에서 검토를 기다리는 댓글은 뭐야?",
  "marketplace.plugin.wordpress.prompt.draftPost": "봄 영업시간에 대한 게시물 초안을 써 줘. 게시는 하지 마.",
  "marketplace.plugin.workable.tagline": "채용 파이프라인과 HR",
  "marketplace.plugin.workable.description":
    "Workable을 사용하면 에이전트가 로그인한 계정에서 채용 공고, 지원자, 파이프라인 단계를 조회하고 직원과 휴가 기록을 읽을 수 있어요. 에이전트가 볼 수 있고 할 수 있는 일은 로그인한 사용자의 Workable 권한으로 제한돼요.",
  "marketplace.plugin.workable.app":
    "채용 공고, 지원자, HR 기록 접근을 브라우저 로그인 방식의 Workable MCP 서버로 제공해요.",
  "marketplace.plugin.workable.prompt.openJobs": "열려 있는 채용 공고와 단계별 지원자 수를 나열해 줘.",
  "marketplace.plugin.workable.prompt.candidateSummary":
    "백엔드 엔지니어 채용 공고에서 면접 단계에 있는 지원자를 요약해 줘.",
  "marketplace.plugin.workable.prompt.timeOff": "다음 주에 휴가인 팀원은 누구야?",
  "marketplace.plugin.workos.tagline": "인증과 SSO 관리",
  "marketplace.plugin.workos.description":
    "WorkOS를 사용하면 에이전트가 로그인한 WorkOS 워크스페이스에서 조직, 사용자, SSO 연결, 디렉터리를 관리하고 최근 로그인 활동을 검토할 수 있어요. 에이전트는 사용자 본인의 대시보드 역할로 동작하며 기본적으로 샌드박스 환경을 사용해요.",
  "marketplace.plugin.workos.app":
    "조직, 사용자, SSO, 디렉터리 관리를 브라우저 로그인 방식의 WorkOS MCP 서버로 제공해요.",
  "marketplace.plugin.workos.prompt.draftSso": "아직 초안 상태인 SSO 연결은 뭐고, 어느 조직이야?",
  "marketplace.plugin.workos.prompt.directorySync": "최근 일주일 동안 동기화되지 않은 디렉터리는 뭐야?",
  "marketplace.plugin.workos.prompt.signInActivity": "최근 24시간 동안 의심스러운 로그인 시도를 보여 줘.",
  "marketplace.plugin.wpvibe.tagline": "자체 호스팅 WordPress 관리",
  "marketplace.plugin.wpvibe.description":
    "WPVibe를 사용하면 에이전트가 WPVibe 플러그인이 실행되는 자체 호스팅 WordPress 사이트에서 게시물, 미디어, SEO 필드, WooCommerce 데이터, 테마 파일을 읽고 편집할 수 있어요. 사용자는 브라우저에서 WPVibe 계정으로 로그인하고 자신의 사이트를 승인해요.",
  "marketplace.plugin.wpvibe.app":
    "WordPress 콘텐츠, 미디어, 스토어 접근을 브라우저 로그인 방식의 WPVibe MCP 서버로 제공해요.",
  "marketplace.plugin.wpvibe.prompt.seoAudit": "게시된 글 중 메타 설명이 없는 건 뭐야?",
  "marketplace.plugin.wpvibe.prompt.draftPage": "이 메모로 소개 페이지 초안을 써서 초안으로 저장해 줘.",
  "marketplace.plugin.wpvibe.prompt.lowStock": "재고가 5개 미만인 WooCommerce 상품을 나열해 줘.",
  "marketplace.plugin.ynab.tagline": "예산과 지출 검토",
  "marketplace.plugin.ynab.description":
    "YNAB를 사용하면 에이전트가 로그인한 계정의 예산, 카테고리, 계좌, 거래를 읽고 지출과 계획에 대한 질문에 답할 수 있어요. 사용자는 각자 브라우저에서 자신의 YNAB 계정으로 로그인해요.",
  "marketplace.plugin.ynab.app": "예산, 카테고리, 거래 조회를 브라우저 로그인 방식의 YNAB MCP 서버로 제공해요.",
  "marketplace.plugin.ynab.prompt.overspent": "이번 달에 예산을 초과한 카테고리는 뭐야?",
  "marketplace.plugin.ynab.prompt.dining": "최근 3개월 동안 매달 외식으로 얼마나 썼어?",
  "marketplace.plugin.ynab.prompt.uncategorized": "최근 2주 거래 중 카테고리가 없는 건 나열해 줘.",
  "marketplace.plugin.you.tagline": "웹 검색과 리서치",
  "marketplace.plugin.you.description":
    "You.com을 사용하면 에이전트가 웹을 검색하고, 페이지 내용을 읽고, 출처를 인용하는 여러 단계의 리서치를 실행할 수 있어요. 사용자는 각자 브라우저에서 자신의 You.com 계정으로 로그인해요.",
  "marketplace.plugin.you.app": "웹 검색, 페이지 내용, 리서치를 브라우저 로그인 방식의 You.com MCP 서버로 제공해요.",
  "marketplace.plugin.you.prompt.news": "이번 달에 EU AI 규제에서 뭐가 바뀌었어? 출처를 밝혀 줘.",
  "marketplace.plugin.you.prompt.compare": "가장 큰 관리형 Postgres 제공업체 세 곳의 현재 요금을 비교해 줘.",
  "marketplace.plugin.you.prompt.readPage": "이 글을 읽고 핵심 주장을 요약해 줘.",
  "marketplace.plugin.zapier.tagline": "연결된 앱 전반의 동작",
  "marketplace.plugin.zapier.description":
    "Zapier를 사용하면 에이전트가 로그인한 사용자가 Zapier에 연결한 앱에서 스프레드시트 행 찾기나 이메일 초안 쓰기 같은 동작을 실행할 수 있어요. 사용자는 각자 브라우저에서 자신의 Zapier 계정으로 로그인하고, 에이전트가 쓸 수 있는 동작을 직접 골라요.",
  "marketplace.plugin.zapier.app": "연결된 앱의 동작을 브라우저 로그인 방식의 Zapier MCP 서버로 제공해요.",
  "marketplace.plugin.zapier.prompt.listActions": "지금 나를 위해 네가 쓸 수 있는 Zapier 동작은 뭐야?",
  "marketplace.plugin.zapier.prompt.findRow": "내 주문 스프레드시트에서 주문 1042의 행을 찾아 줘.",
  "marketplace.plugin.zapier.prompt.draftEmail": "디자인 팀이 보낸 최신 메시지에 Gmail 답장 초안을 써 줘. 보내지는 마.",
  "marketplace.plugin.zoominfo.tagline": "B2B 회사 및 연락처 데이터",
  "marketplace.plugin.zoominfo.description":
    "ZoomInfo를 사용하면 에이전트가 ZoomInfo 데이터에서 회사와 연락처를 조회하고, 계정 레코드 정보를 보강하고, 구매 신호를 찾을 수 있어요. 사용자는 각자 브라우저에서 자신의 ZoomInfo 계정으로 로그인하며, 계정의 요금제와 권한이 데이터를 제한해요.",
  "marketplace.plugin.zoominfo.app":
    "회사와 연락처 검색 및 정보 보강을 브라우저 로그인 방식의 ZoomInfo MCP 서버로 제공해요.",
  "marketplace.plugin.zoominfo.prompt.companyProfile":
    "Acme Robotics의 프로필을 알려 줘. 규모, 업종, 최근 투자 유치를 포함해서.",
  "marketplace.plugin.zoominfo.prompt.findContacts": "폴란드의 직원 500명 넘는 물류 회사에서 IT 책임자를 찾아 줘.",
  "marketplace.plugin.zoominfo.prompt.intent": "내 목록에서 데이터 웨어하우스 도구에 구매 의향을 보이는 계정은 뭐야?",
  "marketplace.plugin.figma.auth.desktopApp": "Figma 데스크톱 앱",
  "marketplace.plugin.render.hint.apiKey": "Render Account settings → API keys",
  "marketplace.plugin.posthog.hint.apiKey": "PostHog Project settings → Personal API keys",
  "marketplace.plugin.openpanel.hint.mcpToken":
    "OpenPanel의 Settings → API Clients에서 읽기 또는 루트 클라이언트를 만들고 MCP 토큰을 복사하세요.",
  "marketplace.plugin.airtable.hint.apiKey": "Airtable account page → API",
  "marketplace.plugin.firecrawl.hint.apiKey": "Firecrawl dashboard → API keys",
  "marketplace.plugin.braveSearch.hint.apiKey": "Brave Search API dashboard → API keys",
  "marketplace.plugin.resend.hint.apiKey": "Resend dashboard → API keys",
  "marketplace.plugin.postiz.hint.apiKey": "Postiz Settings › Developers › Your API key",
  "marketplace.plugin.coinmarketcap.hint.apiKey":
    "CoinMarketCap에서 API > Dashboard > API Keys를 열고 키를 복사하세요.",
  "marketplace.plugin.hevy.hint.apiKey":
    "hevy.com에서 Settings > Developer를 열고 API 키를 만드세요. Hevy Pro가 필요해요.",
  "marketplace.plugin.highlevel.hint.token":
    "HighLevel 하위 계정에서 Settings > Private Integrations를 열고 토큰을 만드세요.",
  "marketplace.plugin.highlevel.hint.locationId":
    "HighLevel 하위 계정에서 Settings > Business Profile을 열고 Location ID를 복사하세요.",
  "marketplace.plugin.hubspot.hint.serviceKey":
    "HubSpot에서 Development > Keys > Service keys를 열고, 필요한 CRM 범위로 키를 만들어 복사하세요. 비공개 앱 액세스 토큰도 쓸 수 있어요.",
  "marketplace.plugin.tessie.hint.accessToken": "Tessie에서 Settings > Developer를 열고 액세스 토큰을 만드세요.",
  "marketplace.auth.apiKey": "API 키",
  "marketplace.auth.personalApiKey": "개인 API 키",
  "marketplace.auth.createKey": "키 만들기",
  "marketplace.auth.mcpToken": "MCP 토큰",
  "marketplace.auth.getToken": "토큰 받기",
  "marketplace.auth.privateIntegrationToken": "Private Integration 토큰",
  "marketplace.auth.createToken": "토큰 만들기",
  "marketplace.auth.locationId": "Location ID",
  "marketplace.auth.serviceKey": "서비스 키",
  "marketplace.auth.accessToken": "액세스 토큰",
  "marketplace.skill.doc": "SKILL.md",
  "marketplace.try.in": "{name}에서 체험",
  "marketplace.skills.yours": "내 스킬",
  "marketplace.skills.seeAll": "모두 보기",
  "marketplace.skills.seeAllName": "모두 보기: {name}",
  "marketplace.skills.none": "아직 스킬이 있는 에이전트가 없어요.",
  "marketplace.skills.noneHint": "스킬은 에이전트에게 한 가지 작업을 가르쳐요. 아래에서 추가하거나 직접 만들어 보세요.",
  "marketplace.skills.sourceLabel": "출처",
  "marketplace.skills.source.all": "전체",
  "marketplace.skills.source.verified": "검증됨",
  "marketplace.skills.source.public": "공개",
  "marketplace.skills.source.verifiedLong": "OpenBot이 검증함",
  "marketplace.skills.source.publicLong": "OpenBot이 검토함",
  "marketplace.skills.sortLabel": "정렬",
  "marketplace.skills.sortName": "정렬: {name}",
  "marketplace.skills.sort.installs": "많이 사용됨",
  "marketplace.skills.sort.updated": "최근 업데이트됨",
  "marketplace.skills.sort.name": "이름",
  "marketplace.skills.featured": "추천",
  "marketplace.skills.all": "모든 스킬",
  "marketplace.skills.count": { other: "스킬 {count}개" },
  "marketplace.skills.searchIn": "{name} 검색",
  "marketplace.skills.missing": "이 스킬은 마켓플레이스에 없어요.",
  "marketplace.skills.state.off": "꺼짐",
  "marketplace.skills.state.repair": "복구 필요",
  "marketplace.skills.state.update": "업데이트 가능",
  "marketplace.skills.state.modified": "직접 변경함",
  "marketplace.skills.stateOn": "{agents}: {state}",
  "marketplace.skills.version": "버전 {version}",
  "marketplace.skills.origin.local": "이 컴퓨터에서 만듦",
  "marketplace.skills.origin.workspace": "이 에이전트의 폴더에 있음",
  "marketplace.skills.origin.marketplace": "마켓플레이스 · 버전 {version}",
  "marketplace.skills.origin.github": "GitHub · {repository}",
  "marketplace.skills.github.search": "검색하거나 GitHub 링크 붙여 넣기",
  "marketplace.skills.github.reading": "저장소에서 스킬을 찾는 중",
  "marketplace.skills.github.trust": "OpenBot은 GitHub의 스킬을 검토하지 않았어요. 추가하기 전에 스킬을 읽어 보세요.",
  "marketplace.skills.github.source": "GitHub · {repository} 커밋 {commit}",
  "marketplace.skills.github.open": "GitHub",
  "marketplace.skills.github.openName": "GitHub에서 {repository} 열기",
  "marketplace.skills.status.notAdded": "추가 안 됨",
  "marketplace.skills.status.on": "{agents}에서 켜짐",
  "marketplace.skills.agentCount": { other: "에이전트 {count}개" },
  "marketplace.skills.allAgents": "모든 에이전트",
  "marketplace.skills.agentsTitle": "에이전트 · {total}",
  "marketplace.skills.agents.search": "에이전트 검색",
  "marketplace.skills.agents.searchName": "{name}이(가) 있는 에이전트 검색",
  "marketplace.skills.agents.noMatch": "“{query}”과(와) 일치하는 에이전트가 없어요.",
  "marketplace.skills.agents.removeAll": "모두 제거",
  "marketplace.skills.agents.removeAllName": { other: "에이전트 {count}개에서 {name} 제거" },
  "marketplace.skills.agent.toggle": "{agent}의 {name}",
  "marketplace.skills.agent.remove": "제거",
  "marketplace.skills.agent.removeName": "{agent}에서 {name} 제거",
  "marketplace.skills.add": "추가",
  "marketplace.skills.addName": "에이전트에 {name} 추가",
  "marketplace.skills.addToAgents": "에이전트에 추가",
  "marketplace.skills.onOf": "{total}개 중 {have}개에서 켜짐",
  "marketplace.skills.chooseAgents": "{name}이(가) {agents}에 있어요. 에이전트 선택",
  "marketplace.skills.dialog.list": "{name}이(가) 있는 에이전트",
  "marketplace.skills.dialog.search": { other: "에이전트 {count}개 검색" },
  "marketplace.skills.dialog.all": { other: "에이전트 {count}개 모두" },
  "marketplace.skills.dialog.allMatches": { other: "일치 항목 {count}개 모두" },
  "marketplace.skills.dialog.checked": "{total}개 중 {checked}개",
  "marketplace.skills.dialog.save": "저장",
  "marketplace.skills.dialog.saveBoth": "저장: {added}개 추가, {removed}개 제거",
  "marketplace.skills.dialog.addTo": "{agents}에 추가",
  "marketplace.skills.dialog.removeFrom": "{agents}에서 제거",
  "marketplace.skills.dialog.full": "스킬 한도에 도달함",
  "marketplace.skills.dialog.unread": "스킬을 읽지 못함",
  "marketplace.skills.local.gone": "지금은 이 스킬이 있는 에이전트가 없어요.",
  "marketplace.skills.library.deleteTitle": "라이브러리에서 삭제",
  "marketplace.skills.library.deleteDescription":
    "이 스킬을 스킬 라이브러리에서 삭제해요. 이 스킬이 있는 에이전트에서도 없어져요.",
  "marketplace.skills.library.confirmTitle": "'{name}'을(를) 삭제할까요?",
  "marketplace.skills.library.confirmDescription": "스킬 라이브러리에서 스킬을 삭제해요. 되돌릴 수 없어요.",
  "marketplace.skills.library.confirm": "스킬 삭제",
  "marketplace.skills.library.removedFrom": { other: "에이전트 {count}개에서 제거" },
  "marketplace.skills.library.unused": "어떤 에이전트에도 없음",
  "marketplace.skills.library.selectAll": "모두 선택",
  "marketplace.skills.library.deleteCount": { other: "{count}개 삭제" },
  "marketplace.skills.library.select": "{name} 선택",
  "marketplace.skills.library.toDelete": "삭제할 스킬",
  "marketplace.skills.library.confirmManyTitle": { other: "스킬 {count}개를 삭제할까요?" },
  "marketplace.skills.library.confirmManyDescription":
    "이 스킬이 있는 에이전트가 없어요. 스킬 라이브러리에서 삭제해요. 되돌릴 수 없어요.",
  "marketplace.skills.library.confirmMany": { other: "스킬 {count}개 삭제" },
  "marketplace.notice.agentAdded": "{name} 추가됨.",
  "marketplace.notice.agentUpdated": "{name} 업데이트됨.",
  "marketplace.notice.appConnected": "{name} 연결됨.",
  "marketplace.notice.appDisconnected": "{name} 연결 해제됨.",
  "marketplace.notice.serverRemoved": "{name} 제거됨.",
  "marketplace.notice.skillInstalled": { other: "{name}을(를) 에이전트 {count}개에 설치했어요." },
  "marketplace.notice.skillRemoved": { other: "{name}을(를) 에이전트 {count}개에서 제거했어요." },
  "marketplace.error.skillPartial": "다음 에이전트에서는 {name}이(가) 변경되지 않았어요: {agents}. {reason}",
  "marketplace.error.openLink": "링크를 열 수 없어요.",
  "marketplace.error.copyLink": "링크를 복사할 수 없어요.",
  "marketplace.error.connectNoServer": "이 앱을 연결하려면 로컬 서버를 선택해 주세요.",
  "marketplace.error.installNoServer": "플러그인을 설치하려면 로컬 서버를 선택해 주세요.",
  "marketplace.error.installNoAgent": "이 플러그인의 스킬을 설치할 에이전트를 선택해 주세요.",
  "marketplace.error.installLocalOnHost":
    "이 에이전트를 실행하는 컴퓨터에 {name}을(를) 설치해 주세요. 앱이 그 컴퓨터에서 서버를 실행해요.",
  "marketplace.error.installOnHost":
    "이 에이전트를 실행하는 컴퓨터에 {name}을(를) 설치해 주세요. 앱에 브라우저 로그인이 필요해요.",
  "marketplace.error.appInvalid": "{name}을(를) 추가할 수 없어요: {reason}",
  "marketplace.error.appNotConnected": "{name}을(를) 연결할 수 없어요: {reason}",
  "marketplace.error.uninstallNoServer": "플러그인을 제거하려면 로컬 서버를 선택해 주세요.",
  "marketplace.error.uninstallPartial": "{name}의 일부를 제거하지 못했어요. {failures}",
  "marketplace.error.actionFailed": "마켓플레이스 작업을 완료할 수 없어요. 다시 시도해 주세요.",
  "marketplace.thisAgent": "이 에이전트",
} as const satisfies PartialTranslation<typeof source>;

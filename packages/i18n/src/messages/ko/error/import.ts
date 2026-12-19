import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/import";

export const messages = {
  "error.import.manifestNotJson": "{manifest}이(가) 올바른 JSON이 아니에요.",
  "error.import.notAgentExport": "{manifest}은(는) OpenBot 에이전트 내보내기 파일이 아니에요.",
  "error.import.newerExportSkill":
    "더 최신 내보내기 스킬로 만든 파일이에요. OpenBot을 업데이트한 후 다시 시도해 주세요.",
  "error.import.noAgents": "내보내기 파일에 에이전트가 없어요.",
  "error.import.tooManyAgents": "내보내기 파일에 에이전트가 {limit}개를 넘게 들어 있어요.",
  "error.import.tooManyChannels": "내보내기 파일에 채널이 {limit}개를 넘게 들어 있어요.",
  "error.import.channelSkipped": "{name}: 내보내기 파일에 이 채널의 에이전트가 없어서 채널을 건너뛰었어요.",
  "error.import.membersLeftOut": "{name}: 이 내보내기 파일에서 에이전트가 아닌 멤버는 제외했어요.",
  "error.import.leadNotMember": "{name}: 리드가 멤버가 아니어서 채널에 리드가 없어요.",
  "error.import.routineLimit": "{name}: 처음 {limit}개의 루틴만 가져왔어요.",
  "error.import.routineInvalid":
    '{name}: 루틴 "{routine}"은(는) 이름, 텍스트 또는 일정이 올바르지 않아서 건너뛰었어요.',
  "error.import.memoriesSkipped": "{name}: 비어 있거나 {limit}자보다 긴 메모리 {skipped}개를 건너뛰었어요.",
  "error.import.memoryLimit": "{name}: 처음 {limit}개의 메모리만 가져왔어요.",
  "error.import.manifestMissing": "내보내기 파일에 {manifest}이(가) 있어야 해요.",
  "error.import.skillFolderMissing": "{name}: 스킬 폴더 {skill}에 SKILL.md가 없어요.",
  "error.import.avatarSkipped": "{name}: 아바타가 512 KB 이하의 PNG, JPEG 또는 WebP가 아니어서 건너뛰었어요.",
  "error.import.exportClosed": "내보내기 파일이 더 이상 열려 있지 않아요. 다시 선택해 주세요.",
  "error.import.agentNotInExport": "선택한 항목에 내보내기 파일에 없는 에이전트가 있어요.",
  "error.import.channelNotInExport": "선택한 항목에 내보내기 파일에 없는 채널이 있어요.",
  "error.import.serverAgentLimit": "서버당 에이전트는 최대 {limit}개까지 가능해요.",
  "error.import.exportChanged": "확인한 후 내보내기 파일이 변경되었어요. 다시 선택해 주세요.",
  "error.import.noMembersImported": "이 채널의 에이전트를 하나도 가져오지 못했어요.",
  "error.import.leadNotImported": "{name}: 리드를 가져오지 못해서 리드가 없어요.",
  "error.import.routineSkipped": '{name}: 루틴 "{routine}"을(를) 건너뛰었어요. {reason}',
  "error.import.fileRenamed": "{name}: {file}이(가) 이미 있어서 이 사본을 {saved}(으)로 저장했어요.",
  "error.import.fileSkipped": "{name}: 파일 {file}을(를) 건너뛰었어요. {reason}",
  "error.import.chooseZip": ".zip 파일을 선택해 주세요.",
  "error.import.unsafeFile": "내보내기 파일에 안전하지 않은 파일이 있어요: {name}",
  "error.import.tooManyFiles": "내보내기 파일은 파일 {limit}개 이하여야 해요.",
  "error.import.diskSpace":
    "{name}: 파일에 {size} GB의 여유 디스크 공간이 필요한데 여유 공간은 {free} GB예요. 공간을 확보한 뒤 에이전트를 다시 가져오세요.",
  "error.import.remoteExpandedTooLarge": "내보내기 파일은 압축을 풀었을 때 500 MB 이하, 파일 {limit}개 이하여야 해요.",
  "error.import.zipInvalid":
    "선택한 파일이 올바른 .zip이 아니에요. Grok Bot이 아직 저장 중이라면 잠시 기다린 후 다시 선택해 주세요.",
  "error.import.entryDamaged": "내보내기 파일 안의 파일이 손상되었어요.",
  "error.import.foldersSkipped": ".git 및 node_modules 폴더의 파일 {number}개는 제외돼요. 도구로 다시 만들 수 있어요.",
  "error.import.empty": "내보내기 파일이 비어 있어요.",
  "error.import.remoteZipTooLarge": "참여 중인 서버로 가져오려면 내보내기 파일이 100 MB 이하의 .zip이어야 해요.",
  "error.import.hostBusy": "서버가 다른 내보내기 파일을 읽고 있어요. 몇 분 후 다시 시도해 주세요.",
  "error.import.uploadDiskSpace":
    "내보낸 파일에는 서버 디스크 여유 공간이 {size}GB 필요하지만 {free}GB만 비어 있어요. 서버의 공간을 확보한 다음 내보낸 파일을 다시 선택해 주세요.",
  "error.import.remoteZipTooLargeOldHost":
    "이 서버는 100MB까지의 내보낸 파일만 받아요. 더 큰 파일을 가져오려면 서버의 OpenBot을 업데이트해 주세요.",
  "error.import.skillKept":
    '{name}: 서버에 이미 스킬 "{skill}"이(가) 있어서 에이전트가 그 스킬을 사용해요. 관리자에게 업데이트를 요청해 주세요.',
  "error.import.skillRenamed":
    '{name}: 스킬 "{skill}"의 이름이 다른 스킬의 이름과 너무 비슷해서 "{renamed}"(으)로 저장돼요.',
  "error.import.hermesNoProfiles":
    "이 폴더에는 Hermes 프로필이 없어요. config.yaml 또는 SOUL.md가 있는 Hermes 폴더를 선택해 주세요.",
  "error.import.hermesClosed": "Hermes 프로필이 더 이상 열려 있지 않아요. 다시 읽어 주세요.",
  "error.import.hermesProfileMissing": "선택한 항목에 읽지 않은 Hermes 프로필이 있어요.",
  "error.import.hermesSoulLong":
    "{name}: SOUL.md가 {limit}자보다 길어서 지침에는 앞부분만 유지했어요. 전체 파일은 imported/hermes/SOUL.md에 있어요.",
  "error.import.hermesSkillSkipped": '{name}: 스킬 "{skill}"을(를) 건너뛰었어요. {reason}',
  "error.import.hermesSkillCodeAdded": "프로필을 읽은 후에 코드가 추가되었어요. 허용하려면 프로필을 다시 읽어 주세요.",
  "error.import.hermesLinkNotSaved":
    "{name}: 이 프로필에서 만든 에이전트를 OpenBot이 저장하지 못해서, 다음 가져오기에서는 새 에이전트로 추가돼요.",
  "error.import.transferRemoteTooLarge":
    "참여 중인 서버용 이전 파일은 100 MB 이하여야 해요. 워크스페이스 파일을 끄거나 에이전트를 더 적게 내보내 주세요.",
  "error.import.transferNotFile": "이 파일은 OpenBot 이전 파일이 아니에요.",
  "error.import.transferNewer":
    "더 최신 버전의 OpenBot으로 만든 파일이에요. OpenBot을 업데이트한 후 다시 시도해 주세요.",
  "error.import.transferEmpty": "파일에 에이전트도 설정도 없어요.",
  "error.import.transferTooLarge":
    "이전 파일은 2 GB 이하, 파일 50,000개 이하여야 해요. 워크스페이스 파일을 끄거나 에이전트를 더 적게 내보내 주세요.",
  "error.import.transferOverLimit":
    "이전 파일은 64 GB 이하, 파일 500,000개 이하여야 해요. 워크스페이스 파일을 끄거나 에이전트를 더 적게 내보내 주세요.",
  "error.import.transferHostUpdate":
    "이 서버는 2 GB 이하, 파일 50,000개 이하의 이전 파일만 받아요. 더 큰 파일을 보내려면 서버를 업데이트해 주세요.",
  "error.import.transferAgentInvalid": "파일의 에이전트 {number}이(가) 올바르지 않아서 건너뛰었어요.",
  "error.import.transferSettingsInvalid": "파일의 앱 설정이 올바르지 않아서 가져오지 않았어요.",
  "error.import.transferModelMissing":
    '{name}: 모델 "{model}"을(를) 아직 여기서 사용할 수 없어서 에이전트가 기본 모델을 사용해요. 제공자가 준비되면 모델을 다시 선택해 주세요.',
  "error.import.transferSettingSkipped": "{name}을(를) 가져오지 않았어요. {reason}",
  "error.import.transferRunsSkipped": '{name}: 루틴 "{routine}"의 실행 기록은 가져오지 않아요.',
  "error.import.transferSharedSkillsSkipped": "공유 스킬을 읽을 수 없어서 파일에 포함되지 않았어요.",
  "error.import.transferSharedSkillsNotAdded": "파일의 공유 스킬을 이 서버에 추가할 수 없었어요.",
  "error.import.transferMemberPreferencesSkipped": {
    other: "멤버 {count}명의 선택을 저장할 수 없었어요.",
  },
  "error.import.transferSharedSkillExists": "이름이 같고 파일이 다른 공유 스킬이 이 서버에 이미 있어요.",
  "error.import.transferServerPreferencesSkipped": {
    other: "파일의 서버 환경설정 {count}개가 여기서 유효하지 않아 가져오지 않아요.",
  },
  "error.import.transferRoutineFlowSkipped": "가져오기에서 루틴 플로우 하나를 제외했어요. {reason}",
  "error.import.transferCustomAgentCommand":
    '{name}: 커스텀 에이전트는 명령을 실행하므로 가져오지 않았어요. 명령 "{command}"을(를) 확인한 후 설정에서 에이전트를 다시 추가해 주세요.',
  "error.import.transferSkillLimit":
    "{name}: 에이전트는 스킬을 {limit}개까지 가질 수 있어서, 스킬 {total}개 중 처음 {limit}개만 파일에 있어요.",
  "error.import.transferFilesGone": "내보내는 동안 파일 {number}개가 삭제되어 파일에 포함되지 않았어요.",
  "error.import.transferFileBusy":
    "다른 프로그램이 “{item}”을(를) 사용하고 있어서 내보내기에서 읽을 수 없어요. 그 프로그램을 닫은 다음 다시 시도해 주세요.",
  "error.import.transferFileNoAccess":
    "OpenBot에 “{item}”을(를) 읽을 권한이 없어요. 권한을 변경한 다음 다시 시도해 주세요.",
  "error.import.transferFilePathLong":
    "“{item}”의 경로가 너무 길어서 내보내기에서 읽을 수 없어요. 경로가 짧아지도록 옮기거나 이름을 바꾼 다음 다시 시도해 주세요.",
  "error.import.transferFileUnreadable":
    "내보내기에서 “{item}”을(를) 읽을 수 없어요. 이 항목을 사용하는 프로그램을 닫거나 이 폴더 밖으로 옮긴 다음 다시 시도해 주세요.",
  "error.import.transferProviderKey": "{name}: 설정에서 API 키를 다시 입력해 주세요.",
  "error.import.transferAgentEnv": "{name}: 설정에서 {names} 값을 다시 입력해 주세요.",
  "error.import.transferMcpValues":
    "{name}: MCP 서버를 꺼진 상태로 추가했어요. 명령을 확인하고 값과 전체 주소를 다시 입력한 후 마켓플레이스, 앱에서 켜 주세요.",
  "error.import.transferMcpSignIn":
    "{name}: 앱을 꺼진 상태로 추가했어요. 다시 연결한 후 마켓플레이스, 앱에서 켜 주세요.",
  "error.import.transferValuesCleared":
    "{name}: 비밀 정보가 들어 있을 수 있는 값을 인수 또는 주소에서 제거했어요. 설정에서 다시 입력해 주세요.",
  "error.import.transferSharedKept": "공유 폴더의 파일 {number}개는 이미 여기에 있어서 그대로 두었어요.",
  "error.import.transferPartSkipped":
    "파일의 일부를 가져오지 못했어요. 나머지 부분은 이 서버에 있으니 파일을 다시 가져오지 마세요.",
} as const satisfies PartialTranslation<typeof source>;

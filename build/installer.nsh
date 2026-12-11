; electron-builder includes this file in the NSIS installer. Its `protocols` setting registers the
; openbot:// scheme only on macOS and Linux, so the installer writes the Windows key itself.
; The application writes the same key at each start (`src/main/index.ts`).

; A chosen folder such as D:\OpenBot inherits Modify rights for "Authenticated Users" from the drive
; root, so another account could replace OpenBot.exe. Give access only to this user, SYSTEM and
; Administrators, as %LOCALAPPDATA% does, and reset the files to inherit it. This runs before the
; files are copied at each install and update, because an update deletes the folder. The installer
; makes the folder, so this user owns it and icacls can change it. On a drive with no ACLs, such as
; exFAT, icacls fails and the install continues.
!macro openBotRestrictInstallDirectory
  Push $0
  Push $1
  ReadEnvStr $0 USERDOMAIN
  ReadEnvStr $1 USERNAME
  nsExec::ExecToLog '"$SYSDIR\icacls.exe" "$INSTDIR" /inheritance:r /grant:r "*S-1-5-18:(OI)(CI)F" "*S-1-5-32-544:(OI)(CI)F" "$0\$1:(OI)(CI)F" /Q'
  Pop $0
  ${if} $0 == 0
    nsExec::ExecToLog '"$SYSDIR\icacls.exe" "$INSTDIR\*" /reset /T /C /Q'
    Pop $0
  ${endIf}
  Pop $1
  Pop $0
!macroend

!macro openBotStartRestoredApp
  ReadRegStr $1 SHCTX "${INSTALL_REGISTRY_KEY}" InstallLocation
  ${if} ${isUpdated}
  ${andIf} ${isForceRun}
  ${andIf} $1 != ""
  ${andIf} ${FileExists} "$1\${APP_EXECUTABLE_FILENAME}"
  ${andIf} ${FileExists} "$1\resources\app.asar"
    HideWindow
    ${StdUtils.ExecShellAsUser} $0 "$1\${APP_EXECUTABLE_FILENAME}" "open" ""
  ${endIf}
!macroend

; This replaces the check after the earlier version is removed, so it keeps that check first.
!macro customUnInstallCheck
  ${if} ${Errors}
    DetailPrint `Uninstall was not successful. Not able to launch uninstaller!`
  ${elseIf} $R0 != 0
    MessageBox MB_OK|MB_ICONEXCLAMATION "$(uninstallFailed): $R0"
    DetailPrint `Uninstall was not successful. Uninstaller error code: $R0.`
    SetErrorLevel 2
    !insertmacro openBotStartRestoredApp
    Quit
  ${endIf}
  CreateDirectory "$INSTDIR"
  !insertmacro openBotRestrictInstallDirectory
!macroend

!macro customInstall
  WriteRegStr SHCTX "Software\Classes\openbot" "" "URL:OpenBot invitations"
  WriteRegStr SHCTX "Software\Classes\openbot" "URL Protocol" ""
  WriteRegStr SHCTX "Software\Classes\openbot\DefaultIcon" "" "$appExe,0"
  WriteRegStr SHCTX "Software\Classes\openbot\shell\open\command" "" '"$appExe" "%1"'
  !insertmacro openBotRemoveAppFromDataFolder
  !insertmacro openBotRemoveAppAboveInstallDirectory
!macroend

; OpenBot keeps the agent workspaces in %USERPROFILE%\OpenBot (`src/backend/agent-store.ts`) and its
; user data in %APPDATA%\OpenBot (`app.setName` in `src/main/index.ts`). The uninstaller deletes the
; installation folder, and an update moves each file in it to a temporary folder that it then
; deletes. An installation folder must not be one of these folders or a folder that holds one.
; Sets OUT to "1" when the folder in the variable PATH is such a folder, otherwise to "0". A
; trailing backslash is removed from PATH. OUT must not be PATH, $R8 or $R9.
!macro openBotHoldsUserData PATH OUT
  Push $R8
  Push $R9
  StrCpy ${OUT} "0"
  StrCpy $R9 ${PATH} 1 -1
  ${if} $R9 == "\"
    StrCpy ${PATH} ${PATH} -1
  ${endIf}
  ${if} ${PATH} != ""
    !insertmacro openBotHolds ${PATH} "$PROFILE\OpenBot" ${OUT}
    !insertmacro openBotHolds ${PATH} "$APPDATA\OpenBot" ${OUT}
  ${endIf}
  Pop $R9
  Pop $R8
!macroend

!macro openBotHolds PATH FOLDER OUT
  StrLen $R9 ${PATH}
  StrCpy $R8 "${FOLDER}" $R9
  ${if} $R8 == ${PATH}
    StrCpy $R8 "${FOLDER}" 1 $R9
    ${if} $R8 == ""
    ${orIf} $R8 == "\"
      StrCpy ${OUT} "1"
    ${endIf}
  ${endIf}
!macroend

!ifndef BUILD_UNINSTALLER
  ; "1" when the registry names an earlier installation in a folder with user data.
  Var openBotRegisteredInDataFolder
  ; The folder with user data that holds an earlier OpenBot.exe. The update removes that copy.
  Var openBotDataFolderInstall

  ; The assisted installer accepted a folder that did not exist yet, so a first installation could go
  ; to %USERPROFILE%\OpenBot, and the app then made the agent folders in it. The earlier uninstaller
  ; would move them with the app files and delete them, or it stops the update with "Failed to
  ; uninstall old application files". Do not run that uninstaller: `customCheckAppRunning` removes its
  ; registry entry, and `customInstall` removes only the app files. A copy whose registry entry is
  ; already gone, for example after an install that stopped, is removed too. An update installs in the
  ; default folder: this macro sets it for a silent run, and in a visible run the page after the folder
  ; page (`customPageAfterChangeDir`) refuses the folder with user data.
  !macro customInit
    ReadRegStr $1 SHCTX "${INSTALL_REGISTRY_KEY}" InstallLocation
    !insertmacro openBotHoldsUserData $1 $0
    ${if} $0 == "1"
      StrCpy $openBotRegisteredInDataFolder "1"
      ${if} ${FileExists} "$1\${APP_EXECUTABLE_FILENAME}"
        StrCpy $openBotDataFolderInstall $1
      ${endIf}
    ${elseIf} ${FileExists} "$PROFILE\OpenBot\${APP_EXECUTABLE_FILENAME}"
      StrCpy $openBotDataFolderInstall "$PROFILE\OpenBot"
    ${elseIf} ${FileExists} "$APPDATA\OpenBot\${APP_EXECUTABLE_FILENAME}"
      StrCpy $openBotDataFolderInstall "$APPDATA\OpenBot"
    ${endIf}
    !insertmacro openBotHoldsUserData $INSTDIR $0
    ${if} $0 == "1"
      StrCpy $INSTDIR "$LocalAppData\Programs\${APP_FILENAME}"
    ${endIf}
    ${if} $openBotRegisteredInDataFolder != "1"
    ${andIf} $1 != ""
    ${andIf} ${FileExists} "$1\*.*"
      Push $1
      !insertmacro openBotStopWhenTempDriveIsFull
    ${endIf}
  !macroend

  LangString openBotUpdateSpace 1033 "There is not enough free space on drive $R8 to update ${PRODUCT_NAME}. Free at least $R9 MB on this drive, then try again."
  LangString openBotUpdateSpace 1031 "Auf Laufwerk $R8 ist nicht genug freier Speicherplatz, um ${PRODUCT_NAME} zu aktualisieren. Gib mindestens $R9 MB auf diesem Laufwerk frei und versuche es dann erneut."
  LangString openBotUpdateSpace 1036 "Il n'y a pas assez d'espace libre sur le lecteur $R8 pour mettre à jour ${PRODUCT_NAME}. Libérez au moins $R9 Mo sur ce lecteur, puis réessayez."
  LangString openBotUpdateSpace 3082 "No hay suficiente espacio libre en la unidad $R8 para actualizar ${PRODUCT_NAME}. Libera al menos $R9 MB en esta unidad y vuelve a intentarlo."
  LangString openBotUpdateSpace 2052 "驱动器 $R8 上的可用空间不足，无法更新 ${PRODUCT_NAME}。请在此驱动器上至少释放 $R9 MB，然后重试。"
  LangString openBotUpdateSpace 1028 "磁碟機 $R8 上的可用空間不足，無法更新 ${PRODUCT_NAME}。請在此磁碟機上至少釋放 $R9 MB，然後再試一次。"
  LangString openBotUpdateSpace 1041 "ドライブ $R8 の空き容量が不足しているため、${PRODUCT_NAME} を更新できません。このドライブで $R9 MB 以上の空き容量を確保してから、もう一度お試しください。"
  LangString openBotUpdateSpace 1042 "드라이브 $R8 의 여유 공간이 부족하여 ${PRODUCT_NAME} 을(를) 업데이트할 수 없습니다. 이 드라이브에서 $R9 MB 이상을 확보한 후 다시 시도하세요."
  LangString openBotUpdateSpace 1040 "Lo spazio libero sull'unità $R8 non è sufficiente per aggiornare ${PRODUCT_NAME}. Libera almeno $R9 MB su questa unità, quindi riprova."
  LangString openBotUpdateSpace 1043 "Er is niet genoeg vrije ruimte op station $R8 om ${PRODUCT_NAME} bij te werken. Maak ten minste $R9 MB vrij op dit station en probeer het opnieuw."
  LangString openBotUpdateSpace 1030 "Der er ikke nok ledig plads på drevet $R8 til at opdatere ${PRODUCT_NAME}. Frigør mindst $R9 MB på dette drev, og prøv derefter igen."
  LangString openBotUpdateSpace 1053 "Det finns inte tillräckligt med ledigt utrymme på enheten $R8 för att uppdatera ${PRODUCT_NAME}. Frigör minst $R9 MB på den här enheten och försök sedan igen."
  LangString openBotUpdateSpace 1044 "Det er ikke nok ledig plass på stasjonen $R8 til å oppdatere ${PRODUCT_NAME}. Frigjør minst $R9 MB på denne stasjonen, og prøv deretter på nytt."
  LangString openBotUpdateSpace 1035 "Asemalla $R8 ei ole tarpeeksi vapaata tilaa ${PRODUCT_NAME} -päivitykseen. Vapauta tältä asemalta vähintään $R9 Mt ja yritä sitten uudelleen."
  LangString openBotUpdateSpace 1049 "На диске $R8 недостаточно свободного места для обновления ${PRODUCT_NAME}. Освободите на этом диске не менее $R9 МБ и повторите попытку."
  LangString openBotUpdateSpace 2070 "Não existe espaço livre suficiente na unidade $R8 para atualizar o ${PRODUCT_NAME}. Liberte pelo menos $R9 MB nesta unidade e tente novamente."
  LangString openBotUpdateSpace 1046 "Não há espaço livre suficiente na unidade $R8 para atualizar o ${PRODUCT_NAME}. Libere pelo menos $R9 MB nesta unidade e tente novamente."
  LangString openBotUpdateSpace 1045 "Na dysku $R8 jest za mało wolnego miejsca, aby zaktualizować ${PRODUCT_NAME}. Zwolnij co najmniej $R9 MB na tym dysku, a następnie spróbuj ponownie."
  LangString openBotUpdateSpace 1058 "На диску $R8 недостатньо вільного місця для оновлення ${PRODUCT_NAME}. Звільніть на цьому диску щонайменше $R9 МБ і спробуйте ще раз."
  LangString openBotUpdateSpace 1029 "Na jednotce $R8 není dost volného místa pro aktualizaci aplikace ${PRODUCT_NAME}. Uvolněte na této jednotce alespoň $R9 MB a zkuste to znovu."
  LangString openBotUpdateSpace 1051 "Na jednotke $R8 nie je dostatok voľného miesta na aktualizáciu aplikácie ${PRODUCT_NAME}. Uvoľnite na tejto jednotke aspoň $R9 MB a skúste to znova."
  LangString openBotUpdateSpace 1038 "A(z) $R8 meghajtón nincs elég szabad hely a(z) ${PRODUCT_NAME} frissítéséhez. Szabadítson fel legalább $R9 MB helyet ezen a meghajtón, majd próbálja újra."
  LangString openBotUpdateSpace 1025 "لا توجد مساحة خالية كافية على محرك الأقراص $R8 لتحديث ${PRODUCT_NAME}. حرّر $R9 ميغابايت على الأقل على محرك الأقراص هذا، ثم حاول مرة أخرى."
  LangString openBotUpdateSpace 1055 "$R8 sürücüsünde ${PRODUCT_NAME} uygulamasını güncellemek için yeterli boş alan yok. Bu sürücüde en az $R9 MB yer açın ve yeniden deneyin."
  LangString openBotUpdateSpace 1054 "พื้นที่ว่างในไดรฟ์ $R8 ไม่เพียงพอสำหรับอัปเดต ${PRODUCT_NAME} โปรดเพิ่มพื้นที่ว่างในไดรฟ์นี้อย่างน้อย $R9 MB แล้วลองอีกครั้ง"
  LangString openBotUpdateSpace 1066 "Không đủ dung lượng trống trên ổ đĩa $R8 để cập nhật ${PRODUCT_NAME}. Hãy giải phóng ít nhất $R9 MB trên ổ đĩa này, sau đó thử lại."

  !macro openBotStopWhenTempDriveIsFull
    Exch $0
    Push $1
    Push $2
    Push $3
    Push $4
    Push $R8
    Push $R9
    System::Call 'kernel32::GetVolumePathNameW(w "$TEMP", w .r1, i ${NSIS_MAX_STRLEN}) i.r3'
    System::Call 'kernel32::GetVolumePathNameW(w "$0", w .r2, i ${NSIS_MAX_STRLEN}) i.r4'
    ${if} $3 != 0
    ${andIf} $4 != 0
    ${andIf} $1 != $2
      System::Call 'kernel32::GetDiskFreeSpaceExW(w "$TEMP", *l .r2, p 0, p 0) i.r3'
      ${if} $3 != 0
        System::Int64Op $2 / 1024
        Pop $2
        ClearErrors
        FileOpen $3 "$EXEPATH" r
        ${if} ${Errors}
          StrCpy $4 0
        ${else}
          FileSeek $3 0 END $4
          FileClose $3
        ${endIf}
        System::Int64Op $4 / 1024
        Pop $4
        !ifdef APP_64_UNPACKED_SIZE
          System::Int64Op $4 + ${APP_64_UNPACKED_SIZE}
          Pop $4
        !endif
        ClearErrors
        ReadRegDWORD $3 SHCTX "${UNINSTALL_REGISTRY_KEY}" EstimatedSize
        ${if} ${Errors}
        ${orIf} $3 == ""
          StrCpy $3 0
        ${endIf}
        System::Int64Op $3 > $4
        Pop $R9
        ${if} $R9 == 1
          StrCpy $4 $3
        ${endIf}
        System::Int64Op $2 < $4
        Pop $R9
        ${if} $R9 == 1
          System::Int64Op $4 - $2
          Pop $R9
          System::Int64Op $R9 + 1023
          Pop $R9
          System::Int64Op $R9 / 1024
          Pop $R9
          StrCpy $R8 $1
          StrCpy $3 $R8 1 -1
          ${if} $3 == "\"
            StrCpy $R8 $R8 -1
          ${endIf}
          MessageBox MB_OK|MB_ICONEXCLAMATION "$(openBotUpdateSpace)" /SD IDOK
          ${if} ${isForceRun}
          ${andIf} ${FileExists} "$0\${APP_EXECUTABLE_FILENAME}"
            ${StdUtils.ExecShellAsUser} $3 "$0\${APP_EXECUTABLE_FILENAME}" "open" ""
          ${endIf}
          SetErrorLevel 2
          Quit
        ${endIf}
      ${endIf}
    ${endIf}
    Pop $R9
    Pop $R8
    Pop $4
    Pop $3
    Pop $2
    Pop $1
    Pop $0
  !macroend

  ; The installer runs this check before it removes the earlier version. It is the default check.
  ; When the registry names a folder with user data, the update closes the app there, so the check
  ; looks for the earlier OpenBot.exe only: a match on the folder would also stop the programs that
  ; agents run from their workspaces. Then the registry no longer names that installation, so
  ; `uninstallOldVersion` does not run its uninstaller. The uninstaller keeps the default check.
  !macro customCheckAppRunning
    !insertmacro IS_POWERSHELL_AVAILABLE
    ${if} $openBotRegisteredInDataFolder == "1"
    ${andIf} $openBotDataFolderInstall != ""
      Push $INSTDIR
      StrCpy $INSTDIR "$openBotDataFolderInstall\${APP_EXECUTABLE_FILENAME}"
    ${endIf}
    !insertmacro _CHECK_APP_RUNNING
    ${if} $openBotRegisteredInDataFolder == "1"
      ${if} $openBotDataFolderInstall != ""
        Pop $INSTDIR
      ${endIf}
      DeleteRegKey SHCTX "${UNINSTALL_REGISTRY_KEY}"
      !ifdef UNINSTALL_REGISTRY_KEY_2
        DeleteRegKey SHCTX "${UNINSTALL_REGISTRY_KEY_2}"
      !endif
      DeleteRegValue SHCTX "${INSTALL_REGISTRY_KEY}" InstallLocation
    ${endIf}
  !macroend

  ; electron-builder includes these for the default check only, and that check needs them.
  !include "getProcessInfo.nsh"
  Var pid
!endif

; After the new copy is installed, delete the earlier app from the folder with user data.
!macro openBotRemoveAppFromDataFolder
  ${if} $openBotDataFolderInstall != ""
    !insertmacro openBotRemoveAppFiles $openBotDataFolderInstall
  ${endIf}
!macroend

; An installation in the default folder whose registry entry is gone, for example after an update
; that stopped, is installed again in an OpenBot subfolder (`openBotSafeInstallDirectory`). The
; earlier copy stays in the default folder, often with files missing, and no update reaches it. Its
; login item and shortcuts then open a copy that fails at start. Delete its app files. Only this
; user has the default folder, and it holds only OpenBot.
!macro openBotRemoveAppAboveInstallDirectory
  ${if} $INSTDIR == "$LocalAppData\Programs\${APP_FILENAME}\${APP_FILENAME}"
  ${andIf} ${FileExists} "$LocalAppData\Programs\${APP_FILENAME}\${APP_EXECUTABLE_FILENAME}"
    !insertmacro openBotRemoveAppFiles "$LocalAppData\Programs\${APP_FILENAME}"
  ${endIf}
!macroend

; Only the files and folders that an OpenBot installation has are deleted from FOLDER, so the agent
; folders stay. A file that Windows still holds stays too; it does not stop the update. The login
; item names the executable (`src/main/login-item.ts`), and Electron calls it by the AppUserModelId:
; point it at the new copy, or OpenBot no longer opens at sign-in.
!macro openBotRemoveAppFiles FOLDER
  Push $0
  Push $1
  Push $2
  StrCpy $0 ${FOLDER}
  ReadRegStr $1 HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "${APP_ID}"
  ${StrContains} $2 "$0\${APP_EXECUTABLE_FILENAME}" $1
  ${if} $2 != ""
    WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "${APP_ID}" '"$appExe"'
  ${endIf}
  Delete "$0\${APP_EXECUTABLE_FILENAME}"
  Delete "$0\${UNINSTALL_FILENAME}"
  Delete "$0\uninstallerIcon.ico"
  Delete "$0\chrome_100_percent.pak"
  Delete "$0\chrome_200_percent.pak"
  Delete "$0\resources.pak"
  Delete "$0\d3dcompiler_47.dll"
  Delete "$0\dxcompiler.dll"
  Delete "$0\dxil.dll"
  Delete "$0\ffmpeg.dll"
  Delete "$0\libEGL.dll"
  Delete "$0\libGLESv2.dll"
  Delete "$0\vk_swiftshader.dll"
  Delete "$0\vk_swiftshader_icd.json"
  Delete "$0\vulkan-1.dll"
  Delete "$0\icudtl.dat"
  Delete "$0\snapshot_blob.bin"
  Delete "$0\v8_context_snapshot.bin"
  Delete "$0\LICENSE.electron.txt"
  Delete "$0\LICENSES.chromium.html"
  RMDir /r "$0\locales"
  RMDir /r "$0\resources"
  Pop $2
  Pop $1
  Pop $0
!macroend

; An update runs the old uninstaller first. Keep the key then, so that links work during the update.
; Delete the key only when it still opens this copy. Another copy can own it now.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    Push $0
    ReadRegStr $0 SHCTX "Software\Classes\openbot\shell\open\command" ""
    ${if} $0 == '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" "%1"'
      DeleteRegKey SHCTX "Software\Classes\openbot"
    ${endIf}
    Pop $0
  ${endIf}
!macroend

; OpenBot installs for the current user only. The application writes the openbot:// key in HKCU at
; each start, and an update finds only one installation. This skips the "All users" page.
!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend

; The app starts an update visibly (`src/main/update-service.ts`), so the user sees the progress page
; until the new version opens. An update skips every other page; the earlier uninstaller deletes
; OpenBot.exe before the new files are copied, and a silent update gave no sign of that. This is the
; default finish page of the assisted installer, but in an update it opens the app at once and skips
; the page, which also closes the installer. The installer opens the app by itself only in a silent run.
!macro customFinishPage
  Function StartApp
    ${if} ${isUpdated}
      StrCpy $1 "--updated"
    ${else}
      StrCpy $1 ""
    ${endif}
    ${StdUtils.ExecShellAsUser} $0 "$launchLink" "open" "$1"
  FunctionEnd

  Function openBotSkipFinishPageInUpdate
    ${if} ${isUpdated}
      ${if} ${isForceRun}
        ; Otherwise the app window opens behind the installer window.
        HideWindow
        Call StartApp
      ${endIf}
      Abort
    ${endIf}
  FunctionEnd

  !define MUI_PAGE_CUSTOMFUNCTION_PRE openBotSkipFinishPageInUpdate
  !define MUI_FINISHPAGE_RUN
  !define MUI_FINISHPAGE_RUN_FUNCTION "StartApp"
  !insertmacro MUI_PAGE_FINISH
!macroend

; The uninstaller and each update delete the whole installation folder. electron-builder adds an
; OpenBot subfolder only when the chosen path does not contain "OpenBot", so a choice such as
; %USERPROFILE%\OpenBot (the agent workspaces) or %APPDATA%\OpenBot (the user data) would be
; deleted. Another account can also make a folder first and keep its rights on it. Use only a folder
; that does not exist or that holds this user's earlier installation. Until then, add an OpenBot
; subfolder. The app makes %USERPROFILE%\OpenBot only at its first start, so that folder can also not
; exist yet: use the default folder for it and for a folder that holds it. The page shows nothing;
; Abort skips it. In a visible update, the install mode page has set the folder from the registry
; again, so this page uses the folder that `customInit` uses for a silent update.
!macro customPageAfterChangeDir
  !include FileFunc.nsh

  Page custom openBotSafeInstallDirectory

  Function openBotSafeInstallDirectory
    Push $0
    Push $1
    ${if} ${isUpdated}
      !insertmacro openBotHoldsUserData $INSTDIR $0
      ${if} $0 == "1"
        StrCpy $INSTDIR "$LocalAppData\Programs\${APP_FILENAME}"
      ${endIf}
      Pop $1
      Pop $0
      Abort
    ${endIf}
    ReadRegStr $1 HKCU "${INSTALL_REGISTRY_KEY}" InstallLocation
    StrCpy $0 $INSTDIR 1 -1
    ${if} $0 == "\"
      StrCpy $INSTDIR $INSTDIR -1
    ${endIf}
    ${StrContains} $0 "${APP_FILENAME}" $INSTDIR
    ${if} $0 == ""
      StrCpy $INSTDIR "$INSTDIR\${APP_FILENAME}"
    ${endIf}
    !insertmacro openBotHoldsUserData $INSTDIR $0
    ${if} $0 == "1"
      StrCpy $INSTDIR "$LocalAppData\Programs\${APP_FILENAME}"
    ${endIf}
    ${do}
      ${if} $INSTDIR == $1
        ${exitDo}
      ${endIf}
      ${DirState} "$INSTDIR" $0
      ${if} $0 == -1
        ${exitDo}
      ${endIf}
      StrCpy $INSTDIR "$INSTDIR\${APP_FILENAME}"
    ${loop}
    Pop $1
    Pop $0
    Abort
  FunctionEnd
!macroend

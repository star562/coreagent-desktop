; CoreAgent NSIS hooks (wired via nsis.include in scripts/package_desktop.mjs).
;
; Two independent causes make the stock installer show "cannot be closed":
;  1. The running-app check only terminates CoreAgent.exe; the runtime's
;     node.exe children keep locking files under the install dir.
;  2. Even with every process gone, extractUsing7za's CopyFiles /SILENT cannot
;     overwrite read-only destinations. pnpm store hardlinks in node_modules
;     carry the read-only bit, so the copy fails and retries into the dialog.
; We kill the process tree, sweep orphans by path, then clear the read-only
; attribute recursively with attrib before the check / extraction runs.

!macro coreagentStopPreviousInstance
  ; Kill the app plus its whole child tree (runtime node.exe included).
  nsExec::ExecToStack 'taskkill /F /IM CoreAgent.exe /T'
  Pop $0
  Pop $1
  ; Sweep orphaned children (parent already dead) by executable path, scoped
  ; to the previous install dir so unrelated node processes are untouched.
  nsExec::ExecToStack "powershell -NoProfile -ExecutionPolicy Bypass -Command $\"$$ErrorActionPreference='SilentlyContinue'; Get-Process | Where-Object { $$_.Name -eq 'CoreAgent' -or ($$_.Path -and $$_.Path -like '$INSTDIR\*') } | Stop-Process -Force -ErrorAction SilentlyContinue$\""
  Pop $0
  Pop $1
!macroend

!macro coreagentClearReadOnly
  ; CopyFiles /SILENT (and the uninstaller's RMDir) fail on read-only targets.
  ; pnpm hardlinks are read-only, so strip the bit across the whole old tree.
  ; attrib is a native Windows command; /S recurses, /D includes directories.
  nsExec::ExecToStack 'attrib -R "$INSTDIR\*.*" /S /D'
  Pop $0
  Pop $1
  ; Let Windows release file handles before the check / extraction.
  Sleep 2000
!macroend

!macro coreagentSkipOldUninstaller
  ; The stock upgrade flow (uninstallOldVersion) silently ExecWait's the OLD
  ; uninstaller. Older builds' uninstallers cannot delete read-only pnpm files
  ; and return non-zero, so the loop retries 5x and shows "cannot be closed";
  ; retry never succeeds and only a manual uninstall first helps. We have
  ; already killed the process tree and cleared read-only above, so the new
  ; files can be written directly. Unregister the old uninstaller so
  ; uninstallOldVersion reads an empty UninstallString and no-ops (no dialog,
  ; no slow failing-uninstaller loop). registryAddInstallInfo re-adds the key.
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}"
  DeleteRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_GUID}"
  DeleteRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_GUID}"
!macroend

!macro customInit
  !insertmacro coreagentStopPreviousInstance
  !insertmacro coreagentClearReadOnly
!macroend

; Replace the stock running-app check (which pops appRunning / appCannotBeClosed
; MessageBoxes). Runs at install-section start with the final $INSTDIR, after
; the directory page, so re-run cleanup here and never prompt: the extraction
; step has its own retry / direct-extract fallback for any residual lock.
!macro customCheckAppRunning
  !insertmacro coreagentStopPreviousInstance
  !insertmacro coreagentClearReadOnly
  !insertmacro coreagentSkipOldUninstaller
!macroend

!macro customUnInit
  !insertmacro coreagentStopPreviousInstance
  !insertmacro coreagentClearReadOnly
!macroend

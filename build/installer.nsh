; ============================================================================
;  installer.nsh — pasos propios del instalador NSIS de MasterHotel SaaS (electron-builder: nsis.include)
; ============================================================================
; Hasta la 3.4.2 el paquete de escritorio llevaba por error node_modules\@capacitor (archivos de compilación de
; Android con rutas de más de 260 caracteres). Ni el desinstalador de la versión anterior ni el instalador podían
; borrarlos o reemplazarlos, y el instalador terminaba en "No se puede cerrar MasterHotel-SaaS" aunque la app estuviera
; cerrada. Antes de desinstalar la versión anterior se borra esa carpeta con "\\?\" (ruta larga). Desde la 3.4.3 el
; paquete ya no la incluye.
!macro mhBorrarCapacitor DIR
  IfFileExists "${DIR}\resources\app.asar.unpacked\node_modules\@capacitor\*.*" 0 +3
    nsExec::Exec `"$SYSDIR\cmd.exe" /c rd /s /q "\\?\${DIR}\resources\app.asar.unpacked\node_modules\@capacitor"`
    Pop $0
!macroend

!macro customInit
  ; instalación por usuario (oneClick, perMachine:false): siempre en %LOCALAPPDATA%\Programs\masterhotel-saas
  !insertmacro mhBorrarCapacitor "$LOCALAPPDATA\Programs\masterhotel-saas"
!macroend

; Hasta la 3.4.2 el acceso directo se llamaba "MasterHotel", igual que el del cliente on-premise. Desde la 3.4.3 es
; "MasterHotel SaaS". Se borra el "MasterHotel" viejo SOLO si apunta a la app SaaS (el del on-premise no se toca).
!macro customInstall
  nsExec::Exec `"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -ExecutionPolicy Bypass -Command "$$w = New-Object -ComObject WScript.Shell; foreach ($$f in @('$DESKTOP\MasterHotel.lnk', '$SMPROGRAMS\MasterHotel.lnk')) { if ((Test-Path -LiteralPath $$f) -and ($$w.CreateShortcut($$f).TargetPath -like '*\masterhotel-saas\*')) { Remove-Item -LiteralPath $$f -Force } }"`
  Pop $0
!macroend

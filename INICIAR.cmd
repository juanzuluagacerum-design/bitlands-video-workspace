@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if not errorlevel 1 (
  node scripts\launch.mjs %*
  if errorlevel 1 pause
  exit /b
)
for /f "usebackq delims=" %%N in (`powershell -NoProfile -Command "$candidates = @(Get-ChildItem -Path ($env:ProgramFiles + '\WindowsApps\OpenAI.CodexPrimaryRuntime.*\dependencies\node\bin\node.exe') -ErrorAction SilentlyContinue); if ($candidates.Count -gt 0) { $candidates[-1].FullName }"`) do set "VIDLANZE_NODE=%%N"
if defined VIDLANZE_NODE (
  "%VIDLANZE_NODE%" scripts\launch.mjs %*
  if errorlevel 1 pause
) else (
  echo No se encontro Node.js. Instala Node.js 22.12 o superior desde https://nodejs.org/
  pause
)
endlocal

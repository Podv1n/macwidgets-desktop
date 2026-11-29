@echo off
setlocal
set "EXE=%~dp0src-tauri\target\release\macwidgets.exe"
if not exist "%EXE%" (
  echo Release build not found.
  echo Run this once in the project folder:  npm run tauri build
  pause
  exit /b 1
)
start "" "%EXE%"

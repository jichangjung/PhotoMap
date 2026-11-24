@echo off
rem PhotoMap launcher. Double-click (or use the desktop shortcut) to start.
rem Starts the local server and opens the browser. If PhotoMap is already
rem running, it only opens the browser.
rem Photos are stored per address, so PhotoMap always uses port 5173.
chcp 65001 >nul
title PhotoMap
cd /d "%~dp0"

netstat -ano | findstr /r /c:":5173 .*LISTENING" >nul
if not errorlevel 1 (
  start "" http://localhost:5173/
  exit /b 0
)

if not exist node_modules (
  echo 처음 실행이라 필요한 파일을 설치합니다...
  call npm install
  if errorlevel 1 (
    echo 설치에 실패했습니다. 이 창의 메시지를 확인해 주세요.
    pause
    exit /b 1
  )
)

echo PhotoMap이 실행 중입니다. 이 창을 닫으면 PhotoMap이 종료됩니다.
call npm run dev -- --open
if errorlevel 1 pause

@echo off
cd /d "%~dp0"
set ELECTRON_RUN_AS_NODE=
if exist "release\win-unpacked\Branesti_Zile_Supravietuite.exe" (
  start "" "release\win-unpacked\Branesti_Zile_Supravietuite.exe"
) else (
  npm run app
)

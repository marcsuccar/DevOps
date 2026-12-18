@echo off
setlocal
cd /d "%~dp0"
node -e "if(Number(process.versions.node.split('.')[0]) < 24)process.exit(1); require('node:sqlite')" >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 24 LTS with npm, then reopen this launcher.
  goto done
)
node -e "for(const dep of Object.keys(require('./package.json').dependencies))require.resolve(dep)" >nul 2>&1
if errorlevel 1 (
  echo Missing JavaScript dependencies. See INSTALL-WINDOWS.txt.
  goto done
)
ffmpeg -version >nul 2>&1
if errorlevel 1 goto missing
ffprobe -version >nul 2>&1
if errorlevel 1 goto missing
ffmpeg -hide_banner -filters 2>&1 | findstr /C:" ass " >nul
if errorlevel 1 goto missing
choice /C 12 /T 10 /D 1 /M "1 Start CaptionLeb    2 Create a NEW administrator and start"
if errorlevel 3 goto done
if errorlevel 2 goto owner
node windows-local.cjs
goto done
:owner
node windows-local.cjs --owner
goto done
:missing
echo Install FFmpeg with FFprobe and libass. See INSTALL-WINDOWS.txt.
:done
pause

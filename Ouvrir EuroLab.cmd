@echo off
setlocal
cd /d "%~dp0"
if not exist "dist\index.html" (
 echo Compiler EuroLab en suivant INSTALLATION.md avant le premier lancement.
 pause
 exit /b 1
)
set "RUNTIME=node.exe"
if exist "%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" set "RUNTIME=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
echo Ouvrez http://127.0.0.1:4173/ dans votre navigateur.
echo Pour arreter le serveur, utilisez Ctrl+C.
"%RUNTIME%" scripts\serve.mjs
pause

@echo off
setlocal EnableExtensions

set "APP_DIR=%~dp0"
set "PORT=3000"
set "URL=http://localhost:3000"

pushd "%APP_DIR%" || (
  echo No se pudo entrar a la carpeta del proyecto:
  echo "%APP_DIR%"
  pause
  exit /b 1
)

if not exist "package.json" (
  echo Este acceso debe estar dentro de:
  echo C:\Users\Astrid\Documents\polla-fpc
  echo.
  echo No se encontro package.json en:
  cd
  pause
  exit /b 1
)

powershell -NoProfile -ExecutionPolicy Bypass -Command "$listener = Get-NetTCPConnection -LocalPort %PORT% -State Listen -ErrorAction SilentlyContinue; if ($listener) { exit 0 }; exit 1"

if errorlevel 1 (
  echo Iniciando POLLA FPC en http://localhost:3000 ...
  start "POLLA FPC - servidor" /D "%APP_DIR%" cmd /k "npm.cmd run dev"
) else (
  echo POLLA FPC ya esta iniciado en http://localhost:3000
)

powershell -NoProfile -ExecutionPolicy Bypass -Command "$url = '%URL%'; for ($i = 0; $i -lt 45; $i++) { try { $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -ge 200) { exit 0 } } catch {}; Start-Sleep -Seconds 1 }; exit 1"

if errorlevel 1 (
  echo No se pudo confirmar respuesta HTTP en el tiempo esperado.
  echo Se abrira el navegador de todas formas.
)

start "" "%URL%"
popd
endlocal

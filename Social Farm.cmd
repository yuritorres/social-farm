@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Social Farm

where node >nul 2>nul
if errorlevel 1 (
  echo O Node.js não está instalado. Baixe a versão 24 ou mais recente em https://nodejs.org/pt-br/download
  echo Depois de instalar, abra este arquivo de novo.
  pause
  exit /b 1
)
node -e "process.exit(Number(process.versions.node.split('.')[0]) < 24 ? 1 : 0)"
if errorlevel 1 (
  echo Atualize o Node.js para a versão 24 ou mais recente em https://nodejs.org/pt-br/download
  pause
  exit /b 1
)
where pnpm >nul 2>nul
if errorlevel 1 (
  echo Instalando o pnpm...
  call npm install -g pnpm
  if errorlevel 1 goto falhou
)

call pnpm install --frozen-lockfile
if errorlevel 1 goto falhou
echo.
echo O painel vai abrir no navegador. Deixe esta janela aberta enquanto usar.
call pnpm dev --open
if errorlevel 1 goto falhou
exit /b 0

:falhou
echo.
echo Algo falhou. Leia a mensagem acima.
pause
exit /b 1

@echo off
echo ========================================
echo   CLINICA ESTETICA - Iniciando Servidor
echo ========================================
echo.

cd /d "%~dp0"

echo [1/3] Verificando Node.js...
node --version >nul 2>&1
if errorlevel 1 (
    echo ERRO: Node.js nao encontrado!
    echo Por favor, instale o Node.js de https://nodejs.org
    pause
    exit /b 1
)
node --version
echo.

echo [2/3] Verificando dependencias...
if not exist "node_modules" (
    echo Instalando dependencias...
    call npm install
    if errorlevel 1 (
        echo ERRO: Falha ao instalar dependencias!
        pause
        exit /b 1
    )
) else (
    echo Dependencias ja instaladas!
)
echo.

echo [3/3] Iniciando servidor...
echo.
echo ========================================
echo   Servidor iniciando na porta 3000
echo   Acesse: http://localhost:3000
echo ========================================
echo.
echo Pressione Ctrl+C para parar o servidor
echo.

node server.js


@echo off
echo ========================================
echo   Ollama Setup for Windows
echo ========================================
echo.

echo Checking if Ollama is installed...
ollama --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ Ollama is not installed or not in PATH
    echo Please install Ollama from: https://ollama.ai/download
    echo.
    pause
    exit /b 1
)

echo ✅ Ollama is installed
echo.

echo Checking Ollama service status...
ollama list >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ Ollama service is not running
    echo Starting Ollama service...
    start "" "C:\Users\%USERNAME%\AppData\Local\Ollama\ollama.exe"
    timeout /t 5 /nobreak >nul
    echo.
)

echo Checking available models...
ollama list
echo.

echo Checking if llama2:7b model is available...
ollama list | findstr "llama2:7b" >nul
if %errorlevel% neq 0 (
    echo ❌ Model llama2:7b not found
    echo Downloading llama2:7b model...
    ollama pull llama2:7b
    echo.
) else (
    echo ✅ Model llama2:7b is available
)

echo.
echo Testing Ollama API...
curl -s http://localhost:11434/api/tags >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ Ollama API is not accessible at http://localhost:11434
    echo Please ensure Ollama is running
) else (
    echo ✅ Ollama API is accessible
)

echo.
echo ========================================
echo   Setup Complete!
echo ========================================
echo.
echo Next steps:
echo 1. Start your backend: python -m uvicorn main:app --reload
echo 2. Test Ollama health: curl http://localhost:8000/health/ollama
echo 3. Start your frontend: npm start
echo.
pause

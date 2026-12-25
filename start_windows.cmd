@echo off
setlocal
cd /d "%~dp0"
echo === KRUCHOK - local server ===
if not exist "web\dist\index.html" (
  echo ERROR: web build not found. Extract the complete archive.
  pause
  exit /b 1
)
if not defined TESSERACT_CMD (
  where tesseract >nul 2>nul
  if errorlevel 1 (
    if exist "%ProgramFiles%\Tesseract-OCR\tesseract.exe" set "TESSERACT_CMD=%ProgramFiles%\Tesseract-OCR\tesseract.exe"
    if not defined TESSERACT_CMD if exist "%LOCALAPPDATA%\Programs\Tesseract-OCR\tesseract.exe" set "TESSERACT_CMD=%LOCALAPPDATA%\Programs\Tesseract-OCR\tesseract.exe"
  )
)
if not defined TESSERACT_CMD (
  where tesseract >nul 2>nul
  if errorlevel 1 (
    echo ERROR: Tesseract OCR is not installed or not on PATH.
    echo Install Tesseract 5.x for Windows. See README.md.
    pause
    exit /b 1
  )
)
if not exist ".venv\Scripts\python.exe" (
  py -3.12 -m venv .venv
  if errorlevel 1 py -3.11 -m venv .venv
  if errorlevel 1 python -m venv .venv
  if errorlevel 1 goto failed
)
".venv\Scripts\python.exe" -m pip install -r requirements-lock.txt
if errorlevel 1 goto failed
".venv\Scripts\python.exe" -c "from server.kruchok.ocr import ocr_status; from server.kruchok.classifier import model; from server.kruchok.saliency import onnx_model; assert ocr_status()['available']; assert model() and onnx_model(); print('OCR and ONNX models ready')"
if errorlevel 1 goto failed
echo.
echo Open in Chrome or Edge: http://127.0.0.1:8000
echo Extension folder: extension\dist
echo Press Ctrl+C to stop the server.
".venv\Scripts\python.exe" -m uvicorn server.kruchok.api:app --host 127.0.0.1 --port 8000 --no-access-log
if errorlevel 1 goto failed
exit /b 0
:failed
echo Startup failed. See error above and README.md.
pause
exit /b 1

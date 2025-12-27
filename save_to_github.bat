@echo off
echo ==========================================
echo      AUTO-SAVE TO GITHUB (PHYSICAL-LAB)
echo ==========================================

:: 1. Check status
git status

:: 2. Add all changes
echo.
echo [1/3] Adding files...
git add .

:: 3. Commit
echo.
echo [2/3] Committing...
set /p msg="Enter commit message (Press Enter for 'Auto-save'): "
if "%msg%"=="" set msg="Auto-save: %date% %time%"
git commit -m "%msg%"

:: 4. Push
echo.
echo [3/3] Pushing to GitHub...
git push origin main

echo.
if %errorlevel% neq 0 (
    echo [ERROR] Push failed. Please check your internet or credentials.
) else (
    echo [SUCCESS] Code saved to GitHub!
)
pause

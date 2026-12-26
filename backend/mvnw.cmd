@echo off
setlocal enabledelayedexpansion

REM Auto-select JDK 17 if JAVA_HOME is not set or lacks javac (e.g., JRE 8)
if not defined JAVA_HOME (
    if exist "%USERPROFILE%\.jdks\ms-17.0.20.1\bin\javac.exe" (
        set "JAVA_HOME=%USERPROFILE%\.jdks\ms-17.0.20.1"
    )
) else (
    if not exist "%JAVA_HOME%\bin\javac.exe" (
        if exist "%USERPROFILE%\.jdks\ms-17.0.20.1\bin\javac.exe" (
            set "JAVA_HOME=%USERPROFILE%\.jdks\ms-17.0.20.1"
        )
    )
)

REM Find Maven: prefer cached Maven 3.9.x wrapper distribution, then any cached Maven, then system mvn
set "MVN_CMD="
if exist "%USERPROFILE%\.m2\wrapper\dists" (
    for /f "delims=" %%F in ('dir /b /s "%USERPROFILE%\.m2\wrapper\dists\mvn.cmd" 2^>nul ^| findstr /i "apache-maven-3.9"') do (
        set "MVN_CMD=%%F"
    )
    if not defined MVN_CMD (
        for /f "delims=" %%F in ('dir /b /s "%USERPROFILE%\.m2\wrapper\dists\mvn.cmd" 2^>nul') do (
            set "MVN_CMD=%%F"
        )
    )
)

if not defined MVN_CMD (
    where mvn >nul 2>&1
    if !ERRORLEVEL!==0 (
        set "MVN_CMD=mvn"
    ) else (
        echo [ERROR] Khong tim thay Maven. Vui long cai dat Maven 3.9+ hoac chay tu IntelliJ IDEA.
        exit /b 1
    )
)

call "!MVN_CMD!" %*
exit /b %ERRORLEVEL%

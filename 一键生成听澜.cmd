@echo off
setlocal
pushd "%~dp0" || exit /b 1
set "CSC=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if not exist "%CSC%" (
  echo Windows x64 and .NET Framework 4.8 are required.
  goto failed
)
if not exist "dist" mkdir "dist"
"%CSC%" /nologo /codepage:65001 /target:winexe /platform:x64 /optimize+ /win32icon:Tinglan.ico /out:dist\TinglanBuilder.exe /r:System.dll /r:System.Core.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll BuilderCore.cs TinglanBuilder.cs
if errorlevel 1 goto failed
start "" "dist\TinglanBuilder.exe"
popd
exit /b 0
:failed
echo Please extract the complete project to a writable folder and close any running builder.
pause
popd
exit /b 1

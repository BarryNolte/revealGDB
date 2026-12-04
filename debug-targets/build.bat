@echo off
REM Build script for debug targets on Windows
REM Usage: build.bat [release|debug]

setlocal enabledelayedexpansion

set BUILD_TYPE=%1
if "%BUILD_TYPE%"=="" set BUILD_TYPE=debug

echo Building debug targets with CMAKE_BUILD_TYPE=%BUILD_TYPE%...

REM Check if cmake is available
where cmake >nul 2>nul
if errorlevel 1 (
  echo ERROR: cmake not found. Please install cmake.
  exit /b 1
)

REM Create build directory
if not exist "build" mkdir build
cd build

REM Run cmake configuration
echo Configuring with cmake...
cmake -G "Visual Studio 17 2022" -DCMAKE_BUILD_TYPE=%BUILD_TYPE% ..
if errorlevel 1 (
  echo ERROR: cmake configuration failed
  cd ..
  exit /b 1
)

REM Build all targets
echo Building targets...
cmake --build . --config %BUILD_TYPE%
if errorlevel 1 (
  echo ERROR: build failed
  cd ..
  exit /b 1
)

cd ..

echo.
echo Build completed successfully!
echo Binaries are in: debug-targets\build\bin\

#!/bin/bash
# Build script for debug targets on Unix-like systems (Linux, macOS)
# Usage: ./build.sh [release|debug]

set -e

BUILD_TYPE="${1:-debug}"

echo "Building debug targets with CMAKE_BUILD_TYPE=$BUILD_TYPE..."

# Check if cmake is available
if ! command -v cmake &> /dev/null; then
    echo "ERROR: cmake not found. Please install cmake."
    exit 1
fi

# Check if C/C++ compiler is available
if ! command -v cc &> /dev/null && ! command -v gcc &> /dev/null && ! command -v clang &> /dev/null; then
    echo "ERROR: No C compiler found (cc, gcc, or clang required)."
    exit 1
fi

if ! command -v c++ &> /dev/null && ! command -v g++ &> /dev/null && ! command -v clang++ &> /dev/null; then
    echo "ERROR: No C++ compiler found (c++, g++, or clang++ required)."
    exit 1
fi

# Create build directory
mkdir -p build
cd build

# Run cmake configuration
echo "Configuring with cmake..."
cmake -DCMAKE_BUILD_TYPE="$BUILD_TYPE" ..

# Build all targets
echo "Building targets..."
cmake --build .

cd ..

echo ""
echo "Build completed successfully!"
echo "Binaries are in: debug-targets/build/bin/"

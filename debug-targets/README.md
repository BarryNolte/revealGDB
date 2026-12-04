# revealGDB Debug Targets

This directory contains C/C++ test applications designed to be debugged with revealGDB. These targets exercise different debugging scenarios and feature sets.

## Overview

| Target | File | Language | Features Tested |
|--------|------|----------|-----------------|
| **hello-world** | hello-world.c | C | Basic stepping, function calls, variable inspection |
| **data-types** | data-types.c | C | Structs, unions, arrays, primitive types |
| **memory-operations** | memory-operations.cpp | C++ | Heap allocation, pointers, linked lists, dereferencing |
| **recursion-stack** | recursion-stack.c | C | Call stack, recursive functions, frame switching |
| **threads** | threads.cpp | C++ | Multi-threading, thread management, synchronization |
| **breakpoints** | breakpoints.c | C | Breakpoint management, conditional breaks, hit counts |
| **signal-handling** | signal-handling.c | C | Exception handling, error states, signal handling |
| **registers-operations** | registers-operations.c | C | Register inspection, bitwise operations, variable mapping |

## Building

### Prerequisites

- **CMake** 3.15 or later
- **C/C++ Compiler** (gcc, clang, or MSVC)
- **Debug Symbols** enabled (automatically configured)

### Windows

```powershell
cd debug-targets
.\build.bat debug
```

Output: `debug-targets/build/bin/Debug/*.exe`

### Linux / macOS

```bash
cd debug-targets
chmod +x build.sh
./build.sh debug
```

Output: `debug-targets/build/bin/*` (or `Debug/` subdirectory on some systems)

## Using Debug Targets with revealGDB

### Quick Start

1. Build the targets (see above)
2. Launch revealGDB (`npm run dev`)
3. Open the Connection dialog
4. Create a new connection profile:
   - **Target**: `localhost:1234` (or your GDB server address)
   - **Program**: Select one of the built executables
5. Connect and start debugging

### Manual GDB Connection

If you want to debug directly:

```bash
# Terminal 1: Start GDB server
gdbserver :1234 ./build/bin/Debug/hello-world.exe

# Terminal 2: Connect with revealGDB
# Use Connection dialog to connect to localhost:1234
```

### Direct GDB Debugging (without server)

```bash
gdb ./build/bin/Debug/hello-world.exe
(gdb) break main
(gdb) run
(gdb) step
# ... debug interactively
```

## Test Scenarios

### hello-world.c
Best for:
- Learning basic stepping operations
- Understanding function call navigation
- Simple variable inspection

Breakpoint suggestions:
- Line with `printf("Starting...")`
- Inside `greet()` function
- Inside `add()` function

### data-types.c
Best for:
- Testing locals pane with complex types
- Struct/union member expansion
- Array element viewing
- Type name display

Breakpoint suggestions:
- In each `inspect_*()` function
- After variable declarations
- Before printf statements

### memory-operations.cpp
Best for:
- Memory view and hex editor
- Pointer dereferencing
- Heap allocation inspection
- Linked list traversal

Breakpoint suggestions:
- In `LinkedList::add()`
- When `new` is called
- Before/after pointer assignment

### recursion-stack.c
Best for:
- Call stack validation
- Frame switching
- Local scope changes with recursion

Breakpoint suggestions:
- In `fibonacci()` or `factorial()` functions
- Early in recursion for quick testing
- Use conditional breakpoints with iteration depth

### threads.cpp
Best for:
- Thread list viewing
- Thread switching
- Multi-threaded breakpoints

Build note: Requires pthread support (automatic on most systems)

Breakpoint suggestions:
- In each `worker_thread()` or `*_worker()` function
- Main thread operations

### breakpoints.c
Best for:
- Setting/removing breakpoints from UI
- Hit count testing
- Conditional breakpoint setup

Has multiple functions called sequentially, making it ideal for testing breakpoint management.

### signal-handling.c
Best for:
- Error state debugging
- Null pointer validation testing
- Division by zero handling

Breakpoint suggestions:
- In `safe_division()` before the check
- In error handling paths

### registers-operations.c
Best for:
- Register pane inspection
- Variable-to-register mapping
- Optimization-aware debugging

Uses `volatile` to prevent compiler optimizations that would eliminate variables.

## Debugging Tips

### Enabling More Debug Output
Add `-DCMAKE_CXX_FLAGS_DEBUG="-g -O0 -DDEBUG"` to CMake:

```powershell
cmake -DCMAKE_BUILD_TYPE=Debug -DCMAKE_CXX_FLAGS_DEBUG="-g -O0 -DDEBUG" ..
```

### Symbol Information
Verify symbols are included:

**Windows:**
```cmd
dumpbin /symbols build/bin/Debug/hello-world.exe | findstr Symbol
```

**Linux/macOS:**
```bash
nm -a ./build/bin/hello-world | head -20
# Or use:
readelf -s ./build/bin/hello-world | head -20
```

### GDB Verification
Test GDB connection directly:

```bash
gdb -batch -ex "file ./build/bin/Debug/hello-world.exe" -ex "info functions"
```

Should list functions like `main`, `greet`, `add`, etc.

## Rebuilding

To clean and rebuild:

```bash
# Windows
cd debug-targets
rmdir /s /q build
.\build.bat debug

# Linux/macOS
cd debug-targets
rm -rf build
./build.sh debug
```

## Notes

- All targets are compiled with **optimization disabled** (`-O0`) and **debug symbols enabled** (`-g` or `/Z7`)
- Targets use standard C11 and C++14 for portability
- No external dependencies beyond standard libraries
- Thread support uses platform defaults (pthreads on Unix, Windows threads on MSVC)
- Output binaries are deterministic for reproducible testing

## Troubleshooting

### "Cannot find debug symbols"
- Ensure CMakeLists.txt includes debug flags
- Rebuild with `build.bat debug` or `build.sh debug`
- Verify `-g` flag is passed to compiler (check build output)

### "Cannot find executable"
- Verify build succeeded without errors
- Check binary path in revealGDB settings matches actual location
- Ensure file has execute permissions (Unix): `chmod +x ./build/bin/hello-world`

### "Thread target hangs on startup"
- Threads target creates several worker threads
- May take 5-10 seconds to complete depending on system
- If using breakpoints, ensure debugger can handle thread creation

### "Memory address out of bounds"
- Memory operations target allocates limited heap
- Don't try to read addresses beyond allocated ranges
- Use valid pointers from the program state

## Related Documentation

- [revealGDB README](../../README.md)
- [E2E Test Specification](../../tests/playwright/e2e-debugger.spec.ts)
- [GDB MI Interface](../../src/main/mi-interface/)

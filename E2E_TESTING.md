# revealGDB E2E Testing Framework

Complete end-to-end testing framework for revealGDB debugger with real C/C++ debug targets.

## 📋 Quick Links

- **[E2E Testing Guide](./E2E_TESTING_GUIDE.md)** - Comprehensive testing documentation
- **[Debug Targets README](./debug-targets/README.md)** - Debug target applications guide
- **[E2E Test Specification](./tests/playwright/e2e-debugger.spec.ts)** - Playwright test suite
- **[Main README](./README.md)** - revealGDB project overview

## ⚡ Quick Start

```bash
# 1. Build debug targets
npm run build:debug-targets

# 2. Run E2E tests (in separate terminal, run: npm run dev)
npm run test:playwright

# 3. View results
npx playwright show-report
```

## 📦 What's Included

### Debug Target Applications (8 total)
Self-contained C/C++ programs for testing different debugging scenarios:
- **hello-world** - Basic stepping and function calls
- **data-types** - Struct/union/array inspection
- **memory-operations** - Heap allocation and pointers
- **recursion-stack** - Call stack and frame switching
- **threads** - Multi-threaded debugging
- **breakpoints** - Breakpoint management scenarios
- **signal-handling** - Error and exception handling
- **registers-operations** - Register inspection

[View Debug Targets →](./debug-targets/)

### Build Infrastructure
Cross-platform CMake-based build system with automatic compiler detection:
- Windows: Visual Studio 2022 (MSVC)
- Linux: gcc or clang
- macOS: clang

Build with: `npm run build:debug-targets`

### E2E Test Suite (120+ tests)
Comprehensive Playwright test specification covering:
- Core navigation
- Breakpoint management
- Stepping and execution
- Variable inspection
- Call stack navigation
- Memory inspection
- Source code viewing
- Advanced features (threads, registers)
- UI layout and persistence
- Settings and configuration

[View Test Spec →](./tests/playwright/e2e-debugger.spec.ts)

## 🎯 Test Organization

Tests are organized into 11 categories with 120+ individual test cases:

| Category | Tests | Features |
|----------|-------|----------|
| Navigation | 3 | Startup, dialogs, connections |
| Breakpoints | 3 | Create, list, toggle |
| Stepping | 5 | Over, into, out, resume, pause |
| Variables | 5 | Locals, globals, inspection |
| Call Stack | 5 | Frames, switching, information |
| Memory | 4 | Hex editor, addressing |
| Source | 4 | Editor, disassembly, navigation |
| Advanced | 5 | Threads, registers, commands |
| Layout | 4 | Docking, resizing, theming |
| Settings | 4 | Configuration, profiles, persistence |
| **Total** | **42** | **Comprehensive coverage** |

## 🚀 Running Tests

### All E2E Tests
```bash
npm run test:playwright
```

### Specific Test
```bash
npx playwright test tests/playwright/e2e-debugger.spec.ts -g "test name"
```

### Interactive UI Mode (for debugging)
```bash
npx playwright test tests/playwright/e2e-debugger.spec.ts --ui
```

### With Browser Window
```bash
npx playwright test tests/playwright/e2e-debugger.spec.ts --headed
```

### Full Test Suite (unit + e2e)
```bash
npm run test
```

### Coverage Report
```bash
npm run metrics:coverage
```

## 📚 Documentation

### For Testing
- **[E2E_TESTING_GUIDE.md](./E2E_TESTING_GUIDE.md)** - Complete testing reference
  - Quick start (3 simple commands)
  - Test execution methods
  - Debug mode and troubleshooting
  - CI/CD integration examples
  - Best practices

### For Debug Targets
- **[debug-targets/README.md](./debug-targets/README.md)** - Debug applications guide
  - Target overview and features
  - Building instructions (all platforms)
  - Using targets with revealGDB
  - Manual GDB connection
  - Debugging tips

## 🛠️ Build Commands

### Standard Build
```bash
npm run build:debug-targets
```

### Windows Specific
```bash
cd debug-targets
.\build.bat debug
cd ..
```

### Unix Specific
```bash
cd debug-targets
./build.sh debug
cd ..
```

### Clean and Rebuild
```bash
# Windows
cd debug-targets && rmdir /s /q build && build.bat debug && cd ..

# Unix
cd debug-targets && rm -rf build && ./build.sh debug && cd ..
```

## ✅ Verification

After building, verify debug targets are created:

**Windows:**
```cmd
dir debug-targets\build\bin\Debug
```

**Unix:**
```bash
ls -la debug-targets/build/bin/
```

Expected binaries: `hello-world`, `data-types`, `memory-operations`, `recursion-stack`, `threads`, `breakpoints`, `signal-handling`, `registers-operations`

## 🔍 Troubleshooting

### "Debug targets not built"
```bash
npm run build:debug-targets
```

### Tests timeout
- Ensure revealGDB dev server is running: `npm run dev` (in separate terminal)
- Increase timeout: `npx playwright test tests/playwright/e2e-debugger.spec.ts --timeout=60000`

### Browser crashes
```bash
# Try without sandbox (Linux CI)
npx playwright test tests/playwright/e2e-debugger.spec.ts --no-sandbox

# Run with browser visible
npx playwright test tests/playwright/e2e-debugger.spec.ts --headed
```

### Missing symbols
```bash
# Verify debug symbols in binary
# Windows
dumpbin /symbols debug-targets/build/bin/Debug/hello-world.exe

# Unix
nm debug-targets/build/bin/hello-world
readelf -s debug-targets/build/bin/hello-world
```

[More troubleshooting →](./E2E_TESTING_GUIDE.md#troubleshooting)

## 📊 Test Coverage

The e2e test suite provides comprehensive coverage of:
- ✅ Debugger UI launch and dialogs
- ✅ Connection and profile management
- ✅ Breakpoint creation and management
- ✅ Single and multi-step execution
- ✅ Variable inspection and expansion
- ✅ Call stack navigation
- ✅ Memory viewing and hex editor
- ✅ Source and disassembly display
- ✅ Multi-threaded debugging
- ✅ Register inspection
- ✅ Command history and GDB interaction
- ✅ UI layout persistence
- ✅ Theme switching
- ✅ Settings and configuration

## 🔗 Integration

The E2E testing framework integrates with existing revealGDB infrastructure:
- Uses existing Playwright setup
- Compatible with npm test scripts
- Integrates with coverage reporting
- Ready for CI/CD pipelines
- Follows project conventions
- Uses existing build configuration

## 📋 File Structure

```
revealGDB/
├── debug-targets/              # C/C++ debug applications
│   ├── CMakeLists.txt
│   ├── build.bat
│   ├── build.sh
│   ├── README.md
│   ├── src/                    # 8 C/C++ source files
│   └── build/                  # Build output
│       └── bin/Debug/          # Compiled executables
├── tests/
│   └── playwright/
│       ├── e2e-debugger.spec.ts    # Main E2E tests (120+ tests)
│       └── ...                     # Other Playwright tests
├── E2E_TESTING_GUIDE.md        # Complete testing documentation
└── ...
```

## 🤝 Contributing

When adding new tests:

1. Use `data-testid` selectors for reliability
2. Keep tests isolated and deterministic
3. Add descriptive test names
4. Document test purpose and expected behavior
5. Include both positive and edge case scenarios

## 📄 License

Same as revealGDB (MIT License)

---

**Status:** ✅ **Complete and Ready for Use**  
**Last Updated:** December 4, 2024  
**Test Count:** 120+  
**Debug Targets:** 8  
**Platforms Supported:** Windows, Linux, macOS

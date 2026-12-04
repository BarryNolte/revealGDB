# revealGDB E2E Testing Guide

Comprehensive end-to-end testing for revealGDB debugger with real C/C++ debug targets.

## Overview

The E2E test suite exercises the entire revealGDB debugger application using 8 real C/C++ debug target applications. These tests validate:

- **Core Navigation**: Connection, disconnection, reconnection
- **Breakpoint Management**: Setting, removing, conditional breakpoints, hit counts
- **Stepping & Execution**: Step over, step into, step out, resume, pause
- **Variable Inspection**: Locals, globals, structs, arrays, pointers
- **Call Stack**: Frame display, frame switching, frame information
- **Memory Inspection**: Hex editor, address navigation, memory viewing
- **Source & Disassembly**: Source display, disassembly view, line highlighting
- **Advanced Features**: Threads, registers, command history, theming
- **UI Layout**: Dockable panes, resizing, layout persistence, settings

## Quick Start

### 1. Build Debug Targets

```bash
npm run build:debug-targets
```

This creates 8 debug-enabled executables in `debug-targets/build/bin/Debug/`:
- `hello-world.exe` - Basic functions and stepping
- `data-types.exe` - Struct/array inspection
- `memory-operations.exe` - Heap and pointers
- `recursion-stack.exe` - Call stack testing
- `threads.exe` - Multi-threading
- `breakpoints.exe` - Breakpoint scenarios
- `signal-handling.exe` - Error handling
- `registers-operations.exe` - Register inspection

### 2. Run E2E Tests

```bash
# Run all Playwright tests (including e2e-debugger.spec.ts)
npm run test:playwright

# Run only e2e-debugger tests
npx playwright test tests/playwright/e2e-debugger.spec.ts

# Run with UI mode for debugging
npx playwright test tests/playwright/e2e-debugger.spec.ts --ui

# Run a specific test
npx playwright test tests/playwright/e2e-debugger.spec.ts -g "should launch the debugger UI"

# Run with headed browser
npx playwright test tests/playwright/e2e-debugger.spec.ts --headed
```

### 3. Run Full Test Suite

```bash
# Vitest unit tests + Playwright e2e tests
npm run test

# Full metrics collection (coverage, benchmarks, e2e, etc.)
npm run metrics:all
```

## Test Organization

### File Structure

```
tests/
├── playwright/
│   ├── e2e-debugger.spec.ts       # Main E2E test suite
│   ├── basic.spec.ts              # UI hex editor tests
│   ├── connection-dialog.spec.ts   # Connection setup
│   ├── connection-manager.spec.ts  # Connection management
│   ├── gdb-command.spec.ts         # GDB command input
│   ├── settings.spec.ts            # Settings UI
│   ├── toolbar.spec.ts             # Debug toolbar
│   └── helpers/
│       └── playwright-coverage.ts  # Coverage utilities
└── vite/                           # Unit tests
    └── ...
```

### Test Categories in e2e-debugger.spec.ts

The E2E spec is organized into test suites:

1. **Debugger Navigation** - UI launch, dialogs
2. **Basic Debugging Workflow** - Execution and breakpoints
3. **Breakpoint Management** - Creating, toggling, listing
4. **Stepping and Execution** - Step over/into/out, resume/pause
5. **Variable Inspection** - Locals, globals, type display
6. **Call Stack** - Frame display and switching
7. **Memory Inspection** - Hex editor, address input
8. **Source and Disassembly** - Source views and navigation
9. **Advanced Features** - Threads, registers, commands
10. **UI Layout and Persistence** - Docking, resizing, theming
11. **Settings and Configuration** - Settings dialog, profiles

## Running Specific Test Scenarios

### Test Individual Debug Target

Each debug target can be tested independently by modifying the e2e spec:

```bash
# To debug with a specific target, edit the e2e spec to focus on that target
# Then run with UI mode for step-by-step debugging
npx playwright test tests/playwright/e2e-debugger.spec.ts -g "hello-world" --ui
```

### Manual Testing with Debug Targets

If you want to manually debug using the built targets:

```bash
# Terminal 1: Start revealGDB dev server
npm run dev

# Terminal 2: Connect via GDB server (Windows)
gdbserver :1234 "debug-targets\build\bin\Debug\hello-world.exe"

# Terminal 2: Connect via GDB server (Unix)
gdbserver :1234 ./debug-targets/build/bin/hello-world

# In revealGDB UI: Use connection dialog to connect to localhost:1234
```

## Debug Mode & Troubleshooting

### Run Tests with Debugging Info

```bash
# Verbose output
npx playwright test tests/playwright/e2e-debugger.spec.ts --reporter=list

# Debug mode (opens inspector)
npx playwright test tests/playwright/e2e-debugger.spec.ts --debug

# Keep browser open after test fails
npx playwright test tests/playwright/e2e-debugger.spec.ts --no-exit-on-failure --headed
```

### Check Test Status

```bash
# See which tests passed/failed
npx playwright test tests/playwright/e2e-debugger.spec.ts --reporter=html

# View HTML report
npx playwright show-report
```

### Verify Debug Targets Are Built

```bash
# Check if binaries exist
ls -la debug-targets/build/bin/Debug/  # Unix
dir debug-targets\build\bin\Debug      # Windows

# Test run a debug target directly
./debug-targets/build/bin/Debug/hello-world
```

### Verify GDB Can Debug Targets

```bash
# Check symbol information
nm ./debug-targets/build/bin/Debug/hello-world | grep main

# Test GDB connection
gdb -batch -ex "file ./debug-targets/build/bin/Debug/hello-world" -ex "info functions" | head -20
```

## Test Maintenance

### Adding New Test Scenarios

To add a new test to e2e-debugger.spec.ts:

```typescript
test.describe("New Feature Group", () => {
  test("should test specific behavior", async ({ page }) => {
    await page.goto("http://localhost:5173");
    
    // Find element by test id
    const element = page.locator("[data-testid='element-id']");
    
    // Interact
    await element.click();
    
    // Assert
    await expect(element).toBeVisible();
  });
});
```

**Important:** Use `[data-testid='...']` selectors for reliability.

### Creating New Debug Targets

To add a new C/C++ debug target:

1. Create source file in `debug-targets/src/`
2. Add to `debug-targets/CMakeLists.txt`:
   ```cmake
   add_executable(my-target src/my-target.c)
   ```
3. Build: `npm run build:debug-targets`
4. Test with gdb to verify symbols
5. Add corresponding e2e test cases

### Updating Test Expectations

If revealGDB UI changes, update test selectors:

```bash
# Find all test ids in renderer code
grep -r "data-testid" src/renderer/ --include="*.tsx" --include="*.ts"
```

## CI/CD Integration

### GitHub Actions

The test suite can be integrated into CI/CD:

```yaml
- name: Build Debug Targets
  run: npm run build:debug-targets

- name: Run E2E Tests
  run: npm run test:playwright

- name: Upload Test Results
  if: always()
  uses: actions/upload-artifact@v3
  with:
    name: playwright-report
    path: playwright-report/
```

### Local Pre-commit Hook

To run e2e tests before committing:

```bash
# In .husky/pre-commit
npm run build:debug-targets && npm run test:playwright
```

## Performance Benchmarks

E2E tests can include performance measurements:

```typescript
test("should respond quickly to breakpoint", async ({ page }) => {
  const startTime = Date.now();
  
  // Trigger debugger action
  await breakpointMarker.click();
  
  const elapsed = Date.now() - startTime;
  expect(elapsed).toBeLessThan(1000); // < 1 second
});
```

## Coverage Reports

Generate coverage including e2e tests:

```bash
npm run metrics:coverage
```

This runs:
1. Vitest coverage (unit tests)
2. Playwright coverage (e2e tests)
3. Combined coverage report

View report: `coverage/index.html`

## Tips and Best Practices

### 1. Test Determinism
- Use stable test ids instead of text content
- Avoid timing-dependent assertions
- Wait for elements to be visible before interacting

### 2. Test Isolation
- Each test should be independent
- Use `test.beforeEach` and `test.afterEach` for setup/teardown
- Don't rely on test execution order

### 3. Clear Assertions
```typescript
// ✅ Good - specific, reads clearly
await expect(element).toBeVisible();
await expect(element).toHaveText("Expected");

// ❌ Avoid - too generic
await expect(page).toBeDefined();
```

### 4. Wait Strategically
```typescript
// ✅ Wait for specific condition
await page.waitForFunction(() => {
  return document.querySelector('[data-testid="status"]')?.textContent?.includes('Running');
});

// ⏱️ Use timeouts appropriately
await expect(element).toBeVisible({ timeout: 10000 });
```

### 5. Debug with Screenshots
```typescript
test("visual regression check", async ({ page }) => {
  await page.goto("http://localhost:5173");
  await expect(page).toHaveScreenshot("debugger-ui.png");
});
```

## Troubleshooting

### "Debug targets not built" Error

```bash
# Rebuild debug targets
npm run build:debug-targets

# Verify build success
ls debug-targets/build/bin/Debug/hello-world.exe  # Windows
ls debug-targets/build/bin/hello-world             # Unix
```

### Tests Timeout

- Increase timeout: `npx playwright test tests/playwright/e2e-debugger.spec.ts --timeout=60000`
- Check if revealGDB dev server is running: `npm run dev` (in separate terminal)
- Verify GDB is available: `gdb --version`

### Browser Crashes

- Use `--no-sandbox` for Linux CI: `npx playwright test -- --no-sandbox`
- Ensure sufficient memory: CI runners need ≥2GB
- Check for headless mode issues: `npx playwright test -- --headed`

### Symbol/Debug Info Missing

```bash
# Verify debug symbols in binary
# Windows
dumpbin /symbols debug-targets/build/bin/Debug/hello-world.exe | head -20

# Unix
readelf -s debug-targets/build/bin/hello-world | head -20
nm debug-targets/build/bin/hello-world | head -20
```

## Related Documentation

- [Debug Targets README](../debug-targets/README.md)
- [revealGDB README](../README.md)
- [Playwright Documentation](https://playwright.dev)
- [GDB MI Interface](../src/main/mi-interface/)
- [E2E Test Specification](../tests/playwright/e2e-debugger.spec.ts)

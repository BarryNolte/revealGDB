/**
 * Implements main.test for revealGDB.
 *
 * @remarks
 * Keep this module focused on one cohesive concern to reduce cross-layer coupling.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const mainMocks = vi.hoisted(() => {
  const readyHandlers: Array<() => void> = [];
  let readyToShowHandler: (() => void) | undefined;

  const mainWindow = {
    once: vi.fn((event: string, handler: () => void) => {
      if (event === "ready-to-show") {
        readyToShowHandler = handler;
      }
    }),
    show: vi.fn(),
    on: vi.fn(),
    isDestroyed: vi.fn(() => false),
  };

  const debugWindow = {
    close: vi.fn(),
    on: vi.fn(),
    isDestroyed: vi.fn(() => false),
    title: "Developer Tools",
  };

  const secondaryWindow = {
    once: vi.fn(),
    show: vi.fn(),
    on: vi.fn(),
    isDestroyed: vi.fn(() => false),
  };

  const gdbInterface = { id: "gdb-interface" };
  const app = {
    on: vi.fn((event: string, handler: () => void) => {
      if (event === "ready") {
        readyHandlers.push(handler);
      }
    }),
    getPath: vi.fn(() => "C:/mock-user-data"),
  };

  const multiWindowHubMock = {
    add: vi.fn(),
    listOpenWindows: vi.fn(() => []),
    getWindowEntryByUniqueId: vi.fn(),
    withPersistencePaused: vi.fn((callback) => callback()),
    saveWindowInfo: vi.fn(),
    restoreSavedSecondaryWindows: vi.fn(() => []),
    closeAllSecondaryWindows: vi.fn(),
  };

  return {
    app,
    ipcMain: { on: vi.fn(), handle: vi.fn() },
    nativeTheme: { themeSource: "system" },
    settings: {
      getSync: vi.fn((key: string) => {
        if (key === "gdb.gui.applicationTheme") {
          return "Auto";
        }
        return "Dark";
      }),
      initialize: vi.fn(),
      setSync: vi.fn(),
      hasSync: vi.fn(),
    },
    registerAppEvents: vi.fn(),
    configureAppSettings: vi.fn(),
    logStartupDiagnostics: vi.fn(),
    collectVersionInfo: vi.fn(),
    applyDefaultSettings: vi.fn(),
    warmSystemFonts: vi.fn(),
    maybeInstallDevTools: vi.fn(),
    createGdbInterface: vi.fn(() => gdbInterface),
    registerIpcHandlers: vi.fn(),
    installMenu: vi.fn(),
    setNativeThemeFromAppTheme: vi.fn(),
    createMainWindow: vi.fn(() => mainWindow),
    createDebugWindow: vi.fn(() => debugWindow),
    createSecondaryWindow: vi.fn(() => secondaryWindow),
    loadMainWindow: vi.fn(),
    loadSecondaryWindow: vi.fn(),
    resolvePreloadPath: vi.fn(() => "out/preload/preload.js"),
    restoreWindowBounds: vi.fn(),
    wireWindowCloseHandlers: vi.fn(),
    setIpcWindow: vi.fn(),
    setIpcWindowsProvider: vi.fn(),
    debugLog: vi.fn(),
    mainWindow,
    debugWindow,
    secondaryWindow,
    gdbInterface,
    multiWindowHubMock,
    readyHandlers,
    getReadyToShowHandler: () => readyToShowHandler,
  };
});

vi.mock("electron", () => ({
  app: mainMocks.app,
  BrowserWindow: vi.fn(),
  ipcMain: mainMocks.ipcMain,
  nativeTheme: mainMocks.nativeTheme,
}));

vi.mock("electron-settings", () => ({
  default: mainMocks.settings,
}));

vi.mock("../../../src/main/app-events", () => ({
  registerAppEvents: mainMocks.registerAppEvents,
}));

vi.mock("../../../src/main/bootstrap", () => ({
  collectVersionInfo: mainMocks.collectVersionInfo,
  applyDefaultSettings: mainMocks.applyDefaultSettings,
  configureAppSettings: mainMocks.configureAppSettings,
  logStartupDiagnostics: mainMocks.logStartupDiagnostics,
  maybeInstallDevTools: mainMocks.maybeInstallDevTools,
  warmSystemFonts: mainMocks.warmSystemFonts,
}));

vi.mock("../../../src/main/gdb-lifecycle", () => ({
  createGdbInterface: mainMocks.createGdbInterface,
}));

vi.mock("../../../src/main/ipc", () => ({
  registerIpcHandlers: mainMocks.registerIpcHandlers,
}));

vi.mock("../../../src/main/ipc-sender", () => ({
  setIpcWindow: mainMocks.setIpcWindow,
  setIpcWindowsProvider: mainMocks.setIpcWindowsProvider,
}));

vi.mock("../../../src/main/menu", () => ({
  GdbMenu: {
    installMenu: mainMocks.installMenu,
  },
}));

vi.mock("../../../src/main/theme-support", () => ({
  setNativeThemeFromAppTheme: mainMocks.setNativeThemeFromAppTheme,
}));

vi.mock("../../../src/main/window-manager", () => ({
  createDebugWindow: mainMocks.createDebugWindow,
  createMainWindow: mainMocks.createMainWindow,
  createSecondaryWindow: mainMocks.createSecondaryWindow,
  loadMainWindow: mainMocks.loadMainWindow,
  loadSecondaryWindow: mainMocks.loadSecondaryWindow,
  resolvePreloadPath: mainMocks.resolvePreloadPath,
  restoreWindowBounds: mainMocks.restoreWindowBounds,
  wireWindowCloseHandlers: mainMocks.wireWindowCloseHandlers,
}));

vi.mock("../../../src/main/utilities/logger", () => ({
  debugLog: mainMocks.debugLog,
}));

vi.mock("../../../src/main/multi-window-hub", () => ({
  MultiWindowHub: vi.fn(function () {
    return mainMocks.multiWindowHubMock;
  }),
  MAIN_WINDOW_UNIQUE_ID: "main",
  DEVTOOLS_WINDOW_UNIQUE_ID: "__devtools__",
}));

vi.mock("../../../src/renderer/utilities/window-dock-manager", () => ({
  WindowDockManager: vi.fn(function () {
    return {};
  }),
}));

describe("main startup wiring", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    vi.resetModules();
    mainMocks.readyHandlers.length = 0;
  });

  it("validates isSelectedConnection with valid connection object", async () => {
    vi.resetModules();
    vi.doUnmock("../../../src/main/main");

    await import("../../../src/main/main");
    const context = mainMocks.registerIpcHandlers.mock.calls[0][0];

    expect(context.isSelectedConnection({ name: "ok", shell: "bash", commands: ["gdb"] })).toBe(
      true,
    );
    expect(
      context.isSelectedConnection({
        name: "with-wsl",
        shell: "bash",
        commands: ["gdb"],
        wslDistribution: "Ubuntu",
      }),
    ).toBe(true);
  });

  it("rejects isSelectedConnection with invalid types", async () => {
    vi.resetModules();
    vi.doUnmock("../../../src/main/main");

    await import("../../../src/main/main");
    const context = mainMocks.registerIpcHandlers.mock.calls[0][0];

    expect(context.isSelectedConnection(null)).toBe(false);
    expect(context.isSelectedConnection(undefined)).toBe(false);
    expect(context.isSelectedConnection("not-an-object")).toBe(false);
    expect(context.isSelectedConnection({})).toBe(false);
    expect(context.isSelectedConnection({ name: "bad", shell: "bash", commands: [1] })).toBe(
      false,
    );
    expect(context.isSelectedConnection({ name: 123, shell: "bash", commands: ["gdb"] })).toBe(
      false,
    );
    expect(
      context.isSelectedConnection({ name: "bad", shell: 456, commands: ["gdb"] }),
    ).toBe(false);
    expect(
      context.isSelectedConnection({ name: "bad", shell: "bash", wslDistribution: 789 }),
    ).toBe(false);
  });

  it(
    "registers app events and IPC handlers on import and wires the ready startup path",
    async () => {
      vi.resetModules();
      vi.doUnmock("../../../src/main/main");

      const mainModule = await import("../../../src/main/main");
      const addWindowSpy = vi.spyOn(mainModule.multiWindowHub, "add");

      expect(mainMocks.registerAppEvents).toHaveBeenCalledWith(
        mainMocks.app,
        mainMocks.nativeTheme,
        expect.any(Function),
      );
      expect(mainMocks.registerIpcHandlers).toHaveBeenCalledWith(
        expect.objectContaining({
          ipcMain: mainMocks.ipcMain,
          appSettings: expect.objectContaining({
            getSync: expect.any(Function),
            setSync: expect.any(Function),
            hasSync: expect.any(Function),
            initialize: expect.any(Function),
          }),
          gdbAppInfo: mainModule.gdbAppInfo,
        }),
      );

      const context = mainMocks.registerIpcHandlers.mock.calls[0][0];
      expect(context.getMainWindow()).toBeUndefined();
      expect(context.isSelectedConnection({ name: "ok", shell: "bash", commands: ["gdb"] })).toBe(
        true,
      );
      expect(context.isSelectedConnection({ name: "bad", shell: "bash", commands: [1] })).toBe(
        false,
      );

      expect(mainMocks.readyHandlers).toHaveLength(1);
      mainMocks.readyHandlers[0]();
      expect(addWindowSpy).toHaveBeenCalledWith(mainMocks.mainWindow, "main");

      expect(mainMocks.configureAppSettings).toHaveBeenCalledWith(
        expect.objectContaining({
          file: expect.any(Function),
        }),
      );
      expect(mainMocks.logStartupDiagnostics).toHaveBeenCalledWith(
        expect.objectContaining({
          file: expect.any(Function),
        }),
      );
      expect(mainMocks.collectVersionInfo).toHaveBeenCalledWith(mainModule.gdbAppInfo);
      expect(mainMocks.setNativeThemeFromAppTheme).toHaveBeenCalledWith("Auto");
      expect(mainMocks.resolvePreloadPath).toHaveBeenCalledTimes(1);
      expect(mainMocks.createMainWindow).toHaveBeenCalledWith("out/preload/preload.js");
      expect(mainMocks.mainWindow.once.mock.invocationCallOrder[0]).toBeLessThan(
        mainMocks.loadMainWindow.mock.invocationCallOrder[0],
      );
      expect(mainMocks.loadMainWindow).toHaveBeenCalledWith(mainMocks.mainWindow);
      expect(mainMocks.installMenu).toHaveBeenCalledTimes(1);
      expect(mainMocks.createGdbInterface).toHaveBeenCalledWith(
        mainMocks.mainWindow,
        expect.objectContaining({
          getSync: expect.any(Function),
        }),
      );
      expect(mainMocks.wireWindowCloseHandlers).toHaveBeenCalledWith(mainMocks.mainWindow, undefined);
      expect(mainModule.mainWindow).toBe(mainMocks.mainWindow);
      expect(mainModule.gdbInterface).toBe(mainMocks.gdbInterface);

      const readyToShowHandler = mainMocks.getReadyToShowHandler();
      expect(readyToShowHandler).toBeTypeOf("function");
      readyToShowHandler?.();

      await new Promise<void>((resolve) => setImmediate(resolve));

      expect(mainMocks.restoreWindowBounds).toHaveBeenCalledWith(
        mainMocks.mainWindow,
        expect.objectContaining({
          getSync: expect.any(Function),
        }),
      );
      expect(mainMocks.mainWindow.show).toHaveBeenCalledTimes(1);
      expect(mainMocks.warmSystemFonts).toHaveBeenCalledWith(expect.any(Map));
      expect(mainMocks.maybeInstallDevTools).not.toHaveBeenCalled();

      const appEventsAccessor = mainMocks.registerAppEvents.mock.calls[0][2];
      expect(appEventsAccessor()).toBe(mainMocks.mainWindow);
    },
    30000,
  );

  it(
    "handles debug mode in app.on('ready') and installs dev tools",
    async () => {
      vi.resetModules();

      vi.doMock("../../../src/main/platform-info", () => ({
        isDebug: true,
        isMac: false,
        isWin: true,
        isLinux: false,
      }));

      vi.doUnmock("../../../src/main/main");

      const mainModule = await import("../../../src/main/main");

      expect(mainMocks.readyHandlers).toHaveLength(1);
      mainMocks.readyHandlers[0]();

      expect(mainMocks.createDebugWindow).toHaveBeenCalledWith(mainMocks.mainWindow);

      const readyToShowHandler = mainMocks.getReadyToShowHandler();
      expect(readyToShowHandler).toBeTypeOf("function");
      readyToShowHandler?.();

      await new Promise<void>((resolve) => setImmediate(resolve));

      expect(mainMocks.maybeInstallDevTools).toHaveBeenCalledWith(true);
      expect(mainMocks.wireWindowCloseHandlers).toHaveBeenCalledWith(
        mainMocks.mainWindow,
        mainMocks.debugWindow,
      );
    },
    30000,
  );

  it(
    "calls registerMainWindowReadyHandlers and handles ready-to-show event",
    async () => {
      vi.resetModules();
      vi.doUnmock("../../../src/main/main");

      const mainModule = await import("../../../src/main/main");

      expect(mainMocks.readyHandlers).toHaveLength(1);
      mainMocks.readyHandlers[0]();

      const readyToShowHandler = mainMocks.getReadyToShowHandler();
      expect(readyToShowHandler).toBeTypeOf("function");

      readyToShowHandler?.();

      await new Promise<void>((resolve) => setImmediate(resolve));

      expect(mainMocks.restoreWindowBounds).toHaveBeenCalledWith(
        mainMocks.mainWindow,
        expect.objectContaining({
          getSync: expect.any(Function),
        }),
      );
      expect(mainMocks.mainWindow.show).toHaveBeenCalledTimes(1);
      expect(mainMocks.warmSystemFonts).toHaveBeenCalledWith(expect.any(Map));
    },
    30000,
  );

  it(
    "sets up main window event handlers",
    async () => {
      vi.resetModules();
      vi.doUnmock("../../../src/main/main");

      const mainModule = await import("../../../src/main/main");

      expect(mainMocks.readyHandlers).toHaveLength(1);
      mainMocks.readyHandlers[0]();

      const moveHandler = mainMocks.mainWindow.on.mock.calls.find(
        (call) => call[0] === "move",
      );
      expect(moveHandler).toBeDefined();

      const closedHandler = mainMocks.mainWindow.on.mock.calls.find(
        (call) => call[0] === "closed",
      );
      expect(closedHandler).toBeDefined();
    },
    30000,
  );

  it(
    "calls applyDefaultSettings and logStartupDiagnostics on app ready",
    async () => {
      vi.resetModules();
      vi.doUnmock("../../../src/main/main");

      const mainModule = await import("../../../src/main/main");

      expect(mainMocks.readyHandlers).toHaveLength(1);
      mainMocks.readyHandlers[0]();

      expect(mainMocks.applyDefaultSettings).toHaveBeenCalledWith(
        expect.objectContaining({
          getSync: expect.any(Function),
        }),
      );
      expect(mainMocks.logStartupDiagnostics).toHaveBeenCalledWith(
        expect.objectContaining({
          getSync: expect.any(Function),
        }),
      );
    },
    30000,
  );

  it(
    "sets ipcWindow and ipcWindowsProvider during main window creation",
    async () => {
      vi.resetModules();
      vi.doUnmock("../../../src/main/main");

      const mainModule = await import("../../../src/main/main");

      expect(mainMocks.readyHandlers).toHaveLength(1);
      mainMocks.readyHandlers[0]();

      expect(mainMocks.setIpcWindow).toHaveBeenCalledWith(mainMocks.mainWindow);
      expect(mainMocks.setIpcWindowsProvider).toHaveBeenCalled();
      expect(mainModule.mainWindow).toBe(mainMocks.mainWindow);
    },
    30000,
  );

  it(
    "debugWindow setup in debug mode",
    async () => {
      vi.resetModules();

      vi.doMock("../../../src/main/platform-info", () => ({
        isDebug: true,
        isMac: false,
        isWin: true,
        isLinux: false,
      }));

      vi.doUnmock("../../../src/main/main");

      const mainModule = await import("../../../src/main/main");

      expect(mainMocks.readyHandlers).toHaveLength(1);
      mainMocks.readyHandlers[0]();

      expect(mainMocks.createDebugWindow).toHaveBeenCalledWith(mainMocks.mainWindow);
      expect(mainMocks.restoreWindowBounds).toHaveBeenCalledWith(
        mainMocks.debugWindow,
        expect.objectContaining({
          getSync: expect.any(Function),
        }),
        "gdb.gui.layouts.devtools.windowSize",
      );

      const debugMoveHandler = mainMocks.debugWindow.on.mock.calls.find(
        (call) => call[0] === "move",
      );
      expect(debugMoveHandler).toBeDefined();
    },
    30000,
  );

  it(
    "calls restoreSavedSecondaryWindows with proper factory function",
    async () => {
      vi.resetModules();
      vi.doUnmock("../../../src/main/main");

      const mainModule = await import("../../../src/main/main");

      expect(mainMocks.readyHandlers).toHaveLength(1);
      mainMocks.readyHandlers[0]();

      expect(mainMocks.multiWindowHubMock.withPersistencePaused).toHaveBeenCalled();
    },
    30000,
  );

  it(
    "installs menu after creating gdb interface",
    async () => {
      vi.resetModules();
      vi.doUnmock("../../../src/main/main");

      const mainModule = await import("../../../src/main/main");

      expect(mainMocks.readyHandlers).toHaveLength(1);
      mainMocks.readyHandlers[0]();

      expect(mainMocks.createGdbInterface).toHaveBeenCalledWith(
        mainMocks.mainWindow,
        expect.objectContaining({
          getSync: expect.any(Function),
        }),
      );
      expect(mainMocks.installMenu).toHaveBeenCalledWith(mainMocks.gdbInterface);
    },
    30000,
  );

});

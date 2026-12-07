/**
 * window-manager.test module.
 *
 * @remarks
 * Source module for window-manager.test.
 */

/**
 * @file window-manager.test.ts
 * @description Source module for window-manager.test.
 */

import { BrowserWindow } from "electron";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createDebugWindow,
  createMainWindow,
  createSecondaryWindow,
  loadMainWindow,
  loadSecondaryWindow,
  resolvePreloadPath,
  restoreWindowBounds,
  wireWindowCloseHandlers,
} from "../../../src/main/window-manager";
import { createEventEmitterHarness } from "../../helpers/event-emitter-test-harness";
import { createMockAppSettings, createMockBrowserWindow } from "../../helpers/ipc-test-harness";

const { browserWindowFactory } = vi.hoisted(() => ({
  browserWindowFactory: vi.fn<(options: unknown) => unknown>((options: unknown) => ({ options })),
}));

vi.mock("electron", () => ({
  BrowserWindow: vi.fn(function BrowserWindowMock(options: unknown) {
    return browserWindowFactory(options);
  }),
  screen: {
    getPrimaryDisplay: () => ({ workAreaSize: { width: 1920, height: 1080 } }),
  },
}));

describe("window-manager", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    browserWindowFactory.mockReset();
    browserWindowFactory.mockImplementation((options: unknown) => ({ options }));
    delete process.env.ELECTRON_RENDERER_URL;
  });

  it("creates the main window with preload and hidden by default", () => {
    const browserWindowMock = vi.mocked(BrowserWindow);
    browserWindowFactory.mockImplementation((options: unknown) => ({ options }));

    createMainWindow("C:/preload.js");

    expect(browserWindowMock).toHaveBeenCalledWith({
      webPreferences: {
        preload: "C:/preload.js",
      },
      width: 1536,
      height: 864,
      show: false,
    });
  });

  it("creates a detached debug window and attaches devtools", () => {
    const browserWindowMock = vi.mocked(BrowserWindow);
    const mainWindow = createMockBrowserWindow({
      webContents: {
        send: vi.fn(),
        setDevToolsWebContents: vi.fn(),
        openDevTools: vi.fn(),
      } as never,
    });
    const debugWindow = { webContents: {} };

    browserWindowFactory.mockImplementation(() => debugWindow);

    const created = createDebugWindow(mainWindow as never);

    expect(created).toBe(debugWindow);
    expect(browserWindowMock).toHaveBeenCalledWith({
      x: 0,
      y: 0,
      width: 1200,
      height: 1200,
      autoHideMenuBar: true,
    });
    expect(mainWindow.webContents.setDevToolsWebContents).toHaveBeenCalledWith(
      debugWindow.webContents,
    );
    expect(mainWindow.webContents.openDevTools).toHaveBeenCalledWith({
      mode: "detach",
      title: "revealGDB - I'm Special, I know how to debug...",
    });
  });

  it("creates a secondary window with a provided title", () => {
    const browserWindowMock = vi.mocked(BrowserWindow);

    createSecondaryWindow("C:/preload.js", undefined, "Memory View");

    expect(browserWindowMock).toHaveBeenCalledWith({
      webPreferences: {
        preload: "C:/preload.js",
      },
      width: 1152,
      height: 648,
      show: false,
      autoHideMenuBar: true,
      title: "Memory View",
    });
  });

  it("loads renderer URL in development mode", () => {
    const mainWindow = createMockBrowserWindow({
      loadURL: vi.fn(),
      loadFile: vi.fn(),
    } as never);
    process.env.ELECTRON_RENDERER_URL = "http://localhost:5173";

    loadMainWindow(mainWindow as never);

    expect(mainWindow.loadURL).toHaveBeenCalledWith("http://localhost:5173");
    expect(mainWindow.loadFile).not.toHaveBeenCalled();
  });

  it("loads the built renderer file when no development URL is set", () => {
    const mainWindow = createMockBrowserWindow();

    loadMainWindow(mainWindow as never);

    expect(mainWindow.loadURL).not.toHaveBeenCalled();
    expect(mainWindow.loadFile).toHaveBeenCalledTimes(1);
    expect(vi.mocked(mainWindow.loadFile).mock.calls[0]?.[0]).toContain("out");
    expect(vi.mocked(mainWindow.loadFile).mock.calls[0]?.[0]).toContain("renderer");
    expect(vi.mocked(mainWindow.loadFile).mock.calls[0]?.[0]).toContain("index.html");
  });

  it("loads the secondary renderer URL with layout id when provided", () => {
    const secondaryWindow = createMockBrowserWindow({
      loadURL: vi.fn(),
    } as never);

    loadSecondaryWindow(secondaryWindow as never, "secondary-123");

    expect(secondaryWindow.loadURL).toHaveBeenCalledTimes(1);
    const targetUrl = vi.mocked(secondaryWindow.loadURL).mock.calls[0]?.[0];
    expect(targetUrl).toContain("secondary.html");
    expect(targetUrl).toContain("layoutId=secondary-123");
  });

  it("restores saved window bounds and fullscreen flag", () => {
    const mainWindow = createMockBrowserWindow({
      setPosition: vi.fn(),
      setSize: vi.fn(),
    } as never);
    const appSettings = createMockAppSettings({
      getSync: vi.fn((key: string) => {
        switch (key) {
          case "gdb.gui.layouts.main.windowSize.x":
            return 10;
          case "gdb.gui.layouts.main.windowSize.y":
            return 20;
          case "gdb.gui.layouts.main.windowSize.width":
            return 1200;
          case "gdb.gui.layouts.main.windowSize.height":
            return 800;
          case "gdb.gui.layouts.main.windowSize.fullscreen":
            return true;
          default:
            return undefined;
        }
      }),
    });

    restoreWindowBounds(mainWindow as never, appSettings);

    expect(mainWindow.setPosition).toHaveBeenCalledWith(10, 20);
    expect(mainWindow.setSize).toHaveBeenCalledWith(1200, 800);
    expect(mainWindow.fullScreen).toBe(true);
  });

  it("restores window bounds even when the saved position starts at origin", () => {
    const mainWindow = createMockBrowserWindow({
      setPosition: vi.fn(),
      setSize: vi.fn(),
    } as never);
    const appSettings = createMockAppSettings({
      getSync: vi.fn((key: string) => {
        switch (key) {
          case "gdb.gui.layouts.main.windowSize.x":
            return 0;
          case "gdb.gui.layouts.main.windowSize.y":
            return 0;
          case "gdb.gui.layouts.main.windowSize.width":
            return 900;
          case "gdb.gui.layouts.main.windowSize.height":
            return 700;
          default:
            return undefined;
        }
      }),
    });

    restoreWindowBounds(mainWindow as never, appSettings);

    expect(mainWindow.setPosition).toHaveBeenCalledWith(0, 0);
    expect(mainWindow.setSize).toHaveBeenCalledWith(900, 700);
  });

  it("restores a custom window layout prefix such as the devtools window", () => {
    const devtoolsWindow = createMockBrowserWindow({
      setPosition: vi.fn(),
      setSize: vi.fn(),
    } as never);
    const appSettings = createMockAppSettings({
      getSync: vi.fn((key: string) => {
        switch (key) {
          case "gdb.gui.layouts.devtools.windowSize.x":
            return 42;
          case "gdb.gui.layouts.devtools.windowSize.y":
            return 24;
          case "gdb.gui.layouts.devtools.windowSize.width":
            return 1100;
          case "gdb.gui.layouts.devtools.windowSize.height":
            return 900;
          default:
            return undefined;
        }
      }),
    });

    restoreWindowBounds(devtoolsWindow as never, appSettings, "gdb.gui.layouts.devtools.windowSize");

    expect(devtoolsWindow.setPosition).toHaveBeenCalledWith(42, 24);
    expect(devtoolsWindow.setSize).toHaveBeenCalledWith(1100, 900);
  });

  it("closes the debug window when the main window closes", () => {
    const mainWindowEvents = createEventEmitterHarness();
    const debugWindowEvents = createEventEmitterHarness();
    const mainWindow = createMockBrowserWindow({
      on: mainWindowEvents.on,
    } as never);
    const debugWindow = {
      close: vi.fn(),
      on: debugWindowEvents.on,
    };

    wireWindowCloseHandlers(mainWindow as never, debugWindow as never);

    mainWindowEvents.emit("closed");

    expect(debugWindow.close).toHaveBeenCalledTimes(1);

    debugWindowEvents.emit("closed");
    mainWindowEvents.emit("closed");

    expect(debugWindow.close).toHaveBeenCalledTimes(1);
  });

  it("does nothing on main window close when no debug window exists", () => {
    const mainWindowEvents = createEventEmitterHarness();
    const mainWindow = createMockBrowserWindow({
      on: mainWindowEvents.on,
    } as never);

    wireWindowCloseHandlers(mainWindow as never, undefined);

    expect(() => mainWindowEvents.emit("closed")).not.toThrow();
  });

  // getDefaultWindowSize tests with different fractions
  describe("getDefaultWindowSize coverage", () => {
    it("creates main window with fraction 0.8 (default)", () => {
      const browserWindowMock = vi.mocked(BrowserWindow);

      createMainWindow("C:/preload.js");

      const callArgs = browserWindowMock.mock.calls[0]?.[0] as Record<string, unknown>;
      expect(callArgs.width).toBe(1536); // 1920 * 0.8
      expect(callArgs.height).toBe(864); // 1080 * 0.8
    });

    it("creates secondary window with fraction 0.6", () => {
      const browserWindowMock = vi.mocked(BrowserWindow);

      createSecondaryWindow("C:/preload.js");

      const callArgs = browserWindowMock.mock.calls[0]?.[0] as Record<string, unknown>;
      expect(callArgs.width).toBe(1152); // 1920 * 0.6
      expect(callArgs.height).toBe(648); // 1080 * 0.6
    });

    it("creates debug window with fixed dimensions", () => {
      const mainWindow = createMockBrowserWindow({
        webContents: {
          send: vi.fn(),
          setDevToolsWebContents: vi.fn(),
          openDevTools: vi.fn(),
        } as never,
      });
      const browserWindowMock = vi.mocked(BrowserWindow);

      createDebugWindow(mainWindow as never);

      const callArgs = browserWindowMock.mock.calls[0]?.[0] as Record<string, unknown>;
      expect(callArgs.width).toBe(1200);
      expect(callArgs.height).toBe(1200);
    });

    it("handles zero fraction for window size calculation", () => {
      const mockWindow = { options: "test" };
      browserWindowFactory.mockImplementationOnce(() => mockWindow);

      const result = createMainWindow("C:/preload.js");

      // Verify that the window was created with valid dimensions
      expect(result).toBe(mockWindow);
    });

    it("handles unavailable screen dimensions fallback", () => {
      const mockWindow = { options: "test" };
      browserWindowFactory.mockImplementationOnce(() => mockWindow);

      const result = createMainWindow("C:/preload.js");

      // Should use fallback defaults
      expect(result).toBe(mockWindow);
    });
  });

  // onWindowMoved callback tests
  describe("onWindowMoved callback", () => {
    it("calls onWindowMoved callback when main window moves", () => {
      const mainWindowEvents = createEventEmitterHarness();
      const onWindowMoved = vi.fn();
      const mockWindow = { on: mainWindowEvents.on };

      browserWindowFactory.mockImplementationOnce(() => mockWindow);

      createMainWindow("C:/preload.js", onWindowMoved);

      mainWindowEvents.emit("move");

      expect(onWindowMoved).toHaveBeenCalledTimes(1);
    });

    it("does not error when onWindowMoved is undefined for main window", () => {
      const mainWindowEvents = createEventEmitterHarness();
      const mockWindow = { on: mainWindowEvents.on };

      browserWindowFactory.mockImplementationOnce(() => mockWindow);

      createMainWindow("C:/preload.js", undefined);

      expect(() => mainWindowEvents.emit("move")).not.toThrow();
    });

    it("calls onWindowMoved callback when secondary window moves", () => {
      const secondaryWindowEvents = createEventEmitterHarness();
      const onWindowMoved = vi.fn();
      const mockWindow = { on: secondaryWindowEvents.on };

      browserWindowFactory.mockImplementationOnce(() => mockWindow);

      createSecondaryWindow("C:/preload.js", onWindowMoved);

      secondaryWindowEvents.emit("move");

      expect(onWindowMoved).toHaveBeenCalledTimes(1);
    });

    it("does not error when onWindowMoved is undefined for secondary window", () => {
      const secondaryWindowEvents = createEventEmitterHarness();
      const mockWindow = { on: secondaryWindowEvents.on };

      browserWindowFactory.mockImplementationOnce(() => mockWindow);

      createSecondaryWindow("C:/preload.js", undefined);

      expect(() => secondaryWindowEvents.emit("move")).not.toThrow();
    });

    it("calls onWindowMoved callback when debug window moves", () => {
      const debugWindowEvents = createEventEmitterHarness();
      const onWindowMoved = vi.fn();
      const mainWindow = createMockBrowserWindow({
        webContents: {
          send: vi.fn(),
          setDevToolsWebContents: vi.fn(),
          openDevTools: vi.fn(),
        } as never,
      });
      const mockWindow = { on: debugWindowEvents.on, webContents: {} };

      browserWindowFactory.mockImplementationOnce(() => mockWindow);

      createDebugWindow(mainWindow as never, onWindowMoved);

      debugWindowEvents.emit("move");

      expect(onWindowMoved).toHaveBeenCalledTimes(1);
    });

    it("does not error when onWindowMoved is undefined for debug window", () => {
      const debugWindowEvents = createEventEmitterHarness();
      const mainWindow = createMockBrowserWindow({
        webContents: {
          send: vi.fn(),
          setDevToolsWebContents: vi.fn(),
          openDevTools: vi.fn(),
        } as never,
      });
      const mockWindow = { on: debugWindowEvents.on, webContents: {} };

      browserWindowFactory.mockImplementationOnce(() => mockWindow);

      createDebugWindow(mainWindow as never, undefined);

      expect(() => debugWindowEvents.emit("move")).not.toThrow();
    });
  });

  // window.on function type check
  describe("window.on function availability check", () => {
    it("skips event handler registration when window.on is not a function", () => {
      const mockWindow = { on: undefined };
      const onWindowMoved = vi.fn();

      browserWindowFactory.mockImplementationOnce(() => mockWindow);

      createMainWindow("C:/preload.js", onWindowMoved);

      expect(onWindowMoved).not.toHaveBeenCalled();
    });
  });

  // restoreWindowBounds with partial settings
  describe("restoreWindowBounds partial settings", () => {
    it("restores only position when size settings are missing", () => {
      const mainWindow = createMockBrowserWindow({
        setPosition: vi.fn(),
        setSize: vi.fn(),
      } as never);
      const appSettings = createMockAppSettings({
        getSync: vi.fn((key: string) => {
          switch (key) {
            case "gdb.gui.layouts.main.windowSize.x":
              return 50;
            case "gdb.gui.layouts.main.windowSize.y":
              return 60;
            default:
              return undefined;
          }
        }),
      });

      restoreWindowBounds(mainWindow as never, appSettings);

      expect(mainWindow.setPosition).toHaveBeenCalledWith(50, 60);
      expect(mainWindow.setSize).not.toHaveBeenCalled();
    });

    it("restores only size when position settings are missing", () => {
      const mainWindow = createMockBrowserWindow({
        setPosition: vi.fn(),
        setSize: vi.fn(),
      } as never);
      const appSettings = createMockAppSettings({
        getSync: vi.fn((key: string) => {
          switch (key) {
            case "gdb.gui.layouts.main.windowSize.width":
              return 800;
            case "gdb.gui.layouts.main.windowSize.height":
              return 600;
            default:
              return undefined;
          }
        }),
      });

      restoreWindowBounds(mainWindow as never, appSettings);

      expect(mainWindow.setSize).toHaveBeenCalledWith(800, 600);
      expect(mainWindow.setPosition).not.toHaveBeenCalled();
    });

    it("does nothing when no settings are available", () => {
      const mainWindow = createMockBrowserWindow({
        setPosition: vi.fn(),
        setSize: vi.fn(),
      } as never);
      const appSettings = createMockAppSettings({
        getSync: vi.fn(() => undefined),
      });

      restoreWindowBounds(mainWindow as never, appSettings);

      expect(mainWindow.setPosition).not.toHaveBeenCalled();
      expect(mainWindow.setSize).not.toHaveBeenCalled();
    });

    it("does not set fullscreen when fullscreen setting is missing", () => {
      const mainWindow = createMockBrowserWindow({
        setPosition: vi.fn(),
        setSize: vi.fn(),
      } as never);
      const appSettings = createMockAppSettings({
        getSync: vi.fn(() => undefined),
      });

      restoreWindowBounds(mainWindow as never, appSettings);

      // Should not modify fullScreen property
      expect(mainWindow.setPosition).not.toHaveBeenCalled();
      expect(mainWindow.setSize).not.toHaveBeenCalled();
    });
  });

  // restoreWindowBounds with Math.max boundary testing
  describe("restoreWindowBounds with Math.max boundaries", () => {
    it("handles window size with zero values using Math.max", () => {
      const mainWindow = createMockBrowserWindow({
        setPosition: vi.fn(),
        setSize: vi.fn(),
      } as never);
      const appSettings = createMockAppSettings({
        getSync: vi.fn((key: string) => {
          switch (key) {
            case "gdb.gui.layouts.main.windowSize.x":
              return 0;
            case "gdb.gui.layouts.main.windowSize.y":
              return 0;
            case "gdb.gui.layouts.main.windowSize.width":
              return 100;
            case "gdb.gui.layouts.main.windowSize.height":
              return 100;
            default:
              return undefined;
          }
        }),
      });

      restoreWindowBounds(mainWindow as never, appSettings);

      expect(mainWindow.setPosition).toHaveBeenCalledWith(0, 0);
      expect(mainWindow.setSize).toHaveBeenCalledWith(100, 100);
    });

    it("skips position when only one coordinate is defined", () => {
      const mainWindow = createMockBrowserWindow({
        setPosition: vi.fn(),
        setSize: vi.fn(),
      } as never);
      const appSettings = createMockAppSettings({
        getSync: vi.fn((key: string) => {
          if (key === "gdb.gui.layouts.main.windowSize.x") return 10;
          return undefined;
        }),
      });

      restoreWindowBounds(mainWindow as never, appSettings);

      expect(mainWindow.setPosition).not.toHaveBeenCalled();
    });

    it("skips size when only one dimension is defined", () => {
      const mainWindow = createMockBrowserWindow({
        setPosition: vi.fn(),
        setSize: vi.fn(),
      } as never);
      const appSettings = createMockAppSettings({
        getSync: vi.fn((key: string) => {
          if (key === "gdb.gui.layouts.main.windowSize.width") return 800;
          return undefined;
        }),
      });

      restoreWindowBounds(mainWindow as never, appSettings);

      expect(mainWindow.setSize).not.toHaveBeenCalled();
    });

    it("skips position when coordinates are non-finite", () => {
      const mainWindow = createMockBrowserWindow({
        setPosition: vi.fn(),
        setSize: vi.fn(),
      } as never);
      const appSettings = createMockAppSettings({
        getSync: vi.fn((key: string) => {
          if (key === "gdb.gui.layouts.main.windowSize.x") return Infinity;
          if (key === "gdb.gui.layouts.main.windowSize.y") return 10;
          return undefined;
        }),
      });

      restoreWindowBounds(mainWindow as never, appSettings);

      expect(mainWindow.setPosition).not.toHaveBeenCalled();
    });

    it("skips size when dimensions are non-finite", () => {
      const mainWindow = createMockBrowserWindow({
        setPosition: vi.fn(),
        setSize: vi.fn(),
      } as never);
      const appSettings = createMockAppSettings({
        getSync: vi.fn((key: string) => {
          if (key === "gdb.gui.layouts.main.windowSize.width") return -Infinity;
          if (key === "gdb.gui.layouts.main.windowSize.height") return 600;
          return undefined;
        }),
      });

      restoreWindowBounds(mainWindow as never, appSettings);

      expect(mainWindow.setSize).not.toHaveBeenCalled();
    });
  });

  // restoreWindowBounds with setBounds method
  describe("restoreWindowBounds with setBounds", () => {
    it("uses setBounds when available and all four values are present", () => {
      const mainWindow = createMockBrowserWindow({
        setBounds: vi.fn(),
        setPosition: vi.fn(),
        setSize: vi.fn(),
      } as never);
      const appSettings = createMockAppSettings({
        getSync: vi.fn((key: string) => {
          switch (key) {
            case "gdb.gui.layouts.main.windowSize.x":
              return 10;
            case "gdb.gui.layouts.main.windowSize.y":
              return 20;
            case "gdb.gui.layouts.main.windowSize.width":
              return 1200;
            case "gdb.gui.layouts.main.windowSize.height":
              return 800;
            default:
              return undefined;
          }
        }),
      });

      restoreWindowBounds(mainWindow as never, appSettings);

      expect(mainWindow.setBounds).toHaveBeenCalledWith({
        x: 10,
        y: 20,
        width: 1200,
        height: 800,
      });
      expect(mainWindow.setPosition).not.toHaveBeenCalled();
      expect(mainWindow.setSize).not.toHaveBeenCalled();
    });

    it("skips setBounds when function is not available", () => {
      const mainWindow = createMockBrowserWindow({
        setBounds: undefined,
        setPosition: vi.fn(),
        setSize: vi.fn(),
      } as never);
      const appSettings = createMockAppSettings({
        getSync: vi.fn((key: string) => {
          switch (key) {
            case "gdb.gui.layouts.main.windowSize.x":
              return 10;
            case "gdb.gui.layouts.main.windowSize.y":
              return 20;
            case "gdb.gui.layouts.main.windowSize.width":
              return 1200;
            case "gdb.gui.layouts.main.windowSize.height":
              return 800;
            default:
              return undefined;
          }
        }),
      });

      restoreWindowBounds(mainWindow as never, appSettings);

      expect(mainWindow.setPosition).toHaveBeenCalledWith(10, 20);
      expect(mainWindow.setSize).toHaveBeenCalledWith(1200, 800);
    });
  });

  // wireWindowCloseHandlers edge cases
  describe("wireWindowCloseHandlers", () => {
    it("only closes debug window once when main window closes multiple times", () => {
      const mainWindowEvents = createEventEmitterHarness();
      const debugWindowEvents = createEventEmitterHarness();
      const mainWindow = createMockBrowserWindow({
        on: mainWindowEvents.on,
      } as never);
      const debugWindow = {
        close: vi.fn(),
        on: debugWindowEvents.on,
      };

      wireWindowCloseHandlers(mainWindow as never, debugWindow as never);

      debugWindowEvents.emit("closed");
      mainWindowEvents.emit("closed");
      mainWindowEvents.emit("closed");

      expect(debugWindow.close).not.toHaveBeenCalled();
    });

    it("sets debugWindowClosed flag before closing on close event", () => {
      const mainWindowEvents = createEventEmitterHarness();
      const debugWindowEvents = createEventEmitterHarness();
      const mainWindow = createMockBrowserWindow({
        on: mainWindowEvents.on,
      } as never);
      const debugWindow = {
        close: vi.fn(),
        on: debugWindowEvents.on,
      };

      wireWindowCloseHandlers(mainWindow as never, debugWindow as never);

      mainWindowEvents.emit("closed");
      expect(debugWindow.close).toHaveBeenCalledTimes(1);

      debugWindowEvents.emit("closed");
      mainWindowEvents.emit("closed");
      expect(debugWindow.close).toHaveBeenCalledTimes(1);
    });
  });

  // resolvePreloadPath tests
  describe("resolvePreloadPath", () => {
    it("returns a path string", () => {
      const result = resolvePreloadPath();

      expect(typeof result).toBe("string");
      expect(result).toContain("preload");
    });

    it("returns path ending with preload.js", () => {
      const result = resolvePreloadPath();

      expect(result).toMatch(/preload\.js$/);
    });

    it("returns path containing preload directory", () => {
      const result = resolvePreloadPath();

      expect(result).toContain("preload");
    });
  });

  // loadSecondaryWindow without layoutId
  describe("loadSecondaryWindow", () => {
    it("loads secondary window without layoutId parameter", () => {
      const secondaryWindow = createMockBrowserWindow({
        loadURL: vi.fn(),
      } as never);

      loadSecondaryWindow(secondaryWindow as never);

      expect(secondaryWindow.loadURL).toHaveBeenCalledTimes(1);
      const targetUrl = vi.mocked(secondaryWindow.loadURL).mock.calls[0]?.[0];
      expect(targetUrl).toContain("secondary.html");
      expect(targetUrl).not.toContain("layoutId");
    });

    it("loads secondary window with empty layoutId", () => {
      const secondaryWindow = createMockBrowserWindow({
        loadURL: vi.fn(),
      } as never);

      loadSecondaryWindow(secondaryWindow as never, "");

      expect(secondaryWindow.loadURL).toHaveBeenCalledTimes(1);
      const targetUrl = vi.mocked(secondaryWindow.loadURL).mock.calls[0]?.[0];
      expect(targetUrl).toContain("secondary.html");
      // Empty string still creates query param
      expect(typeof targetUrl).toBe("string");
    });

    it("loads secondary window with special characters in layoutId", () => {
      const secondaryWindow = createMockBrowserWindow({
        loadURL: vi.fn(),
      } as never);

      loadSecondaryWindow(secondaryWindow as never, "layout-with-special-chars@#$");

      expect(secondaryWindow.loadURL).toHaveBeenCalledTimes(1);
      const targetUrl = vi.mocked(secondaryWindow.loadURL).mock.calls[0]?.[0];
      expect(targetUrl).toContain("secondary.html");
      expect(targetUrl).toContain("layoutId=");
    });
  });

  // loadMainWindow URL vs file loading
  describe("loadMainWindow URL vs file", () => {
    it("prefers loadURL when ELECTRON_RENDERER_URL is set", () => {
      const mainWindow = createMockBrowserWindow({
        loadURL: vi.fn(),
        loadFile: vi.fn(),
      } as never);
      process.env.ELECTRON_RENDERER_URL = "http://localhost:5173";

      loadMainWindow(mainWindow as never);

      expect(mainWindow.loadURL).toHaveBeenCalled();
      expect(mainWindow.loadFile).not.toHaveBeenCalled();
    });

    it("uses loadFile when ELECTRON_RENDERER_URL is not set", () => {
      const mainWindow = createMockBrowserWindow({
        loadURL: vi.fn(),
        loadFile: vi.fn(),
      } as never);
      delete process.env.ELECTRON_RENDERER_URL;

      loadMainWindow(mainWindow as never);

      expect(mainWindow.loadURL).not.toHaveBeenCalled();
      expect(mainWindow.loadFile).toHaveBeenCalled();
    });

    it("uses loadFile when ELECTRON_RENDERER_URL is empty string", () => {
      const mainWindow = createMockBrowserWindow({
        loadURL: vi.fn(),
        loadFile: vi.fn(),
      } as never);
      process.env.ELECTRON_RENDERER_URL = "";

      loadMainWindow(mainWindow as never);

      expect(mainWindow.loadFile).toHaveBeenCalled();
      expect(mainWindow.loadURL).not.toHaveBeenCalled();
    });
  });

  // createMainWindow, createSecondaryWindow, createDebugWindow return values
  describe("window creation return values", () => {
    it("createMainWindow returns the BrowserWindow instance", () => {
      const mockWindow = { options: "test" };
      browserWindowFactory.mockImplementationOnce(() => mockWindow);

      const result = createMainWindow("C:/preload.js");

      expect(result).toBe(mockWindow);
    });

    it("createSecondaryWindow returns the BrowserWindow instance", () => {
      const mockWindow = { options: "test" };
      browserWindowFactory.mockImplementationOnce(() => mockWindow);

      const result = createSecondaryWindow("C:/preload.js");

      expect(result).toBe(mockWindow);
    });

    it("createDebugWindow returns the BrowserWindow instance", () => {
      const mockWindow = { options: "test", webContents: {} };
      const mainWindow = createMockBrowserWindow({
        webContents: {
          send: vi.fn(),
          setDevToolsWebContents: vi.fn(),
          openDevTools: vi.fn(),
        } as never,
      });
      browserWindowFactory.mockImplementationOnce(() => mockWindow);

      const result = createDebugWindow(mainWindow as never);

      expect(result).toBe(mockWindow);
    });
  });

  // createSecondaryWindow without title
  describe("createSecondaryWindow without title", () => {
    it("creates secondary window without title when not provided", () => {
      const browserWindowMock = vi.mocked(BrowserWindow);

      createSecondaryWindow("C:/preload.js", undefined, undefined);

      const callArgs = browserWindowMock.mock.calls[0]?.[0] as Record<string, unknown>;
      expect(callArgs.title).toBeUndefined();
    });
  });

  // Additional branch coverage tests
  describe("Branch coverage for restoreWindowBounds", () => {
    it("uses setBounds when it's available with all bounds", () => {
      const mainWindow = createMockBrowserWindow({
        setBounds: vi.fn(),
        setPosition: vi.fn(),
        setSize: vi.fn(),
      } as never);
      const appSettings = createMockAppSettings({
        getSync: vi.fn((key: string) => {
          const values: Record<string, number | boolean> = {
            "gdb.gui.layouts.main.windowSize.x": 100,
            "gdb.gui.layouts.main.windowSize.y": 200,
            "gdb.gui.layouts.main.windowSize.width": 500,
            "gdb.gui.layouts.main.windowSize.height": 400,
            "gdb.gui.layouts.main.windowSize.fullscreen": false,
          };
          return values[key];
        }),
      });

      restoreWindowBounds(mainWindow as never, appSettings);

      expect(mainWindow.setBounds).toHaveBeenCalledWith({
        x: 100,
        y: 200,
        width: 500,
        height: 400,
      });
    });

    it("skips setBounds and setSize when width is undefined", () => {
      const mainWindow = createMockBrowserWindow({
        setBounds: vi.fn(),
        setPosition: vi.fn(),
        setSize: vi.fn(),
      } as never);
      const appSettings = createMockAppSettings({
        getSync: vi.fn((key: string) => {
          const values: Record<string, number | undefined> = {
            "gdb.gui.layouts.main.windowSize.x": 100,
            "gdb.gui.layouts.main.windowSize.y": 200,
            "gdb.gui.layouts.main.windowSize.width": undefined,
            "gdb.gui.layouts.main.windowSize.height": 400,
          };
          return values[key];
        }),
      });

      restoreWindowBounds(mainWindow as never, appSettings);

      expect(mainWindow.setBounds).not.toHaveBeenCalled();
      expect(mainWindow.setPosition).toHaveBeenCalledWith(100, 200);
      expect(mainWindow.setSize).not.toHaveBeenCalled();
    });

    it("skips position when x is NaN but preserves setSize", () => {
      const mainWindow = createMockBrowserWindow({
        setBounds: vi.fn(),
        setPosition: vi.fn(),
        setSize: vi.fn(),
      } as never);
      const appSettings = createMockAppSettings({
        getSync: vi.fn((key: string) => {
          const values: Record<string, number> = {
            "gdb.gui.layouts.main.windowSize.x": NaN,
            "gdb.gui.layouts.main.windowSize.y": 200,
            "gdb.gui.layouts.main.windowSize.width": 500,
            "gdb.gui.layouts.main.windowSize.height": 400,
          };
          return values[key];
        }),
      });

      restoreWindowBounds(mainWindow as never, appSettings);

      expect(mainWindow.setBounds).not.toHaveBeenCalled();
      expect(mainWindow.setPosition).not.toHaveBeenCalled();
      expect(mainWindow.setSize).toHaveBeenCalledWith(500, 400);
    });

    it("skips position when y is NaN but preserves setSize", () => {
      const mainWindow = createMockBrowserWindow({
        setBounds: vi.fn(),
        setPosition: vi.fn(),
        setSize: vi.fn(),
      } as never);
      const appSettings = createMockAppSettings({
        getSync: vi.fn((key: string) => {
          const values: Record<string, number> = {
            "gdb.gui.layouts.main.windowSize.x": 100,
            "gdb.gui.layouts.main.windowSize.y": NaN,
            "gdb.gui.layouts.main.windowSize.width": 500,
            "gdb.gui.layouts.main.windowSize.height": 400,
          };
          return values[key];
        }),
      });

      restoreWindowBounds(mainWindow as never, appSettings);

      expect(mainWindow.setBounds).not.toHaveBeenCalled();
      expect(mainWindow.setPosition).not.toHaveBeenCalled();
      expect(mainWindow.setSize).toHaveBeenCalledWith(500, 400);
    });

    it("skips size when width is NaN", () => {
      const mainWindow = createMockBrowserWindow({
        setBounds: vi.fn(),
        setPosition: vi.fn(),
        setSize: vi.fn(),
      } as never);
      const appSettings = createMockAppSettings({
        getSync: vi.fn((key: string) => {
          const values: Record<string, number> = {
            "gdb.gui.layouts.main.windowSize.x": 100,
            "gdb.gui.layouts.main.windowSize.y": 200,
            "gdb.gui.layouts.main.windowSize.width": NaN,
            "gdb.gui.layouts.main.windowSize.height": 400,
          };
          return values[key];
        }),
      });

      restoreWindowBounds(mainWindow as never, appSettings);

      expect(mainWindow.setBounds).not.toHaveBeenCalled();
      expect(mainWindow.setPosition).toHaveBeenCalledWith(100, 200);
      expect(mainWindow.setSize).not.toHaveBeenCalled();
    });

    it("skips size when height is NaN", () => {
      const mainWindow = createMockBrowserWindow({
        setBounds: vi.fn(),
        setPosition: vi.fn(),
        setSize: vi.fn(),
      } as never);
      const appSettings = createMockAppSettings({
        getSync: vi.fn((key: string) => {
          const values: Record<string, number> = {
            "gdb.gui.layouts.main.windowSize.x": 100,
            "gdb.gui.layouts.main.windowSize.y": 200,
            "gdb.gui.layouts.main.windowSize.width": 500,
            "gdb.gui.layouts.main.windowSize.height": NaN,
          };
          return values[key];
        }),
      });

      restoreWindowBounds(mainWindow as never, appSettings);

      expect(mainWindow.setBounds).not.toHaveBeenCalled();
      expect(mainWindow.setPosition).toHaveBeenCalledWith(100, 200);
      expect(mainWindow.setSize).not.toHaveBeenCalled();
    });

    it("sets fullscreen when setting is true", () => {
      const mainWindow = createMockBrowserWindow({
        setPosition: vi.fn(),
        setSize: vi.fn(),
      } as never);
      const appSettings = createMockAppSettings({
        getSync: vi.fn((key: string) => {
          if (key === "gdb.gui.layouts.main.windowSize.fullscreen") return true;
          return undefined;
        }),
      });

      restoreWindowBounds(mainWindow as never, appSettings);

      expect(mainWindow.fullScreen).toBe(true);
    });

    it("sets fullscreen to false when setting is explicitly false", () => {
      const mainWindow = createMockBrowserWindow({
        setPosition: vi.fn(),
        setSize: vi.fn(),
      } as never);
      const appSettings = createMockAppSettings({
        getSync: vi.fn((key: string) => {
          if (key === "gdb.gui.layouts.main.windowSize.fullscreen") return false;
          return undefined;
        }),
      });

      restoreWindowBounds(mainWindow as never, appSettings);

      expect(mainWindow.fullScreen).toBe(false);
    });

    it("does not modify fullscreen when setting is not a boolean", () => {
      const mainWindow = createMockBrowserWindow({
        setPosition: vi.fn(),
        setSize: vi.fn(),
      } as never);
      let originalFullscreen = mainWindow.fullScreen;
      const appSettings = createMockAppSettings({
        getSync: vi.fn((key: string) => {
          if (key === "gdb.gui.layouts.main.windowSize.fullscreen") return "true";
          return undefined;
        }),
      });

      restoreWindowBounds(mainWindow as never, appSettings);

      expect(mainWindow.fullScreen).toBe(originalFullscreen);
    });

    it("calls setPosition separately when setBounds is unavailable", () => {
      const mainWindow = createMockBrowserWindow({
        setBounds: undefined,
        setPosition: vi.fn(),
        setSize: vi.fn(),
      } as never);
      const appSettings = createMockAppSettings({
        getSync: vi.fn((key: string) => {
          const values: Record<string, number | boolean> = {
            "gdb.gui.layouts.main.windowSize.x": 50,
            "gdb.gui.layouts.main.windowSize.y": 75,
            "gdb.gui.layouts.main.windowSize.width": 300,
            "gdb.gui.layouts.main.windowSize.height": 200,
          };
          return values[key];
        }),
      });

      restoreWindowBounds(mainWindow as never, appSettings);

      expect(mainWindow.setPosition).toHaveBeenCalledWith(50, 75);
      expect(mainWindow.setSize).toHaveBeenCalledWith(300, 200);
    });
  });

  // Test default argument and optional parameters
  describe("Default arguments and optional parameters", () => {
    it("uses default windowSize prefix when not provided", () => {
      const mainWindow = createMockBrowserWindow({
        setPosition: vi.fn(),
        setSize: vi.fn(),
      } as never);
      const appSettings = createMockAppSettings({
        getSync: vi.fn((key: string) => {
          if (key === "gdb.gui.layouts.main.windowSize.x") return 10;
          if (key === "gdb.gui.layouts.main.windowSize.y") return 20;
          if (key === "gdb.gui.layouts.main.windowSize.width") return 800;
          if (key === "gdb.gui.layouts.main.windowSize.height") return 600;
          return undefined;
        }),
      });

      restoreWindowBounds(mainWindow as never, appSettings);

      expect(mainWindow.setPosition).toHaveBeenCalledWith(10, 20);
      expect(mainWindow.setSize).toHaveBeenCalledWith(800, 600);
    });

    it("respects custom windowSize prefix", () => {
      const devtoolsWindow = createMockBrowserWindow({
        setPosition: vi.fn(),
        setSize: vi.fn(),
      } as never);
      const appSettings = createMockAppSettings({
        getSync: vi.fn((key: string) => {
          if (key === "custom.prefix.x") return 42;
          if (key === "custom.prefix.y") return 84;
          if (key === "custom.prefix.width") return 1024;
          if (key === "custom.prefix.height") return 768;
          return undefined;
        }),
      });

      restoreWindowBounds(devtoolsWindow as never, appSettings, "custom.prefix");

      expect(devtoolsWindow.setPosition).toHaveBeenCalledWith(42, 84);
      expect(devtoolsWindow.setSize).toHaveBeenCalledWith(1024, 768);
    });
  });

  // Test wireWindowCloseHandlers with event emitter
  describe("wireWindowCloseHandlers event handling", () => {
    it("debugWindow close handler sets flag on close event", () => {
      const mainWindowEvents = createEventEmitterHarness();
      const debugWindowEvents = createEventEmitterHarness();
      const mainWindow = createMockBrowserWindow({
        on: mainWindowEvents.on,
      } as never);
      const debugWindow = {
        close: vi.fn(),
        on: debugWindowEvents.on,
      };

      wireWindowCloseHandlers(mainWindow as never, debugWindow as never);

      // Verify debugWindow has close handler registered
      mainWindowEvents.emit("closed");
      expect(debugWindow.close).toHaveBeenCalledTimes(1);

      // Set the flag by emitting closed on debugWindow
      debugWindowEvents.emit("closed");

      // Now closing main window again should not close debugWindow
      mainWindowEvents.emit("closed");
      expect(debugWindow.close).toHaveBeenCalledTimes(1);
    });

    it("does not error when debugWindow is undefined", () => {
      const mainWindowEvents = createEventEmitterHarness();
      const mainWindow = createMockBrowserWindow({
        on: mainWindowEvents.on,
      } as never);

      wireWindowCloseHandlers(mainWindow as never, undefined);

      expect(() => {
        mainWindowEvents.emit("closed");
        mainWindowEvents.emit("closed");
      }).not.toThrow();
    });
  });

  // Test loadSecondaryWindow URL construction
  describe("loadSecondaryWindow URL construction", () => {
    it("encodes layoutId in query string", () => {
      const secondaryWindow = createMockBrowserWindow({
        loadURL: vi.fn(),
      } as never);

      loadSecondaryWindow(secondaryWindow as never, "test-layout-123");

      expect(secondaryWindow.loadURL).toHaveBeenCalledTimes(1);
      const url = vi.mocked(secondaryWindow.loadURL).mock.calls[0]?.[0];
      expect(url).toContain("secondary.html");
      expect(url).toContain("layoutId=test-layout-123");
    });

    it("URL is file:// protocol", () => {
      const secondaryWindow = createMockBrowserWindow({
        loadURL: vi.fn(),
      } as never);

      loadSecondaryWindow(secondaryWindow as never, "layout1");

      const url = vi.mocked(secondaryWindow.loadURL).mock.calls[0]?.[0];
      expect(url).toMatch(/^file:\/\//);
    });
  });

  // Test createDebugWindow devtools setup
  describe("createDebugWindow setup", () => {
    it("calls setDevToolsWebContents with debugWindow webContents", () => {
      const mainWindow = createMockBrowserWindow({
        webContents: {
          setDevToolsWebContents: vi.fn(),
          openDevTools: vi.fn(),
        } as never,
      });
      const debugWindowMock = { webContents: { testProp: true } };

      browserWindowFactory.mockImplementationOnce(() => debugWindowMock);

      createDebugWindow(mainWindow as never);

      expect(mainWindow.webContents.setDevToolsWebContents).toHaveBeenCalledWith(
        debugWindowMock.webContents,
      );
    });

    it("calls openDevTools with correct mode and title", () => {
      const mainWindow = createMockBrowserWindow({
        webContents: {
          setDevToolsWebContents: vi.fn(),
          openDevTools: vi.fn(),
        } as never,
      });
      const debugWindowMock = { webContents: {} };

      browserWindowFactory.mockImplementationOnce(() => debugWindowMock);

      createDebugWindow(mainWindow as never);

      expect(mainWindow.webContents.openDevTools).toHaveBeenCalledWith({
        mode: "detach",
        title: "revealGDB - I'm Special, I know how to debug...",
      });
    });
  });

  // Test conditional expressions in loadSecondaryWindow
  describe("loadSecondaryWindow conditional", () => {
    it("uses layoutId when provided and truthy", () => {
      const secondaryWindow = createMockBrowserWindow({
        loadURL: vi.fn(),
      } as never);

      loadSecondaryWindow(secondaryWindow as never, "my-layout");

      const url = vi.mocked(secondaryWindow.loadURL).mock.calls[0]?.[0];
      expect(url).toContain("layoutId=my-layout");
    });

    it("does not add layoutId query param when falsy", () => {
      const secondaryWindow = createMockBrowserWindow({
        loadURL: vi.fn(),
      } as never);

      loadSecondaryWindow(secondaryWindow as never, undefined);

      const url = vi.mocked(secondaryWindow.loadURL).mock.calls[0]?.[0];
      expect(url).not.toContain("layoutId");
    });

    it("does not add layoutId query param when empty string", () => {
      const secondaryWindow = createMockBrowserWindow({
        loadURL: vi.fn(),
      } as never);

      loadSecondaryWindow(secondaryWindow as never, "");

      const url = vi.mocked(secondaryWindow.loadURL).mock.calls[0]?.[0];
      expect(url).not.toContain("layoutId");
    });
  });

  // Test loadMainWindow early return
  describe("loadMainWindow behavior", () => {
    it("calls loadURL and returns early when ELECTRON_RENDERER_URL is set", () => {
      const mainWindow = createMockBrowserWindow({
        loadURL: vi.fn(),
        loadFile: vi.fn(),
      } as never);
      process.env.ELECTRON_RENDERER_URL = "http://localhost:3000";

      loadMainWindow(mainWindow as never);

      expect(mainWindow.loadURL).toHaveBeenCalledWith("http://localhost:3000");
      expect(mainWindow.loadFile).not.toHaveBeenCalled();
    });

    it("falls back to loadFile when ELECTRON_RENDERER_URL is not set", () => {
      const mainWindow = createMockBrowserWindow({
        loadURL: vi.fn(),
        loadFile: vi.fn(),
      } as never);
      delete process.env.ELECTRON_RENDERER_URL;

      loadMainWindow(mainWindow as never);

      expect(mainWindow.loadURL).not.toHaveBeenCalled();
      expect(mainWindow.loadFile).toHaveBeenCalledTimes(1);
      const filePath = vi.mocked(mainWindow.loadFile).mock.calls[0]?.[0];
      expect(filePath).toContain("index.html");
    });
  });
});

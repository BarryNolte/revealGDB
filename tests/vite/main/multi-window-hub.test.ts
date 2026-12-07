import { BrowserWindow } from "electron";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MAIN_WINDOW_UNIQUE_ID, MultiWindowHub } from "../../../src/main/multi-window-hub";

const browserWindowMocks = vi.hoisted(() => ({
  getAllWindows: vi.fn<() => unknown[]>(),
}));

vi.mock("electron", () => ({
  BrowserWindow: {
    getAllWindows: browserWindowMocks.getAllWindows,
  },
}));

describe("MultiWindowHub", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("persists tracked secondary window title and size by unique id", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => false),
      file: vi.fn(() => "settings.json"),
    };
    const windowMock = {
      title: "runtime-title",
      getPosition: vi.fn(() => [10, 20]),
      getSize: vi.fn(() => [800, 600]),
      fullScreen: false,
    };

    browserWindowMocks.getAllWindows.mockReturnValue([windowMock]);
    const hub = new MultiWindowHub(appSettings);
    hub.add(windowMock as unknown as BrowserWindow, "secondary-1", "Memory View");

    hub.saveWindowInfo(null);

    expect(appSettings.setSync).toHaveBeenCalledWith("gdb.gui.layouts.secondary-1.windowSize", {
      x: 10,
      y: 20,
      width: 800,
      height: 600,
      fullscreen: false,
    });
    expect(appSettings.setSync).toHaveBeenCalledWith(
      "gdb.gui.layouts.secondary-1.title",
      "Memory View",
    );
  });

  it("skips persisting while window restore is in progress", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => false),
      file: vi.fn(() => "settings.json"),
    };
    const windowMock = {
      title: "runtime-title",
      getPosition: vi.fn(() => [10, 20]),
      getSize: vi.fn(() => [800, 600]),
      fullScreen: false,
    };

    browserWindowMocks.getAllWindows.mockReturnValue([windowMock]);
    const hub = new MultiWindowHub(appSettings);
    hub.add(windowMock as unknown as BrowserWindow, "secondary-1", "Memory View");

    hub.suspendPersistence();
    hub.saveWindowInfo(null);

    expect(appSettings.setSync).not.toHaveBeenCalled();

    hub.resumePersistence();
    hub.saveWindowInfo(null);

    expect(appSettings.setSync).toHaveBeenCalledWith("gdb.gui.layouts.secondary-1.windowSize", {
      x: 10,
      y: 20,
      width: 800,
      height: 600,
      fullscreen: false,
    });
  });

  it("restores persisted secondary windows from saved layouts while skipping main and devtools", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(() => ({
        main: { title: "Main Window", windowSize: { x: 1, y: 2, width: 100, height: 200 } },
        devtools: { title: "Developer Tools", windowSize: { x: 3, y: 4, width: 300, height: 400 } },
        "secondary-1": {
          title: "Memory View",
          windowSize: { x: 0, y: 0, width: 900, height: 700, fullscreen: true },
        },
        "secondary-2": {
          title: "Call Stack",
          windowSize: { x: 25, y: 40, width: 500, height: 300, fullscreen: false },
        },
      })),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => true),
      file: vi.fn(() => "settings.json"),
    };
    const hub = new MultiWindowHub(appSettings);

    const createdWindows = hub.restoreSavedSecondaryWindows((title, uniqueId) => ({
      title,
      uniqueId,
      setBounds: vi.fn(),
      setFullScreen: vi.fn(),
      once: vi.fn(),
      show: vi.fn(),
    }) as unknown as BrowserWindow);

    expect(createdWindows).toHaveLength(2);
    expect(createdWindows[0]).toMatchObject({ title: "Memory View" });
    expect(createdWindows[1]).toMatchObject({ title: "Call Stack" });
    expect((createdWindows[0] as BrowserWindow & { setBounds: ReturnType<typeof vi.fn> }).setBounds).toHaveBeenCalledWith({
      x: 0,
      y: 0,
      width: 900,
      height: 700,
    });
    expect((createdWindows[0] as BrowserWindow & { setFullScreen: ReturnType<typeof vi.fn> }).setFullScreen).toHaveBeenCalledWith(true);
  });

  it("persists main window under canonical main key and removes title-key duplicate", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => false),
      file: vi.fn(() => "settings.json"),
    };
    const windowMock = {
      title: "revealGDB - The new old way to debug",
      getPosition: vi.fn(() => [0, 0]),
      getSize: vi.fn(() => [1000, 500]),
      fullScreen: true,
    };

    browserWindowMocks.getAllWindows.mockReturnValue([windowMock]);
    const hub = new MultiWindowHub(appSettings);
    hub.add(windowMock as unknown as BrowserWindow, MAIN_WINDOW_UNIQUE_ID);

    hub.saveWindowInfo(null);

    expect(appSettings.setSync).toHaveBeenCalledWith(
      "gdb.gui.layouts.main.title",
      "revealGDB - The new old way to debug",
    );
    expect(appSettings.unsetSync).toHaveBeenCalledWith(
      "gdb.gui.layouts.revealGDB - The new old way to debug",
    );
  });

  it("prefers tracked title metadata over the default runtime title when persisting the main window", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => false),
      file: vi.fn(() => "settings.json"),
    };
    const windowMock = {
      title: "revealGDB - The new old way to debug",
      getPosition: vi.fn(() => [20, 40]),
      getSize: vi.fn(() => [900, 700]),
      fullScreen: false,
    };

    browserWindowMocks.getAllWindows.mockReturnValue([windowMock]);
    const hub = new MultiWindowHub(appSettings);
    hub.add(windowMock as unknown as BrowserWindow, MAIN_WINDOW_UNIQUE_ID, "Custom debug title");

    hub.saveWindowInfo(null);

    expect(appSettings.setSync).toHaveBeenCalledWith("gdb.gui.layouts.main.title", "Custom debug title");
    expect(appSettings.unsetSync).toHaveBeenCalledWith(
      "gdb.gui.layouts.revealGDB - The new old way to debug",
    );
  });

  it("prunes unused layout keys based on tracked ids", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(() => ({
        "secondary-1": {},
        stale: {},
      })),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => true),
      file: vi.fn(() => "settings.json"),
    };
    const windowMock = {
      title: "secondary-runtime-title",
      getPosition: vi.fn(() => [10, 10]),
      getSize: vi.fn(() => [10, 10]),
      fullScreen: false,
    };
    browserWindowMocks.getAllWindows.mockReturnValue([windowMock]);
    const hub = new MultiWindowHub(appSettings);
    hub.add(windowMock as unknown as BrowserWindow, "secondary-1", "Memory View");

    hub.deleteUnusedLayouts();

    expect(appSettings.unsetSync).toHaveBeenCalledWith("gdb.gui.layouts.stale");
    expect(appSettings.unsetSync).not.toHaveBeenCalledWith("gdb.gui.layouts.secondary-1");
  });

  it("closes tracked secondary windows but keeps tracked main window open", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => false),
      file: vi.fn(() => "settings.json"),
    };
    const mainWindowMock = {
      title: "revealGDB - The new old way to debug",
      close: vi.fn(),
    };
    const secondaryWindowMock = {
      title: "secondary-runtime-title",
      close: vi.fn(),
    };
    const devtoolsWindowMock = {
      title: "Developer Tools",
      close: vi.fn(),
    };
    browserWindowMocks.getAllWindows.mockReturnValue([
      mainWindowMock,
      secondaryWindowMock,
      devtoolsWindowMock,
    ]);

    const hub = new MultiWindowHub(appSettings);
    hub.add(mainWindowMock as unknown as BrowserWindow, MAIN_WINDOW_UNIQUE_ID);
    hub.add(secondaryWindowMock as unknown as BrowserWindow, "secondary-1", "Memory View");
    hub.add(devtoolsWindowMock as unknown as BrowserWindow, "devtools", "Developer Tools");

    hub.closeAllSecondaryWindows();

    expect(mainWindowMock.close).not.toHaveBeenCalled();
    expect(devtoolsWindowMock.close).not.toHaveBeenCalled();
    expect(secondaryWindowMock.close).toHaveBeenCalledTimes(1);
  });

  it("removes closed secondary windows from tracking and persisted layouts", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => false),
      file: vi.fn(() => "settings.json"),
    };
    const closedHandlers: Array<() => void> = [];
    const secondaryWindowMock = {
      title: "Memory View",
      on: vi.fn((event: string, handler: () => void) => {
        if (event === "closed") {
          closedHandlers.push(handler);
        }
      }),
      getPosition: vi.fn(() => [10, 20]),
      getSize: vi.fn(() => [800, 600]),
      fullScreen: false,
    };

    browserWindowMocks.getAllWindows.mockReturnValue([secondaryWindowMock]);
    const hub = new MultiWindowHub(appSettings);
    hub.add(secondaryWindowMock as unknown as BrowserWindow, "secondary-1", "Memory View");

    closedHandlers[0]?.();
    browserWindowMocks.getAllWindows.mockReturnValue([]);
    hub.saveWindowInfo(null);

    expect(appSettings.unsetSync).toHaveBeenCalledWith("gdb.gui.layouts.secondary-1");
    expect(appSettings.setSync).not.toHaveBeenCalled();
  });

  it("keeps secondary window tracking and persisted layout during main-window shutdown", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => false),
      file: vi.fn(() => "settings.json"),
    };
    const closedHandlers: Array<() => void> = [];
    const secondaryWindowMock = {
      title: "Memory View",
      on: vi.fn((event: string, handler: () => void) => {
        if (event === "closed") {
          closedHandlers.push(handler);
        }
      }),
      close: vi.fn(() => {
        closedHandlers[0]?.();
      }),
      getPosition: vi.fn(() => [10, 20]),
      getSize: vi.fn(() => [800, 600]),
      fullScreen: false,
    };

    browserWindowMocks.getAllWindows.mockReturnValue([secondaryWindowMock]);
    const hub = new MultiWindowHub(appSettings);
    hub.add(secondaryWindowMock as unknown as BrowserWindow, "secondary-1", "Memory View");

    hub.closeAllSecondaryWindows();
    hub.saveWindowInfo(null);

    expect(secondaryWindowMock.close).toHaveBeenCalledTimes(1);
    expect(appSettings.unsetSync).not.toHaveBeenCalledWith("gdb.gui.layouts.secondary-1");
    expect(appSettings.setSync).toHaveBeenCalledWith("gdb.gui.layouts.secondary-1.windowSize", {
      x: 10,
      y: 20,
      width: 800,
      height: 600,
      fullscreen: false,
    });
  });

  it("gets window entry by unique id", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => false),
      file: vi.fn(() => "settings.json"),
    };
    const windowMock = { title: "test" };
    const hub = new MultiWindowHub(appSettings);
    hub.add(windowMock as unknown as BrowserWindow, "secondary-1", "Test Window");

    const entry = hub.getWindowEntryByUniqueId("secondary-1");

    expect(entry).toEqual({ window: windowMock, uniqueId: "secondary-1", title: "Test Window" });
  });

  it("returns undefined when unique id not found", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => false),
      file: vi.fn(() => "settings.json"),
    };
    const hub = new MultiWindowHub(appSettings);

    const entry = hub.getWindowEntryByUniqueId("nonexistent");

    expect(entry).toBeUndefined();
  });

  it("gets window entry by web contents id", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => false),
      file: vi.fn(() => "settings.json"),
    };
    const windowMock = {
      title: "test",
      webContents: { id: 42 },
    };
    const hub = new MultiWindowHub(appSettings);
    hub.add(windowMock as unknown as BrowserWindow, "secondary-1");

    const entry = hub.getWindowEntryByWebContentsId(42);

    expect(entry?.window).toEqual(windowMock);
    expect(entry?.uniqueId).toBe("secondary-1");
  });

  it("deletes window by unique id", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => false),
      file: vi.fn(() => "settings.json"),
    };
    const windowMock = { title: "test" };
    const hub = new MultiWindowHub(appSettings);
    hub.add(windowMock as unknown as BrowserWindow, "secondary-1");

    hub.delete("secondary-1");

    expect(hub.getWindowEntryByUniqueId("secondary-1")).toBeUndefined();
  });

  it("sets window title by unique id", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => false),
      file: vi.fn(() => "settings.json"),
    };
    const windowMock = {
      title: "old title",
      setTitle: vi.fn(),
      isDestroyed: vi.fn(() => false),
    };
    const hub = new MultiWindowHub(appSettings);
    hub.add(windowMock as unknown as BrowserWindow, "secondary-1", "Old Title");

    hub.setWindowTitle("secondary-1", "New Title");

    expect(windowMock.setTitle).toHaveBeenCalledWith("New Title");
    expect(hub.getWindowEntryByUniqueId("secondary-1")?.title).toBe("New Title");
  });

  it("skips setting title for destroyed window", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => false),
      file: vi.fn(() => "settings.json"),
    };
    const windowMock = {
      title: "old title",
      setTitle: vi.fn(),
      isDestroyed: vi.fn(() => true),
    };
    const hub = new MultiWindowHub(appSettings);
    hub.add(windowMock as unknown as BrowserWindow, "secondary-1", "Old Title");

    hub.setWindowTitle("secondary-1", "New Title");

    expect(windowMock.setTitle).not.toHaveBeenCalled();
  });

  it("skips setting empty title", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => false),
      file: vi.fn(() => "settings.json"),
    };
    const windowMock = {
      title: "old title",
      setTitle: vi.fn(),
      isDestroyed: vi.fn(() => false),
    };
    const hub = new MultiWindowHub(appSettings);
    hub.add(windowMock as unknown as BrowserWindow, "secondary-1", "Old Title");

    hub.setWindowTitle("secondary-1", "   ");

    expect(windowMock.setTitle).not.toHaveBeenCalled();
  });

  it("skips setting title for nonexistent window", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => false),
      file: vi.fn(() => "settings.json"),
    };
    const hub = new MultiWindowHub(appSettings);

    hub.setWindowTitle("nonexistent", "New Title");

    expect(appSettings.setSync).not.toHaveBeenCalled();
  });

  it("lists open windows with titles", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => false),
      file: vi.fn(() => "settings.json"),
    };
    const window1Mock = {
      title: "Memory Window",
      webContents: { id: 1 },
      isDestroyed: vi.fn(() => false),
    };
    const window2Mock = {
      title: "Call Stack",
      webContents: { id: 2 },
      isDestroyed: vi.fn(() => false),
    };
    const hub = new MultiWindowHub(appSettings);
    hub.add(window1Mock as unknown as BrowserWindow, "secondary-1", "Memory View");
    hub.add(window2Mock as unknown as BrowserWindow, "secondary-2", "");

    const openWindows = hub.listOpenWindows();

    expect(openWindows).toHaveLength(2);
    expect(openWindows[0]).toEqual({
      uniqueId: "secondary-1",
      title: "Memory Window",
      webContentsId: 1,
    });
    expect(openWindows[1]).toEqual({
      uniqueId: "secondary-2",
      title: "Call Stack",
      webContentsId: 2,
    });
  });

  it("lists only open windows (skips destroyed)", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => false),
      file: vi.fn(() => "settings.json"),
    };
    const window1Mock = {
      title: "Memory Window",
      webContents: { id: 1 },
      isDestroyed: vi.fn(() => false),
    };
    const window2Mock = {
      title: "Call Stack",
      webContents: { id: 2 },
      isDestroyed: vi.fn(() => true),
    };
    const hub = new MultiWindowHub(appSettings);
    hub.add(window1Mock as unknown as BrowserWindow, "secondary-1");
    hub.add(window2Mock as unknown as BrowserWindow, "secondary-2");

    const openWindows = hub.listOpenWindows();

    expect(openWindows).toHaveLength(1);
    expect(openWindows[0].uniqueId).toBe("secondary-1");
  });

  it("skips windows without unique id when listing open windows", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => false),
      file: vi.fn(() => "settings.json"),
    };
    const window1Mock = {
      title: "Window without id",
      webContents: { id: 1 },
      isDestroyed: vi.fn(() => false),
    };
    const hub = new MultiWindowHub(appSettings);
    hub.add(window1Mock as unknown as BrowserWindow);

    const openWindows = hub.listOpenWindows();

    expect(openWindows).toHaveLength(0);
  });

  it("executes action with persistence paused", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => false),
      file: vi.fn(() => "settings.json"),
    };
    const windowMock = {
      title: "test",
      getPosition: vi.fn(() => [0, 0]),
      getSize: vi.fn(() => [100, 100]),
      fullScreen: false,
    };
    browserWindowMocks.getAllWindows.mockReturnValue([windowMock]);
    const hub = new MultiWindowHub(appSettings);
    hub.add(windowMock as unknown as BrowserWindow, "secondary-1");

    let actionCalled = false;
    hub.withPersistencePaused(() => {
      actionCalled = true;
      hub.saveWindowInfo(null);
    });

    expect(actionCalled).toBe(true);
    expect(appSettings.setSync).not.toHaveBeenCalled();
  });

  it("resumes persistence after action with error", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => false),
      file: vi.fn(() => "settings.json"),
    };
    const windowMock = {
      title: "test",
      getPosition: vi.fn(() => [0, 0]),
      getSize: vi.fn(() => [100, 100]),
      fullScreen: false,
    };
    browserWindowMocks.getAllWindows.mockReturnValue([windowMock]);
    const hub = new MultiWindowHub(appSettings);
    hub.add(windowMock as unknown as BrowserWindow, "secondary-1");

    try {
      hub.withPersistencePaused(() => {
        throw new Error("test error");
      });
    } catch (e) {
      // expected
    }

    hub.saveWindowInfo(null);
    expect(appSettings.setSync).toHaveBeenCalled();
  });

  it("checks if window was closed during shutdown", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => false),
      file: vi.fn(() => "settings.json"),
    };
    const secondaryWindowMock = {
      title: "Memory View",
      close: vi.fn(),
    };
    browserWindowMocks.getAllWindows.mockReturnValue([secondaryWindowMock]);

    const hub = new MultiWindowHub(appSettings);
    hub.add(secondaryWindowMock as unknown as BrowserWindow, "secondary-1");
    hub.closeAllSecondaryWindows();

    expect(hub.shouldSkipTransferOnClose(secondaryWindowMock as unknown as BrowserWindow)).toBe(
      true,
    );
  });

  it("restores secondary windows with invalid bounds by skipping setBounds", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(() => ({
        "secondary-1": {
          title: "Memory View",
          windowSize: { x: NaN, y: Infinity, width: 100, height: 200 },
        },
      })),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => true),
      file: vi.fn(() => "settings.json"),
    };
    const hub = new MultiWindowHub(appSettings);

    const createdWindows = hub.restoreSavedSecondaryWindows((title, uniqueId) => ({
      title,
      uniqueId,
      setBounds: vi.fn(),
      setFullScreen: vi.fn(),
      once: vi.fn(),
      show: vi.fn(),
    }) as unknown as BrowserWindow);

    expect(createdWindows).toHaveLength(1);
    expect(
      (createdWindows[0] as BrowserWindow & { setBounds: ReturnType<typeof vi.fn> }).setBounds,
    ).not.toHaveBeenCalled();
  });

  it("restores secondary windows with no saved layouts", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(() => undefined),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => false),
      file: vi.fn(() => "settings.json"),
    };
    const hub = new MultiWindowHub(appSettings);

    const createdWindows = hub.restoreSavedSecondaryWindows((title) => ({
      title,
      once: vi.fn(),
      show: vi.fn(),
    }) as unknown as BrowserWindow);

    expect(createdWindows).toHaveLength(0);
  });

  it("restores secondary windows with non-object layouts", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(() => "not an object"),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => false),
      file: vi.fn(() => "settings.json"),
    };
    const hub = new MultiWindowHub(appSettings);

    const createdWindows = hub.restoreSavedSecondaryWindows((title) => ({
      title,
      once: vi.fn(),
      show: vi.fn(),
    }) as unknown as BrowserWindow);

    expect(createdWindows).toHaveLength(0);
  });

  it("generates default title when saved title is empty", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(() => ({
        "secondary-1": {
          title: "   ",
          windowSize: { x: 0, y: 0, width: 100, height: 200 },
        },
      })),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => true),
      file: vi.fn(() => "settings.json"),
    };
    const hub = new MultiWindowHub(appSettings);

    const createdWindows = hub.restoreSavedSecondaryWindows((title) => ({
      title,
      setBounds: vi.fn(),
      setFullScreen: vi.fn(),
      once: vi.fn(),
      show: vi.fn(),
    }) as unknown as BrowserWindow);

    expect(createdWindows[0].title).toBe("Secondary Window secondary-1");
  });

  it("persists window without title metadata when window has no title", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => false),
      file: vi.fn(() => "settings.json"),
    };
    const windowMock = {
      title: "",
      getPosition: vi.fn(() => [10, 20]),
      getSize: vi.fn(() => [800, 600]),
      fullScreen: false,
    };

    browserWindowMocks.getAllWindows.mockReturnValue([windowMock]);
    const hub = new MultiWindowHub(appSettings);
    hub.add(windowMock as unknown as BrowserWindow, "secondary-1");

    hub.saveWindowInfo(null);

    expect(appSettings.setSync).toHaveBeenCalledWith("gdb.gui.layouts.secondary-1.windowSize", {
      x: 10,
      y: 20,
      width: 800,
      height: 600,
      fullscreen: false,
    });
    expect(appSettings.setSync).not.toHaveBeenCalledWith(
      "gdb.gui.layouts.secondary-1.title",
      expect.anything(),
    );
  });

  it("handles window without on method when adding to hub", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => false),
      file: vi.fn(() => "settings.json"),
    };
    const windowMock = {
      title: "test",
      // no 'on' method
    };

    const hub = new MultiWindowHub(appSettings);
    hub.add(windowMock as unknown as BrowserWindow, "secondary-1");

    expect(hub.getWindowEntryByUniqueId("secondary-1")).toBeDefined();
  });

  it("deletes unused layouts based on current windows", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(() => ({
        "secondary-1": {},
        "secondary-2": {},
        stale1: {},
        stale2: {},
      })),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => true),
      file: vi.fn(() => "settings.json"),
    };
    const window1Mock = {
      title: "secondary-1",
      getPosition: vi.fn(() => [0, 0]),
      getSize: vi.fn(() => [100, 100]),
      fullScreen: false,
    };
    const window2Mock = {
      title: "secondary-2",
      getPosition: vi.fn(() => [0, 0]),
      getSize: vi.fn(() => [100, 100]),
      fullScreen: false,
    };
    browserWindowMocks.getAllWindows.mockReturnValue([window1Mock, window2Mock]);
    const hub = new MultiWindowHub(appSettings);
    hub.add(window1Mock as unknown as BrowserWindow, "secondary-1");
    hub.add(window2Mock as unknown as BrowserWindow, "secondary-2");

    hub.deleteUnusedLayouts();

    expect(appSettings.unsetSync).toHaveBeenCalledWith("gdb.gui.layouts.stale1");
    expect(appSettings.unsetSync).toHaveBeenCalledWith("gdb.gui.layouts.stale2");
    expect(appSettings.unsetSync).not.toHaveBeenCalledWith("gdb.gui.layouts.secondary-1");
    expect(appSettings.unsetSync).not.toHaveBeenCalledWith("gdb.gui.layouts.secondary-2");
  });

  it("handles multiple resume operations after suspend", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => false),
      file: vi.fn(() => "settings.json"),
    };
    const windowMock = {
      title: "test",
      getPosition: vi.fn(() => [0, 0]),
      getSize: vi.fn(() => [100, 100]),
      fullScreen: false,
    };
    browserWindowMocks.getAllWindows.mockReturnValue([windowMock]);
    const hub = new MultiWindowHub(appSettings);
    hub.add(windowMock as unknown as BrowserWindow, "secondary-1");

    hub.suspendPersistence();
    hub.suspendPersistence();
    hub.resumePersistence();
    hub.saveWindowInfo(null);

    expect(appSettings.setSync).not.toHaveBeenCalled();

    hub.resumePersistence();
    hub.saveWindowInfo(null);

    expect(appSettings.setSync).toHaveBeenCalled();
  });

  it("clamps persist suspended to minimum of 0", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => false),
      file: vi.fn(() => "settings.json"),
    };
    const windowMock = {
      title: "test",
      getPosition: vi.fn(() => [0, 0]),
      getSize: vi.fn(() => [100, 100]),
      fullScreen: false,
    };
    browserWindowMocks.getAllWindows.mockReturnValue([windowMock]);
    const hub = new MultiWindowHub(appSettings);
    hub.add(windowMock as unknown as BrowserWindow, "secondary-1");

    hub.resumePersistence();
    hub.resumePersistence();
    hub.saveWindowInfo(null);

    expect(appSettings.setSync).toHaveBeenCalled();
  });

  it("replaces existing window with same unique id when adding", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => false),
      file: vi.fn(() => "settings.json"),
    };
    const window1Mock = { title: "first" };
    const window2Mock = { title: "second" };
    const hub = new MultiWindowHub(appSettings);
    hub.add(window1Mock as unknown as BrowserWindow, "secondary-1");
    hub.add(window2Mock as unknown as BrowserWindow, "secondary-1");

    const entry = hub.getWindowEntryByUniqueId("secondary-1");

    expect(entry?.window).toBe(window2Mock);
  });

  it("tracks window by web contents id correctly", () => {
    const appSettings = {
      initialize: vi.fn(),
      setSync: vi.fn(),
      getSync: vi.fn(),
      unsetSync: vi.fn(),
      hasSync: vi.fn(() => false),
      file: vi.fn(() => "settings.json"),
    };
    const window1Mock = {
      webContents: { id: 1 },
    };
    const window2Mock = {
      webContents: { id: 2 },
    };
    const hub = new MultiWindowHub(appSettings);
    hub.add(window1Mock as unknown as BrowserWindow, "secondary-1");
    hub.add(window2Mock as unknown as BrowserWindow, "secondary-2");

    expect(hub.getWindowEntryByWebContentsId(1)?.window).toBe(window1Mock);
    expect(hub.getWindowEntryByWebContentsId(2)?.window).toBe(window2Mock);
  });
});

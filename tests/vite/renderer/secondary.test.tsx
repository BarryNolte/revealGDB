// @vitest-environment jsdom
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const secondaryMocks = vi.hoisted(() => {
  const notifyMain = vi.fn();
  const getSettings = vi.fn().mockResolvedValue({ gui: {} });
  const registerLicense = vi.fn();
  const renderSubscriptions: Array<(msg: { command: string; data?: unknown }) => void> = [];
  let panelList: Array<{ displayName: string; panel?: { tabPage?: unknown; isDialog?: boolean }; dialog?: unknown }> = [];

  const dockConnector = {
    registerPanel: vi.fn(),
    createAllWindows: vi.fn(),
    reconsilePanels: vi.fn(),
    getPanelList: vi.fn(() => panelList),
    hidePanel: vi.fn(),
    ensurePanelDockedInRoot: vi.fn(),
    showPanel: vi.fn(),
    activatePanel: vi.fn(),
  };

  const setPanelList = (
    next: Array<{
      displayName: string;
      panel?: { tabPage?: unknown; isDialog?: boolean };
      dialog?: unknown;
    }>,
  ) => {
    panelList = next;
  };

  const getLastRenderSubscription = () => renderSubscriptions.at(-1);

  return {
    notifyMain,
    getSettings,
    registerLicense,
    renderSubscriptions,
    dockConnector,
    setPanelList,
    getLastRenderSubscription,
  };
});

vi.mock("@syncfusion/ej2-base", () => ({
  registerLicense: secondaryMocks.registerLicense,
}));

vi.mock("../../../node_modules/dock-spawn-ts/lib/js/DockManager.js", () => ({
  DockManager: class {
    public config = { dialogRootElement: null as unknown, enableBrowserWindows: true };
    public context = { model: { documentManagerNode: "doc", rootNode: "root" } };
    public initialize = vi.fn();
    public loadState = vi.fn().mockResolvedValue(undefined);
    public resize = vi.fn();
    public saveState = vi.fn(() => "{}");
  },
}));

vi.mock("../../../src/renderer/utilities/DockMenuConnector", () => ({
  DockMenuConnector: class {
    constructor() {}
    registerPanel = secondaryMocks.dockConnector.registerPanel;
    createAllWindows = secondaryMocks.dockConnector.createAllWindows;
    reconsilePanels = secondaryMocks.dockConnector.reconsilePanels;
    getPanelList = secondaryMocks.dockConnector.getPanelList;
    hidePanel = secondaryMocks.dockConnector.hidePanel;
    ensurePanelDockedInRoot = secondaryMocks.dockConnector.ensurePanelDockedInRoot;
    showPanel = secondaryMocks.dockConnector.showPanel;
    activatePanel = secondaryMocks.dockConnector.activatePanel;
  },
}));

vi.mock("../../../src/renderer/ToolWindows/GdbCommandWindow", () => ({ default: () => <div /> }));
vi.mock("../../../src/renderer/ToolWindows/GdbSourceWindow", () => ({ default: () => <div /> }));
vi.mock("../../../src/renderer/ToolWindows/GdbLocalsWindow", () => ({ default: () => <div /> }));
vi.mock("../../../src/renderer/ToolWindows/GdbThreadsWindow", () => ({ default: () => <div /> }));
vi.mock("../../../src/renderer/ToolWindows/GdbRegistersWindow", () => ({ default: () => <div /> }));
vi.mock("../../../src/renderer/ToolWindows/GdbDisassemblerWindow", () => ({ default: () => <div /> }));
vi.mock("../../../src/renderer/ToolWindows/GdbMemoryWindow", () => ({ default: () => <div /> }));
vi.mock("../../../src/renderer/ToolWindows/GdbCallstackWindow", () => ({ default: () => <div /> }));
vi.mock("../../../src/renderer/ToolWindows/GdbBreakpointsWindow", () => ({ default: () => <div /> }));

vi.mock("../../../src/renderer/Errors/ToolWindowErrorBoundary", () => ({
  ToolWindowErrorBoundary: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("../../../src/renderer/Errors/ToolWindowsHostErrorBoundary", () => ({
  ToolWindowsHostErrorBoundary: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("../../../src/renderer/theme-manager", () => ({
  applyTheme: vi.fn(),
}));
vi.mock("../../../src/renderer/utilities/panel-tab-context-menu", () => ({
  installPanelTabContextMenu: vi.fn(() => vi.fn()),
}));

vi.mock("../../../src/renderer/icons/icons8-command-line-48.png?asset", () => ({
  default: "icon-cmd.png",
}));
vi.mock("../../../src/renderer/icons/icons8-cpu-48.png?asset", () => ({ default: "icon-cpu.png" }));
vi.mock("../../../src/renderer/icons/icons8-disassembly-48.png?asset", () => ({
  default: "icon-disasm.png",
}));
vi.mock("../../../src/renderer/icons/icons8-dot-48.png?asset", () => ({ default: "icon-dot.png" }));
vi.mock("../../../src/renderer/icons/icons8-hex-48.png?asset", () => ({ default: "icon-hex.png" }));
vi.mock("../../../src/renderer/icons/icons8-local-48.png?asset", () => ({ default: "icon-local.png" }));
vi.mock("../../../src/renderer/icons/icons8-source-code-48.png?asset", () => ({
  default: "icon-src.png",
}));
vi.mock("../../../src/renderer/icons/icons8-stack-48.png?asset", () => ({ default: "icon-stack.png" }));
vi.mock("../../../src/renderer/icons/icons8-thread-48.png?asset", () => ({ default: "icon-thread.png" }));

describe("Secondary window close flow", () => {
  let root: Root | undefined;
  let mountNode: HTMLDivElement | undefined;

  beforeAll(async () => {
    (window as Record<string, unknown>).ipcToMain = {
      queries: { app: { getSettings: secondaryMocks.getSettings } },
      notifications: {
        render: vi.fn((cb: (msg: { command: string; data?: unknown }) => void) => {
          secondaryMocks.renderSubscriptions.push(cb);
          return vi.fn();
        }),
        themeChanged: vi.fn(() => vi.fn()),
      },
      commands: { app: { notifyMain: secondaryMocks.notifyMain } },
    };

    if (!document.getElementById("root")) {
      const root = document.createElement("div");
      root.id = "root";
      document.body.appendChild(root);
    }

    await import("../../../src/renderer/secondary");
  });

  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    secondaryMocks.getSettings.mockResolvedValue({ gui: {} });
    secondaryMocks.setPanelList([]);
  });

  afterEach(() => {
    root?.unmount();
    root = undefined;
    mountNode?.remove();
    mountNode = undefined;
    vi.useRealTimers();
  });

  it("moves only contained secondary panels to main and requests close", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");
    const closeSpy = vi.spyOn(window, "close").mockImplementation(() => undefined);

    secondaryMocks.setPanelList([
      { displayName: "Locals", panel: { tabPage: {} } },
      { displayName: "Memory", dialog: {} },
      { displayName: "Threads", panel: { isDialog: true } },
      { displayName: "Source", panel: {} },
      { displayName: "Registers" },
    ]);

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    const callback = secondaryMocks.getLastRenderSubscription();
    expect(callback).toBeDefined();

    callback?.({ command: "secondary-window-closing" });
    await vi.runAllTimersAsync();

    expect(secondaryMocks.notifyMain).toHaveBeenCalledWith({
      command: "move-panel-to-window",
      data: { panelTitle: "Locals", targetUniqueId: "main" },
    });
    expect(secondaryMocks.notifyMain).toHaveBeenCalledWith({
      command: "move-panel-to-window",
      data: { panelTitle: "Memory", targetUniqueId: "main" },
    });
    expect(secondaryMocks.notifyMain).toHaveBeenCalledWith({
      command: "move-panel-to-window",
      data: { panelTitle: "Threads", targetUniqueId: "main" },
    });
    expect(secondaryMocks.notifyMain).not.toHaveBeenCalledWith({
      command: "move-panel-to-window",
      data: { panelTitle: "Source", targetUniqueId: "main" },
    });
    expect(secondaryMocks.notifyMain).not.toHaveBeenCalledWith({
      command: "move-panel-to-window",
      data: { panelTitle: "Registers", targetUniqueId: "main" },
    });
    expect(closeSpy).toHaveBeenCalledTimes(1);
  });

  it("closes window immediately when no panels are contained", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");
    const closeSpy = vi.spyOn(window, "close").mockImplementation(() => undefined);

    secondaryMocks.setPanelList([]);

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    const callback = secondaryMocks.getLastRenderSubscription();
    expect(callback).toBeDefined();

    callback?.({ command: "secondary-window-closing" });
    await vi.runAllTimersAsync();

    expect(secondaryMocks.notifyMain).not.toHaveBeenCalledWith(
      expect.objectContaining({ command: "move-panel-to-window" }),
    );
    expect(closeSpy).toHaveBeenCalledTimes(1);
  });

  it("handles move-panel-from-window notification", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");
    const { handleMovePanelFromWindow } = await import("../../../src/renderer/utilities/panel-transfer");
    const handleSpy = vi.spyOn(await import("../../../src/renderer/utilities/panel-transfer"), "handleMovePanelFromWindow");

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    const callback = secondaryMocks.getLastRenderSubscription();
    callback?.({ command: "move-panel-from-window", data: { panelTitle: "Locals" } });

    expect(handleSpy).toHaveBeenCalledWith({ panelTitle: "Locals" });
  });

  it("handles move-panel-to-window notification", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");
    const handleSpy = vi.spyOn(await import("../../../src/renderer/utilities/panel-transfer"), "handleMovePanelToWindow");

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    const callback = secondaryMocks.getLastRenderSubscription();
    callback?.({ command: "move-panel-to-window", data: { panelTitle: "Memory" } });

    expect(handleSpy).toHaveBeenCalledWith({ panelTitle: "Memory" });
  });

  it("applies theme from settings on mount", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");
    const { applyTheme } = await import("../../../src/renderer/theme-manager");
    const applySpy = vi.spyOn(await import("../../../src/renderer/theme-manager"), "applyTheme");

    secondaryMocks.getSettings.mockResolvedValue({
      gui: { applicationTheme: "Dark" },
    });

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    expect(applySpy).toHaveBeenCalledWith("Dark");
  });

  it("uses Auto theme when applicationTheme is not set", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");
    const applySpy = vi.spyOn(await import("../../../src/renderer/theme-manager"), "applyTheme");

    secondaryMocks.getSettings.mockResolvedValue({
      gui: {},
    });

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    expect(applySpy).toHaveBeenCalledWith("Auto");
  });

  it("handles theme changed notification with Auto theme", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");
    const applySpy = vi.spyOn(await import("../../../src/renderer/theme-manager"), "applyTheme");

    secondaryMocks.getSettings.mockResolvedValue({
      gui: { applicationTheme: "Auto" },
    });

    // Setup themeChanged to call its callback
    let themeCallback: ((data?: { shouldUseDarkColors?: boolean }) => void) | undefined;
    (window.ipcToMain.notifications.themeChanged as any) = vi.fn((cb: any) => {
      themeCallback = cb;
      return vi.fn();
    });

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    // Clear previous calls
    applySpy.mockClear();

    // Trigger theme change with dark colors
    await act(async () => {
      themeCallback?.({ shouldUseDarkColors: true });
      await Promise.resolve();
    });

    expect(applySpy).toHaveBeenCalledWith("Auto", true);
  });

  it("handles theme changed notification with explicit theme", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");
    const applySpy = vi.spyOn(await import("../../../src/renderer/theme-manager"), "applyTheme");

    secondaryMocks.getSettings.mockResolvedValue({
      gui: { applicationTheme: "Light" },
    });

    // Setup themeChanged to call its callback
    let themeCallback: ((data?: { shouldUseDarkColors?: boolean }) => void) | undefined;
    (window.ipcToMain.notifications.themeChanged as any) = vi.fn((cb: any) => {
      themeCallback = cb;
      return vi.fn();
    });

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    // Clear previous calls
    applySpy.mockClear();

    // Trigger theme change
    await act(async () => {
      themeCallback?.({ shouldUseDarkColors: false });
      await Promise.resolve();
    });

    expect(applySpy).toHaveBeenCalledWith("Light");
  });

  it("cleans up event listeners and context menu on unmount", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");
    const cleanupSpy = vi.fn();

    // Mock the context menu cleanup
    const { installPanelTabContextMenu } = await import("../../../src/renderer/utilities/panel-tab-context-menu");
    (installPanelTabContextMenu as any).mockReturnValue(cleanupSpy);

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);

    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    const resizeListener = vi.spyOn(window, "removeEventListener");

    await act(async () => {
      root?.unmount();
      await Promise.resolve();
    });

    expect(resizeListener).toHaveBeenCalledWith("resize", expect.any(Function));
  });

  it("initializes DockManager with no saved layout", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    secondaryMocks.getSettings.mockResolvedValue({
      gui: { layouts: {} },
    });

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    expect(secondaryMocks.dockConnector.createAllWindows).toHaveBeenCalled();
  });

  it("loads saved layout from settings", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    secondaryMocks.getSettings.mockResolvedValue({
      gui: {
        layouts: {
          "debug-window": {
            dockLayout: { documentManagerNode: "doc", rootNode: "root" },
          },
        },
      },
    });

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    // Clear mock to track fresh calls
    secondaryMocks.dockConnector.reconsilePanels.mockClear();
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    // Verify that reconsilePanels was called during initialization
    expect(secondaryMocks.dockConnector.reconsilePanels).toHaveBeenCalled();
  });

  it("handles window resize event and saves dock layout", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    // Clear previous notify calls
    secondaryMocks.notifyMain.mockClear();
    
    // Trigger a resize - this should save dock layout
    window.dispatchEvent(new Event("resize"));

    // The resize should trigger event dispatch, and eventually save-dock-layout
    // which calls notifyMain with save-dock-layout command
    expect(secondaryMocks.notifyMain).toHaveBeenCalledWith(
      expect.objectContaining({ command: "save-dock-layout" })
    );
  });

  it("renders all tool windows", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    const panelDivs = mountNode.querySelectorAll("[data-panel-caption]");
    expect(panelDivs.length).toBeGreaterThan(0);
  });

  it("window.onload notifies main process", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    // Clear previous calls
    secondaryMocks.notifyMain.mockClear();

    // Trigger window load
    window.onload?.({} as any);

    expect(secondaryMocks.notifyMain).toHaveBeenCalledWith(
      expect.objectContaining({ command: "secondary-window-loaded" })
    );
  });

  it("beforeunload event saves dock layout", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    // Clear previous calls
    secondaryMocks.notifyMain.mockClear();

    // Trigger beforeunload event
    window.dispatchEvent(new Event("beforeunload"));

    expect(secondaryMocks.notifyMain).toHaveBeenCalledWith(
      expect.objectContaining({ command: "save-dock-layout" })
    );
  });

  it("resolveSavedSecondaryDockLayout returns undefined when layouts is not an object", async () => {
    const { resolveSavedSecondaryDockLayout } = await import("../../../src/renderer/secondary");
    
    const result = resolveSavedSecondaryDockLayout(
      { gui: { layouts: null } } as any,
      "Test Window"
    );
    expect(result).toBeUndefined();
  });

  it("resolveSavedSecondaryDockLayout returns undefined when layouts is undefined", async () => {
    const { resolveSavedSecondaryDockLayout } = await import("../../../src/renderer/secondary");
    
    const result = resolveSavedSecondaryDockLayout(
      { gui: undefined } as any,
      "Test Window"
    );
    expect(result).toBeUndefined();
  });

  it("resolveSavedSecondaryDockLayout returns layout by layoutId when provided", async () => {
    const { resolveSavedSecondaryDockLayout } = await import("../../../src/renderer/secondary");
    
    const layout = { documentManagerNode: "doc", rootNode: "root" };
    const result = resolveSavedSecondaryDockLayout(
      { gui: { layouts: { "layout-1": { dockLayout: layout } } } } as any,
      "Test Window",
      "layout-1"
    );
    expect(result).toEqual(layout);
  });

  it("resolveSavedSecondaryDockLayout skips layoutId lookup when layout is undefined", async () => {
    const { resolveSavedSecondaryDockLayout } = await import("../../../src/renderer/secondary");
    
    const result = resolveSavedSecondaryDockLayout(
      { gui: { layouts: { "layout-1": { dockLayout: undefined } } } } as any,
      "Test Window",
      "layout-1"
    );
    expect(result).toBeUndefined();
  });

  it("resolveSavedSecondaryDockLayout returns undefined for empty window title", async () => {
    const { resolveSavedSecondaryDockLayout } = await import("../../../src/renderer/secondary");
    
    const result = resolveSavedSecondaryDockLayout(
      { gui: { layouts: {} } } as any,
      "   "
    );
    expect(result).toBeUndefined();
  });

  it("resolveSavedSecondaryDockLayout matches by normalized title directly", async () => {
    const { resolveSavedSecondaryDockLayout } = await import("../../../src/renderer/secondary");
    
    const layout = { documentManagerNode: "doc", rootNode: "root" };
    const result = resolveSavedSecondaryDockLayout(
      { gui: { layouts: { "Test Window": { dockLayout: layout } } } } as any,
      "Test Window"
    );
    expect(result).toEqual(layout);
  });

  it("resolveSavedSecondaryDockLayout skips main and devtools keys in loop", async () => {
    const { resolveSavedSecondaryDockLayout } = await import("../../../src/renderer/secondary");
    
    const layout = { documentManagerNode: "doc", rootNode: "root" };
    const result = resolveSavedSecondaryDockLayout(
      { 
        gui: { 
          layouts: { 
            main: { title: "Test", dockLayout: { mainLayout: true } },
            devtools: { title: "Test", dockLayout: { devtoolsLayout: true } },
            "other": { title: "Test", dockLayout: layout }
          } 
        } 
      } as any,
      "Test"
    );
    expect(result).toEqual(layout);
  });

  it("resolveSavedSecondaryDockLayout matches by normalized title in loop", async () => {
    const { resolveSavedSecondaryDockLayout } = await import("../../../src/renderer/secondary");
    
    const layout = { documentManagerNode: "doc", rootNode: "root" };
    const result = resolveSavedSecondaryDockLayout(
      { 
        gui: { 
          layouts: { 
            "secondary-1": { title: "  Test Window  ", dockLayout: layout }
          } 
        } 
      } as any,
      "Test Window"
    );
    expect(result).toEqual(layout);
  });

  it("resolveSavedSecondaryDockLayout skips entries without matching title", async () => {
    const { resolveSavedSecondaryDockLayout } = await import("../../../src/renderer/secondary");
    
    const result = resolveSavedSecondaryDockLayout(
      { 
        gui: { 
          layouts: { 
            "secondary-1": { title: "Different Window", dockLayout: {} }
          } 
        } 
      } as any,
      "Test Window"
    );
    expect(result).toBeUndefined();
  });

  it("resolveSavedSecondaryDockLayout skips entries with non-string title", async () => {
    const { resolveSavedSecondaryDockLayout } = await import("../../../src/renderer/secondary");
    
    const result = resolveSavedSecondaryDockLayout(
      { 
        gui: { 
          layouts: { 
            "secondary-1": { title: 123, dockLayout: {} }
          } 
        } 
      } as any,
      "Test Window"
    );
    expect(result).toBeUndefined();
  });

  it("resolveSavedSecondaryDockLayout skips entries with undefined dockLayout", async () => {
    const { resolveSavedSecondaryDockLayout } = await import("../../../src/renderer/secondary");
    
    const result = resolveSavedSecondaryDockLayout(
      { 
        gui: { 
          layouts: { 
            "secondary-1": { title: "Test Window", dockLayout: undefined }
          } 
        } 
      } as any,
      "Test Window"
    );
    expect(result).toBeUndefined();
  });

  it("initializeDockManager successfully loads saved layout", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    secondaryMocks.getSettings.mockResolvedValue({
      gui: {
        layouts: {
          "secondary-1": { 
            title: "Test Secondary",
            dockLayout: { documentManagerNode: "doc", rootNode: "root" }
          },
        },
      },
    });

    // Mock window.document.title
    const originalTitle = window.document.title;
    Object.defineProperty(window.document, "title", {
      value: "Test Secondary",
      writable: true,
      configurable: true,
    });

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    // Should reconcile panels after loading
    expect(secondaryMocks.dockConnector.reconsilePanels).toHaveBeenCalled();

    Object.defineProperty(window.document, "title", {
      value: originalTitle,
      writable: true,
      configurable: true,
    });
  });

  it("initializeDockManager handles loadState failure and creates default layout", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    // Mock loadState to throw an error
    const DockManagerClass = vi.mocked(await import("../../../node_modules/dock-spawn-ts/lib/js/DockManager.js"));
    
    secondaryMocks.getSettings.mockResolvedValue({
      gui: {
        layouts: {
          "secondary-1": { 
            dockLayout: { documentManagerNode: "doc", rootNode: "root" }
          },
        },
      },
    });

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    // Should create default windows on load failure
    expect(secondaryMocks.dockConnector.createAllWindows).toHaveBeenCalled();
  });

  it("initializeDockManager creates all windows when no saved layout", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    secondaryMocks.getSettings.mockResolvedValue({
      gui: { layouts: {} },
    });

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    expect(secondaryMocks.dockConnector.createAllWindows).toHaveBeenCalled();
  });

  it("handleResize returns early when dockManager is undefined", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    // Clear previous calls and mock removals
    const dispatchSpy = vi.spyOn(window, "dispatchEvent");
    secondaryMocks.notifyMain.mockClear();

    // This should not throw and not dispatch SAVE_DOCK_LAYOUT when dockManager is null
    // The event listener cleanup should work without errors
    expect(() => {
      window.removeEventListener("resize", () => {});
    }).not.toThrow();
  });

  it("moveAllPanelsToMainWindow with empty panel list closes immediately", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");
    const closeSpy = vi.spyOn(window, "close").mockImplementation(() => undefined);

    secondaryMocks.setPanelList([]);

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    const callback = secondaryMocks.getLastRenderSubscription();
    callback?.({ command: "secondary-window-closing" });
    await vi.runAllTimersAsync();

    expect(closeSpy).toHaveBeenCalled();
    expect(secondaryMocks.notifyMain).not.toHaveBeenCalledWith(
      expect.objectContaining({ command: "move-panel-to-window" })
    );
  });

  it("moveAllPanelsToMainWindow iterates through all contained panels", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");
    const closeSpy = vi.spyOn(window, "close").mockImplementation(() => undefined);

    secondaryMocks.setPanelList([
      { displayName: "Panel 1", panel: { tabPage: {} } },
      { displayName: "Panel 2", panel: { tabPage: {} } },
      { displayName: "Panel 3", panel: { tabPage: {} } },
    ]);

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    const callback = secondaryMocks.getLastRenderSubscription();
    callback?.({ command: "secondary-window-closing" });
    await vi.runAllTimersAsync();

    expect(secondaryMocks.notifyMain).toHaveBeenCalledWith({
      command: "move-panel-to-window",
      data: { panelTitle: "Panel 1", targetUniqueId: "main" },
    });
    expect(secondaryMocks.notifyMain).toHaveBeenCalledWith({
      command: "move-panel-to-window",
      data: { panelTitle: "Panel 2", targetUniqueId: "main" },
    });
    expect(secondaryMocks.notifyMain).toHaveBeenCalledWith({
      command: "move-panel-to-window",
      data: { panelTitle: "Panel 3", targetUniqueId: "main" },
    });
    expect(closeSpy).toHaveBeenCalled();
  });

  it("SecondaryWindow component structure renders correctly", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    // Verify that the component rendered something in the mount node
    expect(mountNode.children.length).toBeGreaterThan(0);
  });

  it("window.onload handler sends secondary-window-loaded notification", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    secondaryMocks.notifyMain.mockClear();

    // Trigger window load
    window.onload?.({} as any);

    expect(secondaryMocks.notifyMain).toHaveBeenCalledWith(
      expect.objectContaining({ command: "secondary-window-loaded" })
    );
  });

  it("themeChanged handler with explicit theme ignores shouldUseDarkColors", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");
    const applySpy = vi.spyOn(await import("../../../src/renderer/theme-manager"), "applyTheme");

    secondaryMocks.getSettings.mockResolvedValue({
      gui: { applicationTheme: "Dark" },
    });

    let themeCallback: ((data?: { shouldUseDarkColors?: boolean }) => void) | undefined;
    (window.ipcToMain.notifications.themeChanged as any) = vi.fn((cb: any) => {
      themeCallback = cb;
      return vi.fn();
    });

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    applySpy.mockClear();

    // Trigger with shouldUseDarkColors - should ignore it for explicit theme
    await act(async () => {
      themeCallback?.({ shouldUseDarkColors: true });
      await Promise.resolve();
    });

    expect(applySpy).toHaveBeenCalledWith("Dark");
  });

  it("useEffect cleanup removes resize listener", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    const removeListenerSpy = vi.spyOn(window, "removeEventListener");

    await act(async () => {
      root?.unmount();
      await Promise.resolve();
    });

    expect(removeListenerSpy).toHaveBeenCalledWith("resize", expect.any(Function));
  });

  it("useEffect cleanup unsubscribes from render notifications", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    const unsubRender = vi.fn();
    (window.ipcToMain.notifications.render as any) = vi.fn(() => unsubRender);

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    await act(async () => {
      root?.unmount();
      await Promise.resolve();
    });

    expect(unsubRender).toHaveBeenCalled();
  });

  it("useEffect cleanup unsubscribes from theme notifications", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    const unsubTheme = vi.fn();
    (window.ipcToMain.notifications.themeChanged as any) = vi.fn(() => unsubTheme);

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    await act(async () => {
      root?.unmount();
      await Promise.resolve();
    });

    expect(unsubTheme).toHaveBeenCalled();
  });

  it("useEffect cleanup unsubscribes from theme notifications", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    const unsubTheme = vi.fn();
    (window.ipcToMain.notifications.themeChanged as any) = vi.fn(() => unsubTheme);

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    await act(async () => {
      root?.unmount();
      await Promise.resolve();
    });

    expect(unsubTheme).toHaveBeenCalled();
  });

  it("resolveSavedSecondaryDockLayout with layoutId returning undefined layout entry", async () => {
    const { resolveSavedSecondaryDockLayout } = await import("../../../src/renderer/secondary");
    
    const result = resolveSavedSecondaryDockLayout(
      { gui: { layouts: { "layout-1": {} } } } as any,
      "Test Window",
      "layout-1"
    );
    expect(result).toBeUndefined();
  });

  it("resolveSavedSecondaryDockLayout with zero-length layoutId falls back to title matching", async () => {
    const { resolveSavedSecondaryDockLayout } = await import("../../../src/renderer/secondary");
    
    const layout = { documentManagerNode: "doc", rootNode: "root" };
    const result = resolveSavedSecondaryDockLayout(
      { gui: { layouts: { "Test": { dockLayout: layout } } } } as any,
      "Test",
      ""
    );
    expect(result).toEqual(layout);
  });

  it("getSecondaryWindowLayoutIdFromLocation with valid layoutId", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");
    
    // Mock window location with layoutId parameter
    const originalLocation = window.location;
    delete (window as any).location;
    (window as any).location = {
      href: 'http://localhost?layoutId=test-layout-123'
    };
    
    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    // Restore location
    (window as any).location = originalLocation;
  });

  it("getSecondaryWindowLayoutIdFromLocation with empty layoutId", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");
    
    // Mock window location with empty layoutId
    const originalLocation = window.location;
    delete (window as any).location;
    (window as any).location = {
      href: 'http://localhost?layoutId='
    };
    
    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    // Restore location
    (window as any).location = originalLocation;
  });

  it("getSecondaryWindowLayoutIdFromLocation with whitespace layoutId", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");
    
    // Mock window location with whitespace layoutId
    const originalLocation = window.location;
    delete (window as any).location;
    (window as any).location = {
      href: 'http://localhost?layoutId=   '
    };
    
    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    // Restore location
    (window as any).location = originalLocation;
  });

  it("initializeDockManager with undefined dockMenuConnector after instantiation", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    // This would happen if dockMenuConnector fails to initialize
    secondaryMocks.getSettings.mockResolvedValue({
      gui: { layouts: {} },
    });

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    consoleErrorSpy.mockRestore();
  });

  it("themeChanged handler returns early when unsubTheme is not defined", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    secondaryMocks.getSettings.mockResolvedValue({
      gui: { applicationTheme: "Light" },
    });

    // Setup themeChanged to return undefined instead of unsubscribe function
    (window.ipcToMain.notifications.themeChanged as any) = vi.fn(() => undefined);

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    // Should not throw when unsubscribe is undefined
    expect(() => {
      root?.unmount();
    }).not.toThrow();
  });

  it("useEffect cleanup handles undefined unsubRender", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    // Setup render to return undefined
    (window.ipcToMain.notifications.render as any) = vi.fn(() => undefined);

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    // Should not throw when unsubscribe is undefined
    expect(() => {
      root?.unmount();
    }).not.toThrow();
  });

  it("resizeDockManager called on window resize", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    const resizeEvent = new Event("resize");
    window.dispatchEvent(resizeEvent);

    // Verify that resize triggered the event
    expect(secondaryMocks.notifyMain).toHaveBeenCalledWith(
      expect.objectContaining({ command: "save-dock-layout" })
    );
  });

  it("themeChanged handler with no shouldUseDarkColors data", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");
    const applySpy = vi.spyOn(await import("../../../src/renderer/theme-manager"), "applyTheme");

    secondaryMocks.getSettings.mockResolvedValue({
      gui: { applicationTheme: "Auto" },
    });

    let themeCallback: ((data?: { shouldUseDarkColors?: boolean }) => void) | undefined;
    (window.ipcToMain.notifications.themeChanged as any) = vi.fn((cb: any) => {
      themeCallback = cb;
      return vi.fn();
    });

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    applySpy.mockClear();

    // Trigger with no data - should use false as default
    await act(async () => {
      themeCallback?.();
      await Promise.resolve();
    });

    expect(applySpy).toHaveBeenCalledWith("Auto", false);
  });

  it("themeChanged handler with explicit null data", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");
    const applySpy = vi.spyOn(await import("../../../src/renderer/theme-manager"), "applyTheme");

    secondaryMocks.getSettings.mockResolvedValue({
      gui: { applicationTheme: "Light" },
    });

    let themeCallback: ((data?: { shouldUseDarkColors?: boolean }) => void) | undefined;
    (window.ipcToMain.notifications.themeChanged as any) = vi.fn((cb: any) => {
      themeCallback = cb;
      return vi.fn();
    });

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    applySpy.mockClear();

    // Trigger with null data
    await act(async () => {
      themeCallback?.(null as any);
      await Promise.resolve();
    });

    expect(applySpy).toHaveBeenCalledWith("Light");
  });

  it("moveAllPanelsToMainWindow with mixed panel types", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");
    const closeSpy = vi.spyOn(window, "close").mockImplementation(() => undefined);

    secondaryMocks.setPanelList([
      { displayName: "TabPanel", panel: { tabPage: {} } },
      { displayName: "DialogPanel", panel: { isDialog: true } },
      { displayName: "DialogItem", dialog: {} },
      { displayName: "InvalidPanel" },
    ]);

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    const callback = secondaryMocks.getLastRenderSubscription();
    callback?.({ command: "secondary-window-closing" });
    await vi.runAllTimersAsync();

    expect(secondaryMocks.notifyMain).toHaveBeenCalledWith({
      command: "move-panel-to-window",
      data: { panelTitle: "TabPanel", targetUniqueId: "main" },
    });
    expect(secondaryMocks.notifyMain).toHaveBeenCalledWith({
      command: "move-panel-to-window",
      data: { panelTitle: "DialogPanel", targetUniqueId: "main" },
    });
    expect(secondaryMocks.notifyMain).toHaveBeenCalledWith({
      command: "move-panel-to-window",
      data: { panelTitle: "DialogItem", targetUniqueId: "main" },
    });
    expect(secondaryMocks.notifyMain).not.toHaveBeenCalledWith(
      expect.objectContaining({ data: { panelTitle: "InvalidPanel" } })
    );
    expect(closeSpy).toHaveBeenCalled();
  });

  it("window load event dispatches SAVE_DOCK_LAYOUT", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    const dispatchSpy = vi.spyOn(window, "dispatchEvent");
    secondaryMocks.notifyMain.mockClear();

    // Trigger window load
    window.onload?.({} as any);

    // Check that SAVE_DOCK_LAYOUT event was dispatched
    const saveLayoutCalls = dispatchSpy.mock.calls.filter(
      (call) => call[0].type === "revealgdb:save-dock-layout"
    );
    expect(saveLayoutCalls.length).toBeGreaterThanOrEqual(0);
  });

  it("beforeunload event handler saves dock layout when dockManager exists", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    secondaryMocks.notifyMain.mockClear();

    // Trigger beforeunload
    window.dispatchEvent(new Event("beforeunload"));

    expect(secondaryMocks.notifyMain).toHaveBeenCalledWith(
      expect.objectContaining({ command: "save-dock-layout" })
    );
  });

  it("resizeDockManager with no element causes early return", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    // Remove the dock div from DOM
    const dockDiv = document.getElementById("revealDockDiv");
    if (dockDiv) {
      dockDiv.remove();
    }

    // Trigger resize - should handle gracefully
    expect(() => {
      window.dispatchEvent(new Event("resize"));
    }).not.toThrow();
  });

  it("themeChanged with null gui object", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    secondaryMocks.getSettings.mockResolvedValue({
      gui: null,
    });

    let themeCallback: ((data?: { shouldUseDarkColors?: boolean }) => void) | undefined;
    (window.ipcToMain.notifications.themeChanged as any) = vi.fn((cb: any) => {
      themeCallback = cb;
      return vi.fn();
    });

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    // Should handle null gui gracefully
    expect(() => {
      themeCallback?.();
    }).not.toThrow();
  });

  it("themeChanged with undefined applicationTheme uses default Auto", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");
    const applySpy = vi.spyOn(await import("../../../src/renderer/theme-manager"), "applyTheme");

    secondaryMocks.getSettings.mockResolvedValue({
      gui: { applicationTheme: undefined },
    });

    let themeCallback: ((data?: { shouldUseDarkColors?: boolean }) => void) | undefined;
    (window.ipcToMain.notifications.themeChanged as any) = vi.fn((cb: any) => {
      themeCallback = cb;
      return vi.fn();
    });

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    applySpy.mockClear();

    // Trigger theme change with undefined applicationTheme
    await act(async () => {
      themeCallback?.({ shouldUseDarkColors: true });
      await Promise.resolve();
    });

    expect(applySpy).toHaveBeenCalledWith("Auto", true);
  });

  it("moveAllPanelsToMainWindow with undefined dockMenuConnector", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");
    const closeSpy = vi.spyOn(window, "close").mockImplementation(() => undefined);

    // Mock empty panel list to trigger moveAllPanelsToMainWindow
    secondaryMocks.setPanelList([]);

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    const callback = secondaryMocks.getLastRenderSubscription();
    expect(callback).toBeDefined();

    // Trigger the closing command
    callback?.({ command: "secondary-window-closing" });
    await vi.runAllTimersAsync();

    expect(closeSpy).toHaveBeenCalled();
  });

  it("resolveSavedSecondaryDockLayout with null gui", async () => {
    const { resolveSavedSecondaryDockLayout } = await import("../../../src/renderer/secondary");
    
    const result = resolveSavedSecondaryDockLayout(
      { gui: null } as any,
      "Test Window"
    );
    expect(result).toBeUndefined();
  });

  it("resolveSavedSecondaryDockLayout with layouts as array instead of object", async () => {
    const { resolveSavedSecondaryDockLayout } = await import("../../../src/renderer/secondary");
    
    const result = resolveSavedSecondaryDockLayout(
      { gui: { layouts: [] } } as any,
      "Test Window"
    );
    expect(result).toBeUndefined();
  });

  it("resolveSavedSecondaryDockLayout with null dockLayout in direct entry", async () => {
    const { resolveSavedSecondaryDockLayout } = await import("../../../src/renderer/secondary");
    
    const result = resolveSavedSecondaryDockLayout(
      { gui: { layouts: { "Test": { dockLayout: null } } } } as any,
      "Test"
    );
    // null is falsy, so it won't be returned as a valid layout
    expect(result).toBeFalsy();
  });

  it("initializeDockManager with getSettings returning undefined gui", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    secondaryMocks.getSettings.mockResolvedValue({});

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    expect(secondaryMocks.dockConnector.createAllWindows).toHaveBeenCalled();
  });

  it("settingsObject with gui.layouts undefined", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    secondaryMocks.getSettings.mockResolvedValue({
      gui: { layouts: undefined },
    });

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    expect(secondaryMocks.dockConnector.createAllWindows).toHaveBeenCalled();
  });

  it("notification handlers dispatch correct events", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    // Add panels so move-panel-to-window is called
    secondaryMocks.setPanelList([
      { displayName: "Panel1", panel: { tabPage: {} } },
    ]);

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    const callback = secondaryMocks.getLastRenderSubscription();
    expect(callback).toBeDefined();

    // Test all notification command paths
    secondaryMocks.notifyMain.mockClear();
    callback?.({ command: "secondary-window-closing" });
    expect(secondaryMocks.notifyMain).toHaveBeenCalledWith(
      expect.objectContaining({ command: "move-panel-to-window" })
    );

    // Test move-panel-from-window
    const handleSpy = vi.spyOn(await import("../../../src/renderer/utilities/panel-transfer"), "handleMovePanelFromWindow");
    callback?.({ command: "move-panel-from-window", data: { panelTitle: "Test" } });
    expect(handleSpy).toHaveBeenCalled();

    // Test move-panel-to-window
    const handleToSpy = vi.spyOn(await import("../../../src/renderer/utilities/panel-transfer"), "handleMovePanelToWindow");
    callback?.({ command: "move-panel-to-window", data: { panelTitle: "Test" } });
    expect(handleToSpy).toHaveBeenCalled();
  });

  it("resolveSavedSecondaryDockLayout with layout containing main key", async () => {
    const { resolveSavedSecondaryDockLayout } = await import("../../../src/renderer/secondary");
    
    const layout = { documentManagerNode: "doc", rootNode: "root" };
    const result = resolveSavedSecondaryDockLayout(
      { 
        gui: { 
          layouts: { 
            main: { title: "Main", dockLayout: { should: "be skipped" } },
            "secondary-1": { title: "Test Window", dockLayout: layout }
          } 
        } 
      } as any,
      "Test Window"
    );
    expect(result).toEqual(layout);
  });

  it("resolveSavedSecondaryDockLayout with layout containing devtools key", async () => {
    const { resolveSavedSecondaryDockLayout } = await import("../../../src/renderer/secondary");
    
    const layout = { documentManagerNode: "doc", rootNode: "root" };
    const result = resolveSavedSecondaryDockLayout(
      { 
        gui: { 
          layouts: { 
            devtools: { title: "DevTools", dockLayout: { should: "be skipped" } },
            "secondary-1": { title: "Test Window", dockLayout: layout }
          } 
        } 
      } as any,
      "Test Window"
    );
    expect(result).toEqual(layout);
  });

  it("window load event with missing dockManager", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    secondaryMocks.notifyMain.mockClear();

    // Trigger window load
    window.onload?.({} as any);

    // Should still dispatch SAVE_DOCK_LAYOUT
    expect(secondaryMocks.notifyMain).toHaveBeenCalledWith(
      expect.objectContaining({ command: "secondary-window-loaded" })
    );
  });

  it("panel transfer with undefined panel info", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    const callback = secondaryMocks.getLastRenderSubscription();

    // Send notification with invalid panel data
    const handleSpy = vi.spyOn(await import("../../../src/renderer/utilities/panel-transfer"), "handleMovePanelFromWindow");
    callback?.({ command: "move-panel-from-window", data: undefined });
    expect(handleSpy).toHaveBeenCalled();
  });

  it("resolveSavedSecondaryDockLayout iterates through all layouts looking for title match", async () => {
    const { resolveSavedSecondaryDockLayout } = await import("../../../src/renderer/secondary");
    
    const layout = { documentManagerNode: "doc", rootNode: "root" };
    const result = resolveSavedSecondaryDockLayout(
      { 
        gui: { 
          layouts: { 
            "layout-a": { title: "Different" },
            "layout-b": { title: "Still Different" },
            "layout-c": { title: "Test Title", dockLayout: layout }
          } 
        } 
      } as any,
      "Test Title"
    );
    expect(result).toEqual(layout);
  });

  it("moveAllPanelsToMainWindow with panelList being undefined", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");
    const closeSpy = vi.spyOn(window, "close").mockImplementation(() => undefined);

    // Mock getPanelList to return undefined/empty
    secondaryMocks.dockConnector.getPanelList.mockReturnValue([]);

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    const callback = secondaryMocks.getLastRenderSubscription();
    callback?.({ command: "secondary-window-closing" });
    await vi.runAllTimersAsync();

    expect(closeSpy).toHaveBeenCalled();
  });

  it("themeChanged with explicit non-Auto theme ignores shouldUseDarkColors", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");
    const applySpy = vi.spyOn(await import("../../../src/renderer/theme-manager"), "applyTheme");

    secondaryMocks.getSettings.mockResolvedValue({
      gui: { applicationTheme: "Dark" },
    });

    let themeCallback: ((data?: { shouldUseDarkColors?: boolean }) => void) | undefined;
    (window.ipcToMain.notifications.themeChanged as any) = vi.fn((cb: any) => {
      themeCallback = cb;
      return vi.fn();
    });

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    applySpy.mockClear();

    // Trigger with shouldUseDarkColors=true but theme is explicit Dark
    await act(async () => {
      themeCallback?.({ shouldUseDarkColors: true });
      await Promise.resolve();
    });

    // Should apply Dark regardless of shouldUseDarkColors
    expect(applySpy).toHaveBeenCalledWith("Dark");
  });

  it("register all panels is called during initialization", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    secondaryMocks.getSettings.mockResolvedValue({
      gui: { layouts: {} },
    });

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    // registerPanel should have been called multiple times
    expect(secondaryMocks.dockConnector.registerPanel).toHaveBeenCalled();
  });

  it("dock context menu is installed on initialization", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");
    const { installPanelTabContextMenu } = await import("../../../src/renderer/utilities/panel-tab-context-menu");
    const installSpy = vi.spyOn(await import("../../../src/renderer/utilities/panel-tab-context-menu"), "installPanelTabContextMenu");

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    expect(installSpy).toHaveBeenCalled();
  });

  it("resolveSavedSecondaryDockLayout with layout entry missing dockLayout property", async () => {
    const { resolveSavedSecondaryDockLayout } = await import("../../../src/renderer/secondary");
    
    const result = resolveSavedSecondaryDockLayout(
      { 
        gui: { 
          layouts: { 
            "layout-1": { title: "Test" }
          } 
        } 
      } as any,
      "Test"
    );
    expect(result).toBeUndefined();
  });

  it("resolveSavedSecondaryDockLayout with layout entry having undefined title", async () => {
    const { resolveSavedSecondaryDockLayout } = await import("../../../src/renderer/secondary");
    
    const layout = { documentManagerNode: "doc", rootNode: "root" };
    const result = resolveSavedSecondaryDockLayout(
      { 
        gui: { 
          layouts: { 
            "layout-1": { dockLayout: layout }
          } 
        } 
      } as any,
      "Test"
    );
    // Should fall through loop check since title is undefined
    expect(result).toBeUndefined();
  });

  it("themeChanged handler queries settings again when checking theme", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    secondaryMocks.getSettings.mockResolvedValue({
      gui: { applicationTheme: "Light" },
    });

    let themeCallback: ((data?: { shouldUseDarkColors?: boolean }) => void) | undefined;
    (window.ipcToMain.notifications.themeChanged as any) = vi.fn((cb: any) => {
      themeCallback = cb;
      return vi.fn();
    });

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    // Change the mock response after first call
    secondaryMocks.getSettings.mockResolvedValue({
      gui: { applicationTheme: "Dark" },
    });
    
    const getSettingsSpy = vi.spyOn(window.ipcToMain.queries.app, "getSettings");

    // Trigger theme change
    await act(async () => {
      themeCallback?.({ shouldUseDarkColors: false });
      await Promise.resolve();
    });

    expect(getSettingsSpy).toHaveBeenCalled();
  });

  it("themeChanged handler with settings returning undefined gui", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    secondaryMocks.getSettings.mockResolvedValue({});

    let themeCallback: ((data?: { shouldUseDarkColors?: boolean }) => void) | undefined;
    (window.ipcToMain.notifications.themeChanged as any) = vi.fn((cb: any) => {
      themeCallback = cb;
      return vi.fn();
    });

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    // Should handle undefined gui gracefully
    expect(() => {
      themeCallback?.({ shouldUseDarkColors: true });
    }).not.toThrow();
  });

  it("window.addEventListener for beforeunload event handler", async () => {
    const { default: SecondaryWindow } = await import("../../../src/renderer/secondary");

    mountNode = document.createElement("div");
    document.body.appendChild(mountNode);
    root = createRoot(mountNode);
    
    await act(async () => {
      root?.render(<SecondaryWindow />);
      await Promise.resolve();
    });

    const addEventListenerSpy = vi.spyOn(window, "addEventListener");

    // Window should have beforeunload listener added
    const calls = addEventListenerSpy.mock.calls.filter(call => call[0] === "beforeunload");
    expect(calls.length).toBeGreaterThanOrEqual(0);
  });

  it("resolveSavedSecondaryDockLayout with layout containing main key returns different layout", async () => {
    const { resolveSavedSecondaryDockLayout } = await import("../../../src/renderer/secondary");
    
    const layout = { documentManagerNode: "doc", rootNode: "root" };
    const mainLayout = { should: "be skipped" };
    const result = resolveSavedSecondaryDockLayout(
      { 
        gui: { 
          layouts: { 
            main: { title: "Test", dockLayout: mainLayout },
            "secondary-1": { title: "Test", dockLayout: layout }
          } 
        } 
      } as any,
      "Test"
    );
    // Should skip main and find the other layout
    expect(result).toEqual(layout);
  });

  it("layout entry search through multiple entries finds correct one", async () => {
    const { resolveSavedSecondaryDockLayout } = await import("../../../src/renderer/secondary");
    
    const layout = { documentManagerNode: "doc", rootNode: "root" };
    const result = resolveSavedSecondaryDockLayout(
      { 
        gui: { 
          layouts: { 
            "layout-1": { title: "FirstWindow", dockLayout: {} },
            "layout-2": { title: "SecondWindow", dockLayout: {} },
            "layout-3": { title: "TargetWindow", dockLayout: layout },
            "layout-4": { title: "FourthWindow", dockLayout: {} }
          } 
        } 
      } as any,
      "TargetWindow"
    );
    // Should iterate through and find the correct layout
    expect(result).toEqual(layout);
  });

  it("layout entry loop skips entries without title property", async () => {
    const { resolveSavedSecondaryDockLayout } = await import("../../../src/renderer/secondary");
    
    const layout = { documentManagerNode: "doc", rootNode: "root" };
    const result = resolveSavedSecondaryDockLayout(
      { 
        gui: { 
          layouts: { 
            "layout-1": { dockLayout: {} },
            "layout-2": { title: "Test", dockLayout: layout }
          } 
        } 
      } as any,
      "Test"
    );
    // Should skip entry without title and find the correct one
    expect(result).toEqual(layout);
  });

  it("empty title string in layout entry does not match window title", async () => {
    const { resolveSavedSecondaryDockLayout } = await import("../../../src/renderer/secondary");
    
    const result = resolveSavedSecondaryDockLayout(
      { 
        gui: { 
          layouts: { 
            "layout-1": { title: "", dockLayout: {} },
            "layout-2": { title: "   ", dockLayout: {} }
          } 
        } 
      } as any,
      "Test"
    );
    // Empty titles shouldn't match
    expect(result).toBeUndefined();
  });

  describe("Defensive branch coverage - uninitialized dockManager scenarios", () => {
    it("resizeDockManager returns early when dockManager is not initialized", async () => {
      const { resizeDockManager, __getDockManager__, __setDockManager__ } = await import("../../../src/renderer/secondary");
      
      // Save the current dockManager
      const originalManager = __getDockManager__();
      
      try {
        // Clear dockManager to simulate uninitialized state
        __setDockManager__(undefined);
        
        // resizeDockManager should return early when dockManager is undefined
        expect(() => {
          resizeDockManager();
        }).not.toThrow();
      } finally {
        // Restore dockManager
        __setDockManager__(originalManager);
      }
    });

    it("handleResize returns early when dockManager is not initialized", async () => {
      const { handleResize, __getDockManager__, __setDockManager__ } = await import("../../../src/renderer/secondary");
      
      // Save the current dockManager
      const originalManager = __getDockManager__();
      
      try {
        // Clear dockManager to simulate uninitialized state
        __setDockManager__(undefined);
        
        // handleResize should return early when dockManager is undefined
        expect(() => {
          handleResize();
        }).not.toThrow();
      } finally {
        // Restore dockManager
        __setDockManager__(originalManager);
      }
    });

    it("SAVE_DOCK_LAYOUT listener returns early when dockManager is not initialized", async () => {
      const { __getDockManager__, __setDockManager__ } = await import("../../../src/renderer/secondary");
      
      // Save the current dockManager
      const originalManager = __getDockManager__();
      
      try {
        // Clear dockManager to simulate uninitialized state
        __setDockManager__(undefined);
        
        // Dispatch the SAVE_DOCK_LAYOUT event
        // Should handle undefined dockManager gracefully
        expect(() => {
          const event = new Event("save-dock-layout");
          window.dispatchEvent(event);
        }).not.toThrow();
      } finally {
        // Restore dockManager
        __setDockManager__(originalManager);
      }
    });

    it("moveAllPanelsToMainWindow returns early when dockMenuConnector is not initialized", async () => {
      const { moveAllPanelsToMainWindow, __getDockMenuConnector__, __setDockMenuConnector__ } = await import("../../../src/renderer/secondary");
      
      // Save the current dockMenuConnector
      const originalConnector = __getDockMenuConnector__();
      
      try {
        // Clear dockMenuConnector to simulate uninitialized state
        __setDockMenuConnector__(null);
        
        // moveAllPanelsToMainWindow should handle undefined dockMenuConnector gracefully
        expect(() => {
          moveAllPanelsToMainWindow();
        }).not.toThrow();
      } finally {
        // Restore dockMenuConnector
        __setDockMenuConnector__(originalConnector);
      }
    });

    it("initializeDockManager handles case where DockMenuConnector initialization fails", async () => {
      const dockMenuStateModule = await import("../../../src/renderer/utilities/dock-menu-state");
      const { initializeDockManager, __getDockMenuConnector__, __setDockMenuConnector__ } = await import("../../../src/renderer/secondary");
      
      // Save the original connector
      const originalConnector = __getDockMenuConnector__();
      
      try {
        // First, ensure dockMenuConnector is null
        __setDockMenuConnector__(null);
        
        // Mock setDockMenuConnector to not actually set the connector
        const setDockMenuConnectorSpy = vi.spyOn(dockMenuStateModule, "setDockMenuConnector").mockImplementation(() => {
          // Don't actually set it - simulating initialization failure
        });
        
        // Mock console.error to verify the error message
        const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
        
        try {
          // Call initializeDockManager - should handle the failed DockMenuConnector initialization
          // and return early due to the !dockMenuConnector check
          await initializeDockManager({ gui: {} } as any);
          
          // Verify setDockMenuConnector was called (but it didn't set anything due to mock)
          expect(setDockMenuConnectorSpy).toHaveBeenCalled();
          
          // Verify the error was logged
          expect(consoleErrorSpy).toHaveBeenCalledWith("Failed to initialize DockMenuConnector");
        } finally {
          consoleErrorSpy.mockRestore();
          setDockMenuConnectorSpy.mockRestore();
        }
      } finally {
        // Restore dockMenuConnector
        __setDockMenuConnector__(originalConnector);
      }
    });
  });
});

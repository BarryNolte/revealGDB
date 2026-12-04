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
});

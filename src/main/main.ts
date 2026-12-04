/**
 * Main Electron process entry point for revealGDB debugger application.
 *
 * @remarks
 * Re-exports platform constants ({@link isMac}, {@link isWin}, {@link isLinux}, {@link isDebug})
 * and exports application state ({@link AppSettings}, {@link mainWindow}, {@link gdbInterface}, {@link gdbAppInfo}).
 * This module orchestrates Electron app lifecycle, window management, IPC setup, and GDB initialization.
 * Keep this module focused on one cohesive concern to reduce cross-layer coupling.
 *
 * @module main/main
 */
import { app, BrowserWindow, ipcMain, nativeTheme } from "electron";
import type { NormalizedConnection } from "../common/connection-types";
import { WindowDockManager } from "../renderer/utilities/window-dock-manager";
import { registerAppEvents } from "./app-events";
import { AppSettings } from "./app-settings";
import {
  applyDefaultSettings,
  collectVersionInfo,
  configureAppSettings,
  logStartupDiagnostics,
  maybeInstallDevTools,
  warmSystemFonts,
} from "./bootstrap";
import { createGdbInterface } from "./gdb-lifecycle";
import { registerIpcHandlers } from "./ipc";
import { setIpcWindow, setIpcWindowsProvider } from "./ipc-sender";
import { GdbMenu } from "./menu";
import { miInterface } from "./mi-interface/mi-interface";
import {
  DEVTOOLS_WINDOW_UNIQUE_ID,
  MAIN_WINDOW_UNIQUE_ID,
  MultiWindowHub,
} from "./multi-window-hub";
import { isDebug, isLinux, isMac, isWin } from "./platform-info";
import { setNativeThemeFromAppTheme } from "./theme-support";
import { debugLog } from "./utilities/logger";
import {
  createDebugWindow,
  createMainWindow,
  createSecondaryWindow,
  loadMainWindow,
  loadSecondaryWindow,
  resolvePreloadPath,
  restoreWindowBounds,
  wireWindowCloseHandlers,
} from "./window-manager";

// Re-export for backward compatibility
export { AppSettings, isDebug, isLinux, isMac, isWin };

globalThis.revealGdbBuild = {
  debug: __REVEALGDB_DEBUG__,
  mode: __REVEALGDB_BUILD__,
};
const fontList: Map<string, string> = new Map<string, string>();
const startupEpochMs = Date.now();

/**
 * Logs a startup milestone with elapsed time.
 *
 * @param label - Description of the milestone
 * @internal
 */
function logStartupMilestone(label: string): void {
  const elapsedMs = Date.now() - startupEpochMs;
  debugLog(`[startup] ${label}: ${elapsedMs}ms`);
}

/**
 * Multi-window hub for managing secondary windows and their state.
 * @public
 */
export const multiWindowHub = new MultiWindowHub(AppSettings);

/**
 * Dock window manager for coordinating docking UI layouts.
 * @public
 */
export const dockWindowManager: WindowDockManager = new WindowDockManager();

/** Main application window */
export let mainWindow: BrowserWindow;
/** Optional debug/DevTools window */
let debugWindow: BrowserWindow | undefined;

/** GDB/MI interface for debugger communication */
export let gdbInterface: miInterface;

/** Application version and build information */
export const gdbAppInfo: Map<string, unknown> = new Map<string, unknown>();

/**
 * Type guard for validated NormalizedConnection.
 *
 * @param value - Value to check
 * @returns True if value is a valid NormalizedConnection
 * @internal
 */
function isSelectedConnection(value: unknown): value is NormalizedConnection {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as Partial<NormalizedConnection>;
  return (
    typeof candidate.name === "string" &&
    typeof candidate.shell === "string" &&
    Array.isArray(candidate.commands) &&
    candidate.commands.every((cmd) => typeof cmd === "string") &&
    (candidate.wslDistribution === undefined || typeof candidate.wslDistribution === "string")
  );
}

function configureSavedAppTheme(): void {
  // Apply saved theme to Electron chrome before creating windows to avoid flash.
  const savedTheme = AppSettings.getSync("gdb.gui.applicationTheme") as string | undefined;
  setNativeThemeFromAppTheme(savedTheme ?? "Auto");
}

function createAndConfigureMainWindow(): void {
  mainWindow = createMainWindow(resolvePreloadPath());
  multiWindowHub.add(mainWindow, MAIN_WINDOW_UNIQUE_ID);
  setIpcWindowsProvider(() =>
    multiWindowHub
      .listOpenWindows()
      .filter((entry) => entry.uniqueId !== DEVTOOLS_WINDOW_UNIQUE_ID)
      .map((entry) => multiWindowHub.getWindowEntryByUniqueId(entry.uniqueId)?.window)
      .filter((window): window is BrowserWindow => Boolean(window && !window.isDestroyed())),
  );
  multiWindowHub.withPersistencePaused(() => {
    restoreWindowBounds(mainWindow, AppSettings);
  });
  if (typeof mainWindow.on === "function") {
    mainWindow.on("move", () => {
      multiWindowHub.saveWindowInfo(null);
    });
    mainWindow.on("closed", () => {
      multiWindowHub.closeAllSecondaryWindows();
    });
  }

  setIpcWindow(mainWindow);
}

function restoreSavedSecondaryWindows(): void {
  const restoredSecondaryWindows = multiWindowHub.withPersistencePaused(() =>
    multiWindowHub.restoreSavedSecondaryWindows((title, uniqueId, onReadyToShow) => {
      const window = createSecondaryWindow(
        resolvePreloadPath(),
        () => multiWindowHub.saveWindowInfo(null),
        title,
      );
      onReadyToShow(window);
      setImmediate(() => {
        loadSecondaryWindow(window, uniqueId);
      });
      return window;
    }),
  );

  if (restoredSecondaryWindows.length > 0) {
    logStartupMilestone(`secondary-windows-restored:${restoredSecondaryWindows.length}`);
  }
}

function registerMainWindowReadyHandlers(): void {
  // Register before load so the event is not missed if the page becomes ready immediately.
  mainWindow.once("ready-to-show", () => {
    logStartupMilestone("main-window-ready-to-show");
    multiWindowHub.withPersistencePaused(() => {
      restoreWindowBounds(mainWindow, AppSettings);
    });
    mainWindow.show();
    logStartupMilestone("main-window-shown");

    setImmediate(() => {
      warmSystemFonts(fontList);

      if (isDebug) {
        maybeInstallDevTools(true);
      }
    });
  });
}

app.on("ready", () => {
  logStartupMilestone("app.ready");

  AppSettings.initialize();
  applyDefaultSettings(AppSettings);
  configureAppSettings(AppSettings);
  logStartupDiagnostics(AppSettings);
  collectVersionInfo(gdbAppInfo);
  configureSavedAppTheme();
  createAndConfigureMainWindow();

  if (isDebug) {
    const createdDebugWindow = createDebugWindow(mainWindow);
    debugWindow = createdDebugWindow;
    multiWindowHub.add(
      createdDebugWindow,
      DEVTOOLS_WINDOW_UNIQUE_ID,
      createdDebugWindow.title || "Developer Tools",
    );
    multiWindowHub.withPersistencePaused(() => {
      restoreWindowBounds(createdDebugWindow, AppSettings, "gdb.gui.layouts.devtools.windowSize");
    });
    if (typeof createdDebugWindow.on === "function") {
      createdDebugWindow.on("move", () => {
        multiWindowHub.saveWindowInfo(null);
      });
    }
  }

  restoreSavedSecondaryWindows();
  logStartupMilestone("main-window-created");
  registerMainWindowReadyHandlers();
  loadMainWindow(mainWindow);
  logStartupMilestone("main-window-load-started");

  /**
   * UI is now up and running, now we can interact with GDB
   */
  gdbInterface = createGdbInterface(mainWindow, AppSettings);
  logStartupMilestone("gdb-interface-created");
  GdbMenu.installMenu(gdbInterface);
  wireWindowCloseHandlers(mainWindow, isDebug ? debugWindow : undefined);
});
registerAppEvents(app, nativeTheme, () => mainWindow);

registerIpcHandlers({
  ipcMain,
  appSettings: AppSettings,
  fontList,
  gdbAppInfo,
  multiWindowHub,
  getMainWindow: () => mainWindow,
  getGdbInterface: () => gdbInterface,
  isSelectedConnection,
});

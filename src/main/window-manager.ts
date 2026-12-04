/**
 * Implements window manager for revealGDB runtime behavior.
 *
 * @remarks
 * Exported symbols include {@link createMainWindow}, {@link createDebugWindow}, {@link createSecondaryWindow},
 * {@link loadMainWindow}, {@link loadSecondaryWindow}, {@link restoreWindowBounds}, {@link wireWindowCloseHandlers},
 * and {@link resolvePreloadPath}. This module handles Electron window lifecycle and configuration.
 * Keep this module focused on one cohesive concern to reduce cross-layer coupling.
 *
 * @module main/window-manager
 */

import { BrowserWindow, screen } from "electron";
import path, { join } from "path";
import { pathToFileURL } from "url";

/** Default prefix for window size settings keys */
const DEFAULT_WINDOW_SIZE_PREFIX = "gdb.gui.layouts.main.windowSize";

/**
 * Settings interface for window size configuration.
 * @internal
 */
export type WindowSizeSettings = {
  getSync: (key: string) => unknown;
};

/**
 * Callback invoked when a window is moved.
 * @public
 */
export type OnWindowMoved = () => void;

/**
 * Calculates default window size based on screen dimensions.
 *
 * @param fraction - Fraction of screen size to use (0.0 to 1.0)
 * @returns Object with calculated width and height
 * @internal
 */
function getDefaultWindowSize(fraction: number): { width: number; height: number } {
  const { width: screenWidth = 1280, height: screenHeight = 720 } =
    screen?.getPrimaryDisplay?.().workAreaSize ?? {};

  return {
    width: Math.max(1, Math.round(screenWidth * fraction)),
    height: Math.max(1, Math.round(screenHeight * fraction)),
  };
}

/**
 * Creates the main application window.
 *
 * @param preloadPath - Filesystem path to the preload script
 * @param onWindowMoved - Optional callback for window move events
 * @returns A configured Electron BrowserWindow instance
 * @public
 */

/**
 * Performs createMainWindow as part of this module's internal workflow.
 *
 * @param preloadPath - preloadPath parameter.
 * @returns The computed result produced by this operation.
 */
export function createMainWindow(
  preloadPath: string,
  onWindowMoved?: OnWindowMoved,
): BrowserWindow {
  const defaultSize = getDefaultWindowSize(0.8);
  const window = new BrowserWindow({
    webPreferences: {
      preload: preloadPath,
    },
    width: defaultSize.width,
    height: defaultSize.height,
    show: false,
  });

  if (typeof window.on === "function") {
    window.on("move", () => {
      onWindowMoved?.();
    });
  }

  return window;
}

/**
 * Performs createSecondaryWindow as part of this module's internal workflow.
 *
 * @param preloadPath - preloadPath parameter.
 * @returns The computed result produced by this operation.
 */
export function createSecondaryWindow(
  preloadPath: string,
  onWindowMoved?: OnWindowMoved,
  title?: string,
): BrowserWindow {
  const defaultSize = getDefaultWindowSize(0.6);
  const window = new BrowserWindow({
    webPreferences: {
      preload: preloadPath,
    },
    width: defaultSize.width,
    height: defaultSize.height,
    show: false,
    autoHideMenuBar: true,
    title,
  });
  if (typeof window.on === "function") {
    window.on("move", () => {
      onWindowMoved?.();
    });
  }

  return window;
}

/**
 * Creates debug window for downstream use.
 *
 * @param mainWindow - Value for `mainWindow` consumed by this operation.
 * @returns The computed result produced by this operation.
 */
/**
 * Performs createDebugWindow as part of this module's internal workflow.
 *
 * @param mainWindow - mainWindow parameter.
 * @returns The computed result produced by this operation.
 */
export function createDebugWindow(
  mainWindow: BrowserWindow,
  onWindowMoved?: OnWindowMoved,
): BrowserWindow {
  const debugWindow = new BrowserWindow({
    x: 0,
    y: 0,
    width: 1200,
    height: 1200,
    autoHideMenuBar: true,
  });
  mainWindow.webContents.setDevToolsWebContents(debugWindow.webContents);
  mainWindow.webContents.openDevTools({
    mode: "detach",
    title: "revealGDB - I'm Special, I know how to debug...",
  });

  if (typeof debugWindow.on === "function") {
    debugWindow.on("move", () => {
      onWindowMoved?.();
    });
  }

  return debugWindow;
}

/**
 * Performs load main window as part of this module's public API.
 *
 * @param mainWindow - Value for `mainWindow` consumed by this operation.
 */
export function loadMainWindow(mainWindow: BrowserWindow): void {
  let devUrl = process.env.ELECTRON_RENDERER_URL;
  if (devUrl) {
    // console.log("Loading URL:", devUrl);
    mainWindow.loadURL(devUrl);
    return;
  }

  // console.log("Loading file:", join(__dirname, "..", "..", "out", "renderer", "index.html"));
  devUrl = join(__dirname, "..", "..", "out", "renderer", "index.html");
  mainWindow.loadFile(devUrl);
}

/**
 * Performs load main window as part of this module's public API.
 *
 * @param secondaryWindow - Value for `mainWindow` consumed by this operation.
 */
export function loadSecondaryWindow(secondaryWindow: BrowserWindow, layoutId?: string): void {
  const secondaryRendererPath = join(__dirname, "..", "..", "out", "renderer", "secondary.html");
  const secondaryRendererUrl = pathToFileURL(secondaryRendererPath).toString();
  const targetUrl = layoutId
    ? `${secondaryRendererUrl}?layoutId=${encodeURIComponent(layoutId)}`
    : secondaryRendererUrl;
  secondaryWindow.loadURL(targetUrl);
}
/**
 * Performs restore window bounds as part of this module's public API.
 *
 * @param window - Value for `mainWindow` consumed by this operation.
 * @param appSettings - Value for `appSettings` consumed by this operation.
 */
/**
 * Performs restoreWindowBounds as part of this module's internal workflow.
 *
 * @param window - mainWindow parameter.
 * @param appSettings - appSettings parameter.
 * @returns The computed result produced by this operation.
 */
export function restoreWindowBounds(
  window: BrowserWindow,
  appSettings: WindowSizeSettings,
  sizePrefix = DEFAULT_WINDOW_SIZE_PREFIX,
): void {
  const x = appSettings.getSync(`${sizePrefix}.x`) as number | undefined;
  const y = appSettings.getSync(`${sizePrefix}.y`) as number | undefined;
  const w = appSettings.getSync(`${sizePrefix}.width`) as number | undefined;
  const h = appSettings.getSync(`${sizePrefix}.height`) as number | undefined;

  if (
    typeof x === "number" &&
    typeof y === "number" &&
    typeof w === "number" &&
    typeof h === "number" &&
    Number.isFinite(x) &&
    Number.isFinite(y) &&
    Number.isFinite(w) &&
    Number.isFinite(h)
  ) {
    if (typeof window.setBounds === "function") {
      window.setBounds({ x, y, width: w, height: h });
    } else {
      window.setPosition(x, y);
      window.setSize(w, h);
    }
  } else {
    if (
      typeof x === "number" &&
      typeof y === "number" &&
      Number.isFinite(x) &&
      Number.isFinite(y)
    ) {
      window.setPosition(x, y);
    }
    if (
      typeof w === "number" &&
      typeof h === "number" &&
      Number.isFinite(w) &&
      Number.isFinite(h)
    ) {
      window.setSize(w, h);
    }
  }

  const fullscreen = appSettings.getSync(`${sizePrefix}.fullscreen`);
  if (typeof fullscreen === "boolean") {
    window.fullScreen = fullscreen;
  }
}

/**
 * Performs wire window close handlers as part of this module's public API.
 *
 * @param mainWindow - Value for `mainWindow` consumed by this operation.
 * @param debugWindow - Value for `debugWindow` consumed by this operation.
 */
/**
 * Performs wireWindowCloseHandlers as part of this module's internal workflow.
 *
 * @param mainWindow - mainWindow parameter.
 * @param debugWindow - debugWindow parameter.
 * @returns The computed result produced by this operation.
 */
export function wireWindowCloseHandlers(
  mainWindow: BrowserWindow,
  debugWindow: BrowserWindow | undefined,
): void {
  let debugWindowClosed = false;

  mainWindow.on("closed", () => {
    if (debugWindow && !debugWindowClosed) {
      debugWindow.close();
    }
  });

  if (debugWindow) {
    debugWindow.on("closed", () => {
      debugWindowClosed = true;
    });
  }
}

/**
 * Performs resolve preload path as part of this module's public API.
 *
 * @returns The resulting string value produced by this operation.
 */
export function resolvePreloadPath(): string {
  return path.join(__dirname, "..", "preload", "preload.js");
}

/**
 * Implements Electron app-level event handlers for revealGDB.
 *
 * @remarks
 * Exported symbols include {@link registerAppEvents}. This module coordinates app lifecycle events
 * including theme changes, window management, and shutdown sequences.
 * Keep this module focused on one cohesive concern to reduce cross-layer coupling.
 *
 * @module main/app-events
 */
import { App, BrowserWindow, NativeTheme } from "electron";
import { IPC_CHANNELS } from "../common/ipc-contracts";

/**
 * Broadcasts theme change to all open windows.
 *
 * @param nativeTheme - Electron NativeTheme instance
 * @internal
 */
function broadcastThemeChange(nativeTheme: NativeTheme): void {
  const payload = {
    shouldUseDarkColors: nativeTheme.shouldUseDarkColors,
  };

  for (const win of BrowserWindow.getAllWindows()) {
    if (!win || win.isDestroyed()) {
      continue;
    }

    win.webContents.send(IPC_CHANNELS.mainToRenderer.notifications.themeChanged, payload);
  }
}

/**
 * Registers Electron app event handlers.
 *
 * @remarks
 * Sets up listeners for app lifecycle events including theme changes, focus loss,
 * and window management.
 *
 * @param appInstance - Electron app instance
 * @param nativeTheme - Electron NativeTheme instance
 * @param getMainWindow - Callback to get the current main window
 * @param closeSecondaryWindows - Optional callback to close secondary windows on shutdown
 * @public
 */
export function registerAppEvents(
  appInstance: App,
  nativeTheme: NativeTheme,
  getMainWindow: () => BrowserWindow | undefined,
  closeSecondaryWindows?: () => void,
): void {
  appInstance.on("did-resign-active", () => {
    const mainWindow = getMainWindow();
    if (!mainWindow || mainWindow.isDestroyed()) {
      return;
    }
    mainWindow.webContents.send(IPC_CHANNELS.mainToRenderer.notifications.render, {
      command: "theme-changed",
      data: nativeTheme,
    });
  });

  appInstance.on("window-all-closed", () => {
    closeSecondaryWindows?.();

    if (process.platform !== "darwin") {
      appInstance.quit();
    }
  });

  nativeTheme.on("updated", () => {
    broadcastThemeChange(nativeTheme);
  });
}

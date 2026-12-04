/**
 * Central IPC sender for main-process modules that need to push data to the renderer.
 *
 * @remarks
 * Call `setIpcWindow(mainWindow)` once from main.ts after the window is created.
 * All subsequent `sendToRenderer` calls are no-ops if the window is not yet set.
 */
import { BrowserWindow } from "electron";

let browserWindow: BrowserWindow | null = null;
let rendererWindowsProvider: (() => BrowserWindow[]) | undefined;

/**
 * Sets the target BrowserWindow for IPC sends. Call once from main.ts.
 *
 * @param w - The main BrowserWindow instance.
 */
export function setIpcWindow(w: BrowserWindow): void {
  browserWindow = w;
}

/**
 * Sets the provider used to resolve renderer windows for broadcast sends.
 *
 * @param provider - Callback returning all revealGDB renderer BrowserWindows.
 */
export function setIpcWindowsProvider(provider: () => BrowserWindow[]): void {
  rendererWindowsProvider = provider;
}

/**
 * Sends a message to the renderer process.
 *
 * @param channel - IPC channel name.
 * @param args - Data payload.
 */
/**
 * Performs sendToRenderer as part of this module's internal workflow.
 *
 * @param channel - channel parameter.
 * @param ...args - ...args parameter.
 * @returns The computed result produced by this operation.
 */
export function sendToRenderer(channel: string, ...args: unknown[]): void {
  browserWindow?.webContents.send(channel, ...args);
}

/**
 * Sends a message to every active renderer BrowserWindow.
 *
 * @param channel - IPC channel name.
 * @param args - Data payload.
 */
export function sendToAllRenderers(channel: string, ...args: unknown[]): void {
  const windows =
    rendererWindowsProvider?.()?.filter(
      (window) => !window.isDestroyed() && !window.webContents.isDestroyed(),
    ) ?? [];

  if (windows.length === 0) {
    sendToRenderer(channel, ...args);
    return;
  }

  windows.forEach((window) => {
    window.webContents.send(channel, ...args);
  });
}

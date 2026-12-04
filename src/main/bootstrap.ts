/**
 * Implements bootstrap for revealGDB runtime behavior.
 *
 * @remarks
 * Exported symbols include {@link SettingsLike}, {@link applyDefaultSettings}, {@link logStartupDiagnostics},
 * {@link warmSystemFonts}, {@link maybeInstallDevTools}, and {@link collectVersionInfo}.
 * This module handles initialization of application settings, fonts, and development tools during startup.
 * Keep this module focused on one cohesive concern to reduce cross-layer coupling.
 *
 * @module main/bootstrap
 */
import { screen } from "electron";
import { fontace } from "fontace";
import getSystemFonts from "get-system-fonts";
import fs from "node:fs/promises";
import os from "node:os";
import type { Display } from "electron";
import { debugLog } from "./utilities/logger";

/**
 * Settings object interface for bootstrap configuration.
 *
 * @public
 */
export type SettingsLike = {
  file: () => string;
  hasSync: (key: string) => boolean;
  setSync: (key: string, value: unknown) => void;
  configure?: (options: {
    atomicSave: boolean;
    fileName: string;
    numSpaces: number;
    prettify: boolean;
  }) => void;
};

/**
 * Configures application settings store with standard options.
 *
 * @param appSettings - Settings object to configure
 * @public
 */
export function configureAppSettings(appSettings: SettingsLike): void {
  appSettings.configure?.({
    atomicSave: true,
    fileName: "settings.json",
    numSpaces: 2,
    prettify: true,
  });
}
/**
 * Applies default settings values if not already configured.
 *
 * @param appSettings - Settings store to populate with defaults
 * @public
 */

export function applyDefaultSettings(appSettings: SettingsLike): void {
  if (!appSettings.hasSync("gdb.gui.disableAutoSymbolLoading")) {
    appSettings.setSync("gdb.gui.disableAutoSymbolLoading", false);
  }
  if (!appSettings.hasSync("gdb.dangerousCommands")) {
    appSettings.setSync("gdb.dangerousCommands", [
      {
        command: "python-interactive",
        reason: "Python Interactive is not implemented yet.  No guarantees expressed or implied.",
      },
      {
        command: "pi",
        reason: "Python Interactive is not implemented yet.  No guarantees expressed or implied.",
      },
    ] as never);
  }
}

/**
 * Performs log startup diagnostics as part of this module's public API.
 *
 * @param appSettings - Value for `appSettings` consumed by this operation.
 */
export function logStartupDiagnostics(appSettings: SettingsLike): void {
  const settingsFile = appSettings.file();
  debugLog(`Settings File: ${settingsFile}`);

  const displays = screen.getAllDisplays();
  displays.forEach((display: Display) => {
    debugLog(
      `Display: (${Math.floor(
        display.scaleFactor * display.bounds.width,
      )} x ${Math.floor(display.scaleFactor * display.bounds.height)})`,
    );
  });
}

/**
 * Performs warm system fonts as part of this module's public API.
 *
 * @param fontList - Map of keyed values consumed or updated by this operation.
 */
export function warmSystemFonts(fontList: Map<string, string>): void {
  getSystemFonts().then((fontArray: string[]) => {
    fontArray.forEach((fontFile) => {
      fs.readFile(fontFile).then((fileBuffer) => {
        try {
          const metaData = fontace(fileBuffer);
          fontList.set(metaData.family, "");
        } catch {
          return;
        }
      });
    });
  });
}

/**
 * Performs maybe install dev tools as part of this module's public API.
 *
 * @param isDebug - Value for `isDebug` consumed by this operation.
 */
export function maybeInstallDevTools(isDebug: boolean): void {
  if (!isDebug) {
    return;
  }

  void import("electron-devtools-installer")
    .then((module) => {
      const installExtension =
        typeof module.default === "function"
          ? module.default
          : typeof module.installExtension === "function"
            ? module.installExtension
            : null;
      const reactDevToolsId = module.REACT_DEVELOPER_TOOLS ?? module.default?.REACT_DEVELOPER_TOOLS;

      if (!installExtension || !reactDevToolsId) {
        debugLog("React DevTools installer unavailable in this Electron runtime.");
        return null;
      }

      return (installExtension as typeof module.installExtension)(reactDevToolsId);
    })
    .then((name) => {
      if (name) {
        debugLog(`Installed DevTools extension: ${name}`);
      }
    })
    .catch((err) => {
      console.warn("Failed to install React DevTools extension:", err);
    });
}

/**
 * Performs collect version info as part of this module's public API.
 *
 * @param gdbAppInfo - Map of keyed values consumed or updated by this operation.
 */
export function collectVersionInfo(gdbAppInfo: Map<string, unknown>): void {
  gdbAppInfo.set("Node Version", process.version);
  gdbAppInfo.set("Architecture", os.arch());
  gdbAppInfo.set("Platform", process.platform);
  gdbAppInfo.set("OS Version", os.version());
  gdbAppInfo.set("Machine", os.machine());
  gdbAppInfo.set("Chrome Version", process.versions.chrome);
  gdbAppInfo.set("Electron Version", process.versions.electron);
  gdbAppInfo.set("v8 Version", process.versions.v8);
  gdbAppInfo.set("System Version", process.getSystemVersion());
  gdbAppInfo.set("Package Versions", process.versions);
}

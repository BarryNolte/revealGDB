/**
 * Defines commands IPC handlers that bridge renderer requests to main-process behavior.
 *
 * @remarks
 * Exported symbols include `handleNotifyMain`, `registerIpcCommandHandlers`. It is responsible for channel registration, payload marshalling, and returning data to renderer callers.
 */
import { BrowserWindow, IpcMainEvent, IpcMainInvokeEvent, shell } from "electron";
import type { NormalizedConnection } from "../../common/connection-types";
import type { gdbShowSourceInfo } from "../../common/gdb-state-types";
import {
  DangerousCommandEntry,
  DangerousCommandResponse,
  DebuggerCommand,
  IPC_CHANNELS,
  NotifyMainRequest,
  NotifyRenderMessage,
} from "../../common/ipc-contracts";
import { sendToAllRenderers } from "../ipc-sender";
import { setNativeThemeFromAppTheme } from "../theme-support";
import { disconnectAndResetApplication } from "../utilities/disconnect-helper";
import { debugLog } from "../utilities/logger";
import { createSecondaryWindow, loadSecondaryWindow, resolvePreloadPath } from "../window-manager";
import { onGdbCommand, onGdbControlD } from "./on-gdb-command";
import { IpcRegistrationContext } from "./types";
import { formatGeneralError } from "../utilities/html-error-formatter";
import { GeneralInfoSender } from "../utilities/GeneralInfoSender";
import { MAIN_WINDOW_LAYOUT_PREFIX } from "../layout-keys";
export { onGdbCommand } from "./on-gdb-command";

/**
 * Performs send notify render as part of this module's internal workflow.
 *
 * @remarks
 * Participates in main-process IPC wiring between renderer requests and backend services.
 *
 * @param context - Dependency container used to register handlers and access shared services.
 * @param payload - Value for `payload` consumed by this operation.
 */
/**
 * Performs sendNotifyRender as part of this module's internal workflow.
 *
 * @param context - context parameter.
 * @param payload - payload parameter.
 * @returns The computed result produced by this operation.
 */
function sendNotifyRender(context: IpcRegistrationContext, payload: NotifyRenderMessage): void {
  context
    .getMainWindow()
    .webContents.send(IPC_CHANNELS.mainToRenderer.notifications.render, payload);
}
/**
 * Performs isSafeExternalUrl as part of this module's internal workflow.
 *
 * @param value - value parameter.
 * @returns The computed result produced by this operation.
 */

function isSafeExternalUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length === 0) {
    return false;
  }

  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Performs do connection as part of this module's internal workflow.
 *
 * @remarks
 * Participates in main-process IPC wiring between renderer requests and backend services.
 *
 * @param selectedConnection - Value for `selectedConnection` consumed by this operation.
 * @param context - Dependency container used to register handlers and access shared services.
 */
/**
 * Performs doConnection as part of this module's internal workflow.
 *
 * @param selectedConnection - selectedConnection parameter.
 * @param context - context parameter.
 * @returns The computed result produced by this operation.
 */
function doConnection(
  selectedConnection: NormalizedConnection,
  context: IpcRegistrationContext,
): void {
  const gdbInterface = context.getGdbInterface();

  // console.log(`Connecting using profile: ${selectedConnection.name} (${selectedConnection.shell})`);

  sendNotifyRender(context, { command: "connection-started" });

  const connected = gdbInterface.connect(selectedConnection);

  sendNotifyRender(context, {
    command: connected ? "connection-success" : "connection-failed",
  });
}

const GDB_GUI_PREFIX = "gdb.gui.";
type TrackedWindowEntry = { window: BrowserWindow; uniqueId?: string; title?: string };
type PendingPanelMove = { sourceWebContentsId: number; panelTitle: string };
const pendingPanelMoves = new Map<string, PendingPanelMove>();
const secondaryWindowPendingClose = new WeakSet<BrowserWindow>();

function getTrackedWindowEntry(
  context: IpcRegistrationContext,
  senderWindow: BrowserWindow | undefined,
): TrackedWindowEntry | undefined {
  if (!senderWindow) {
    return undefined;
  }
  return context.multiWindowHub?.getWindowEntryByWebContentsId(senderWindow.webContents.id);
}

function resolveSavedLayoutTitle(
  context: IpcRegistrationContext,
  uniqueId: string,
): string | undefined {
  const savedTitle = context.appSettings.getSync(`${MAIN_WINDOW_LAYOUT_PREFIX}${uniqueId}.title`);
  return typeof savedTitle === "string" && savedTitle.trim().length > 0
    ? savedTitle.trim()
    : undefined;
}

function applySavedSecondaryWindowTitle(
  context: IpcRegistrationContext,
  event: IpcMainEvent | undefined,
): void {
  if (!event) {
    return;
  }

  const senderWindow = BrowserWindow.fromWebContents(event.sender) ?? undefined;
  const trackedWindowInfo = getTrackedWindowEntry(context, senderWindow);
  const uniqueId = trackedWindowInfo?.uniqueId;
  if (!senderWindow || !uniqueId || uniqueId === "main" || uniqueId === "devtools") {
    return;
  }

  const preferredTitle = trackedWindowInfo?.title ?? resolveSavedLayoutTitle(context, uniqueId);
  if (!preferredTitle) {
    return;
  }

  context.multiWindowHub?.setWindowTitle(uniqueId, preferredTitle);
}

/**
 * Performs handleConnectSelectedConnection as part of this module's internal workflow.
 *
 * @param msg - msg parameter.
 * @param { command - { command parameter.
 * @param context - context parameter.
 * @returns The computed result produced by this operation.
 */

function handleConnectSelectedConnection(
  msg: Extract<NotifyMainRequest, { command: "connect-selected-connection" }>,
  context: IpcRegistrationContext,
): void {
  const { connection } = msg.data;
  debugLog("Received selected connection from renderer", connection);
  if (context.isSelectedConnection(connection)) {
    doConnection(connection, context);
  } else {
    GeneralInfoSender.instance.sendHtmlBlock(
      formatGeneralError(
        "Invalid selected connection payload",
        "Malformed or unrecognized connection object provided.",
      ),
    );
  }
}
/**
 * Performs handleOpenExternal as part of this module's internal workflow.
 *
 * @param msg - msg parameter.
 * @param { command - { command parameter.
 * @returns The computed result produced by this operation.
 */

function handleOpenExternal(msg: Extract<NotifyMainRequest, { command: "open-external" }>): void {
  if (isSafeExternalUrl(msg.data)) {
    void shell.openExternal(msg.data);
  } else {
    GeneralInfoSender.instance.sendHtmlBlock(
      formatGeneralError("Open External File", "Invalid Path Provided"),
    );
  }
}
/**
 * Performs handleCancelConnection as part of this module's internal workflow.
 *
 * @param context - context parameter.
 * @returns The computed result produced by this operation.
 */

function handleCancelConnection(context: IpcRegistrationContext): void {
  const mainWindow = context.getMainWindow();
  const gdbInterface = context.getGdbInterface();

  disconnectAndResetApplication(mainWindow, gdbInterface);
}

function createDefaultSecondaryWindowTitle(uniqueId: string): string {
  return `Secondary Window ${uniqueId}`;
}

function createAndLoadSecondaryWindow(
  context: IpcRegistrationContext,
  uniqueId: string,
  title: string,
): { uniqueId: string; window: BrowserWindow } {
  const window = createSecondaryWindow(
    resolvePreloadPath(),
    () => context.multiWindowHub?.saveWindowInfo(null),
    title,
  );
  context.multiWindowHub?.add(window, uniqueId, title);
  loadSecondaryWindow(window, uniqueId);

  window.on("close", (event) => {
    const trackedEntry = context.multiWindowHub?.getWindowEntryByWebContentsId(
      window.webContents.id,
    );
    const isSecondaryWindow =
      trackedEntry && trackedEntry.uniqueId !== "main" && trackedEntry.uniqueId !== "devtools";
    if (!isSecondaryWindow || context.multiWindowHub?.shouldSkipTransferOnClose(window)) {
      return;
    }
    if (secondaryWindowPendingClose.has(window)) {
      secondaryWindowPendingClose.delete(window);
      return;
    }

    event.preventDefault();
    secondaryWindowPendingClose.add(window);
    window.webContents.send(IPC_CHANNELS.mainToRenderer.notifications.render, {
      command: "secondary-window-closing",
    });
  });

  window.once("ready-to-show", () => {
    window.show();
  });

  return { uniqueId, window };
}

function handleNewWindow(
  msg: Extract<NotifyMainRequest, { command: "newWindow" | "new-window" }>,
  context: IpcRegistrationContext,
): void {
  const uniqueId = Date.now().toString(20);
  const requestedTitle =
    typeof msg.data?.title === "string" && msg.data.title.trim().length > 0
      ? msg.data.title.trim()
      : undefined;
  const title = requestedTitle ?? createDefaultSecondaryWindowTitle(uniqueId);
  createAndLoadSecondaryWindow(context, uniqueId, title);
}

function handleMovePanelToNewWindow(
  msg: Extract<NotifyMainRequest, { command: "move-panel-to-new-window" }>,
  context: IpcRegistrationContext,
  event?: IpcMainEvent,
): void {
  const panelTitle = msg.data.panelTitle.trim();
  if (panelTitle.length === 0 || !event) {
    return;
  }

  const uniqueId = Date.now().toString(20);
  createAndLoadSecondaryWindow(context, uniqueId, panelTitle);
  pendingPanelMoves.set(uniqueId, {
    sourceWebContentsId: event.sender.id,
    panelTitle,
  });
}

function handleMovePanelToWindow(
  msg: Extract<NotifyMainRequest, { command: "move-panel-to-window" }>,
  context: IpcRegistrationContext,
  event?: IpcMainEvent,
): void {
  const panelTitle = msg.data.panelTitle.trim();
  const targetUniqueId = msg.data.targetUniqueId.trim();
  if (panelTitle.length === 0 || targetUniqueId.length === 0 || !event) {
    return;
  }

  const sourceEntry = context.multiWindowHub?.getWindowEntryByWebContentsId(event.sender.id);
  const targetEntry = context.multiWindowHub?.getWindowEntryByUniqueId(targetUniqueId);
  if (!sourceEntry || !targetEntry || sourceEntry.uniqueId === targetUniqueId) {
    return;
  }

  const sourceIsPendingClose = secondaryWindowPendingClose.has(sourceEntry.window);
  if (!sourceIsPendingClose) {
    sendNotifyRenderToWindow(sourceEntry.window, {
      command: "move-panel-from-window",
      data: { panelTitle },
    });
  }
  sendNotifyRenderToWindow(targetEntry.window, {
    command: "move-panel-to-window",
    data: { panelTitle },
  });
  refreshDebuggerDataAfterPanelMove(context);
}

function sendNotifyRenderToWindow(
  window: BrowserWindow | undefined,
  payload: NotifyRenderMessage,
): void {
  if (!window || (typeof window.isDestroyed === "function" && window.isDestroyed())) {
    return;
  }
  window.webContents.send(IPC_CHANNELS.mainToRenderer.notifications.render, payload);
}

function refreshDebuggerDataAfterPanelMove(context: IpcRegistrationContext): void {
  const gdbDB = context.getGdbInterface().gdbDB;
  gdbDB.allDataUpdateUI();

  const stackFrames = Array.isArray(gdbDB.stackFrames) ? gdbDB.stackFrames : [];
  const activeFrame = stackFrames.find((frame) => frame.active) ?? stackFrames[0];
  if (!activeFrame) {
    return;
  }

  const fileName = (activeFrame.fullName || activeFrame.file || "").trim();
  const line = (activeFrame.line || "").trim();
  if (!fileName || !line) {
    return;
  }

  void gdbDB
    .getSourceFileContents(fileName)
    .then((contents) => {
      const sourceInfo: gdbShowSourceInfo = { fileName, line, contents };
      sendToAllRenderers(IPC_CHANNELS.mainToRenderer.debuggerData.sourceFile, sourceInfo);
    })
    .catch((error: unknown) => {
      debugLog(`Failed to refresh source data after panel move: ${String(error)}`);
    });
}

type SaveSettingsRequest = Extract<
  NotifyMainRequest,
  {
    command:
      | "save-connections"
      | "save-last-used-connection"
      | "save-app-show-debug-info"
      | "save-app-theme"
      | "save-cmd-history"
      | "save-source-viewer-theme"
      | "save-source-viewer-font-size"
      | "save-source-viewer-font-name"
      | "save-dock-layout"
      | "save-grid-columns"
      | "reset-grid-columns"
      | "save-sections-view-options"
      | "save-auto-symbol-loading";
  }
>;
/**
 * Performs handleSaveSettings as part of this module's internal workflow.
 *
 * @param msg - msg parameter.
 * @param context - context parameter.
 * @returns The computed result produced by this operation.
 */

type SaveSettingsData<K extends SaveSettingsRequest["command"]> = Extract<
  SaveSettingsRequest,
  { command: K }
>["data"];

type SaveSettingsHandler<K extends SaveSettingsRequest["command"]> = (
  data: SaveSettingsData<K>,
  context: IpcRegistrationContext,
  event?: IpcMainEvent,
) => void;

const saveSettingsHandlers: {
  [K in SaveSettingsRequest["command"]]: SaveSettingsHandler<K>;
} = {
  "save-connections": (data, context) => {
    context.appSettings.setSync("gdb.connections", data.connections as never);
  },
  "save-last-used-connection": (data, context) => {
    context.appSettings.setSync("gdb.lastUsedConnection", data as never);
  },
  "save-app-show-debug-info": (data, context) => {
    context.appSettings.setSync(`${GDB_GUI_PREFIX}showDebugInfo`, data as never);
  },
  "save-auto-symbol-loading": (data, context) => {
    context.appSettings.setSync(`${GDB_GUI_PREFIX}disableAutoSymbolLoading`, data as never);
  },
  "save-sections-view-options": (data, context) => {
    context.appSettings.setSync(
      `${GDB_GUI_PREFIX}sectionsView.showEmptySpace`,
      data.showEmptySpace as never,
    );
    context.appSettings.setSync(
      `${GDB_GUI_PREFIX}sectionsView.showLegend`,
      data.showLegend as never,
    );
  },
  "save-app-theme": (data, context) => {
    context.appSettings.setSync(`${GDB_GUI_PREFIX}applicationTheme`, data as never);
    setNativeThemeFromAppTheme(data);
  },
  "save-cmd-history": (data, context) => {
    context.appSettings.setSync("gdb.command.history", data as never);
  },
  "save-source-viewer-theme": (data, context) => {
    context.appSettings.setSync(`${GDB_GUI_PREFIX}sourceViewerTheme`, data as never);
  },
  "save-source-viewer-font-size": (data, context) => {
    context.appSettings.setSync(`${GDB_GUI_PREFIX}sourceViewerFontSize`, data as never);
  },
  "save-source-viewer-font-name": (data, context) => {
    context.appSettings.setSync(`${GDB_GUI_PREFIX}sourceViewerFontName`, data as never);
  },
  "save-dock-layout": (data, context, event) => {
    const payload = (data ?? {}) as {
      windowName?: string;
      layout?: unknown;
      sizeAndPosition?: unknown;
    };
    const layoutValue = payload.layout !== undefined ? payload.layout : (data as unknown);
    const senderWindow = event
      ? (BrowserWindow.fromWebContents(event.sender) ?? undefined)
      : undefined;
    const trackedWindowInfo = getTrackedWindowEntry(context, senderWindow);
    const layoutKey = trackedWindowInfo?.uniqueId ?? payload.windowName ?? "main";
    const layoutRoot = `${MAIN_WINDOW_LAYOUT_PREFIX}${layoutKey}`;

    if (layoutValue !== undefined) {
      context.appSettings.setSync(`${layoutRoot}.dockLayout`, layoutValue as never);
    }

    if (payload.windowName && trackedWindowInfo?.uniqueId && payload.windowName !== layoutKey) {
      context.appSettings.unsetSync(`${MAIN_WINDOW_LAYOUT_PREFIX}${payload.windowName}`);
    }

    const targetWindow = senderWindow ?? context.getMainWindow();
    if (
      !targetWindow ||
      (typeof targetWindow.isDestroyed === "function" && targetWindow.isDestroyed())
    ) {
      return;
    }

    context.appSettings.setSync(`${layoutRoot}.windowSize`, {
      ...targetWindow.getBounds(),
      fullscreen: targetWindow.fullScreen,
    } as never);
    context.multiWindowHub?.saveWindowInfo(data as never);
  },
  "save-grid-columns": (data, context) => {
    context.appSettings.setSync(
      `${GDB_GUI_PREFIX}gridColumns.${data.gridName}`,
      data.columns as never,
    );
  },
  "reset-grid-columns": (data, context) => {
    if (data) {
      context.appSettings.unsetSync(`${GDB_GUI_PREFIX}gridColumns.${data}`);
    } else {
      context.appSettings.unsetSync(`${GDB_GUI_PREFIX}gridColumns`);
    }
  },
};

function handleSaveSettings(
  msg: SaveSettingsRequest,
  context: IpcRegistrationContext,
  event?: IpcMainEvent,
): void {
  const handler = saveSettingsHandlers[msg.command];
  if (handler) {
    handler(msg.data as never, context, event);
  }
}

/**
 * Performs handle notify main as part of this module's public API.
 *
 * @remarks
 * Participates in main-process IPC wiring between renderer requests and backend services.
 *
 * @param msg - Message payload received from debugger output or renderer events.
 * @param context - Dependency container used to register handlers and access shared services.
 */
/**
 * Performs handleNotifyMain as part of this module's internal workflow.
 *
 * @param msg - msg parameter.
 * @param context - context parameter.
 * @returns The computed result produced by this operation.
 */
export function handleNotifyMain(
  msg: NotifyMainRequest,
  context: IpcRegistrationContext,
  event?: IpcMainEvent,
): void {
  switch (msg?.command) {
    case "connect-selected-connection":
      handleConnectSelectedConnection(msg, context);
      break;
    case "cancel-connection":
      handleCancelConnection(context);
      break;
    case "newWindow":
    case "new-window":
      handleNewWindow(msg, context);
      break;
    case "move-panel-to-new-window":
      handleMovePanelToNewWindow(msg, context, event);
      break;
    case "move-panel-to-window":
      handleMovePanelToWindow(msg, context, event);
      break;
    case "command-entry":
      sendNotifyRender(context, { command: "command-entry" });
      break;
    case "open-external":
      handleOpenExternal(msg);
      break;
    case "renderStart":
      debugLog("[startup] renderer-start");
      debugLog("Notifying GDB Interface that rendering is starting.");
      break;
    case "renderEnd":
      debugLog("[startup] renderer-end");
      debugLog("Notifying GDB Interface that rendering is complete.");
      sendNotifyRender(context, { command: "command-entry" });
      break;
    case "secondary-window-loaded":
      debugLog("Secondary window has loaded.");
      applySavedSecondaryWindowTitle(context, event);
      if (event) {
        const senderWindow = BrowserWindow.fromWebContents(event.sender) ?? undefined;
        const trackedTargetEntry = getTrackedWindowEntry(context, senderWindow);
        const targetUniqueId = trackedTargetEntry?.uniqueId;
        if (targetUniqueId) {
          const pendingMove = pendingPanelMoves.get(targetUniqueId);
          if (pendingMove) {
            const sourceEntry = context.multiWindowHub?.getWindowEntryByWebContentsId(
              pendingMove.sourceWebContentsId,
            );
            sendNotifyRenderToWindow(sourceEntry?.window, {
              command: "move-panel-from-window",
              data: { panelTitle: pendingMove.panelTitle },
            });
            sendNotifyRenderToWindow(senderWindow, {
              command: "move-panel-to-window",
              data: { panelTitle: pendingMove.panelTitle },
            });
            pendingPanelMoves.delete(targetUniqueId);
          }
        }
      }
      refreshDebuggerDataAfterPanelMove(context);
      break;
    default:
      handleSaveSettings(msg, context, event);
      break;
  }
}

let _dangerousCommandResolver: ((response: DangerousCommandResponse) => void) | null = null;
/**
 * Performs findMatchingDangerousCommand as part of this module's internal workflow.
 *
 * @param command - command parameter.
 * @param context - context parameter.
 * @returns The computed result produced by this operation.
 */

function findMatchingDangerousCommand(
  command: DebuggerCommand,
  context: IpcRegistrationContext,
): DangerousCommandEntry | undefined {
  if (typeof command !== "string") return undefined;
  const entries = context.appSettings.getSync("gdb.dangerousCommands") as
    | DangerousCommandEntry[]
    | undefined;
  if (!entries) return undefined;
  return entries.find((e) => command.trimStart().toLowerCase().startsWith(e.command.toLowerCase()));
}
/**
 * Performs saveDangerousCommandDefault as part of this module's internal workflow.
 *
 * @param commandPrefix - commandPrefix parameter.
 * @param answer - answer parameter.
 * @param context - context parameter.
 * @returns The computed result produced by this operation.
 */

function saveDangerousCommandDefault(
  commandPrefix: string,
  answer: "yes" | "no",
  context: IpcRegistrationContext,
): void {
  const entries =
    (context.appSettings.getSync("gdb.dangerousCommands") as DangerousCommandEntry[] | undefined) ??
    [];
  const idx = entries.findIndex((e) => e.command.toLowerCase() === commandPrefix.toLowerCase());
  if (idx >= 0) {
    entries[idx] = { ...entries[idx], defaultAnswer: answer };
  } else {
    entries.push({ command: commandPrefix, defaultAnswer: answer });
  }
  context.appSettings.setSync("gdb.dangerousCommands", entries as never);
}

/**
 * Registers ipc command handlers for the active runtime context.
 *
 * @remarks
 * Participates in main-process IPC wiring between renderer requests and backend services.
 *
 * @param context - Dependency container used to register handlers and access shared services.
 */
/**
 * Performs registerIpcCommandHandlers as part of this module's internal workflow.
 *
 * @param context - context parameter.
 * @returns The computed result produced by this operation.
 */
export function registerIpcCommandHandlers(context: IpcRegistrationContext): void {
  context.ipcMain.on(
    IPC_CHANNELS.rendererToMain.commands.app.notify,
    (event: IpcMainEvent, msg: NotifyMainRequest) => {
      handleNotifyMain(msg, context, event);
    },
  );

  context.ipcMain.handle(
    IPC_CHANNELS.rendererToMain.commands.debugger.send,
    async (_event: IpcMainInvokeEvent, command: DebuggerCommand) => {
      const dangerous = findMatchingDangerousCommand(command, context);

      if (!dangerous) {
        onGdbCommand(command, context);
        return;
      }

      if (dangerous.defaultAnswer === "yes") {
        onGdbCommand(command, context);
        return;
      }

      if (dangerous.defaultAnswer === "no") {
        return;
      }

      const response = await new Promise<DangerousCommandResponse>((resolve) => {
        _dangerousCommandResolver = resolve;
        context.getMainWindow().webContents.send(IPC_CHANNELS.mainToRenderer.notifications.render, {
          command: "confirm-dangerous-command",
          data: { commandText: command, reason: dangerous.reason },
        } satisfies NotifyRenderMessage);
      });

      if (response.remember) {
        saveDangerousCommandDefault(dangerous.command, response.answer, context);
      }

      if (response.allow) {
        onGdbCommand(command, context);
      }
    },
  );

  context.ipcMain.on(
    IPC_CHANNELS.rendererSend.dangerousCommandResponse,
    (_event: IpcMainEvent, response: DangerousCommandResponse) => {
      _dangerousCommandResolver?.(response);
      _dangerousCommandResolver = null;
    },
  );

  context.ipcMain.on(IPC_CHANNELS.rendererToMain.commands.debugger.sendControlD, () => {
    onGdbControlD(context);
  });
}

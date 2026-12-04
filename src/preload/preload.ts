/**
 * Preload script for Electron renderer process IPC bridge.
 *
 * @remarks
 * This module runs in a privileged Node.js context and uses {@link contextBridge} to safely expose
 * IPC communication methods to the renderer process. It bridges the main and renderer processes through
 * the `window.ipcToMain` API defined in {@link IElectronAPI}.
 *
 * **IMPORTANT**: This implementation must be kept in sync with {@link IElectronAPI} in `./interface.d.ts`
 * for proper TypeScript type checking and code completion in the renderer process.
 *
 * **Security**: contextBridge provides isolation between the privileged Node.js context and the
 * renderer process, preventing direct access to Node.js APIs while allowing controlled communication.
 *
 * @module preload/preload
 */
import { contextBridge, ipcRenderer } from "electron";
import {
  DangerousCommandResponse,
  DebuggerCommand,
  IPC_CHANNELS,
  NotifyMainRequest,
} from "../common/ipc-contracts";
import type { IElectronAPI } from "./interface";

/** @internal */
type IpcApiCore = Pick<
  IElectronAPI,
  "messages" | "notifications" | "debuggerData" | "queries" | "commands"
>;

/**
 * Subscribes to IPC messages from the main process.
 *
 * @template T - Type of data expected from the channel
 * @param channel - IPC channel name to subscribe to
 * @param callback - Function to invoke when messages are received
 * @returns Function to unsubscribe from the channel
 * @internal
 */
function subscribe<T>(channel: string, callback: (data: T) => void): () => void {
  const listener = (_event: Electron.IpcRendererEvent, value: T) => callback(value);
  ipcRenderer.on(channel, listener);
  return () => {
    ipcRenderer.removeListener(channel, listener);
  };
}

/**
 * Invokes a main process handler and waits for response.
 *
 * @param channel - IPC channel name to invoke
 * @returns Promise resolving to the handler response
 * @internal
 */
function invoke(channel: string) {
  return ipcRenderer.invoke(channel);
}

/**
 * Sends a message to the main process without expecting a response.
 *
 * @param channel - IPC channel name
 * @param value - Data to send
 * @internal
 */
function send(channel: string, value: unknown) {
  ipcRenderer.send(channel, value);
}

/**
 * IPC API exposed to the renderer process via contextBridge.
 * @internal
 */
const ipcApi: IpcApiCore = {
  messages: {
    console: (callback) => subscribe<string>(IPC_CHANNELS.mainToRenderer.console.message, callback),
    log: (callback) => subscribe<string>(IPC_CHANNELS.mainToRenderer.console.log, callback),
    error: (callback) => subscribe<string>(IPC_CHANNELS.mainToRenderer.console.error, callback),
    debug: (callback) => subscribe<string>(IPC_CHANNELS.mainToRenderer.console.debug, callback),
    html: (callback) => subscribe<string>(IPC_CHANNELS.mainToRenderer.console.html, callback),
  },
  notifications: {
    connectionStatus: (callback) =>
      subscribe(IPC_CHANNELS.mainToRenderer.notifications.connectionStatus, callback),
    render: (callback) => subscribe(IPC_CHANNELS.mainToRenderer.notifications.render, callback),
    themeChanged: (callback) =>
      subscribe(IPC_CHANNELS.mainToRenderer.notifications.themeChanged, callback),
  },
  debuggerData: {
    registers: (callback) =>
      subscribe(IPC_CHANNELS.mainToRenderer.debuggerData.registers, callback),
    stackFrames: (callback) =>
      subscribe(IPC_CHANNELS.mainToRenderer.debuggerData.stackFrames, callback),
    sourceFile: (callback) =>
      subscribe(IPC_CHANNELS.mainToRenderer.debuggerData.sourceFile, callback),
    locals: (callback) => subscribe(IPC_CHANNELS.mainToRenderer.debuggerData.locals, callback),
    threads: (callback) => subscribe(IPC_CHANNELS.mainToRenderer.debuggerData.threads, callback),
    breakpoints: (callback) =>
      subscribe(IPC_CHANNELS.mainToRenderer.debuggerData.breakpoints, callback),
    memory: (callback) => subscribe(IPC_CHANNELS.mainToRenderer.debuggerData.memory, callback),
    disassembly: (callback) =>
      subscribe(IPC_CHANNELS.mainToRenderer.debuggerData.disassembly, callback),
    functions: (callback) =>
      subscribe(IPC_CHANNELS.mainToRenderer.debuggerData.functions, callback),
  },
  queries: {
    app: {
      getSettings: () => invoke(IPC_CHANNELS.rendererToMain.queries.app.settings),
      getSystemFonts: () => invoke(IPC_CHANNELS.rendererToMain.queries.app.systemFonts),
      getVersionInfo: () => invoke(IPC_CHANNELS.rendererToMain.queries.app.versionInfo),
      getOpenWindowTitles: () => invoke(IPC_CHANNELS.rendererToMain.queries.app.openWindowTitles),
    },
    environment: {
      getWslDistrobutions: () =>
        invoke(IPC_CHANNELS.rendererToMain.queries.environment.wslDistributions),
    },
    debugger: {
      getFunctionNames: () => invoke(IPC_CHANNELS.rendererToMain.queries.debugger.functionNames),
      queryVarAtPosition: (sourceFile: string, line: number, col: number) =>
        ipcRenderer.invoke(
          IPC_CHANNELS.rendererToMain.queries.debugger.varAtPosition,
          sourceFile,
          line,
          col,
        ),
      getVarByName: (sourceFile: string, varName: string) =>
        ipcRenderer.invoke(
          IPC_CHANNELS.rendererToMain.queries.debugger.varByName,
          sourceFile,
          varName,
        ),
      evaluateExpression: (expr: string) =>
        ipcRenderer.invoke(IPC_CHANNELS.rendererToMain.queries.debugger.evaluateExpression, expr),
      getSectionData: () => invoke(IPC_CHANNELS.rendererToMain.queries.debugger.sections),
      showSourceAt: (fileName: string, line: string) =>
        ipcRenderer.invoke(
          IPC_CHANNELS.rendererToMain.queries.debugger.showSourceAt,
          fileName,
          line,
        ),
    },
  },
  commands: {
    debugger: {
      sendGdbCommand: (command: DebuggerCommand) =>
        ipcRenderer.invoke(IPC_CHANNELS.rendererToMain.commands.debugger.send, command),
      sendControlD: () => send(IPC_CHANNELS.rendererToMain.commands.debugger.sendControlD, null),
      respondToDangerousCommand: (response: DangerousCommandResponse) =>
        send(IPC_CHANNELS.rendererSend.dangerousCommandResponse, response),
    },
    app: {
      notifyMain: (command: NotifyMainRequest) =>
        send(IPC_CHANNELS.rendererToMain.commands.app.notify, command),
    },
  },
};

contextBridge.exposeInMainWorld("ipcToMain", {
  ...ipcApi,
  consoleMessage: ipcApi.messages.console,
  logMessage: ipcApi.messages.log,
  errorMessage: ipcApi.messages.error,
  debugMessage: ipcApi.messages.debug,
  htmlMessage: ipcApi.messages.html,
  connectionStatus: ipcApi.notifications.connectionStatus,
  notifyRender: ipcApi.notifications.render,
  dataRegisters: ipcApi.debuggerData.registers,
  stackFrames: ipcApi.debuggerData.stackFrames,
  sourceFile: ipcApi.debuggerData.sourceFile,
  dataLocals: ipcApi.debuggerData.locals,
  dataThreads: ipcApi.debuggerData.threads,
  dataBrkPts: ipcApi.debuggerData.breakpoints,
  dataMemory: ipcApi.debuggerData.memory,
  dataDisasm: ipcApi.debuggerData.disassembly,
  dataFunctions: ipcApi.debuggerData.functions,
  getSettings: ipcApi.queries.app.getSettings,
  getSystemFonts: ipcApi.queries.app.getSystemFonts,
  getVersionInfo: ipcApi.queries.app.getVersionInfo,
  getOpenWindowTitles: ipcApi.queries.app.getOpenWindowTitles,
  getWslDistrobutions: ipcApi.queries.environment.getWslDistrobutions,
  getFunctionNames: ipcApi.queries.debugger.getFunctionNames,
  sendGdbCommand: ipcApi.commands.debugger.sendGdbCommand,
  sendControlD: ipcApi.commands.debugger.sendControlD,
  respondToDangerousCommand: ipcApi.commands.debugger.respondToDangerousCommand,
  notifyMain: ipcApi.commands.app.notifyMain,
});

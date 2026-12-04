/**
 * TypeScript declarations for the Electron IPC API exposed to the renderer process.
 *
 * @remarks
 * Exported symbols include {@link IElectronAPI}. This module defines the complete type contract for
 * main-renderer communication. Keep this module focused on one cohesive concern to reduce cross-layer coupling.
 *
 * **IMPORTANT**: This interface must be kept in sync with {@link preload.ts} to ensure type safety.
 *
 * @module preload/interface
 */
import {
  gdbAsmRow,
  gdbBreakpoint,
  gdbFunction,
  gdbRegisters,
  gdbShowSourceInfo,
  gdbStackFrame,
  gdbSymbolFiles,
  gdbThread,
  gdbThreadGroup,
  gdbVarLocation,
} from "../common/gdb-state-types";
import {
  DangerousCommandResponse,
  DebuggerCommand,
  NotifyMainRequest,
  NotifyRenderMessage,
} from "../common/ipc-contracts";
import {
  MemoryData,
  WslDistro,
  ConnectionStatusPayload,
  OpenWindowTitle,
} from "../common/ipc-data-types";
import { ILocal } from "../common/local-view";
import { GdbSettings } from "../common/settings-types";

/** Callback function to unsubscribe from an event */
type Unsubscribe = () => void;
/** Generic callback for receiving values */
type ValueCallback<T> = (data: T) => void;
/** Callback specifically for console/text messages */
type ConsoleCallback = ValueCallback<string>;
/** Payload when native theme changes */
type ThemeChangedPayload = { shouldUseDarkColors: boolean };
/** Payload containing thread and thread group maps */
type ThreadsPayload = { th: Map<string, gdbThread>; grp: Map<string, gdbThreadGroup> };

/**
 * Electron IPC API interface exposed to the renderer process via contextBridge.
 *
 * @remarks
 * This interface defines all communication channels between the main and renderer processes.
 * Each subscription method returns an unsubscribe function to remove the event listener.
 * Query methods return Promises that resolve with the requested data.
 * Command methods send data or instructions to the main process.
 *
 * Access this API in the renderer via `window.ipcToMain` (defined in preload.ts).
 *
 * @public
 */
export interface IElectronAPI {
  /**
   * Console output stream subscriptions from the GDB debugger.
   * @public
   */
  messages: {
    /** Subscribes to console output messages */
    console: (callback: ConsoleCallback) => Unsubscribe;
    /** Subscribes to log output messages */
    log: (callback: ConsoleCallback) => Unsubscribe;
    /** Subscribes to error output messages */
    error: (callback: ConsoleCallback) => Unsubscribe;
    /** Subscribes to debug output messages */
    debug: (callback: ConsoleCallback) => Unsubscribe;
    /** Subscribes to HTML-formatted output messages */
    html: (callback: ConsoleCallback) => Unsubscribe;
  };

  /**
   * Application and connection notifications from main process.
   * @public
   */
  notifications: {
    /** Connection status changes (connecting, connected, disconnected, etc.) */
    connectionStatus: (callback: ValueCallback<ConnectionStatusPayload>) => Unsubscribe;
    /** UI command notifications (open dialogs, update state, etc.) */
    render: (callback: ValueCallback<NotifyRenderMessage>) => Unsubscribe;
    /** Native system theme changes (light/dark mode) */
    themeChanged: (callback: ValueCallback<ThemeChangedPayload>) => Unsubscribe;
  };

  /**
   * Debugger state and data updates from GDB.
   * @public
   */
  debuggerData: {
    /** CPU register values */
    registers: (callback: ValueCallback<Map<string, gdbRegisters>>) => Unsubscribe;
    /** Call stack frames */
    stackFrames: (callback: ValueCallback<gdbStackFrame[]>) => Unsubscribe;
    /** Current source file and location information */
    sourceFile: (callback: ValueCallback<gdbShowSourceInfo>) => Unsubscribe;
    /** Local variables at current scope */
    locals: (callback: ValueCallback<ILocal[] | undefined>) => Unsubscribe;
    /** Active threads and thread groups */
    threads: (callback: ValueCallback<ThreadsPayload>) => Unsubscribe;
    /** Active breakpoints */
    breakpoints: (callback: ValueCallback<Map<string, gdbBreakpoint>>) => Unsubscribe;
    /** Memory contents at specified address */
    memory: (callback: ValueCallback<MemoryData>) => Unsubscribe;
    /** Disassembled code and instructions */
    disassembly: (callback: ValueCallback<gdbAsmRow[]>) => Unsubscribe;
    /** Available functions in loaded symbols */
    functions: (callback: ValueCallback<gdbFunction[]>) => Unsubscribe;
  };

  /**
   * Request-response query methods for data from main process.
   * @public
   */
  queries: {
    app: {
      /** Gets the current application settings */
      getSettings: () => Promise<GdbSettings>;
      /** Gets list of available system fonts */
      getSystemFonts: () => Promise<string[]>;
      /** Gets version and build information */
      getVersionInfo: () => Promise<Map<string, unknown>>;
      /** Gets list of open window titles */
      getOpenWindowTitles: () => Promise<OpenWindowTitle[]>;
    };
    environment: {
      /** Gets list of WSL (Windows Subsystem for Linux) distributions */
      getWslDistrobutions: () => Promise<WslDistro[]>;
    };
    debugger: {
      /** Gets all function names from loaded symbols */
      getFunctionNames: () => Promise<gdbFunction[]>;
      /** Gets variable at specified source position */
      queryVarAtPosition: (
        sourceFile: string,
        line: number,
        col: number,
      ) => Promise<gdbVarLocation | undefined>;
      /** Gets variable by name in current scope */
      getVarByName: (sourceFile: string, varName: string) => Promise<gdbVarLocation | undefined>;
      /** Evaluates an expression in the debugger */
      evaluateExpression: (expr: string) => Promise<string | undefined>;
      /** Gets executable sections data */
      getSectionData: () => Promise<gdbSymbolFiles>;
      /** Gets source file information at specified location */
      showSourceAt: (fileName: string, line: string) => Promise<gdbShowSourceInfo>;
    };
  };

  /**
   * Command methods to send actions to the main process.
   * @public
   */
  commands: {
    debugger: {
      /** Sends a GDB command to the debugger */
      sendGdbCommand: (command: DebuggerCommand) => Promise<void>;
      /** Sends Ctrl+D signal to GDB */
      sendControlD: () => void;
      /** Responds to a dangerous command confirmation prompt */
      respondToDangerousCommand: (response: DangerousCommandResponse) => void;
    };
    app: {
      notifyMain: (command: NotifyMainRequest) => void;
    };
  };

  // === Message Channels (Main -> Renderer) ===

  /**
   * Registers a callback for console messages from the main process.
   * @param callback - Function to handle console messages
   * @returns Cleanup function to remove the listener
   */
  consoleMessage: (callback: ConsoleCallback) => Unsubscribe;

  /**
   * Registers a callback for log messages from the main process.
   * @param callback - Function to handle log messages
   * @returns Cleanup function to remove the listener
   */
  logMessage: (callback: ConsoleCallback) => Unsubscribe;

  /**
   * Registers a callback for error messages from the main process.
   * @param callback - Function to handle error messages
   * @returns Cleanup function to remove the listener
   */
  errorMessage: (callback: ConsoleCallback) => Unsubscribe;

  /**
   * Registers a callback for debug messages from the main process.
   * @param callback - Function to handle debug messages
   * @returns Cleanup function to remove the listener
   */
  debugMessage: (callback: ConsoleCallback) => Unsubscribe;

  /**
   * Registers a callback for html content from the main process.
   * @param callback - Function to handle html content
   * @returns Cleanup function to remove the listener
   */
  htmlMessage: (callback: ConsoleCallback) => Unsubscribe;

  /**
   * Registers a callback for connection status updates during GDB connection setup.
   * @param callback - Function to handle connection status changes
   * @returns Cleanup function to remove the listener
   */
  connectionStatus: (callback: ValueCallback<ConnectionStatusPayload>) => Unsubscribe;

  /**
   * Registers a callback for general notifications from main to renderer process.
   * @param callback - Function to handle notification messages
   * @returns Cleanup function to remove the listener
   */
  notifyRender: (callback: ValueCallback<NotifyRenderMessage>) => Unsubscribe;

  // === GDB Data Channels (Main -> Renderer) ===

  /**
   * Registers a callback for CPU register data updates from GDB.
   * @param callback - Function to handle register data
   * @returns Cleanup function to remove the listener
   */
  dataRegisters: (callback: ValueCallback<Map<string, gdbRegisters>>) => Unsubscribe;

  /**
   * Registers a callback for call stack frame updates from GDB.
   * @param callback - Function to handle stack frame data
   * @returns Cleanup function to remove the listener
   */
  stackFrames: (callback: ValueCallback<gdbStackFrame[]>) => Unsubscribe;

  /**
   * Registers a callback for source file content and location updates from GDB.
   * @param callback - Function to handle source file data
   * @returns Cleanup function to remove the listener
   */
  sourceFile: (callback: ValueCallback<gdbShowSourceInfo>) => Unsubscribe;

  /**
   * Registers a callback for local variable data updates from GDB.
   * @param callback - Function to handle local variables data
   * @returns Cleanup function to remove the listener
   */
  dataLocals: (callback: ValueCallback<Local[] | undefined>) => Unsubscribe;

  /**
   * Registers a callback for thread information updates from GDB.
   * @param callback - Function to handle thread data
   * @returns Cleanup function to remove the listener
   */
  dataThreads: (callback: ValueCallback<ThreadsPayload>) => Unsubscribe;

  /**
   * Registers a callback for breakpoint data updates from GDB.
   * @param callback - Function to handle breakpoint map data
   * @returns Cleanup function to remove the listener
   */
  dataBrkPts: (callback: ValueCallback<Map<string, gdbBreakpoint>>) => Unsubscribe;

  /**
   * Registers a callback for memory content updates from GDB.
   * @param callback - Function to handle memory data
   * @returns Cleanup function to remove the listener
   */
  dataMemory: (callback: ValueCallback<MemoryData>) => Unsubscribe;

  /**
   * Registers a callback for disassembled code updates from GDB.
   * @param callback - Function to handle disassembly data
   * @returns Cleanup function to remove the listener
   */
  dataDisasm: (callback: ValueCallback<gdbAsmRow[]>) => Unsubscribe;

  /**
   * Registers a callback for function symbol information from GDB.
   * @param callback - Function to handle function data
   * @returns Cleanup function to remove the listener
   */
  dataFunctions: (callback: ValueCallback<gdbFunction[]>) => Unsubscribe;

  // === Commands (Renderer -> Main) ===

  /**
   * Retrieves application settings from the main process.
   * @returns Settings object
   */
  getSettings: () => Promise<GdbSettings>;

  /**
   * Retrieves the list of system fonts available for the UI.
   * @returns Promise resolving to an array of font names
   */
  getSystemFonts: () => Promise<string[]>;

  /**
   * Retrieves version information for the application and its components.
   * @returns Promise resolving to a map of version data
   */
  getVersionInfo: () => Promise<Map<string, unknown>>;

  /**
   * Retrieves titles for open application windows excluding the current window context.
   * @returns Promise resolving to open-window title entries
   */
  getOpenWindowTitles: () => Promise<OpenWindowTitle[]>;

  /**
   * Retrieves available WSL distributions from the main process.
   * @returns Promise resolving to an array of WSL distribution names
   */
  getWslDistrobutions: () => Promise<WslDistro[]>;

  /**
   * Retrieves function symbol names from the main process.
   * @returns Promise resolving to debugger function metadata
   */
  getFunctionNames: () => Promise<gdbFunction[]>;

  /**
   * Sends a GDB MI command to the debugger.
   * @param command - The GDB MI command string to execute
   */
  sendGdbCommand: (command: string) => Promise<void>;

  /**
   * Sends Ctrl+D (EOT) to GDB.
   */
  sendControlD: () => void;

  /**
   * Responds to a dangerous command confirmation request from the main process.
   * @param response - The user's allow/deny decision and whether to remember it
   */
  respondToDangerousCommand: (response: DangerousCommandResponse) => void;

  /**
   * Sends a general notification/command to the main process.
   * @param command - The notification data to send
   */
  notifyMain: (command: NotifyMainRequest) => void;
}

/**
 * Global type augmentation to make the IPC API available on the window object.
 * This allows renderer process code to access IPC methods via window.ipcToMain.
 */
declare global {
  interface Window {
    /** IPC communication bridge to the main Electron process */
    ipcToMain: IElectronAPI;
  }
}

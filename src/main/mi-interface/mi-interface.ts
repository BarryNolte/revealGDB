/**
 * Implements GDB/MI (Machine Interface) processing for debugger state management.
 *
 * @remarks
 * Exported symbols include {@link GdbCommandInterface}, {@link gdbShowSourceInfo}, and {@link miInterface}.
 * This module sits on the debugger data path, translating GDB/MI records into typed stores and notifications.
 * It orchestrates connection management, command execution, and output processing.
 *
 * @module main/mi-interface/mi-interface
 */
import { EventEmitter } from "events";
import { SelectedConnection } from "../../common/gdb-common";
import { AppSettings } from "../app-settings";
import { ConnectionNotifier } from "../utilities/ConnectionNotifier";
import { GdbConnector, OutputAvailableEventArgs } from "./gdb-connector/gdb-connector";
import { gdbConnectorIdfOnWsl } from "./gdb-connector/gdb-connector-general";
import { GdbOutputCapture } from "./gdb-parsers/gdb-output-capture";
import { gdbStateDatabase } from "./gdb-state-database/gdbStateDatabase";
import { gdbShowSourceInfo, MiOutputProcessor } from "./mi-output-processor";
import { DEBUG_STREAM, ERROR_STREAM, HTML_STREAM } from "./mi-stream-events";

export type { gdbShowSourceInfo };

/**
 * Interface for executing debugger control commands.
 *
 * @remarks
 * Provides a high-level API for debugger control independent of the underlying MI protocol.
 *
 * @public
 */
export interface GdbCommandInterface {
  /** Continues execution of the debugged program */
  continueExecution(): void;
  /** Steps over the current source line */
  stepOver(): void;
  /** Steps into the current source line */
  stepInto(): void;
  /** Steps out of the current function */
  stepOut(): void;
  /** Pauses execution of the debugged program */
  pauseExecution(): void;
  /** Stops debugging and disconnects from the debugger */
  stopDebugging(): void;
  /** Sends Ctrl+D (EOF) signal to the debugger */
  sendControlD(): void;
  /** Executes an arbitrary GDB command */
  runCommand(command: string): void;
}

/**
 * GDB/MI interface for managing debugger communication and state.
 *
 * @remarks
 * This class extends EventEmitter to broadcast debugger state changes.
 * It manages the connection to GDB, routes output to handlers, and maintains
 * the debugger state database that tracks threads, breakpoints, variables, etc.
 *
 * @public
 */
export class miInterface extends EventEmitter implements GdbCommandInterface {
  /** Counter for debug message sequencing */
  private static lnum: number = 0;
  /** Active GDB connector instance */
  private conn: GdbConnector | null = null;
  /** Debugger state database */
  readonly gdbDB: gdbStateDatabase = new gdbStateDatabase();
  /** Flag indicating if an expression evaluation is in progress */
  public evaluatingExpression: boolean = false;
  /** Captures multi-line MI outputs (e.g., symbol files, function list) */
  private outputCapture: GdbOutputCapture = new GdbOutputCapture(this.gdbDB);
  /** Processor for MI output events */
  private readonly outputProcessor: MiOutputProcessor = new MiOutputProcessor({
    gdbDB: this.gdbDB,
    emit: (eventName: string, ...args: unknown[]) => {
      this.emit(eventName, ...args);
    },
    send: (data: string) => {
      this.send(data);
    },
    getEvaluatingExpression: () => this.evaluatingExpression,
    runOnStopped: () => {
      this.onStopped.forEach((cmd) => this.runCommand(cmd));
    },
  });

  /** Commands to run after GDB startup completes */
  public onStartup: string[] = ["-list-features", "-data-list-register-names"];
  /** Commands to run when GDB stops at a breakpoint or pauses */
  public onStopped: string[] = [
    "-data-list-register-values x",
    "-stack-list-frames",
    "-stack-list-locals 1",
    "-thread-info",
  ];

  /**
   * Constructs a new miInterface instance.
   * @public
   */
  constructor() {
    super();
    this.gdbDB.on(ERROR_STREAM, (line: string) => {
      this.emit(ERROR_STREAM, line);
    });
    this.gdbDB.on(HTML_STREAM, (html: string) => {
      this.emit(HTML_STREAM, html);
    });
  }

  /**
   * Connects to GDB with the specified connection configuration.
   *
   * @remarks
   * Establishes the GDB connection, sets up event handlers, and initializes the debugger session.
   * Participates in the MI processing pipeline that updates debugger state and notifications.
   *
   * @param selectedConnection - Connection configuration to use
   * @returns True if connection succeeds; otherwise false
   * @public
   */
  connect(selectedConnection: SelectedConnection): boolean {
    ConnectionNotifier.getInstance().startWatchingConsole();
    this.conn = new gdbConnectorIdfOnWsl(this.gdbDB);

    this.conn.on("gdb-exit", () => {
      // Connection terminated
    });

    this.conn.on("gdb-data", (args: OutputAvailableEventArgs): void => {
      this.sendOutputToHandler(args);
    });

    this.conn.on("gdb-error", (args: OutputAvailableEventArgs) => {
      this.sendOutputToHandler(args);
    });

    this.conn.on("gdb-end", (code: number | null, signal: string | null) => {
      this.emit("gdb-end", code, signal);
    });

    this.conn.on("gdb-input", (input: string) => {
      this.emit("gdb-input", input);
    });

    this.on("gdb-idle", () => {
      // GDB is idle and ready for input
    });

    return this.conn.Start(selectedConnection);
  }

  /**
   * Routes GDB output to the appropriate handler.
   *
   * @remarks
   * Processes output from GDB, routes to output processor and captures multi-line output as needed.
   *
   * @param args - Output event arguments from GDB
   * @internal
   */
  private sendOutputToHandler(args: OutputAvailableEventArgs) {
    if (AppSettings.getSync("gdb.gui.showDebugInfo") as boolean) {
      this.emit(
        DEBUG_STREAM,
        `GDB Data (${miInterface.lnum++}): ${args.Output} ${args.Output.endsWith("\n")}`,
      );
    }
    void this.outputProcessor.handleDataChunk(args.Output, (line: string) => {
      return this.outputCapture.CaptureLine(line);
    });
  }

  /**
   * Disconnects from GDB and cleans up resources.
   *
   * @remarks
   * Closes the GDB connection and stops monitoring console output.
   *
   * @public
   */
  disconnect(): void {
    ConnectionNotifier.getInstance().endWatchingConsole();

    if (this.conn) {
      this.conn.removeAllListeners();
      this.conn.End();
      this.conn = null;
    }
  }

  /**
   * Sends data to GDB.
   *
   * @remarks
   * Participates in the MI processing pipeline that updates debugger state and notifications.
   *
   * @param data - Structured payload consumed by this operation.
   */
  send(data: string): void {
    if (AppSettings.getSync("gdb.gui.showDebugInfo") as boolean) {
      this.emit(DEBUG_STREAM, data);
    }
    this.conn?.Send(data);
  }

  /**
   * Sends raw data to the debugger stdin without automatic line termination.
   *
   * @param data - Raw bytes/characters to forward directly to GDB.
   */
  sendRaw(data: string): void {
    if (AppSettings.getSync("gdb.gui.showDebugInfo") as boolean) {
      this.emit(DEBUG_STREAM, `raw:${JSON.stringify(data)}`);
    }
    this.conn?.SendRaw(data);
  }

  /**
   * Performs continue execution as part of this module's public API.
   *
   * @remarks
   * Participates in the MI processing pipeline that updates debugger state and notifications.
   */
  public continueExecution(): void {
    this.send("continue");
  }

  /**
   * Performs step over as part of this module's public API.
   *
   * @remarks
   * Participates in the MI processing pipeline that updates debugger state and notifications.
   */
  public stepOver(): void {
    this.send("next");
  }

  /**
   * Performs step into as part of this module's public API.
   *
   * @remarks
   * Participates in the MI processing pipeline that updates debugger state and notifications.
   */
  public stepInto(): void {
    this.send("step");
  }

  /**
   * Performs step out as part of this module's public API.
   *
   * @remarks
   * Participates in the MI processing pipeline that updates debugger state and notifications.
   */
  public stepOut(): void {
    this.send("finish");
  }

  /**
   * Performs pause execution as part of this module's public API.
   *
   * @remarks
   * Participates in the MI processing pipeline that updates debugger state and notifications.
   */
  public pauseExecution(): void {
    this.send("signal SIGINT");
  }

  /**
   * Stops debugging for the current workflow.
   *
   * @remarks
   * Participates in the MI processing pipeline that updates debugger state and notifications.
   */
  public stopDebugging(): void {
    this.send("kill");
  }

  /**
   * Sends Ctrl+D (EOT) to the active GDB process.
   */
  public sendControlD(): void {
    this.sendRaw("\u0004");
  }

  /**
   * Performs run command as part of this module's public API.
   *
   * @remarks
   * Participates in the MI processing pipeline that updates debugger state and notifications.
   *
   * @param command - Debugger command text or command descriptor to execute.
   */
  public runCommand(command: string): void {
    this.send(command);
  }

  /**
   * Parses input into raw output data.
   *
   * @remarks
   * Participates in the MI processing pipeline that updates debugger state and notifications. Performs asynchronous work and should be used with completion ordering in mind.
   *
   * @param output - Value for `output` consumed by this operation.
   * @returns A promise that resolves with the computed result after asynchronous processing completes.
   */
  public parseRawOutput(output: string): Promise<boolean> {
    return this.outputProcessor.parseRawOutput(output);
  }

  /**
   * Parses input into notify async record data.
   *
   * @remarks
   * Participates in the MI processing pipeline that updates debugger state and notifications. Performs asynchronous work and should be used with completion ordering in mind.
   *
   * @param output - Value for `output` consumed by this operation.
   * @returns A promise that resolves with the computed result after asynchronous processing completes.
   */
  public parseNotifyAsyncRecord(output: string): boolean {
    return this.outputProcessor.parseNotifyAsyncRecord(output);
  }

  /**
   * Parses input into result record data.
   *
   * @remarks
   * Participates in the MI processing pipeline that updates debugger state and notifications. Performs asynchronous work and should be used with completion ordering in mind.
   *
   * @param output - Value for `output` consumed by this operation.
   * @returns A promise that resolves with the computed result after asynchronous processing completes.
   */
  public parseResultRecord(output: string): Promise<boolean> {
    return this.outputProcessor.parseResultRecord(output);
  }
  /**
   * Parses input into exec async record data.
   *
   * @remarks
   * Participates in the MI processing pipeline that updates debugger state and notifications.
   *
   * @param output - Value for `output` consumed by this operation.
   * @returns True when the operation succeeds; otherwise false.
   */
  public parseExecAsyncRecord(output: string): boolean {
    return this.outputProcessor.parseExecAsyncRecord(output);
  }

  /**
   * Parses input into target stream data.
   *
   * @remarks
   * Participates in the MI processing pipeline that updates debugger state and notifications.
   *
   * @param output - Value for `output` consumed by this operation.
   * @returns True when the operation succeeds; otherwise false.
   */
  public parseTargetStream(output: string): boolean {
    return this.outputProcessor.parseTargetStream(output);
  }

  /**
   * Parses input into log stream data.
   *
   * @remarks
   * Participates in the MI processing pipeline that updates debugger state and notifications.
   *
   * @param output - Value for `output` consumed by this operation.
   * @returns True when the operation succeeds; otherwise false.
   */
  public parseLogStream(output: string): boolean {
    return this.outputProcessor.parseLogStream(output);
  }

  /**
   * Parses input into console stream data.
   *
   * @remarks
   * Participates in the MI processing pipeline that updates debugger state and notifications.
   *
   * @param output - Value for `output` consumed by this operation.
   * @returns True when the operation succeeds; otherwise false.
   */
  public parseConsoleStream(output: string): boolean {
    return this.outputProcessor.parseConsoleStream(output);
  }

  /**
   * Evaluates an expression in the current GDB context and returns its value.
   *
   * @param expr - The expression to evaluate (e.g. a variable name).
   * @returns The value string from GDB, or undefined if GDB is not running or times out.
   */
  public evaluateExpression(expr: string): Promise<string | undefined> {
    return new Promise((resolve) => {
      /**
       * Performs cleanup as part of this module's internal workflow.
       *
       * @returns The computed result produced by this operation.
       */
      const cleanup = () => {
        clearTimeout(timeout);
        this.evaluatingExpression = false;
        this.removeListener("value-evaluated", valueHandler);
        this.removeListener("expression-error", errorHandler);
      };

      const timeout = setTimeout(() => {
        cleanup();
        resolve(undefined);
      }, 2000);
      /**
       * Performs valueHandler as part of this module's internal workflow.
       *
       * @param value - value parameter.
       * @returns The computed result produced by this operation.
       */

      const valueHandler = (value: string) => {
        cleanup();
        resolve(value);
      };
      /**
       * Performs errorHandler as part of this module's internal workflow.
       *
       * @returns The computed result produced by this operation.
       */

      const errorHandler = () => {
        cleanup();
        resolve(undefined);
      };

      this.once("value-evaluated", valueHandler);
      this.once("expression-error", errorHandler);
      this.evaluatingExpression = true;
      this.send(`-data-evaluate-expression "${expr}"`);
    });
  }
}

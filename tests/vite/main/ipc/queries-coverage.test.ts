/**
 * Comprehensive branch coverage tests for queries.ts
 *
 * @remarks
 * Tests all conditional paths in IPC query handlers, focusing on
 * branch coverage for error conditions, edge cases, and filter logic.
 */

import { describe, expect, it, vi } from "vitest";
import { IPC_CHANNELS } from "../../../../src/common/ipc-contracts";
import { registerIpcQueryHandlers } from "../../../../src/main/ipc/queries";
import { WslUtilities } from "../../../../src/main/utilities/wsl-utilities";
import { createIpcRegistrationHarness } from "../../../helpers/ipc-test-harness";

vi.mock("../../../../src/main/utilities/wsl-utilities", () => ({
  WslUtilities: {
    getWslDistributions: vi.fn(() => []),
  },
}));

vi.mock("../../../../src/main/ipc-sender", () => ({
  sendToAllRenderers: vi.fn(),
  sendToRenderer: vi.fn(),
}));

describe("queries.ts - comprehensive branch coverage", () => {
  describe("openWindowTitles handler - branch coverage", () => {
    it("filters out sender window and devtools window correctly", async () => {
      const { context, ipcMain } = createIpcRegistrationHarness({
        multiWindowHub: {
          listOpenWindows: vi.fn().mockReturnValue([
            { webContentsId: 1, uniqueId: "main", title: "Main Window" },
            { webContentsId: 2, uniqueId: "devtools", title: "DevTools" },
            { webContentsId: 3, uniqueId: "secondary", title: "Secondary" },
          ]),
        },
      });

      registerIpcQueryHandlers(context);

      const handler = ipcMain.handle.mock.calls.find(
        ([ch]) => ch === IPC_CHANNELS.rendererToMain.queries.app.openWindowTitles,
      )?.[1];

      const mockEvent = { sender: { id: 1 } };
      const result = await handler(mockEvent);

      expect(result).toEqual([{ uniqueId: "secondary", title: "Secondary" }]);
    });

    it("returns empty list when only sender and devtools are open", async () => {
      const { context, ipcMain } = createIpcRegistrationHarness({
        multiWindowHub: {
          listOpenWindows: vi.fn().mockReturnValue([
            { webContentsId: 1, uniqueId: "main", title: "Main" },
            { webContentsId: 2, uniqueId: "devtools", title: "DevTools" },
          ]),
        },
      });

      registerIpcQueryHandlers(context);

      const handler = ipcMain.handle.mock.calls.find(
        ([ch]) => ch === IPC_CHANNELS.rendererToMain.queries.app.openWindowTitles,
      )?.[1];

      const mockEvent = { sender: { id: 1 } };
      const result = await handler(mockEvent);

      expect(result).toEqual([]);
    });

    it("handles undefined multiWindowHub gracefully", async () => {
      const { context, ipcMain } = createIpcRegistrationHarness({
        multiWindowHub: undefined,
      });

      registerIpcQueryHandlers(context);

      const handler = ipcMain.handle.mock.calls.find(
        ([ch]) => ch === IPC_CHANNELS.rendererToMain.queries.app.openWindowTitles,
      )?.[1];

      const mockEvent = { sender: { id: 1 } };
      const result = await handler(mockEvent);

      expect(result).toEqual([]);
    });

    it("includes all non-sender windows in result", async () => {
      const { context, ipcMain } = createIpcRegistrationHarness({
        multiWindowHub: {
          listOpenWindows: vi.fn().mockReturnValue([
            { webContentsId: 1, uniqueId: "win1", title: "Window 1" },
            { webContentsId: 2, uniqueId: "win2", title: "Window 2" },
            { webContentsId: 3, uniqueId: "win3", title: "Window 3" },
            { webContentsId: 4, uniqueId: "win4", title: "Window 4" },
          ]),
        },
      });

      registerIpcQueryHandlers(context);

      const handler = ipcMain.handle.mock.calls.find(
        ([ch]) => ch === IPC_CHANNELS.rendererToMain.queries.app.openWindowTitles,
      )?.[1];

      const mockEvent = { sender: { id: 2 } };
      const result = await handler(mockEvent);

      expect(result).toHaveLength(3);
      expect(result.map((w) => w.title)).not.toContain("Window 2");
      expect(result.map((w) => w.uniqueId)).toEqual(["win1", "win3", "win4"]);
    });

    it("matches sender window only by webContentsId", async () => {
      const { context, ipcMain } = createIpcRegistrationHarness({
        multiWindowHub: {
          listOpenWindows: vi.fn().mockReturnValue([
            { webContentsId: 1, uniqueId: "id1", title: "Title1" },
            { webContentsId: 2, uniqueId: "id2", title: "Title2" },
            { webContentsId: 3, uniqueId: "id3", title: "Title3" },
          ]),
        },
      });

      registerIpcQueryHandlers(context);

      const handler = ipcMain.handle.mock.calls.find(
        ([ch]) => ch === IPC_CHANNELS.rendererToMain.queries.app.openWindowTitles,
      )?.[1];

      const mockEvent = { sender: { id: 3 } };
      const result = await handler(mockEvent);

      expect(result.map((w) => w.uniqueId)).toEqual(["id1", "id2"]);
    });

    it("devtools window is filtered by uniqueId regardless of webContentsId", async () => {
      const { context, ipcMain } = createIpcRegistrationHarness({
        multiWindowHub: {
          listOpenWindows: vi.fn().mockReturnValue([
            { webContentsId: 1, uniqueId: "normal", title: "Normal" },
            { webContentsId: 5, uniqueId: "devtools", title: "DevTools" },
            { webContentsId: 2, uniqueId: "other", title: "Other" },
          ]),
        },
      });

      registerIpcQueryHandlers(context);

      const handler = ipcMain.handle.mock.calls.find(
        ([ch]) => ch === IPC_CHANNELS.rendererToMain.queries.app.openWindowTitles,
      )?.[1];

      const mockEvent = { sender: { id: 1 } };
      const result = await handler(mockEvent);

      expect(result.map((w) => w.uniqueId)).toEqual(["other"]);
    });
  });

  describe("getSettings handler - retry logic branch coverage", () => {
    it("returns settings on first try if successful", async () => {
      vi.useFakeTimers();

      const getSync = vi.fn().mockReturnValue({ theme: "Light" });
      const { context, ipcMain } = createIpcRegistrationHarness({
        appSettings: { getSync },
      });

      registerIpcQueryHandlers(context);

      const handler = ipcMain.handle.mock.calls.find(
        ([ch]) => ch === IPC_CHANNELS.rendererToMain.queries.app.settings,
      )?.[1];

      const promise = handler();
      await vi.runAllTimersAsync();
      const result = await promise;

      expect(result).toEqual({ theme: "Light" });
      expect(getSync).toHaveBeenCalledTimes(1);

      vi.useRealTimers();
    });

    it("retries with exponential backoff on failure", async () => {
      vi.useFakeTimers();

      const getSync = vi
        .fn()
        .mockImplementationOnce(() => {
          throw new Error("locked");
        })
        .mockImplementationOnce(() => {
          throw new Error("locked");
        })
        .mockReturnValue({ theme: "Dark" });

      const { context, ipcMain } = createIpcRegistrationHarness({
        appSettings: { getSync },
      });

      registerIpcQueryHandlers(context);

      const handler = ipcMain.handle.mock.calls.find(
        ([ch]) => ch === IPC_CHANNELS.rendererToMain.queries.app.settings,
      )?.[1];

      const promise = handler();
      await vi.runAllTimersAsync();
      const result = await promise;

      expect(result).toEqual({ theme: "Dark" });
      expect(getSync).toHaveBeenCalledTimes(3);

      vi.useRealTimers();
    });

    it("throws error after exhausting all retry attempts", async () => {
      vi.useFakeTimers();

      let callCount = 0;
      const getSync = vi.fn(() => {
        callCount++;
        throw new Error("permanently locked");
      });

      const { context, ipcMain } = createIpcRegistrationHarness({
        appSettings: { getSync },
      });

      registerIpcQueryHandlers(context);

      const handler = ipcMain.handle.mock.calls.find(
        ([ch]) => ch === IPC_CHANNELS.rendererToMain.queries.app.settings,
      )?.[1];

      let rejected = false;
      let rejectReason: Error | undefined;
      
      handler().catch((err: Error) => {
        rejected = true;
        rejectReason = err;
      });
      
      await vi.runAllTimersAsync();

      expect(rejected).toBe(true);
      expect(rejectReason?.message).toBe("permanently locked");
      expect(getSync).toHaveBeenCalledTimes(5);

      vi.useRealTimers();
    });

    it("retries when second-to-last attempt fails", async () => {
      vi.useFakeTimers();

      const getSync = vi
        .fn()
        .mockImplementationOnce(() => {
          throw new Error("fail1");
        })
        .mockImplementationOnce(() => {
          throw new Error("fail2");
        })
        .mockImplementationOnce(() => {
          throw new Error("fail3");
        })
        .mockImplementationOnce(() => {
          throw new Error("fail4");
        })
        .mockReturnValue({ theme: "Success" });

      const { context, ipcMain } = createIpcRegistrationHarness({
        appSettings: { getSync },
      });

      registerIpcQueryHandlers(context);

      const handler = ipcMain.handle.mock.calls.find(
        ([ch]) => ch === IPC_CHANNELS.rendererToMain.queries.app.settings,
      )?.[1];

      const promise = handler();
      await vi.runAllTimersAsync();
      const result = await promise;

      expect(result).toEqual({ theme: "Success" });
      expect(getSync).toHaveBeenCalledTimes(5);

      vi.useRealTimers();
    });

    it("throws on last attempt even when retries=1 (immediately)", async () => {
      vi.useFakeTimers();

      let callCount = 0;
      const getSync = vi.fn(() => {
        callCount++;
        throw new Error("fail");
      });

      const { context, ipcMain } = createIpcRegistrationHarness({
        appSettings: { getSync },
      });

      registerIpcQueryHandlers(context);

      const handler = ipcMain.handle.mock.calls.find(
        ([ch]) => ch === IPC_CHANNELS.rendererToMain.queries.app.settings,
      )?.[1];

      let rejected = false;
      let rejectReason: Error | undefined;
      
      handler().catch((err: Error) => {
        rejected = true;
        rejectReason = err;
      });
      
      await vi.runAllTimersAsync();

      expect(rejected).toBe(true);
      expect(rejectReason?.message).toBe("fail");

      vi.useRealTimers();
    });
  });

  describe("getSystemFonts handler", () => {
    it("returns all fonts from fontList.keys().toArray()", async () => {
      const { context, ipcMain } = createIpcRegistrationHarness({
        fontList: new Map([
          ["Arial", "Arial"],
          ["Times New Roman", "Times New Roman"],
          ["Courier New", "Courier New"],
        ]),
      });

      registerIpcQueryHandlers(context);

      const handler = ipcMain.handle.mock.calls.find(
        ([ch]) => ch === IPC_CHANNELS.rendererToMain.queries.app.systemFonts,
      )?.[1];

      const result = await handler();

      expect(result).toContain("Arial");
      expect(result).toContain("Times New Roman");
      expect(result).toContain("Courier New");
    });

    it("returns empty array when no fonts available", async () => {
      const { context, ipcMain } = createIpcRegistrationHarness({
        fontList: new Map(),
      });

      registerIpcQueryHandlers(context);

      const handler = ipcMain.handle.mock.calls.find(
        ([ch]) => ch === IPC_CHANNELS.rendererToMain.queries.app.systemFonts,
      )?.[1];

      const result = await handler();

      expect(result).toEqual([]);
    });
  });

  describe("getVersionInfo handler", () => {
    it("returns gdbAppInfo map", async () => {
      const versionInfo = new Map([
        ["version", "1.0.0"],
        ["buildDate", "2024-01-01"],
      ]) as any;

      const { context, ipcMain } = createIpcRegistrationHarness({
        gdbAppInfo: versionInfo,
      });

      registerIpcQueryHandlers(context);

      const handler = ipcMain.handle.mock.calls.find(
        ([ch]) => ch === IPC_CHANNELS.rendererToMain.queries.app.versionInfo,
      )?.[1];

      const result = await handler();

      expect(result).toBe(versionInfo);
    });
  });

  describe("getWslDistributions handler - error handling branch coverage", () => {
    it("returns wsl distributions when available", async () => {
      const distributions = [
        { name: "Ubuntu", version: "2", state: "Running", default: true },
        { name: "Debian", version: "2", state: "Stopped", default: false },
      ];

      vi.mocked(WslUtilities.getWslDistributions).mockReturnValue(distributions as any);

      const { context, ipcMain } = createIpcRegistrationHarness();

      registerIpcQueryHandlers(context);

      const handler = ipcMain.handle.mock.calls.find(
        ([ch]) => ch === IPC_CHANNELS.rendererToMain.queries.environment.wslDistributions,
      )?.[1];

      const result = await handler();

      expect(result).toEqual(distributions);
    });

    it("returns empty array when wsl enumeration throws", async () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);

      vi.mocked(WslUtilities.getWslDistributions).mockImplementation(() => {
        throw new Error("WSL not installed");
      });

      const { context, ipcMain } = createIpcRegistrationHarness();

      registerIpcQueryHandlers(context);

      const handler = ipcMain.handle.mock.calls.find(
        ([ch]) => ch === IPC_CHANNELS.rendererToMain.queries.environment.wslDistributions,
      )?.[1];

      const result = await handler();

      expect(result).toEqual([]);
      expect(errorSpy).toHaveBeenCalledWith("Failed to get WSL distributions", expect.any(Error));

      errorSpy.mockRestore();
    });

    it("returns empty array on TypeError", async () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);

      vi.mocked(WslUtilities.getWslDistributions).mockImplementation(() => {
        throw new TypeError("Unexpected error type");
      });

      const { context, ipcMain } = createIpcRegistrationHarness();

      registerIpcQueryHandlers(context);

      const handler = ipcMain.handle.mock.calls.find(
        ([ch]) => ch === IPC_CHANNELS.rendererToMain.queries.environment.wslDistributions,
      )?.[1];

      const result = await handler();

      expect(result).toEqual([]);

      errorSpy.mockRestore();
    });
  });

  describe("getFunctionNames handler", () => {
    it("returns function list from gdbDB", async () => {
      const functions = [{ name: "main" }, { name: "foo" }, { name: "bar" }];

      const { context, ipcMain } = createIpcRegistrationHarness({
        gdbInterface: {
          gdbDB: { getAllFunctionNames: vi.fn().mockReturnValue(functions) },
        },
      });

      registerIpcQueryHandlers(context);

      const handler = ipcMain.handle.mock.calls.find(
        ([ch]) => ch === IPC_CHANNELS.rendererToMain.queries.debugger.functionNames,
      )?.[1];

      const result = await handler();

      expect(result).toEqual(functions);
    });

    it("returns empty array when no functions found", async () => {
      const { context, ipcMain } = createIpcRegistrationHarness({
        gdbInterface: {
          gdbDB: { getAllFunctionNames: vi.fn().mockReturnValue([]) },
        },
      });

      registerIpcQueryHandlers(context);

      const handler = ipcMain.handle.mock.calls.find(
        ([ch]) => ch === IPC_CHANNELS.rendererToMain.queries.debugger.functionNames,
      )?.[1];

      const result = await handler();

      expect(result).toEqual([]);
    });
  });

  describe("queryVarAtPosition handler", () => {
    it("passes all parameters to gdbDB.queryVarAtPosition", async () => {
      const queryVarAtPosition = vi.fn().mockReturnValue({ name: "x", value: "42" });

      const { context, ipcMain } = createIpcRegistrationHarness({
        gdbInterface: { gdbDB: { queryVarAtPosition } },
      });

      registerIpcQueryHandlers(context);

      const handler = ipcMain.handle.mock.calls.find(
        ([ch]) => ch === IPC_CHANNELS.rendererToMain.queries.debugger.varAtPosition,
      )?.[1];

      const result = await handler(null, "/path/to/file.c", 100, 50);

      expect(queryVarAtPosition).toHaveBeenCalledWith("/path/to/file.c", 100, 50);
      expect(result).toEqual({ name: "x", value: "42" });
    });

    it("returns undefined when variable not found", async () => {
      const queryVarAtPosition = vi.fn().mockReturnValue(undefined);

      const { context, ipcMain } = createIpcRegistrationHarness({
        gdbInterface: { gdbDB: { queryVarAtPosition } },
      });

      registerIpcQueryHandlers(context);

      const handler = ipcMain.handle.mock.calls.find(
        ([ch]) => ch === IPC_CHANNELS.rendererToMain.queries.debugger.varAtPosition,
      )?.[1];

      const result = await handler(null, "/path/to/file.c", 1, 1);

      expect(result).toBeUndefined();
    });
  });

  describe("getVarByName handler", () => {
    it("passes sourceFile and varName to gdbDB.getVarByName", async () => {
      const getVarByName = vi.fn().mockReturnValue({ name: "count", value: "10" });

      const { context, ipcMain } = createIpcRegistrationHarness({
        gdbInterface: { gdbDB: { getVarByName } },
      });

      registerIpcQueryHandlers(context);

      const handler = ipcMain.handle.mock.calls.find(
        ([ch]) => ch === IPC_CHANNELS.rendererToMain.queries.debugger.varByName,
      )?.[1];

      const result = await handler(null, "/src/main.c", "count");

      expect(getVarByName).toHaveBeenCalledWith("/src/main.c", "count");
      expect(result).toEqual({ name: "count", value: "10" });
    });

    it("returns undefined when variable not found by name", async () => {
      const getVarByName = vi.fn().mockReturnValue(undefined);

      const { context, ipcMain } = createIpcRegistrationHarness({
        gdbInterface: { gdbDB: { getVarByName } },
      });

      registerIpcQueryHandlers(context);

      const handler = ipcMain.handle.mock.calls.find(
        ([ch]) => ch === IPC_CHANNELS.rendererToMain.queries.debugger.varByName,
      )?.[1];

      const result = await handler(null, "/src/main.c", "nonexistent");

      expect(result).toBeUndefined();
    });
  });

  describe("evaluateExpression handler", () => {
    it("passes expression to gdbInterface.evaluateExpression", async () => {
      const evaluateExpression = vi.fn().mockResolvedValue("123");

      const { context, ipcMain } = createIpcRegistrationHarness({
        gdbInterface: { evaluateExpression },
      });

      registerIpcQueryHandlers(context);

      const handler = ipcMain.handle.mock.calls.find(
        ([ch]) => ch === IPC_CHANNELS.rendererToMain.queries.debugger.evaluateExpression,
      )?.[1];

      const result = await handler(null, "2 + 2");

      expect(evaluateExpression).toHaveBeenCalledWith("2 + 2");
      expect(result).toBe("123");
    });

    it("returns undefined when expression evaluation fails", async () => {
      const evaluateExpression = vi.fn().mockResolvedValue(undefined);

      const { context, ipcMain } = createIpcRegistrationHarness({
        gdbInterface: { evaluateExpression },
      });

      registerIpcQueryHandlers(context);

      const handler = ipcMain.handle.mock.calls.find(
        ([ch]) => ch === IPC_CHANNELS.rendererToMain.queries.debugger.evaluateExpression,
      )?.[1];

      const result = await handler(null, "undefined_var");

      expect(result).toBeUndefined();
    });
  });

  describe("getSections handler", () => {
    it("returns gdbDB.gdbSymbolFiles", async () => {
      const symbolFiles = { mainFile: "app.elf", sections: ["text", "data"] };

      const { context, ipcMain } = createIpcRegistrationHarness({
        gdbInterface: { gdbDB: { gdbSymbolFiles: symbolFiles } },
      });

      registerIpcQueryHandlers(context);

      const handler = ipcMain.handle.mock.calls.find(
        ([ch]) => ch === IPC_CHANNELS.rendererToMain.queries.debugger.sections,
      )?.[1];

      const result = await handler();

      expect(result).toBe(symbolFiles);
    });
  });

  describe("showSourceAt handler", () => {
    it("reads file, sends via channel, and returns result", async () => {
      const getSourceFileContents = vi.fn().mockResolvedValue("int main() { return 0; }");
      const { context, ipcMain } = createIpcRegistrationHarness({
        gdbInterface: { gdbDB: { getSourceFileContents } },
      });

      registerIpcQueryHandlers(context);

      const handler = ipcMain.handle.mock.calls.find(
        ([ch]) => ch === IPC_CHANNELS.rendererToMain.queries.debugger.showSourceAt,
      )?.[1];

      const result = await handler(null, "/src/main.c", "10");

      expect(getSourceFileContents).toHaveBeenCalledWith("/src/main.c");
      expect(result).toEqual({
        fileName: "/src/main.c",
        line: "10",
        contents: "int main() { return 0; }",
      });

      const { sendToAllRenderers } = await vi.importMock("../../../../src/main/ipc-sender");
      expect(sendToAllRenderers).toHaveBeenCalledWith(
        IPC_CHANNELS.mainToRenderer.debuggerData.sourceFile,
        expect.objectContaining({
          fileName: "/src/main.c",
          line: "10",
        }),
      );
    });

    it("returns result even when file read is empty", async () => {
      const getSourceFileContents = vi.fn().mockResolvedValue("");

      const { context, ipcMain } = createIpcRegistrationHarness({
        gdbInterface: { gdbDB: { getSourceFileContents } },
      });

      registerIpcQueryHandlers(context);

      const handler = ipcMain.handle.mock.calls.find(
        ([ch]) => ch === IPC_CHANNELS.rendererToMain.queries.debugger.showSourceAt,
      )?.[1];

      const result = await handler(null, "/src/empty.c", "1");

      expect(result.contents).toBe("");
      expect(result.fileName).toBe("/src/empty.c");
    });

    it("handles large file contents", async () => {
      const largeContent = "line\n".repeat(10000);
      const getSourceFileContents = vi.fn().mockResolvedValue(largeContent);

      const { context, ipcMain } = createIpcRegistrationHarness({
        gdbInterface: { gdbDB: { getSourceFileContents } },
      });

      registerIpcQueryHandlers(context);

      const handler = ipcMain.handle.mock.calls.find(
        ([ch]) => ch === IPC_CHANNELS.rendererToMain.queries.debugger.showSourceAt,
      )?.[1];

      const result = await handler(null, "/src/large.c", "5000");

      expect(result.contents).toBe(largeContent);
    });
  });
});

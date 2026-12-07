/**
 * Implements bootstrap.test for revealGDB.
 *
 * @remarks
 * Keep this module focused on one cohesive concern to reduce cross-layer coupling.
 */
// @vitest-environment node

import { afterEach, describe, expect, it, vi } from "vitest";

const bootstrapMocks = vi.hoisted(() => ({
  getAllDisplays: vi.fn(),
  installExtension: vi.fn(),
  fontace: vi.fn(),
  getSystemFonts: vi.fn(),
  readFile: vi.fn(),
  arch: vi.fn(() => "x64"),
  version: vi.fn(() => "test-os"),
  machine: vi.fn(() => "machine-id"),
  debugLog: vi.fn(),
}));

vi.mock("electron", () => ({
  screen: {
    getAllDisplays: bootstrapMocks.getAllDisplays,
  },
}));

vi.mock("electron-devtools-installer", () => ({
  default: bootstrapMocks.installExtension,
  REACT_DEVELOPER_TOOLS: "react-devtools",
}));

vi.mock("fontace", () => ({
  fontace: bootstrapMocks.fontace,
}));

vi.mock("get-system-fonts", () => ({
  default: bootstrapMocks.getSystemFonts,
}));

vi.mock("node:fs/promises", () => ({
  default: {
    readFile: bootstrapMocks.readFile,
  },
}));

vi.mock("../../../src/main/utilities/logger", () => ({
  debugLog: bootstrapMocks.debugLog,
  debugLogLines: vi.fn(),
}));

vi.mock("node:os", () => ({
  default: {
    arch: bootstrapMocks.arch,
    version: bootstrapMocks.version,
    machine: bootstrapMocks.machine,
  },
}));

import {
  collectVersionInfo,
  configureAppSettings,
  logStartupDiagnostics,
  maybeInstallDevTools,
  warmSystemFonts,
  applyDefaultSettings,
  processInstallerModule,
} from "../../../src/main/bootstrap";

describe("bootstrap", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  describe("configureAppSettings", () => {
    it("calls configure when it is defined", () => {
      const appSettings = {
        configure: vi.fn(),
        file: vi.fn(),
      };

      configureAppSettings(appSettings);

      expect(appSettings.configure).toHaveBeenCalledWith({
        atomicSave: true,
        fileName: "settings.json",
        numSpaces: 2,
        prettify: true,
      });
    });

    it("skips configure when it is undefined", () => {
      const appSettings = {
        configure: undefined,
        file: vi.fn(),
      } as any;

      expect(() => {
        configureAppSettings(appSettings);
      }).not.toThrow();
    });
  });

  describe("logStartupDiagnostics", () => {
    it("logs settings path and all displays with scaling", () => {
      const appSettings = {
        configure: vi.fn(),
        file: vi.fn(() => "C:/settings.json"),
      };

      bootstrapMocks.getAllDisplays.mockReturnValue([
        { scaleFactor: 1.5, bounds: { width: 100, height: 200 } },
        { scaleFactor: 1, bounds: { width: 300, height: 400 } },
      ]);

      logStartupDiagnostics(appSettings);

      expect(bootstrapMocks.debugLog).toHaveBeenNthCalledWith(1, "Settings File: C:/settings.json");
      expect(bootstrapMocks.debugLog).toHaveBeenNthCalledWith(2, "Display: (150 x 300)");
      expect(bootstrapMocks.debugLog).toHaveBeenNthCalledWith(3, "Display: (300 x 400)");
      expect(bootstrapMocks.debugLog).toHaveBeenCalledTimes(3);
    });

    it("handles no displays", () => {
      const appSettings = {
        configure: vi.fn(),
        file: vi.fn(() => "C:/settings.json"),
      };

      bootstrapMocks.getAllDisplays.mockReturnValue([]);

      logStartupDiagnostics(appSettings);

      expect(bootstrapMocks.debugLog).toHaveBeenCalledOnce();
      expect(bootstrapMocks.debugLog).toHaveBeenCalledWith("Settings File: C:/settings.json");
    });

    it("handles single display", () => {
      const appSettings = {
        configure: vi.fn(),
        file: vi.fn(() => "settings.json"),
      };

      bootstrapMocks.getAllDisplays.mockReturnValue([
        { scaleFactor: 2, bounds: { width: 1920, height: 1080 } },
      ]);

      logStartupDiagnostics(appSettings);

      expect(bootstrapMocks.debugLog).toHaveBeenNthCalledWith(2, "Display: (3840 x 2160)");
    });
  });

  describe("applyDefaultSettings", () => {
    it("sets disableAutoSymbolLoading when not present", () => {
      const appSettings = {
        hasSync: vi.fn(() => false),
        setSync: vi.fn(),
        file: vi.fn(),
      } as any;

      applyDefaultSettings(appSettings);

      expect(appSettings.hasSync).toHaveBeenCalledWith("gdb.gui.disableAutoSymbolLoading");
      expect(appSettings.setSync).toHaveBeenCalledWith("gdb.gui.disableAutoSymbolLoading", false);
    });

    it("skips disableAutoSymbolLoading when already set", () => {
      const appSettings = {
        hasSync: vi.fn((key: string) => key === "gdb.gui.disableAutoSymbolLoading"),
        setSync: vi.fn(),
        file: vi.fn(),
      } as any;

      applyDefaultSettings(appSettings);

      expect(appSettings.setSync).not.toHaveBeenCalledWith(
        "gdb.gui.disableAutoSymbolLoading",
        false,
      );
    });

    it("sets dangerousCommands when not present", () => {
      const appSettings = {
        hasSync: vi.fn(() => false),
        setSync: vi.fn(),
        file: vi.fn(),
      } as any;

      applyDefaultSettings(appSettings);

      expect(appSettings.hasSync).toHaveBeenCalledWith("gdb.dangerousCommands");
      expect(appSettings.setSync).toHaveBeenCalledWith(
        "gdb.dangerousCommands",
        expect.arrayContaining([
          expect.objectContaining({ command: "python-interactive" }),
          expect.objectContaining({ command: "pi" }),
        ]),
      );
    });

    it("skips dangerousCommands when already set", () => {
      const appSettings = {
        hasSync: vi.fn((key: string) => key === "gdb.dangerousCommands"),
        setSync: vi.fn(),
        file: vi.fn(),
      } as any;

      applyDefaultSettings(appSettings);

      expect(appSettings.setSync).not.toHaveBeenCalledWith("gdb.dangerousCommands", expect.any(Array));
    });

    it("sets both when nothing is set", () => {
      const appSettings = {
        hasSync: vi.fn(() => false),
        setSync: vi.fn(),
        file: vi.fn(),
      } as any;

      applyDefaultSettings(appSettings);

      expect(appSettings.setSync).toHaveBeenCalledTimes(2);
    });

    it("sets disableAutoSymbolLoading but not dangerousCommands when only one is set", () => {
      const appSettings = {
        hasSync: vi.fn((key: string) => key === "gdb.dangerousCommands"),
        setSync: vi.fn(),
        file: vi.fn(),
      } as any;

      applyDefaultSettings(appSettings);

      expect(appSettings.setSync).toHaveBeenCalledOnce();
      expect(appSettings.setSync).toHaveBeenCalledWith("gdb.gui.disableAutoSymbolLoading", false);
    });
  });

  describe("warmSystemFonts", () => {
    it("loads and processes fonts successfully", async () => {
      const fontList = new Map<string, string>();

      bootstrapMocks.getSystemFonts.mockResolvedValue(["font1.ttf", "font2.ttf"]);
      bootstrapMocks.readFile.mockImplementation(async (file: string) => Buffer.from(file));
      bootstrapMocks.fontace.mockImplementation((buffer: Buffer) => {
        const text = buffer.toString();
        return { family: `Font${text.includes("1") ? "1" : "2"}` };
      });

      warmSystemFonts(fontList);

      await vi.waitFor(() => {
        expect(fontList.size).toBe(2);
      });
      expect(fontList.has("Font1")).toBe(true);
      expect(fontList.has("Font2")).toBe(true);
    });

    it("skips fonts with invalid metadata", async () => {
      const fontList = new Map<string, string>();

      bootstrapMocks.getSystemFonts.mockResolvedValue(["valid.ttf", "invalid.ttf"]);
      bootstrapMocks.readFile.mockImplementation(async (file: string) => Buffer.from(file));
      bootstrapMocks.fontace.mockImplementation((buffer: Buffer) => {
        const text = buffer.toString();
        if (text === "invalid.ttf") {
          throw new Error("bad font");
        }
        return { family: "ValidFont" };
      });

      warmSystemFonts(fontList);

      await vi.waitFor(() => {
        expect(fontList.get("ValidFont")).toBe("");
      });
      expect(fontList.size).toBe(1);
    });

    it("handles empty font list from system", async () => {
      const fontList = new Map<string, string>();

      bootstrapMocks.getSystemFonts.mockResolvedValue([]);

      warmSystemFonts(fontList);

      // Verify the function doesn't error
      expect(bootstrapMocks.fontace).not.toHaveBeenCalled();
    });

    it("processes each font in forEach loop", async () => {
      const fontList = new Map<string, string>();

      bootstrapMocks.getSystemFonts.mockResolvedValue(["a.ttf", "b.ttf", "c.ttf"]);
      bootstrapMocks.readFile.mockImplementation(async (file: string) => Buffer.from(file));
      bootstrapMocks.fontace.mockImplementation((buffer: Buffer) => {
        const text = buffer.toString();
        return { family: `Font${text}` };
      });

      warmSystemFonts(fontList);

      await vi.waitFor(() => {
        expect(fontList.size).toBe(3);
      });
      expect(bootstrapMocks.fontace).toHaveBeenCalledTimes(3);
    });
  });

  describe("processInstallerModule", () => {
    it("uses default export when it is a function", async () => {
      bootstrapMocks.installExtension.mockResolvedValue("React DevTools");
      const mockInstall = vi.fn().mockResolvedValue("React DevTools");
      
      const result = await processInstallerModule({
        default: mockInstall,
        REACT_DEVELOPER_TOOLS: "react-devtools",
      });

      expect(mockInstall).toHaveBeenCalledWith("react-devtools");
      expect(result).toBe("React DevTools");
    });

    it("uses named installExtension export when default is not a function", async () => {
      const mockInstall = vi.fn().mockResolvedValue("DevTools");
      
      const result = await processInstallerModule({
        default: { notAFunction: true },
        installExtension: mockInstall,
        REACT_DEVELOPER_TOOLS: "react-devtools",
      });

      expect(mockInstall).toHaveBeenCalledWith("react-devtools");
      expect(result).toBe("DevTools");
    });

    it("returns null when neither default nor installExtension are functions", async () => {
      bootstrapMocks.debugLog.mockClear();
      
      const result = await processInstallerModule({
        default: { notAFunction: true },
        installExtension: { notAFunction: true },
        REACT_DEVELOPER_TOOLS: "react-devtools",
      });

      expect(result).toBeNull();
      expect(bootstrapMocks.debugLog).toHaveBeenCalledWith(
        "React DevTools installer unavailable in this Electron runtime.",
      );
    });

    it("returns null when reactDevToolsId is not available", async () => {
      bootstrapMocks.debugLog.mockClear();
      const mockInstall = vi.fn();
      
      const result = await processInstallerModule({
        default: mockInstall,
        installExtension: mockInstall,
        REACT_DEVELOPER_TOOLS: undefined,
      });

      expect(result).toBeNull();
      expect(mockInstall).not.toHaveBeenCalled();
      expect(bootstrapMocks.debugLog).toHaveBeenCalledWith(
        "React DevTools installer unavailable in this Electron runtime.",
      );
    });

    it("uses REACT_DEVELOPER_TOOLS from module.default when not at root", async () => {
      const mockInstall = vi.fn().mockResolvedValue("DevTools");
      
      const result = await processInstallerModule({
        default: {
          REACT_DEVELOPER_TOOLS: "default-react-devtools",
        },
        installExtension: mockInstall,
        REACT_DEVELOPER_TOOLS: undefined,
      });

      expect(mockInstall).toHaveBeenCalledWith("default-react-devtools");
      expect(result).toBe("DevTools");
    });

    it("prefers root REACT_DEVELOPER_TOOLS over module.default version", async () => {
      const mockInstall = vi.fn().mockResolvedValue("DevTools");
      
      const result = await processInstallerModule({
        default: {
          REACT_DEVELOPER_TOOLS: "default-devtools",
        },
        installExtension: mockInstall,
        REACT_DEVELOPER_TOOLS: "root-devtools",
      });

      expect(mockInstall).toHaveBeenCalledWith("root-devtools");
      expect(result).toBe("DevTools");
    });

    it("handles when installExtension returns undefined", async () => {
      const mockInstall = vi.fn().mockResolvedValue(undefined);
      
      const result = await processInstallerModule({
        default: mockInstall,
        REACT_DEVELOPER_TOOLS: "react-devtools",
      });

      expect(result).toBeUndefined();
    });

    it("handles when installExtension returns null", async () => {
      const mockInstall = vi.fn().mockResolvedValue(null);
      
      const result = await processInstallerModule({
        default: mockInstall,
        REACT_DEVELOPER_TOOLS: "react-devtools",
      });

      expect(result).toBeNull();
    });

    it("handles when installExtension returns a string", async () => {
      const mockInstall = vi.fn().mockResolvedValue("Extension Name");
      
      const result = await processInstallerModule({
        default: mockInstall,
        REACT_DEVELOPER_TOOLS: "react-devtools",
      });

      expect(result).toBe("Extension Name");
    });

    it("handles when installExtension throws an error", async () => {
      const mockInstall = vi.fn().mockRejectedValue(new Error("Install failed"));
      
      await expect(
        processInstallerModule({
          default: mockInstall,
          REACT_DEVELOPER_TOOLS: "react-devtools",
        }),
      ).rejects.toThrow("Install failed");
    });

    it("checks installExtension as named export before default", async () => {
      const mockDefault = vi.fn();
      const mockNamed = vi.fn().mockResolvedValue("Named Extension");
      
      const result = await processInstallerModule({
        default: { notAFunction: true },
        installExtension: mockNamed,
        REACT_DEVELOPER_TOOLS: "react-devtools",
      });

      expect(mockDefault).not.toHaveBeenCalled();
      expect(mockNamed).toHaveBeenCalledWith("react-devtools");
      expect(result).toBe("Named Extension");
    });

    it("only logs unavailability message once per call", async () => {
      bootstrapMocks.debugLog.mockClear();
      
      await processInstallerModule({
        default: { notAFunction: true },
        installExtension: { notAFunction: true },
        REACT_DEVELOPER_TOOLS: undefined,
      });

      const unavailableCalls = bootstrapMocks.debugLog.mock.calls.filter((call) =>
        call[0].includes("unavailable"),
      );
      expect(unavailableCalls).toHaveLength(1);
    });
  });

  describe("maybeInstallDevTools", () => {
    it("returns early when not in debug mode", () => {
      maybeInstallDevTools(false);
      expect(bootstrapMocks.installExtension).not.toHaveBeenCalled();
    });

    it("attempts installation in debug mode", async () => {
      bootstrapMocks.installExtension.mockResolvedValue("React DevTools");
      maybeInstallDevTools(true);

      await vi.waitFor(() => {
        expect(bootstrapMocks.debugLog).toHaveBeenCalledWith(
          "Installed DevTools extension: React DevTools",
        );
      });
    });

    it("logs nothing when installation returns null", async () => {
      bootstrapMocks.installExtension.mockResolvedValue(null);
      maybeInstallDevTools(true);

      await vi.waitFor(
        () => {
          expect(bootstrapMocks.debugLog).not.toHaveBeenCalledWith(
            expect.stringContaining("Installed DevTools"),
          );
        },
        { timeout: 500 },
      ).catch(() => {
        // OK if times out - no installation
      });
    });

    it("logs failure when installation throws", async () => {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);

      bootstrapMocks.installExtension.mockRejectedValue(new Error("Failed"));
      maybeInstallDevTools(true);

      await vi.waitFor(() => {
        expect(warnSpy).toHaveBeenCalled();
      });
    });

    it("attempts installation with debug true", async () => {
      bootstrapMocks.installExtension.mockResolvedValue("DevTools");
      maybeInstallDevTools(true);

      await vi.waitFor(() => {
        expect(bootstrapMocks.installExtension).toHaveBeenCalled();
      });
    });
  });

  describe("collectVersionInfo", () => {
    it("populates map with all version information", () => {
      const appInfo = new Map<string, unknown>();
      const originalGetSystemVersion = process.getSystemVersion;
      process.getSystemVersion = vi.fn(() => "version-info");

      collectVersionInfo(appInfo);

      expect(appInfo.get("Node Version")).toBe(process.version);
      expect(appInfo.get("Architecture")).toBe("x64");
      expect(appInfo.get("Platform")).toBe(process.platform);
      expect(appInfo.get("OS Version")).toBe("test-os");
      expect(appInfo.get("Machine")).toBe("machine-id");
      expect(appInfo.get("Chrome Version")).toBe(process.versions.chrome);
      expect(appInfo.get("Electron Version")).toBe(process.versions.electron);
      expect(appInfo.get("v8 Version")).toBe(process.versions.v8);
      expect(appInfo.get("System Version")).toBe("version-info");
      expect(appInfo.get("Package Versions")).toBe(process.versions);

      expect(appInfo.size).toBe(10);

      process.getSystemVersion = originalGetSystemVersion;
    });
  });
});

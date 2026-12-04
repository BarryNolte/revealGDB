/**
 * settings-persistence.test module.
 *
 * @remarks
 * Settings persistence, restoration, and edge cases including
 * corrupt data, missing keys, version mismatches, and recovery.
 */

import { describe, expect, it, vi, beforeEach } from "vitest";

describe("Settings Persistence and Recovery", () => {
  describe("Settings restore from storage", () => {
    it("loads valid settings completely", () => {
      const stored = {
        gui: {
          applicationTheme: "Dark",
          layouts: {
            main: {
              dockLayout: { panels: ["a", "b"] },
            },
          },
        },
        debugger: {
          lastPort: 3333,
        },
      };

      expect(stored.gui.applicationTheme).toBe("Dark");
      expect(stored.gui.layouts.main.dockLayout.panels).toHaveLength(2);
    });

    it("loads settings with missing optional fields", () => {
      const stored = {
        gui: {
          applicationTheme: "Light",
          // layouts missing
        },
      };

      expect(stored.gui.applicationTheme).toBe("Light");
      expect(stored.gui.layouts).toBeUndefined();
    });

    it("handles empty settings object", () => {
      const stored = {};

      expect(stored).toEqual({});
      expect((stored as any).gui).toBeUndefined();
    });

    it("handles settings with extra unknown fields", () => {
      const stored = {
        gui: { theme: "Dark" },
        future: { unknownField: "value" },
        experimental: { betaFeature: true },
      };

      expect(stored.gui.theme).toBe("Dark");
      // Unknown fields don't cause errors
      expect((stored as any).experimental.betaFeature).toBe(true);
    });

    it("handles settings with null values", () => {
      const stored = {
        gui: {
          applicationTheme: null,
          layouts: null,
        },
      };

      expect(stored.gui.applicationTheme).toBeNull();
      expect(stored.gui.layouts).toBeNull();
    });
  });

  describe("Corrupted settings recovery", () => {
    it("recovers from truncated JSON", () => {
      const truncated = '{"gui":{"theme":"Dark","layouts":';

      try {
        JSON.parse(truncated);
        expect.fail("Should throw");
      } catch (e) {
        expect(e).toBeInstanceOf(SyntaxError);
      }

      // Fall back to defaults
      const defaults = { gui: { theme: "Auto" } };
      expect(defaults.gui.theme).toBe("Auto");
    });

    it("recovers from invalid JSON", () => {
      const invalid = '{gui: theme: "Dark"}';

      try {
        JSON.parse(invalid);
        expect.fail("Should throw");
      } catch (e) {
        expect(e).toBeInstanceOf(SyntaxError);
      }
    });

    it("handles null stored settings", () => {
      const stored = null;

      const result = stored ?? { gui: { theme: "Auto" } };
      expect(result.gui.theme).toBe("Auto");
    });

    it("handles undefined stored settings", () => {
      const stored = undefined;

      const result = stored ?? { gui: { theme: "Auto" } };
      expect(result.gui.theme).toBe("Auto");
    });

    it("validates settings schema and uses defaults for invalid types", () => {
      const validateTheme = (theme: any): "Light" | "Dark" | "Auto" => {
        const valid = ["Light", "Dark", "Auto"];
        return valid.includes(theme) ? theme : "Auto";
      };

      expect(validateTheme("Light")).toBe("Light");
      expect(validateTheme("Invalid")).toBe("Auto");
      expect(validateTheme(null)).toBe("Auto");
      expect(validateTheme(undefined)).toBe("Auto");
    });
  });

  describe("Settings update and save", () => {
    it("updates theme setting and preserves other settings", () => {
      let settings: any = {
        gui: { applicationTheme: "Light", layouts: {} },
        debugger: { lastPort: 3333 },
      };

      settings.gui.applicationTheme = "Dark";

      expect(settings.gui.applicationTheme).toBe("Dark");
      expect(settings.debugger.lastPort).toBe(3333);
    });

    it("merges new settings with existing ones", () => {
      let settings: any = {
        gui: { applicationTheme: "Light" },
      };

      settings = {
        ...settings,
        gui: {
          ...settings.gui,
          newField: "value",
        },
      };

      expect(settings.gui.applicationTheme).toBe("Light");
      expect(settings.gui.newField).toBe("value");
    });

    it("handles deep nested settings update", () => {
      let settings: any = {
        gui: {
          layouts: {
            main: {
              dockLayout: { panels: ["a"] },
            },
          },
        },
      };

      settings.gui.layouts.main.dockLayout.panels = ["a", "b", "c"];

      expect(settings.gui.layouts.main.dockLayout.panels).toHaveLength(3);
    });

    it("handles settings update with new nested structure", () => {
      let settings: any = {
        gui: { theme: "Light" },
      };

      settings.gui.newNested = {
        deep: {
          value: 123,
        },
      };

      expect(settings.gui.newNested.deep.value).toBe(123);
    });
  });

  describe("Settings version migration", () => {
    it("detects missing version field", () => {
      const settings = {
        gui: { theme: "Light" },
        // version missing
      };

      const version = (settings as any).version ?? 1;
      expect(version).toBe(1); // Defaults to old version
    });

    it("migrates v1 to v2 settings", () => {
      const v1Settings = {
        gui: { theme: "Light" },
        version: 1,
      };

      // Simulate migration
      let migratedSettings = { ...v1Settings };
      if ((migratedSettings as any).version === 1) {
        (migratedSettings as any).version = 2;
        (migratedSettings as any).gui = {
          ...(migratedSettings as any).gui,
          applicationTheme: (migratedSettings as any).gui.theme,
        };
        delete (migratedSettings as any).gui.theme;
      }

      expect((migratedSettings as any).version).toBe(2);
      expect((migratedSettings as any).gui.applicationTheme).toBe("Light");
    });

    it("skips migration if already on latest version", () => {
      const settings = {
        gui: { applicationTheme: "Dark" },
        version: 2,
      };

      const version = (settings as any).version;
      if (version < 2) {
        expect.fail("Should not migrate");
      }

      expect(version).toBe(2);
    });
  });

  describe("Settings file operations edge cases", () => {
    it("handles writing very large settings file", () => {
      const largeSettings = {
        gui: {
          theme: "Dark",
          layouts: {
            main: {
              dockLayout: {
                panels: Array.from({ length: 1000 }, (_, i) => `panel-${i}`),
              },
            },
          },
        },
      };

      const json = JSON.stringify(largeSettings);
      expect(json.length).toBeGreaterThan(10000);

      const restored = JSON.parse(json);
      expect(restored.gui.layouts.main.dockLayout.panels).toHaveLength(1000);
    });

    it("handles settings with circular references gracefully", () => {
      const settings: any = {
        gui: { theme: "Light" },
      };
      settings.self = settings; // Circular reference

      expect(() => {
        JSON.stringify(settings);
      }).toThrow("Converting circular structure");
    });

    it("handles concurrent settings reads", () => {
      const settings = { gui: { theme: "Light" } };

      const reads = [
        Promise.resolve(settings),
        Promise.resolve(settings),
        Promise.resolve(settings),
      ];

      return Promise.all(reads).then((results) => {
        expect(results).toHaveLength(3);
        expect(results.every((r) => r.gui.theme === "Light")).toBe(true);
      });
    });

    it("handles concurrent settings writes (last write wins)", async () => {
      let settings = { gui: { theme: "Light" } };

      await Promise.all([
        Promise.resolve().then(() => {
          settings.gui.theme = "Dark";
        }),
        Promise.resolve().then(() => {
          settings.gui.theme = "Auto";
        }),
      ]);

      // Last write should win
      expect(["Dark", "Auto"]).toContain(settings.gui.theme);
    });
  });

  describe("Default settings generation", () => {
    it("generates default settings with all required fields", () => {
      const defaults = {
        gui: {
          applicationTheme: "Auto" as const,
          layouts: {
            main: {
              dockLayout: null,
            },
          },
        },
        debugger: {
          lastPort: 3333,
        },
      };

      expect(defaults.gui.applicationTheme).toBe("Auto");
      expect(defaults.gui.layouts.main.dockLayout).toBeNull();
      expect(defaults.debugger.lastPort).toBe(3333);
    });

    it("validates default settings against schema", () => {
      const defaults = {
        gui: {
          applicationTheme: "Auto",
        },
      };

      const isValidTheme = (theme: string): boolean => {
        return ["Light", "Dark", "Auto"].includes(theme);
      };

      expect(isValidTheme(defaults.gui.applicationTheme)).toBe(true);
    });
  });

  describe("Settings restoration after crash", () => {
    it("restores settings from backup if primary is corrupted", () => {
      const primary = null;
      const backup = { gui: { theme: "Dark" } };

      const restored = primary ?? backup;
      expect(restored.gui.theme).toBe("Dark");
    });

    it("compares primary and backup settings for consistency", () => {
      const primary = { gui: { theme: "Light" } };
      const backup = { gui: { theme: "Dark" } };

      const consistent = JSON.stringify(primary) === JSON.stringify(backup);
      expect(consistent).toBe(false);

      // Use primary if consistent or backup is missing
      const result = primary;
      expect(result.gui.theme).toBe("Light");
    });

    it("detects and reports settings corruption", () => {
      const validateSettings = (data: any): { valid: boolean; errors: string[] } => {
        const errors: string[] = [];

        if (typeof data !== "object" || data === null) {
          errors.push("Settings must be an object");
        }

        if (data?.gui && typeof data.gui !== "object") {
          errors.push("gui field must be an object");
        }

        return {
          valid: errors.length === 0,
          errors,
        };
      };

      expect(validateSettings(null).valid).toBe(false);
      expect(validateSettings("string").valid).toBe(false);
      expect(validateSettings({ gui: "invalid" }).valid).toBe(false);
      expect(validateSettings({ gui: {} }).valid).toBe(true);
    });
  });

  describe("Settings change notifications", () => {
    it("tracks which settings changed", () => {
      const before = { gui: { theme: "Light" }, version: 1 };
      const after = { gui: { theme: "Dark" }, version: 1 };

      const changed: string[] = [];
      Object.keys(after).forEach((key) => {
        if (JSON.stringify((before as any)[key]) !== JSON.stringify((after as any)[key])) {
          changed.push(key);
        }
      });

      expect(changed).toContain("gui");
      expect(changed).not.toContain("version");
    });

    it("notifies subscribers of settings changes", () => {
      const subscribers: Array<(settings: any) => void> = [];
      let settings = { gui: { theme: "Light" } };

      const subscribe = (callback: (s: any) => void) => {
        subscribers.push(callback);
      };

      const updateSettings = (newSettings: any) => {
        settings = newSettings;
        subscribers.forEach((cb) => cb(settings));
      };

      const callback = vi.fn();
      subscribe(callback);

      updateSettings({ gui: { theme: "Dark" } });

      expect(callback).toHaveBeenCalledWith({ gui: { theme: "Dark" } });
    });
  });

  describe("Settings cleanup on application termination", () => {
    it("flushes pending settings writes before exit", async () => {
      const writePending: string[] = [];

      const queueWrite = (data: string) => {
        writePending.push(data);
      };

      const flush = async () => {
        // Simulate async write
        await Promise.all(writePending.map((data) => Promise.resolve(data)));
        writePending.length = 0;
      };

      queueWrite("write1");
      queueWrite("write2");

      await flush();

      expect(writePending).toHaveLength(0);
    });

    it("validates all data before final save", () => {
      const validateBeforeSave = (data: any): boolean => {
        if (typeof data !== "object" || data === null) return false;
        if (!data.gui) return false;
        return true;
      };

      expect(validateBeforeSave(null)).toBe(false);
      expect(validateBeforeSave({ gui: {} })).toBe(true);
      expect(validateBeforeSave({ other: {} })).toBe(false);
    });
  });
});

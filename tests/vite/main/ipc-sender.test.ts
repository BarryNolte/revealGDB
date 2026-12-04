/**
 * Comprehensive tests for ipc-sender module.
 *
 * @remarks
 * Tests cover:
 * - Window initialization and state management
 * - sendToRenderer behavior with and without window
 * - sendToAllRenderers with various window states
 * - Window destruction and recovery scenarios
 * - Multi-window broadcast scenarios
 */
// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BrowserWindow } from "electron";

const mockWebContents = {
  send: vi.fn(),
  isDestroyed: vi.fn(() => false),
};

const mockBrowserWindow = {
  webContents: mockWebContents,
  isDestroyed: vi.fn(() => false),
} as unknown as BrowserWindow;

const mockBrowserWindow2 = {
  webContents: { send: vi.fn(), isDestroyed: vi.fn(() => false) },
  isDestroyed: vi.fn(() => false),
} as unknown as BrowserWindow;

const destroyedWindow = {
  webContents: mockWebContents,
  isDestroyed: vi.fn(() => true),
} as unknown as BrowserWindow;

const destroyedWebContents = {
  send: vi.fn(),
  isDestroyed: vi.fn(() => true),
};

const windowWithDestroyedWebContents = {
  webContents: destroyedWebContents,
  isDestroyed: vi.fn(() => false),
} as unknown as BrowserWindow;

vi.doMock("electron", () => ({
  BrowserWindow: class {},
}));

// Import after mocking
import { sendToRenderer, sendToAllRenderers, setIpcWindow, setIpcWindowsProvider } from "../../../src/main/ipc-sender";

describe("ipc-sender", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Reset module state by reimporting
    vi.resetModules();
  });

  describe("sendToRenderer", () => {
    it("should not throw when no window is set", () => {
      expect(() => sendToRenderer("test-channel", { data: "test" })).not.toThrow();
    });

    it("should send to the renderer window when it's set", async () => {
      const { sendToRenderer, setIpcWindow } = await import(
        "../../../src/main/ipc-sender"
      );

      setIpcWindow(mockBrowserWindow);
      sendToRenderer("test-channel", { data: "test" });

      expect(mockWebContents.send).toHaveBeenCalledWith("test-channel", { data: "test" });
    });

    it("should handle multiple arguments", async () => {
      const { sendToRenderer, setIpcWindow } = await import(
        "../../../src/main/ipc-sender"
      );

      setIpcWindow(mockBrowserWindow);
      sendToRenderer("multi-arg-channel", "arg1", { nested: "value" }, 42);

      expect(mockWebContents.send).toHaveBeenCalledWith(
        "multi-arg-channel",
        "arg1",
        { nested: "value" },
        42,
      );
    });

    it("should handle undefined window gracefully", async () => {
      const { sendToRenderer, setIpcWindow } = await import(
        "../../../src/main/ipc-sender"
      );

      const nullWindow = null;
      // Type assertion needed for testing null case
      setIpcWindow(nullWindow as unknown as BrowserWindow);
      expect(() => sendToRenderer("test", "data")).not.toThrow();
    });
  });

  describe("sendToAllRenderers", () => {
    it("should not throw when no provider is set", () => {
      expect(() => sendToAllRenderers("test-channel", { data: "test" })).not.toThrow();
    });

    it("should send to all active windows when provider is set", async () => {
      const { sendToAllRenderers, setIpcWindowsProvider } = await import(
        "../../../src/main/ipc-sender"
      );

      const windows = [mockBrowserWindow, mockBrowserWindow2];
      setIpcWindowsProvider(() => windows);

      sendToAllRenderers("broadcast-channel", { message: "hello" });

      const mockSend1 = (mockBrowserWindow.webContents as any).send;
      const mockSend2 = (mockBrowserWindow2.webContents as any).send;

      expect(mockSend1).toHaveBeenCalledWith("broadcast-channel", { message: "hello" });
      expect(mockSend2).toHaveBeenCalledWith("broadcast-channel", { message: "hello" });
    });

    it("should filter out destroyed windows", async () => {
      const { sendToAllRenderers, setIpcWindowsProvider } = await import(
        "../../../src/main/ipc-sender"
      );

      const windows = [mockBrowserWindow, destroyedWindow];
      setIpcWindowsProvider(() => windows);

      sendToAllRenderers("filtered-channel", "data");

      const mockSend = mockWebContents.send;
      expect(mockSend).toHaveBeenCalledTimes(1);
      expect(mockSend).toHaveBeenCalledWith("filtered-channel", "data");
    });

    it("should filter out windows with destroyed webContents", async () => {
      const { sendToAllRenderers, setIpcWindowsProvider } = await import(
        "../../../src/main/ipc-sender"
      );

      const windows = [mockBrowserWindow, windowWithDestroyedWebContents];
      setIpcWindowsProvider(() => windows);

      (mockWebContents.send as any).mockClear();
      sendToAllRenderers("webcontents-channel", "payload");

      expect(mockWebContents.send).toHaveBeenCalledOnce();
      expect(mockWebContents.send).toHaveBeenCalledWith("webcontents-channel", "payload");
    });

    it("should fallback to sendToRenderer when provider returns no windows", async () => {
      const { sendToAllRenderers, setIpcWindowsProvider, setIpcWindow } = await import(
        "../../../src/main/ipc-sender"
      );

      setIpcWindow(mockBrowserWindow);
      setIpcWindowsProvider(() => []);

      (mockWebContents.send as any).mockClear();
      sendToAllRenderers("fallback-channel", "test");

      expect(mockWebContents.send).toHaveBeenCalledWith("fallback-channel", "test");
    });

    it("should fallback to sendToRenderer when provider returns null", async () => {
      const { sendToAllRenderers, setIpcWindowsProvider, setIpcWindow } = await import(
        "../../../src/main/ipc-sender"
      );

      setIpcWindow(mockBrowserWindow);
      setIpcWindowsProvider(() => null as any);

      (mockWebContents.send as any).mockClear();
      sendToAllRenderers("null-provider-channel", "data");

      expect(mockWebContents.send).toHaveBeenCalledWith("null-provider-channel", "data");
    });

    it("should handle empty provider result by filtering", async () => {
      const { sendToAllRenderers, setIpcWindowsProvider, setIpcWindow } = await import(
        "../../../src/main/ipc-sender"
      );

      setIpcWindow(mockBrowserWindow);
      setIpcWindowsProvider(() => [destroyedWindow, windowWithDestroyedWebContents]);

      (mockWebContents.send as any).mockClear();
      sendToAllRenderers("empty-filter-channel", "msg");

      // Should fallback to sendToRenderer
      expect(mockWebContents.send).toHaveBeenCalledWith("empty-filter-channel", "msg");
    });

    it("should handle multiple active windows with mixed states", async () => {
      const { sendToAllRenderers, setIpcWindowsProvider } = await import(
        "../../../src/main/ipc-sender"
      );

      const mockWindow3 = {
        webContents: { send: vi.fn(), isDestroyed: vi.fn(() => false) },
        isDestroyed: vi.fn(() => false),
      } as unknown as BrowserWindow;

      const windows = [mockBrowserWindow, destroyedWindow, mockBrowserWindow2, mockWindow3];
      setIpcWindowsProvider(() => windows);

      sendToAllRenderers("mixed-state-channel", { complex: { nested: "data" } });

      const mockSend1 = (mockBrowserWindow.webContents as any).send;
      const mockSend2 = (mockBrowserWindow2.webContents as any).send;
      const mockSend3 = (mockWindow3.webContents as any).send;

      // Only active windows should receive the message
      expect(mockSend1).toHaveBeenCalledWith("mixed-state-channel", { complex: { nested: "data" } });
      expect(mockSend2).toHaveBeenCalledWith("mixed-state-channel", { complex: { nested: "data" } });
      expect(mockSend3).toHaveBeenCalledWith("mixed-state-channel", { complex: { nested: "data" } });
    });
  });

  describe("setIpcWindow", () => {
    it("should allow setting a new window", async () => {
      const { setIpcWindow, sendToRenderer } = await import(
        "../../../src/main/ipc-sender"
      );

      const newMockWindow = {
        webContents: { send: vi.fn(), isDestroyed: vi.fn(() => false) },
        isDestroyed: vi.fn(() => false),
      } as unknown as BrowserWindow;

      setIpcWindow(newMockWindow);
      sendToRenderer("test", "data");

      expect((newMockWindow.webContents as any).send).toHaveBeenCalledWith("test", "data");
    });

    it("should replace previously set window", async () => {
      const { setIpcWindow, sendToRenderer } = await import(
        "../../../src/main/ipc-sender"
      );

      const window1 = {
        webContents: { send: vi.fn(), isDestroyed: vi.fn(() => false) },
        isDestroyed: vi.fn(() => false),
      } as unknown as BrowserWindow;

      const window2 = {
        webContents: { send: vi.fn(), isDestroyed: vi.fn(() => false) },
        isDestroyed: vi.fn(() => false),
      } as unknown as BrowserWindow;

      setIpcWindow(window1);
      (window1.webContents as any).send.mockClear();

      setIpcWindow(window2);
      sendToRenderer("test", "data");

      expect((window1.webContents as any).send).not.toHaveBeenCalled();
      expect((window2.webContents as any).send).toHaveBeenCalledWith("test", "data");
    });
  });

  describe("setIpcWindowsProvider", () => {
    it("should allow setting a provider function", async () => {
      const { setIpcWindowsProvider, sendToAllRenderers } = await import(
        "../../../src/main/ipc-sender"
      );

      const provider = vi.fn(() => [mockBrowserWindow, mockBrowserWindow2]);
      setIpcWindowsProvider(provider);

      sendToAllRenderers("test", "data");

      expect(provider).toHaveBeenCalled();
    });

    it("should replace previously set provider", async () => {
      const { setIpcWindowsProvider, sendToAllRenderers } = await import(
        "../../../src/main/ipc-sender"
      );

      const provider1 = vi.fn(() => [mockBrowserWindow]);
      const provider2 = vi.fn(() => [mockBrowserWindow2]);

      setIpcWindowsProvider(provider1);
      (mockBrowserWindow.webContents as any).send.mockClear();
      (mockBrowserWindow2.webContents as any).send.mockClear();

      setIpcWindowsProvider(provider2);
      sendToAllRenderers("test", "data");

      expect(provider1).not.toHaveBeenCalled();
      expect(provider2).toHaveBeenCalled();
      expect((mockBrowserWindow.webContents as any).send).not.toHaveBeenCalled();
      expect((mockBrowserWindow2.webContents as any).send).toHaveBeenCalled();
    });
  });

  describe("edge cases and integration", () => {
    it("should handle rapid successive sends", async () => {
      const { setIpcWindow, sendToRenderer } = await import(
        "../../../src/main/ipc-sender"
      );

      setIpcWindow(mockBrowserWindow);

      for (let i = 0; i < 10; i++) {
        sendToRenderer(`channel-${i}`, `data-${i}`);
      }

      expect((mockWebContents.send as any).mock.calls.length).toBe(10);
    });

    it("should handle special characters and objects in data", async () => {
      const { setIpcWindow, sendToRenderer } = await import(
        "../../../src/main/ipc-sender"
      );

      setIpcWindow(mockBrowserWindow);

      const complexData = {
        string: "hello\nworld\t\r",
        number: 42,
        boolean: true,
        null: null,
        array: [1, 2, 3],
        nested: { deep: { deeper: { value: "found" } } },
      };

      sendToRenderer("complex-channel", complexData);

      expect(mockWebContents.send).toHaveBeenCalledWith("complex-channel", complexData);
    });
  });
});

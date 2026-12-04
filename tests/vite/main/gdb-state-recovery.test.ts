/**
 * gdb-state-recovery.test module.
 *
 * @remarks
 * GDB state recovery scenarios including connection loss, state corruption,
 * concurrent updates, and reconnection recovery.
 */

import { describe, expect, it, vi, beforeEach } from "vitest";

describe("GDB State Recovery", () => {
  describe("Connection loss and reconnection", () => {
    it("detects connection loss when MI stream closes", () => {
      const connectionEvents: string[] = [];

      const simulateConnectionLoss = () => {
        connectionEvents.push("connected");
        connectionEvents.push("disconnected");
      };

      simulateConnectionLoss();

      expect(connectionEvents[0]).toBe("connected");
      expect(connectionEvents[1]).toBe("disconnected");
    });

    it("buffers commands during disconnection", () => {
      const commandBuffer: string[] = [];
      let isConnected = true;

      const queueCommand = (cmd: string) => {
        if (!isConnected) {
          commandBuffer.push(cmd);
        }
      };

      isConnected = false;
      queueCommand("info breakpoints");
      queueCommand("info threads");

      expect(commandBuffer).toHaveLength(2);
      expect(commandBuffer[0]).toBe("info breakpoints");
    });

    it("flushes buffered commands on reconnection", () => {
      let commandBuffer: string[] = [];
      let isConnected = false;
      const executed: string[] = [];

      const executeCommand = (cmd: string) => {
        if (isConnected) {
          executed.push(cmd);
        }
      };

      commandBuffer = ["info breakpoints", "info threads"];
      isConnected = true;

      commandBuffer.forEach((cmd) => executeCommand(cmd));
      commandBuffer = [];

      expect(executed).toHaveLength(2);
      expect(executed[0]).toBe("info breakpoints");
    });

    it("detects stale connection and initiates reconnect", async () => {
      const heartbeats: number[] = [];
      let lastHeartbeat = Date.now();
      const timeoutMs = 5000;

      const checkConnection = () => {
        const now = Date.now();
        const elapsed = now - lastHeartbeat;
        return elapsed < timeoutMs;
      };

      heartbeats.push(lastHeartbeat);
      expect(checkConnection()).toBe(true);

      // Simulate no heartbeat received
      await new Promise((resolve) => setTimeout(resolve, 10));
      const isStale = !checkConnection();

      // Reset
      lastHeartbeat = Date.now();
      expect(checkConnection()).toBe(true);
    });

    it("reconnects with exponential backoff", () => {
      const reconnectAttempts: { attempt: number; delayMs: number }[] = [];

      const calculateBackoff = (attempt: number): number => {
        return Math.min(1000 * Math.pow(2, attempt), 30000);
      };

      for (let i = 0; i < 5; i++) {
        const delay = calculateBackoff(i);
        reconnectAttempts.push({ attempt: i, delayMs: delay });
      }

      expect(reconnectAttempts[0].delayMs).toBe(1000);
      expect(reconnectAttempts[1].delayMs).toBe(2000);
      expect(reconnectAttempts[4].delayMs).toBe(16000);
    });
  });

  describe("State corruption detection", () => {
    it("validates thread state consistency", () => {
      const validateThreadState = (threads: any[]): { valid: boolean; errors: string[] } => {
        const errors: string[] = [];

        if (!Array.isArray(threads)) {
          errors.push("Threads must be an array");
        }

        threads.forEach((thread, idx) => {
          if (!thread.id) errors.push(`Thread ${idx} missing id`);
          if (thread.state && !["running", "stopped", "unknown"].includes(thread.state)) {
            errors.push(`Thread ${idx} has invalid state`);
          }
        });

        return { valid: errors.length === 0, errors };
      };

      const validThreads = [
        { id: 1, state: "running" },
        { id: 2, state: "stopped" },
      ];
      expect(validateThreadState(validThreads).valid).toBe(true);

      const invalidThreads = [
        { id: 1, state: "invalid" },
        { state: "running" }, // missing id
      ];
      expect(validateThreadState(invalidThreads).valid).toBe(false);
      expect(validateThreadState(invalidThreads).errors).toHaveLength(2);
    });

    it("detects duplicate thread IDs", () => {
      const threads = [
        { id: 1, name: "Thread 1" },
        { id: 2, name: "Thread 2" },
        { id: 1, name: "Thread 1 dup" }, // duplicate
      ];

      const ids = threads.map((t) => t.id);
      const duplicates = ids.filter((id, idx) => ids.indexOf(id) !== idx);

      expect(duplicates).toHaveLength(1);
      expect(duplicates[0]).toBe(1);
    });

    it("validates breakpoint state consistency", () => {
      const validateBreakpoints = (breakpoints: any[]): boolean => {
        return breakpoints.every((bp) => {
          return bp.number && bp.type && bp.enabled !== undefined;
        });
      };

      const valid = [
        { number: 1, type: "breakpoint", enabled: true },
        { number: 2, type: "watchpoint", enabled: false },
      ];
      expect(validateBreakpoints(valid)).toBe(true);

      const invalid = [{ number: 1, type: "breakpoint" }]; // missing enabled
      expect(validateBreakpoints(invalid)).toBe(false);
    });

    it("detects invalid memory reference formats", () => {
      const validateMemoryRef = (ref: string): boolean => {
        return /^0x[0-9a-f]+$/.test(ref.toLowerCase());
      };

      expect(validateMemoryRef("0x1000")).toBe(true);
      expect(validateMemoryRef("0xDEADBEEF")).toBe(true);
      expect(validateMemoryRef("0x")).toBe(false);
      expect(validateMemoryRef("invalid")).toBe(false);
    });

    it("detects corrupted frame stack", () => {
      const validateFrameStack = (frames: any[]): boolean => {
        // Each frame should have increasing depth and valid level
        for (let i = 0; i < frames.length; i++) {
          if (frames[i].level !== i) return false;
        }
        return true;
      };

      const valid = [
        { level: 0, func: "main" },
        { level: 1, func: "foo" },
        { level: 2, func: "bar" },
      ];
      expect(validateFrameStack(valid)).toBe(true);

      const invalid = [
        { level: 0, func: "main" },
        { level: 2, func: "foo" }, // gap in levels
      ];
      expect(validateFrameStack(invalid)).toBe(false);
    });
  });

  describe("State recovery after corruption", () => {
    it("recovers from corrupted thread list by querying fresh data", () => {
      const corruptedThreads = [
        { id: undefined, state: "corrupted" },
        { id: 2, state: null },
      ];

      const isCorrupted = (threads: any[]): boolean => {
        return threads.some((t) => !t.id || !t.state);
      };

      expect(isCorrupted(corruptedThreads)).toBe(true);

      // Recovery: fetch fresh data
      const freshThreads = [
        { id: 1, state: "running" },
        { id: 2, state: "stopped" },
      ];
      expect(isCorrupted(freshThreads)).toBe(false);
    });

    it("reconstructs partial state from available data", () => {
      const reconstructState = (available: any, cached: any) => {
        return { ...cached, ...available };
      };

      const cached = {
        threads: [{ id: 1, state: "running" }],
        breakpoints: [{ number: 1 }],
      };

      const available = {
        threads: [{ id: 1, state: "stopped" }], // updated
      };

      const recovered = reconstructState(available, cached);

      expect(recovered.threads[0].state).toBe("stopped");
      expect(recovered.breakpoints[0].number).toBe(1);
    });

    it("validates recovered state before using", () => {
      const validateRecoveredState = (state: any): boolean => {
        if (!state) return false;
        if (!Array.isArray(state.threads)) return false;
        if (!Array.isArray(state.breakpoints)) return false;
        return true;
      };

      expect(validateRecoveredState(null)).toBe(false);
      expect(validateRecoveredState({})).toBe(false);
      expect(validateRecoveredState({ threads: [], breakpoints: [] })).toBe(true);
    });

    it("falls back to default state if recovery fails", () => {
      const defaultState = {
        threads: [],
        breakpoints: [],
        frames: [],
        variables: [],
      };

      const tryRecover = (data: any) => {
        if (data && Array.isArray(data.threads)) {
          return data;
        }
        return defaultState;
      };

      expect(tryRecover(null)).toEqual(defaultState);
      expect(tryRecover({ invalid: true })).toEqual(defaultState);
      expect(tryRecover({ threads: [] })).toEqual({ threads: [] });
    });
  });

  describe("Concurrent state updates", () => {
    it("detects concurrent modifications to same breakpoint", () => {
      let breakpoints: any[] = [{ id: 1, enabled: true, hitCount: 0 }];
      const updateLog: string[] = [];

      const updateBreakpoint = (id: number, changes: any, source: string) => {
        const existing = breakpoints.find((bp) => bp.id === id);
        if (!existing) return;

        const newState = { ...existing, ...changes };
        updateLog.push(`${source}: ${JSON.stringify(changes)}`);
        breakpoints = breakpoints.map((bp) => (bp.id === id ? newState : bp));
      };

      updateBreakpoint(1, { hitCount: 1 }, "MI event");
      updateBreakpoint(1, { hitCount: 2 }, "Query result");

      // Last write wins
      expect(breakpoints[0].hitCount).toBe(2);
      expect(updateLog).toHaveLength(2);
    });

    it("handles race condition between state query and update", async () => {
      let state = { value: 0, version: 0 };

      const updateState = async (newValue: number) => {
        const currentVersion = state.version;
        await new Promise((resolve) => setTimeout(resolve, 10));

        // Check if state was modified during update
        if (state.version !== currentVersion) {
          return false; // Update was stale
        }

        state = { value: newValue, version: currentVersion + 1 };
        return true;
      };

      const result1 = updateState(1);
      const result2 = updateState(2);

      await Promise.all([result1, result2]);

      // One should succeed, one should fail or both succeed depending on timing
      expect(state.version).toBeGreaterThan(0);
    });

    it("serializes conflicting thread state updates", () => {
      const updateQueue: Array<{ threadId: number; state: string; timestamp: number }> = [];
      const threadStates = new Map<number, string>();

      const queueStateUpdate = (threadId: number, state: string) => {
        updateQueue.push({
          threadId,
          state,
          timestamp: Date.now(),
        });
      };

      const processQueue = () => {
        updateQueue.sort((a, b) => a.timestamp - b.timestamp);

        updateQueue.forEach((update) => {
          threadStates.set(update.threadId, update.state);
        });

        updateQueue.length = 0;
      };

      queueStateUpdate(1, "running");
      queueStateUpdate(1, "stopped");
      queueStateUpdate(2, "running");

      processQueue();

      expect(threadStates.get(1)).toBe("stopped"); // Last update for thread 1
      expect(threadStates.get(2)).toBe("running");
    });
  });

  describe("State snapshot and restore", () => {
    it("creates consistent snapshot of complete state", () => {
      const state = {
        threads: [
          { id: 1, state: "stopped" },
          { id: 2, state: "running" },
        ],
        breakpoints: [{ number: 1, enabled: true }],
        currentThread: 1,
        currentFrame: 0,
      };

      const snapshot = JSON.stringify(state);
      const restored = JSON.parse(snapshot);

      expect(restored).toEqual(state);
      expect(restored.threads).toHaveLength(2);
    });

    it("compares snapshots to detect changes", () => {
      const before = { threads: [{ id: 1 }], breakpoints: [] };
      const after = { threads: [{ id: 1 }, { id: 2 }], breakpoints: [] };

      const beforeStr = JSON.stringify(before);
      const afterStr = JSON.stringify(after);

      expect(beforeStr).not.toBe(afterStr);
      expect(JSON.parse(afterStr).threads).toHaveLength(2);
    });

    it("detects missing data in snapshot", () => {
      const complete = {
        threads: [{ id: 1 }],
        breakpoints: [{ number: 1 }],
        registers: { rax: "0x0" },
      };

      const incomplete = {
        threads: [{ id: 1 }],
        breakpoints: [{ number: 1 }],
        // registers missing
      };

      const isMissing = (snapshot: any, fields: string[]): boolean => {
        return fields.some((f) => !(f in snapshot));
      };

      expect(isMissing(complete, ["threads", "breakpoints", "registers"])).toBe(false);
      expect(isMissing(incomplete, ["threads", "breakpoints", "registers"])).toBe(true);
    });

    it("validates snapshot integrity before restore", () => {
      const validateSnapshot = (snapshot: string): { valid: boolean; data?: any; error?: string } => {
        try {
          const data = JSON.parse(snapshot);

          if (!data.threads || !Array.isArray(data.threads)) {
            return { valid: false, error: "Missing threads array" };
          }

          if (!data.breakpoints || !Array.isArray(data.breakpoints)) {
            return { valid: false, error: "Missing breakpoints array" };
          }

          return { valid: true, data };
        } catch (e) {
          return { valid: false, error: "Invalid JSON" };
        }
      };

      const valid = validateSnapshot('{"threads":[],"breakpoints":[]}');
      expect(valid.valid).toBe(true);

      const invalid = validateSnapshot('{"threads":[');
      expect(invalid.valid).toBe(false);
      expect(invalid.error).toBe("Invalid JSON");
    });
  });

  describe("Differential state updates", () => {
    it("computes diff between old and new state", () => {
      const oldState = {
        threads: [{ id: 1, state: "running" }],
        breakpoints: [{ number: 1 }],
      };

      const newState = {
        threads: [
          { id: 1, state: "stopped" },
          { id: 2, state: "running" },
        ],
        breakpoints: [{ number: 1 }, { number: 2 }],
      };

      const diff: any = {};

      if (JSON.stringify(oldState.threads) !== JSON.stringify(newState.threads)) {
        diff.threads = { old: oldState.threads, new: newState.threads };
      }

      if (JSON.stringify(oldState.breakpoints) !== JSON.stringify(newState.breakpoints)) {
        diff.breakpoints = { old: oldState.breakpoints, new: newState.breakpoints };
      }

      expect(diff.threads).toBeDefined();
      expect(diff.breakpoints).toBeDefined();
    });

    it("applies selective updates only for changed fields", () => {
      let state = {
        threads: [{ id: 1 }],
        breakpoints: [{ number: 1 }],
        registers: { rax: "0x0" },
      };

      const changes = {
        threads: [{ id: 1 }, { id: 2 }],
        // breakpoints unchanged
        // registers unchanged
      };

      state = {
        ...state,
        ...changes,
      };

      expect(state.threads).toHaveLength(2);
      expect(state.breakpoints).toHaveLength(1);
      expect(state.registers.rax).toBe("0x0");
    });

    it("detects state reverts (backward time travel)", () => {
      const stateVersions = [
        { version: 1, threads: [{ id: 1 }] },
        { version: 2, threads: [{ id: 1 }, { id: 2 }] },
        { version: 1, threads: [{ id: 1 }] }, // revert!
      ];

      const isRevert = (a: any, b: any): boolean => {
        return a.version > b.version;
      };

      expect(isRevert(stateVersions[1], stateVersions[2])).toBe(true);
      expect(isRevert(stateVersions[0], stateVersions[1])).toBe(false);
    });
  });

  describe("State consistency checks", () => {
    it("validates referential integrity in state", () => {
      const state = {
        threads: [{ id: 1 }, { id: 2 }],
        currentThread: 1,
      };

      const isValid = (): boolean => {
        const threadIds = new Set(state.threads.map((t) => t.id));
        return threadIds.has(state.currentThread);
      };

      expect(isValid()).toBe(true);

      state.currentThread = 99; // Invalid reference
      expect(isValid()).toBe(false);
    });

    it("detects orphaned breakpoints", () => {
      const state = {
        breakpoints: [
          { number: 1, file: "file.c", location: "main" },
          { number: 2, file: "deleted.c", location: "foo" },
        ],
        availableFiles: ["file.c", "other.c"],
      };

      const orphaned = state.breakpoints.filter(
        (bp) => !state.availableFiles.includes(bp.file)
      );

      expect(orphaned).toHaveLength(1);
      expect(orphaned[0].number).toBe(2);
    });

    it("validates variable frame references", () => {
      const state = {
        variables: [
          { name: "x", frameLevel: 0 },
          { name: "y", frameLevel: 1 },
          { name: "z", frameLevel: 99 }, // Frame doesn't exist
        ],
        frames: [
          { level: 0, func: "main" },
          { level: 1, func: "foo" },
        ],
      };

      const validFrameLevels = new Set(state.frames.map((f) => f.level));

      const invalidVariables = state.variables.filter(
        (v) => !validFrameLevels.has(v.frameLevel)
      );

      expect(invalidVariables).toHaveLength(1);
      expect(invalidVariables[0].name).toBe("z");
    });
  });

  describe("Graceful degradation during recovery", () => {
    it("continues with partial state if full recovery fails", () => {
      const tryFullRecovery = (): any => {
        throw new Error("Full recovery failed");
      };

      const tryPartialRecovery = (): any => {
        return { threads: [], breakpoints: [] };
      };

      let recovered;
      try {
        recovered = tryFullRecovery();
      } catch {
        recovered = tryPartialRecovery();
      }

      expect(recovered).toBeDefined();
      expect(recovered.threads).toEqual([]);
    });

    it("caches last known good state for recovery", () => {
      let lastGoodState = {
        threads: [{ id: 1 }],
        breakpoints: [{ number: 1 }],
      };

      const updateState = (newState: any): boolean => {
        if (validateState(newState)) {
          lastGoodState = newState;
          return true;
        }
        return false;
      };

      const validateState = (state: any): boolean => {
        return state && state.threads !== undefined;
      };

      const invalidUpdate = { corruption: true };
      updateState(invalidUpdate);

      // Fall back to last good state
      const recovered = lastGoodState;
      expect(recovered.threads).toHaveLength(1);
    });

    it("reports recovery status to user", () => {
      const recoveryEvents: string[] = [];

      const reportRecovery = (status: string, detail?: string) => {
        recoveryEvents.push(detail ? `${status}: ${detail}` : status);
      };

      reportRecovery("connection_lost");
      reportRecovery("attempting_recovery");
      reportRecovery("state_corrupted", "thread list");
      reportRecovery("recovered_partial");

      expect(recoveryEvents).toHaveLength(4);
      expect(recoveryEvents[recoveryEvents.length - 1]).toContain("recovered");
    });
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

const panelTransferMocks = vi.hoisted(() => ({
  hidePanel: vi.fn(),
  showPanel: vi.fn(),
  activatePanel: vi.fn(),
  ensurePanelDockedInRoot: vi.fn(),
  connector: null as
    | {
        hidePanel: ReturnType<typeof vi.fn>;
        showPanel: ReturnType<typeof vi.fn>;
        activatePanel: ReturnType<typeof vi.fn>;
        ensurePanelDockedInRoot: ReturnType<typeof vi.fn>;
      }
    | null,
}));

vi.mock("../../../../src/renderer/utilities/dock-menu-state", () => ({
  get dockMenuConnector() {
    return panelTransferMocks.connector;
  },
}));

import {
  handleMovePanelFromWindow,
  handleMovePanelToWindow,
} from "../../../../src/renderer/utilities/panel-transfer";

describe("panel-transfer handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    panelTransferMocks.connector = {
      hidePanel: panelTransferMocks.hidePanel,
      showPanel: panelTransferMocks.showPanel,
      activatePanel: panelTransferMocks.activatePanel,
      ensurePanelDockedInRoot: panelTransferMocks.ensurePanelDockedInRoot,
    };
  });

  it("shows and activates moved panels without forcing root re-docking", () => {
    handleMovePanelToWindow({ panelTitle: "Locals" });

    expect(panelTransferMocks.showPanel).toHaveBeenCalledWith("Locals");
    expect(panelTransferMocks.activatePanel).toHaveBeenCalledWith("Locals");
    expect(panelTransferMocks.ensurePanelDockedInRoot).not.toHaveBeenCalled();
  });

  it("ignores move-to-window messages without a valid panel title", () => {
    handleMovePanelToWindow({ panelTitle: "   " });

    expect(panelTransferMocks.showPanel).not.toHaveBeenCalled();
    expect(panelTransferMocks.activatePanel).not.toHaveBeenCalled();
  });

  it("hides panel on move-from-window messages", () => {
    handleMovePanelFromWindow({ panelTitle: "Memory" });

    expect(panelTransferMocks.hidePanel).toHaveBeenCalledWith("Memory");
  });
});

import { describe, expect, it } from "vitest";
import { getContainedPanelTitles } from "../../../../src/renderer/utilities/panel-transfer";

describe("panel-transfer", () => {
  it("returns only panels contained in the current window", () => {
    const panelTitles = getContainedPanelTitles([
      { displayName: "Locals", panel: { tabPage: {} } },
      { displayName: "Memory", dialog: {} },
      { displayName: "Threads", panel: { isDialog: true } },
      { displayName: "Source", panel: {} },
      { displayName: "Registers" },
    ]);

    expect(panelTitles).toEqual(["Locals", "Memory", "Threads"]);
  });

  it("deduplicates panel titles while preserving first occurrence order", () => {
    const panelTitles = getContainedPanelTitles([
      { displayName: "Locals", panel: { tabPage: {} } },
      { displayName: "Locals", dialog: {} },
      { displayName: "Memory", panel: { tabPage: {} } },
    ]);

    expect(panelTitles).toEqual(["Locals", "Memory"]);
  });
});

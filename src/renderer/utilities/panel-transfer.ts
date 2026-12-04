import { dockMenuConnector } from "./dock-menu-state";

type TransferPanelInfo = {
  displayName: string;
  dialog?: unknown;
  panel?: {
    tabPage?: unknown;
    isDialog?: boolean;
  };
};

function getPanelTitle(data: unknown): string | undefined {
  const panelTitle = (data as { panelTitle?: unknown } | undefined)?.panelTitle;
  if (typeof panelTitle !== "string") {
    return undefined;
  }
  const trimmed = panelTitle.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function getContainedPanelTitles(panelInfos: TransferPanelInfo[]): string[] {
  return [
    ...new Set(
      panelInfos
        .filter((info) => Boolean(info.panel?.tabPage || info.dialog || info.panel?.isDialog))
        .map((info) => info.displayName),
    ),
  ];
}

export function handleMovePanelFromWindow(data: unknown): void {
  const panelTitle = getPanelTitle(data);
  if (!panelTitle) {
    return;
  }
  dockMenuConnector?.hidePanel(panelTitle);
}

export function handleMovePanelToWindow(data: unknown): void {
  const panelTitle = getPanelTitle(data);
  if (!panelTitle) {
    return;
  }
  dockMenuConnector?.showPanel(panelTitle);
  dockMenuConnector?.activatePanel(panelTitle);
}

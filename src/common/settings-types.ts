/**
 * Shared application settings types used across renderer and main processes.
 *
 * @remarks
 * These types model the `gdb` subtree returned by `getSettings()` from the main-process settings store.
 * Settings are persisted to disk using electron-settings and restored on application startup.
 * `ConnectionConfig` represents the loose, pre-normalization shape of connection entries that may
 * originate from older settings files before being converted to a normalized connection.
 *
 * @module common/settings-types
 */

/**
 * Complete GDB application settings structure.
 *
 * @remarks
 * Maps to the root-level `gdb` key in the persisted settings.json file.
 * Contains UI state, debugger configuration, connection history, and user preferences.
 *
 * @public
 */
export interface GdbSettings {
  /** GUI-specific settings including layouts, themes, and display preferences */
  gui?: {
    /** Saved dock layout configurations, indexed by layout identifier */
    layouts?: Record<
      string,
      {
        dockLayout?: unknown;
        windowSize?: unknown;
        title?: string;
      }
    >;
    /** Theme name for the source code viewer */
    sourceViewerTheme?: string;
    /** Font size for source code display */
    sourceViewerFontSize?: string;
    /** Font family name for source code display */
    sourceViewerFontName?: string;
    /** Application theme: "light", "dark", or "system" */
    applicationTheme?: string;
    /** Whether to show debug information in the UI */
    showDebugInfo?: boolean;
    /** Whether to disable automatic symbol file loading */
    disableAutoSymbolLoading?: boolean;
    /** Grid column visibility and configuration states */
    gridColumns?: Record<string, unknown>;
    /** Sections view display options */
    sectionsView?: {
      showEmptySpace?: boolean;
      showLegend?: boolean;
    };
  };
  /** Command execution history */
  command?: {
    history?: string[];
  };
  /** Array of saved connection configurations */
  connections?: ConnectionConfig[];
  /** The last used connection (may be a reference or configuration) */
  lastUsedConnection?: unknown;
  /** Array of dangerous commands and user responses */
  dangerousCommands?: unknown[];
}

/**
 * Pre-normalized connection configuration.
 *
 * @remarks
 * This shape allows for flexible input before normalization.
 * Fields may be optional or in alternate formats (e.g., `commands` can be a string or array).
 * This type is typically normalized to a stricter form before use in connection operations.
 *
 * @public
 */
export interface ConnectionConfig {
  /** Display name for the connection */
  name?: string;
  /** Shell executable to use for the connection */
  shell?: string;
  /** Type of connection (e.g., "local", "ssh", "wsl") */
  connectionType?: string;
  /** Commands to execute; can be a string (space-separated) or array */
  commands?: string[] | string;
  /** Additional arguments; can be a string (space-separated) or array */
  extraArguments?: string[] | string;
  /** WSL distribution name if applicable */
  wslDistribution?: string;
}

/**
 * Shared connection types used across main and renderer processes.
 *
 * @remarks
 * Pure data type module safe to import from any layer without creating circular dependencies.
 * Contains normalized connection configuration after user input has been validated and processed.
 *
 * @module common/connection-types
 */

/**
 * Normalized connection configuration for a debugger session.
 *
 * @remarks
 * This is the processed form of a connection after validation and normalization.
 * All fields should be present and valid before a connection attempt is made.
 *
 * @public
 */
export type NormalizedConnection = {
  /** Display name for this connection configuration */
  name: string;
  /** Shell executable path (e.g., `/bin/bash`, `C:\\Windows\\System32\\cmd.exe`) */
  shell: string;
  /** Array of commands to execute when establishing the connection */
  commands: string[];
  /** Optional WSL distribution name if connecting via Windows Subsystem for Linux */
  wslDistribution?: string;
};

# Bundle Report Fix Summary

## Issue
Bundle reports were not being updated when running metrics commands, causing the metrics dashboard to display stale bundle analysis data.

## Root Cause
The `metrics:all` command was calling `build:renderer:analyze` which only generates the renderer bundle report. The full Electron build with bundle analysis (`build:analyze` with main, preload, and renderer processes) was not included in the metrics workflow.

## Solution
Two targeted changes to `package.json`:

### 1. Added `build:analyze:no-dashboard` command
```json
"build:analyze:no-dashboard": "cross-env REVEALGDB_BUILD=release REVEALGDB_DEBUG=false REVEALGDB_ANALYZE_BUNDLE=true electron-vite build"
```
- Runs full Electron build with bundle analysis enabled
- Generates bundle reports for all three processes (main, preload, renderer)
- Does NOT call `metrics:dashboard` to avoid duplicate dashboard regeneration
- Can be used in scripts as a build-only step

### 2. Updated `metrics:all` command
```json
"metrics:all": "npm run metrics:coverage && npm run metrics:benchmark && npm run metrics:coupling && npm run metrics:maintainability && npm run build:analyze:no-dashboard && npm run metrics:dashboard"
```
- Changed from `build:renderer:analyze` → `build:analyze:no-dashboard`
- Now regenerates ALL bundle reports (main, preload, renderer) during metrics collection
- Dashboard is generated once at the end with fresh bundle data

## Related Commands
- `npm run build:analyze` - Full build with bundle analysis AND dashboard update (standalone use)
- `npm run build:analyze:no-dashboard` - Full build with bundle analysis WITHOUT dashboard (for use in scripts)
- `npm run metrics:all` - Comprehensive metrics collection including all bundle reports
- `npm run metrics:coupling` - Coupling analysis (does not regenerate bundle reports)

## Verification
✅ All bundle reports updated when running `npm run metrics:all`
✅ Dashboard displays current bundle reports with "just now" staleness indicator
✅ Main, preload, and renderer bundle reports all regenerated
✅ Dashboard functionality working (tabs switch between bundle visualizations)
✅ No regression to other metrics commands

## Files Modified
- `package.json` - Added `build:analyze:no-dashboard`, updated `metrics:all`

## Impact
- Users running `npm run metrics:all` now get current bundle analysis in the dashboard
- Standalone `npm run build:analyze` continues to work as before with dashboard update
- Other metrics commands (`metrics:coupling`, `metrics:maintainability`, etc.) unchanged
- Minimal performance impact - bundle analysis only runs during full metrics collection

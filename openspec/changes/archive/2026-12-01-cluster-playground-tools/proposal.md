## Why

The user supplied additional extension screenshots and explicitly requested terminal entry points at cluster, database and collection scope, and collection document browsing in the existing Cluster Playground mockup.

The archived `cluster-playground` baseline remains unchanged. This change extends that prototype; it is not production shell or database implementation.

## What Changes

- Add a cluster terminal action and database/collection-specific terminal actions.
- Display the terminal's current namespace and provide a bounded, read-only command simulation.
- Provide a persistent Terminal toggle and free-form multiline editor; Ctrl+Enter, Cmd+Enter or Run submits through the same safe sample-command simulator.
- Add collection Documents entry points, a JSON filter, paged table/JSON results and document inspection.
- Reuse the active simulated connection, clear tool state on invalidation and preserve the confirmed blurred authentication experience.
- Document screenshot evidence, supported prototype commands and remaining production questions.

## Capabilities

### New Capabilities

- `playground-terminal`: Session-bound cluster, database and collection terminal context with curated simulated output.
- `collection-documents`: Read-only synthetic collection document browsing and limited JSON find filtering.

### Modified Capabilities

None. Existing lifecycle and authentication requirements remain applicable to both new tools.

## Impact

- Only the Cluster Playground prototype, its documentation and feature inventory change.
- No dependencies, network requests, real command execution, persistent storage, import/export, writes or actual database connectivity.
- The second screenshot has Documents selected. Query Insights performance behavior and Indexes behavior are not visible and are not inferred.
- The user explicitly requested archival on 2026-12-01. Archive the completed prototype scope only; do not start unrelated features or imply production execution/security approval.

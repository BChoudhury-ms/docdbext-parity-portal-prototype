## Why

The Azure DocumentDB VS Code extension provides a Query Playground (`playground-terminal.png`): a mongosh-syntax script file bound to a connection and database, with Run / Run All, per-statement Collection View and Shell actions. The portal has no equivalent. The user asked to explore it as a Cluster Playground tool, with a Monaco-based editor, `.js` import/export and simple JavaScript executing at runtime in the mockup, for approval review.

The archived `cluster-playground` and `cluster-playground-tools` changes remain unchanged. This change extends that prototype; it is not a production execution design.

## What Changes

- Add a cluster-level **Query Playground** command that opens a separate workspace section beside Documents and Terminal. Terminal remains.
- Provide a Monaco editor (local `vendor/` copy, JavaScript highlighting, no TypeScript worker, small completion/hover provider) with Run current block (Ctrl+Enter), Run All (Ctrl+Shift+Enter) and per-statement `Run | Collection View | Shell` actions.
- Execute the user's JavaScript in a restricted Web Worker against a simulated mongosh-style `db` over in-memory sample data, including simulated writes. Show the last statement's result plus a Console tab.
- Show results with the Documents Table/JSON renderer; Collection View opens Documents and Shell opens Terminal for that namespace.
- Export the script as `.js` and import a `.js` file without running it. Script text survives session expiry; results, simulated data and the connection do not.
- Keep the blurred sample preview and username/password overlay. The portal builds any connection in volatile memory only; the mockup never displays or accepts a connection string.
- Document how production would connect to a real DocumentDB and run scripts (broker + mongosh), without building it.

## Capabilities

### New Capabilities

- `playground-query-editor`: Monaco script editor with runtime execution against simulated data, results, namespace actions, file import/export and session-bound lifecycle.

### Modified Capabilities

None. Existing authentication and lifecycle requirements still apply to the new tool.

## Impact

- Only the Cluster Playground prototype, its documentation and the feature inventory change; Monaco files are added under `features/cluster-playground/vendor/`.
- No network requests, real database connectivity, persistent storage of credentials or results, or production approval. Evaluating user JavaScript replaces the archived "never evaluate entered text" rule for this tool only, inside the restricted worker described in the design.
- Query Insights, Indexes and other extension features are not addressed.

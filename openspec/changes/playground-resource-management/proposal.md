## Why

Extend Cluster Playground with the approved database and collection management mockup. The user's initial "cluster" mutation terminology was clarified to mean collection, not an Azure cluster resource.

## What Changes

- Expose Create database and Create collection in the cluster command bar and overflow menu. Expose Create collection in database overviews and overflow menus.
- Use create drawers: database name plus required first collection; or existing database plus collection name, with the database locked when launched at database scope.
- Put deletion only in the matching database or collection overflow menus. Require exact-name confirmation and show destructive-impact warnings.
- Simulate loading, permission denial, network failure, cancellation and session invalidation. Retain inventory changes across refresh, but never across sessions.
- Start created collections empty across Documents, Terminal and Query Playground. Keep the existing original sample data and tool behavior.
- Add secondary-only Copy collection on source collections and Paste collection on target databases and collections. Copy snapshots sample documents and synthetic indexes in session memory, never the system clipboard. Database paste uses the source name; collection paste appends without overwriting. Name, document-ID and index-definition conflicts fail atomically in the simulation.

## Capabilities

### New Capabilities

- `playground-resource-management`: session-only create and delete flows for databases and collections.
- `collection-copy-paste`: source snapshots, database/collection targets, paste previews, conflict handling and cross-tool sample consistency.

### Modified Capabilities

None. Existing session and authentication requirements remain applicable.

## Impact

Only Cluster Playground and its directly related documentation change. There are no real writes, Azure resource changes, new dependencies or persistent storage. Native HTML controls follow the existing Fluent UI v9-inspired styling. The naming subset and failure outcomes are prototype choices, not verified service behavior. Script-worker writes remain separate from the explorer inventory.

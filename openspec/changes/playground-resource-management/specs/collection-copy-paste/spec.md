## ADDED Requirements

### Requirement: Secondary-only collection copy and paste

The prototype SHALL expose Copy collection only in collection overflow menus and Paste collection only in database and collection overflow menus. Paste SHALL be disabled until a source snapshot is copied successfully. Menu keyboard navigation SHALL skip disabled items. These operations SHALL NOT be primary toolbar actions.

#### Scenario: Copy a source collection

- **WHEN** a connected user chooses Copy collection from a collection row or overview overflow menu
- **THEN** the prototype snapshots its sample documents and synthetic index definitions in session memory
- **AND** a status strip identifies the source and copied sample-document/index counts
- **AND** neither credentials nor the system clipboard are accessed

#### Scenario: Copy fails

- **WHEN** copy encounters the simulated read-permission, network or unavailable-index outcome
- **THEN** an actionable error is shown, without replacing an earlier valid snapshot or reporting success
- **AND** an authentication-expiry outcome instead invalidates the session and clears its snapshot

### Requirement: Explicit paste target and append semantics

The prototype SHALL preview source, target, sample-document count, synthetic indexes and impact before applying paste. Database paste SHALL create a collection using the source name automatically, rejecting name collisions. Collection paste SHALL append documents and add missing compatible index definitions without replacing existing documents or matching indexes.

#### Scenario: Paste into a database

- **WHEN** a user confirms Paste collection from a target database overflow menu
- **THEN** the source-named collection is created with the copied sample documents and index definitions
- **AND** the explorer reveals and selects it

#### Scenario: Paste into an existing collection

- **WHEN** a user confirms Paste collection from a target collection overflow menu
- **THEN** existing documents are retained and copied documents are appended
- **AND** matching index definitions are retained once and missing definitions are added
- **AND** selecting the original source as target is rejected explicitly

#### Scenario: Reject conflicts without partial changes

- **WHEN** a database target already contains the source name, a collection contains duplicate copied document IDs, or an index name has a conflicting definition
- **THEN** the entire simulated paste is rejected with a specific error
- **AND** no documents, indexes, counts or collections are changed

### Requirement: Session-bound consistent copied data

Copied snapshots and successful paste results SHALL survive inventory refresh but clear on disconnect, expiry, navigation or reset. Documents, Terminal and Query Playground SHALL read the pasted sample document values, and Query Playground SHALL expose pasted index definitions. Cancellation, simulated write failure and session invalidation SHALL prevent pending paste changes.

#### Scenario: Copy scope and snapshot independence

- **WHEN** an original collection is copied and its source is later deleted
- **THEN** the copied snapshot remains pasteable in that session
- **AND** the snapshot contains its 75 generated sample documents, not the independent dashboard total or script-worker-only writes

#### Scenario: Cancel, fail or invalidate paste

- **WHEN** a paste is cancelled, fails with the selected write/network outcome, or its session ends
- **THEN** no pending paste can apply later and the inventory is unchanged
- **AND** retry after failure preserves the source and target preview
- **AND** session invalidation clears copy status and resource details and disables Paste on reconnect

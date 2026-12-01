# playground-terminal Specification

## Purpose
Define a context-aware, read-only terminal simulation within the authenticated Cluster Playground prototype.

## Requirements

### Requirement: Explicit terminal scope

The prototype SHALL offer terminal entry points for the complete accessible cluster, a selected database and a selected collection. The terminal SHALL clearly display its current namespace, and context SHALL NOT be described as a database authorization boundary.

#### Scenario: Open cluster terminal from a selected collection

- **WHEN** a connected user selects Cluster terminal
- **THEN** the terminal starts in cluster context without inheriting the selected collection

#### Scenario: Open a namespace terminal

- **WHEN** a connected user opens the terminal from a database or collection
- **THEN** the corresponding database and optional collection are preselected and displayed
- **AND** opening another context clears the previous command input and transcript

### Requirement: Bounded safe command simulation

The terminal SHALL execute no real commands and SHALL parse only its documented read-only sample commands. Unsupported input SHALL produce a curated error without execution or raw-input echo.

#### Scenario: Read sample data

- **WHEN** the user submits a supported command
- **THEN** the terminal returns context-appropriate synthetic output with a visible simulation label
- **AND** find output states its bounded sample-result limit

#### Scenario: Unsupported or write command

- **WHEN** the user submits unsupported text or a mutation
- **THEN** the input clears and an explicit not-executed error appears
- **AND** arbitrary JavaScript is never evaluated

### Requirement: Workspace terminal toggle and free-form editor

The prototype SHALL provide a persistent, keyboard-operable Terminal toggle in the authenticated workspace. It SHALL open the current namespace and expose its pressed state. A multiline text editor SHALL accept user-written queries without requiring a command shortcut, while preserving the explicit sample-execution limits.

#### Scenario: Toggle from Documents and back

- **WHEN** the user enables Terminal from collection Documents
- **THEN** the terminal opens for that collection and receives editor focus without reauthentication
- **AND** toggling off returns to that collection's Documents view with tool state reset according to the existing navigation policy

#### Scenario: Toggle from cluster or database overview

- **WHEN** the user enables Terminal from an overview
- **THEN** the terminal uses that overview's cluster or database context
- **AND** toggling off returns to the overview

#### Scenario: Write and submit a multiline query

- **WHEN** the user types freely in the terminal editor
- **THEN** Enter inserts a new line without submitting
- **AND** Ctrl+Enter, Cmd+Enter or Run submits through the existing safe command simulator
- **AND** unsupported input is not evaluated or presented as a successful real database operation

### Requirement: Session-bound terminal lifecycle

The terminal SHALL reuse the active simulated database session, retain only bounded runtime transcript data and clear its input/output on session invalidation.

#### Scenario: Session expires during a command

- **WHEN** disconnect, expiry or context replacement occurs before a simulated command finishes
- **THEN** its input/output are cleared and late completion cannot restore them
- **AND** reconnecting requires new dummy credentials without a secret-bearing connection string

## ADDED Requirements

### Requirement: Query Playground entry and context

The authenticated Cluster Playground SHALL provide a cluster-level Query Playground action that opens a separate workspace section beside Documents and Terminal without a second credential prompt. The editor SHALL display its current namespace.

#### Scenario: Open from the cluster

- **WHEN** a connected user selects Query Playground
- **THEN** the editor workspace opens with the cluster or selected database context displayed
- **AND** Terminal and Documents remain available

#### Scenario: Not connected

- **WHEN** the user has not connected
- **THEN** Query Playground is unavailable and the blurred sample preview with the credentials overlay remains
- **AND** no connection string field is offered

### Requirement: Monaco editor and run actions

The editor SHALL use a locally bundled Monaco editor with JavaScript highlighting, sample-data completions and keyboard-accessible exit. It SHALL provide Run current block (Ctrl+Enter), Run All (Ctrl+Shift+Enter) and per-statement Run, Collection View and Shell actions.

#### Scenario: Run the current block

- **WHEN** the user presses Ctrl+Enter inside a statement
- **THEN** only that block runs and its result appears in the results pane

#### Scenario: Run all statements

- **WHEN** the user presses Ctrl+Shift+Enter or selects Run All
- **THEN** the whole script runs and only the last statement's result is shown
- **AND** `console.log` output appears in the Console tab

#### Scenario: Open a namespace in another tool

- **WHEN** the user selects Collection View or Shell on a statement for a collection
- **THEN** Documents or Terminal opens for that namespace

#### Scenario: Leave the editor with the keyboard

- **WHEN** the editor has focus and no suggestion or snippet is active, and the user presses Escape
- **THEN** focus moves to a known control outside the editor

### Requirement: Restricted runtime execution against simulated data

The prototype SHALL execute the user's JavaScript in a restricted worker against a simulated mongosh-style `db` over in-memory sample data, including simulated writes. The worker SHALL have no network, DOM, storage or credential access, and SHALL be terminated on timeout or cancellation.

#### Scenario: Run a JavaScript script

- **WHEN** a script uses variables, loops and supported `db` calls
- **THEN** it runs and the final result is shown with a visible simulated label

#### Scenario: Write to sample data

- **WHEN** a script inserts, updates or deletes documents
- **THEN** only the in-memory copy changes and a simulated-data note is shown
- **AND** the changes reset when the runtime stops, the user leaves the tool, or on disconnect, expiry, loss or reset

#### Scenario: Timeout, cancel or error

- **WHEN** a script exceeds the timeout, is cancelled, throws or uses an unsupported API
- **THEN** the worker is terminated or the error is shown as curated text
- **AND** late results never replace the cleared or newer state

#### Scenario: Network attempt

- **WHEN** a script calls a network API
- **THEN** it fails and no request leaves the page

### Requirement: Script files

The editor SHALL export the script text as a `.js` file and import a `.js` file into the editor without running it. Exports SHALL NOT contain results, data or connection details.

#### Scenario: Export

- **WHEN** the user selects Export
- **THEN** a `.js` file containing only the script text is downloaded

#### Scenario: Import

- **WHEN** the user imports a valid, size-bounded `.js` file
- **THEN** its text replaces or fills the editor and nothing runs automatically

### Requirement: Session-bound lifecycle

Query results, console output, worker and simulated data changes SHALL be runtime-only and cleared on disconnect, expiry, connection loss, reset and page departure. Script text MAY survive expiry and disconnect. Reconnecting SHALL require a username and password again and SHALL NOT use a stored or displayed connection string.

#### Scenario: Session expires

- **WHEN** the session expires or the connection is lost, including during a run
- **THEN** results, console output and simulated changes clear and the worker stops
- **AND** the script text remains and the blurred preview with the credentials overlay appears

#### Scenario: Reconnect

- **WHEN** the user reconnects with new dummy credentials
- **THEN** the editor reopens with the preserved script and fresh sample data

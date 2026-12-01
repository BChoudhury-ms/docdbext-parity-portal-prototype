## ADDED Requirements

### Requirement: Contextual create and delete entry points

The prototype SHALL expose Create database and Create collection as visible cluster commands and as cluster overflow actions. Database overviews SHALL expose Create collection visibly and in their overflow menus. Database and collection explorer rows SHALL expose labelled overflow menus. Delete database SHALL appear only at database scope and Delete collection only at collection scope, as destructive secondary actions.

#### Scenario: Open contextual actions

- **WHEN** a connected user opens a cluster, database or collection menu
- **THEN** only actions appropriate to that resource level are shown
- **AND** the menu is keyboard navigable and operable without hovering

### Requirement: Create resources using drawers

The prototype SHALL use a modal right-side drawer for creation. Database creation SHALL require a database name and first collection name and create both together. Collection creation SHALL require an existing database and new collection name. Database-scoped creation SHALL preselect and lock the database. Validation SHALL reject missing or duplicate names without changing the inventory and SHALL explain the prototype-only naming subset.

#### Scenario: Create from cluster scope

- **WHEN** the user submits a new database with its first collection, or an existing database with a new collection
- **THEN** a loading state precedes the simulated inventory change
- **AND** success reveals and selects the created collection, clears any hiding database filter and updates counts
- **AND** created collections have no documents in Documents, Terminal or Query Playground

#### Scenario: Create from database scope

- **WHEN** Create collection is invoked from a database overview or row menu
- **THEN** its database is preselected and cannot be changed in that drawer

### Requirement: Explicit destructive confirmation

The prototype SHALL use confirmation dialogs for deletion, display the target and impact, and disable submission until the exact resource name is entered. Database deletion SHALL remove all its collections; collection deletion SHALL remove only that collection. Deletion SHALL NOT be available as a primary command.

#### Scenario: Confirm deletion

- **WHEN** the exact resource name is entered and simulated deletion succeeds
- **THEN** the resource disappears from inventory and affected tool state is cleared
- **AND** database deletion returns to All databases while collection deletion returns to its database
- **AND** a database with no remaining collections remains usable for collection creation

### Requirement: Session-bound mutation lifecycle and failures

The prototype SHALL keep management changes only in session memory, preserve them across inventory refresh and clear them on session invalidation. Cancelled or invalidated mutations SHALL NOT later change inventory. Modal flows SHALL support Escape, focus containment and focus restoration.

#### Scenario: Cancel or expire during submission

- **WHEN** the user cancels or the session ends before a simulated mutation completes
- **THEN** the pending completion cannot apply its change
- **AND** session invalidation closes the dialog and clears resource fields

### Requirement: Explicit mutation failures and retry

Mutation outcomes SHALL be selectable independently of connection/read scenarios. Permission and network failures SHALL display actionable errors, preserve the target and inputs and allow retry without claiming success.

#### Scenario: Failure and retry

- **WHEN** write-permission denial or network failure is selected
- **THEN** submission leaves inventory unchanged and preserves form input with an error
- **AND** retry with Success selected can complete without another credential prompt

#### Scenario: Refresh after changes

- **WHEN** inventory refresh succeeds after creating or deleting a resource
- **THEN** the session inventory retains those changes, including confirmed empty inventory
- **AND** disconnect and reconnect restore a fresh sample catalog
- **AND** transient refresh failure still retains timestamped data and marks connection health unconfirmed

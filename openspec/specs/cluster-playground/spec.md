# cluster-playground Specification

## Purpose
Define the Azure DocumentDB Cluster Playground interactive prototype: a portal-style blade for simulated authentication, accessible database and collection discovery, statistics, and explicit connection lifecycle handling without persistent credentials. The unauthenticated experience uses an inert, blurred sample explorer and ready-to-explore workspace behind a clear connection prompt. This specification describes prototype behavior, not an approved production connection architecture.

## Requirements

### Requirement: Separate portal blade

The prototype SHALL expose Cluster Playground as a resource-navigation destination, preserve existing Overview functionality, and keep management-plane resource context available without database authentication.

#### Scenario: Open Playground

- **WHEN** the user follows Cluster Playground from Overview
- **THEN** a separate blade-style page shows the resource context and a disconnected connection panel
- **AND** no authenticated database inventory or statistics have been loaded; the blurred background contains only isolated synthetic sample data

### Requirement: Nonpersistent simulated authentication

The prototype SHALL accept dummy credentials only, discard dummy input immediately on submission, and SHALL NOT store passwords, credential-bearing strings or connection inputs in persistent storage, URLs, logging or telemetry.

#### Scenario: Connect successfully

- **WHEN** a username and nonempty dummy password are submitted with the success outcome selected
- **THEN** inputs clear immediately, a cancellable loading state appears, and a synthetic database session is established
- **AND** no password is copied into application state or used to select the result

#### Scenario: Authentication or network failure

- **WHEN** the corresponding simulated failure outcome is selected
- **THEN** an actionable curated error appears without echoing credentials
- **AND** no session or database inventory is established

#### Scenario: Cancel connection

- **WHEN** the user cancels an in-progress connection
- **THEN** pending connection completion is invalidated and no session is later established

### Requirement: Safe authentication presentation comparison

The prototype SHALL default to a connection overlay over a blurred sample Database Explorer and ready-to-explore workspace, without blocking resource navigation. An inline panel SHALL remain available as an alternative. Neither presentation SHALL expose authenticated database data before authentication.

#### Scenario: Open with blurred Playground preview

- **WHEN** the user opens Playground, resets the demo, or returns to a disconnected or expired state using the default presentation
- **THEN** an inert, assistive-technology-hidden sample database sidebar and "Your cluster, ready to explore" workspace appear blurred behind a clear connection panel
- **AND** the panel explicitly identifies the background as sample data, independent of the authenticated session
- **AND** blur is not treated as an authorization control

### Requirement: Accessible database and collection exploration

The prototype SHALL provide a fixed-width, independently vertically scrollable desktop database panel, a separate workspace, accessible disclosure/selection controls and a stacked narrow-screen layout.

#### Scenario: Discover and select a collection

- **WHEN** a connected user expands a database
- **THEN** a loading state precedes its nested collection list
- **AND** selecting a database shows its collection information while selecting a collection shows its identity and statistics

#### Scenario: Complete filtered inventory

- **WHEN** the user connects successfully and filters database names
- **THEN** all matching accessible sample databases can be reached without the extension screenshot's first-20 truncation
- **AND** no matches is distinguished from no accessible databases

#### Scenario: Empty or denied inventory

- **WHEN** no databases are accessible or collection listing is denied
- **THEN** the relevant scope explains the result
- **AND** unknown or inaccessible data is not presented as a confirmed empty cluster

### Requirement: Explicit connection lifecycle

The prototype SHALL show connection state, provide refresh/disconnect/reconnect actions, enforce bounded demo idle/absolute expiry and invalidate pending work when the session ends.

#### Scenario: Expire or disconnect

- **WHEN** the session expires, the connection is lost, the context is left, or the user disconnects
- **THEN** connection inputs and database-derived state are cleared and pending requests cannot restore them
- **AND** reconnecting requires new dummy input

#### Scenario: Failed refresh

- **WHEN** refresh fails because of a simulated transient network error
- **THEN** previous data and its last-success timestamp remain with an explicit stale-data/unconfirmed-health warning
- **AND** authentication invalidation instead clears the session

#### Scenario: Unavailable statistics

- **WHEN** statistics are only partially available
- **THEN** missing values are labelled Unavailable rather than zero
- **AND** summary values describe synthetic accessible scope, not verified cluster-wide measurements

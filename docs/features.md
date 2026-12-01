# Feature Guide: Azure DocumentDB Portal UX Prototype

Static mockups that bring DocumentDB VS Code extension capabilities into the Azure portal. Everything is synthetic: no real database connection, no persistence, dummy credentials only. Screenshots were captured from the live site.

- Live site: https://bchoudhury-ms.github.io/docdbext-parity-portal-prototype/
- Cluster Playground: [features/cluster-playground/mockup.html](https://bchoudhury-ms.github.io/docdbext-parity-portal-prototype/features/cluster-playground/mockup.html)
- Cluster Overview: [features/cluster-overview/mockup.html](https://bchoudhury-ms.github.io/docdbext-parity-portal-prototype/features/cluster-overview/mockup.html)

Sources: `openspec/feature-inventory.md`, `openspec/specs/*`, `openspec/changes/*`, `README.md`.

## 1. Cluster Overview

An Overview section for connecting to a cluster and viewing its statistics.

| Feature | Description | Screenshot |
| --- | --- | --- |
| Credential overlay | Section-scoped connect prompt over a blurred, labelled sample preview. | <img src="screenshots/overview-01-connect-overlay.png" width="260"> |
| Summary cards | Storage used, Documents, Databases, Collections, Indexes, Index size. | <img src="screenshots/overview-03-connected-cards.png" width="260"> |
| Cluster info | Hostname, server count, uptime, version, connection mode, status. | <img src="screenshots/overview-03-connected-cards.png" width="260"> |
| Scope qualifiers | Counts reflect accessible scope; storage lower-bound qualifier kept. | <img src="screenshots/overview-03-connected-cards.png" width="260"> |
| Collapsible sections | Essentials and Cluster Overview collapse/expand independently. | <img src="screenshots/overview-04-collapsed.png" width="260"> |
| Refresh / Disconnect | Refresh keeps last good data on failure; disconnect clears it. | <img src="screenshots/overview-05-refresh-failure.png" width="260"> |
| Session expiry | Reauthenticate after 5 min idle or 15 min total. | <img src="screenshots/overview-06-session-expired.png" width="260"> |
| Demo scenarios | Success, rejected credentials, network failure, partial stats, empty scope, refresh failure. | <img src="screenshots/overview-02-rejected-credentials.png" width="260"> |

## 2. Cluster Playground

A resource-menu blade with a database explorer on the left and a workspace on the right.

### 2.1 Connection and session

| Feature | Description | Screenshot |
| --- | --- | --- |
| Native login | Dummy username/password prompt over a blurred preview; inputs cleared on submit. | <img src="screenshots/playground-01-connect-overlay.png" width="260"> |
| Connection status | Connected state, Refresh, Disconnect, Expire session, Cancel. | <img src="screenshots/playground-03-explorer-inventory.png" width="260"> |
| Session limits | 5 min idle / 15 min total; leaving the page ends the session. | <img src="screenshots/playground-03-explorer-inventory.png" width="260"> |
| Failure handling | Rejected credentials, network failure, no databases, partial stats, denied listing. | <img src="screenshots/playground-02-prototype-controls-auth-failure.png" width="260"> |
| Prototype controls | Switch scenarios and mutation outcomes (success, permission denied, network failure). | <img src="screenshots/playground-02-prototype-controls-auth-failure.png" width="260"> |

### 2.2 Database explorer

| Feature | Description | Screenshot |
| --- | --- | --- |
| Inventory | Synthetic databases, sorted by name. | <img src="screenshots/playground-03-explorer-inventory.png" width="260"> |
| Name filter | Filter the database list by name. | <img src="screenshots/playground-04-database-filter.png" width="260"> |
| Nested collections | Expand a database to load collections (own retry on denial). | <img src="screenshots/playground-05-database-stats-collections.png" width="260"> |
| Summary statistics | Storage, documents, databases, collections, indexes, index size for the accessible scope. | <img src="screenshots/playground-03-explorer-inventory.png" width="260"> |
| Database stats | Size, collection and document counts, collection table. | <img src="screenshots/playground-05-database-stats-collections.png" width="260"> |
| Collection stats | Size, data, index size, document count. | <img src="screenshots/playground-06-collection-stats.png" width="260"> |
| Overflow menus | Labelled `...` on cluster, database and collection rows. | <img src="screenshots/playground-07-overflow-menu.png" width="260"> |

### 2.3 Resource management (simulated, memory-only)

| Feature | Description | Screenshot |
| --- | --- | --- |
| Create database | Requires a name and a first collection. | <img src="screenshots/playground-10-create-database-drawer.png" width="260"> |
| Create result | Success banner; the new item is revealed in the explorer. | <img src="screenshots/playground-11-create-database-result.png" width="260"> |
| Create collection | At cluster level (pick database) or database level (database locked). | <img src="screenshots/playground-12-create-collection-drawer.png" width="260"> |
| Delete | Delete database/collection in matching overflow menus; exact-name confirmation. | <img src="screenshots/playground-13-delete-confirmation.png" width="260"> |
| Copy collection | Session-memory snapshot of documents and indexes; status strip shows the copy. | <img src="screenshots/playground-08-copy-collection-status.png" width="260"> |
| Paste collection | Paste into a database (new collection) or collection (append) after a preview of source, target, documents and indexes. | <img src="screenshots/playground-09-paste-preview-drawer.png" width="260"> |
| Paste safeguards | Blocks name collisions, duplicate `_id`, same source/target, index-name conflicts; no partial changes. | <img src="screenshots/playground-09-paste-preview-drawer.png" width="260"> |
| Naming rules | Prototype-only: 1-63 letters, numbers, `_`, `-`. | <img src="screenshots/playground-10-create-database-drawer.png" width="260"> |
| Persistence | Changes survive Refresh; reset on disconnect, expiry, navigation, Reset demo. | <img src="screenshots/playground-11-create-database-result.png" width="260"> |

### 2.4 Collection Documents

| Feature | Description | Screenshot |
| --- | --- | --- |
| Documents workspace | 75 generated documents per original collection; new collections start empty. | <img src="screenshots/playground-14-documents-table.png" width="260"> |
| Find filter | JSON filter such as `{}`, `{"phase": 2}`, `{"_id": {"$gte": 70}}`. | <img src="screenshots/playground-15-documents-filter.png" width="260"> |
| Views | Table and JSON. | <img src="screenshots/playground-16-documents-json.png" width="260"> |
| Pagination | Page sizes 10 / 25 / 50, Previous / Next. | <img src="screenshots/playground-14-documents-table.png" width="260"> |
| Inspector | Inspect a document by ID, read-only. | <img src="screenshots/playground-17-document-inspector.png" width="260"> |
| Shell link | Open the collection terminal with the namespace preserved. | <img src="screenshots/playground-14-documents-table.png" width="260"> |

### 2.5 Terminal

| Feature | Description | Screenshot |
| --- | --- | --- |
| Entry points | Cluster, database and collection terminals; a persistent Terminal toggle. | <img src="screenshots/playground-18-terminal.png" width="260"> |
| Free-form editor | Multiline, 2,000 characters; Ctrl/Cmd+Enter or Run. | <img src="screenshots/playground-18-terminal.png" width="260"> |
| Supported commands | `help`, `show dbs`, `use <db>`, `show collections`, `db.stats()`, `db.<coll>.find({})`. | <img src="screenshots/playground-18-terminal.png" width="260"> |
| Bounded output | Last 20 entries; find returns at most 5 matches. | <img src="screenshots/playground-18-terminal.png" width="260"> |
| Safety | Read-only; unsupported or write commands rejected, never evaluated. | <img src="screenshots/playground-18-terminal.png" width="260"> |

### 2.6 Query Playground

| Feature | Description | Screenshot |
| --- | --- | --- |
| Monaco editor | mongosh-style JavaScript with Run / Collection View / Shell actions. | <img src="screenshots/playground-19-query-editor.png" width="260"> |
| Run modes | Ctrl/Cmd+Enter runs current block; Ctrl+Shift+Enter or Run all runs the file. | <img src="screenshots/playground-19-query-editor.png" width="260"> |
| Results | Last statement's result in the Result tab. | <img src="screenshots/playground-20-query-results.png" width="260"> |
| Console | `console.log` output in the Console tab. | <img src="screenshots/playground-21-query-console.png" width="260"> |
| Sandboxed execution | Restricted worker with no network, DOM, storage or credentials; 5 s timeout and Cancel. | <img src="screenshots/playground-19-query-editor.png" width="260"> |
| Import / Export | `.js` files, script text only; import does not run. | <img src="screenshots/playground-19-query-editor.png" width="260"> |

## 3. Principles

- Synthetic data only; dummy credentials; nothing persisted.
- Browser cannot open a MongoDB wire connection; production needs an approved backend broker.
- Statistics are not verified service values; unavailable is never shown as zero.
- Failures preserve the last good state and allow retry.
- Native HTML/CSS/JS with Fluent v9-inspired styling, not Fluent React components.

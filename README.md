# Azure DocumentDB portal UX prototype

## Cluster Playground: first interactive mockup

Open [Cluster Playground](features/cluster-playground/mockup.html) directly in a modern browser, or use the new **Cluster Playground** link in the existing Overview menu. No installation, build, server or database is required. The existing Overview experience is otherwise unchanged.

- Use **dummy credentials only**. Any nonempty username/password works with the Success demo outcome. Inputs clear immediately on submission; no actual database connection is made.
- Explore all 24 synthetic databases, filter names, expand databases to load collections, and select database/collection metadata and statistics.
- Use **Create database** or **Create collection** in the cluster command bar, or the cluster **...** menu. Database creation requires a name and a first collection. Cluster-level collection creation asks for an existing database; database-level **Create collection** preselects and locks its database. Names use a prototype-only 1-63 letter/number/underscore/hyphen subset, not verified production naming rules.
- Database and collection rows and their overview workspaces have labelled **...** menus. **Delete database** appears only on a database; **Delete collection** only on a collection. Both require the exact resource name and warn about permanent deletion. Creates use right-side drawers; deletes use confirmation dialogs. All changes are simulated and memory-only, survive inventory Refresh, and reset on disconnect, expiry, navigation or Reset demo. Successful changes clear tool results and reveal the new item or surviving parent. Newly created collections are empty, including Documents, Terminal and Query Playground; original collections retain their 75-document samples.
- Use a source collection's **... > Copy collection**, then **... > Paste collection** on a target database or collection. Copy takes a session-memory snapshot of the source's sample documents and synthetic index definitions, never the system clipboard or credentials. Paste stays disabled until a successful copy. A status strip identifies the copied snapshot.
- Database paste creates a collection using the source name automatically and rejects existing-name collisions. Collection paste appends documents and adds missing compatible indexes, preserving existing documents and matching index definitions. Duplicate `_id` values, same-source/target selection or index-name conflicts reject the entire simulated paste without partial changes. The paste drawer previews source, target, sample-document count and index definitions before submission.
- Copy transfers the original collection's **75 sample documents**, not its independent synthetic dashboard document count. Paste results are readable in Documents, Terminal and Query Playground; `getIndexes()` in Query Playground shows pasted definitions. Fresh collections start empty until pasted into. Script-only worker writes are not part of the explorer's copy snapshot. A copied snapshot survives source deletion and Refresh, but disconnect, expiry, navigation and Reset demo clear it and disable Paste.
- **Prototype controls > Next create / delete / paste outcome** simulates success, write-permission denial or network failure independently of read scenarios. The same outcome selector is available inside mutation dialogs so you can retry without losing inputs. Copy uses the read scenario, including denied reads, network failure and authentication expiry; copying when index information is unavailable fails explicitly. Failure preserves the inventory and form for retry; Cancel/Escape discards pending changes. No real database writes or extra password prompts occur. For an inventory changed by create/delete/paste, refresh retains the session inventory while applying partial-statistics scenarios; reconnect or Reset demo restores the original connection/inventory scenarios.
- Select **Cluster terminal** for the complete accessible-cluster context. Database/collection rows have labelled terminal icons; their overviews also have **Open database terminal** or **Open collection terminal**. Opening a new tool context replaces the previous tool's input/output.
- The persistent **Terminal** toggle switches the current cluster/database/collection workspace into its terminal. Toggle off to return to the originating overview or Documents view. Switching views clears tool drafts/results as before; no password prompt is repeated.
- The terminal has a free-form multiline editor, not just command shortcuts. Enter adds a line; **Ctrl+Enter / Cmd+Enter** or **Run** submits. The 2,000-character editor accepts your own text, but this mockup simulates only the documented sample commands; it never executes arbitrary JavaScript or real database queries.
- The terminal is a bounded read-only simulation. Try `help`, `show dbs`, `use company_db`, `show collections`, `db.stats()` and `db.products.find({})`. Collection terminals start with the correct database and collection; context is not a permission boundary. Unsupported or write commands are discarded with an error, never evaluated or echoed.
- Select a collection's **Open documents** icon/action. The Documents workspace generates 75 sample documents for each original collection with `_id`, `phase`, `seed` and `v`, separate from dashboard statistics; newly created collections are empty. Try `{}`, `{"phase": 2}`, or `{"_id": {"$gte": 70}}`. Use Table/JSON, page sizes 10/25/50, Previous/Next and document-ID inspection. **Open collection terminal** preserves that namespace.
- Select **Query Playground** in the command bar for a Monaco script editor (mongosh-style JavaScript) with the same per-statement `Run | Collection View | Shell` actions as the VS Code extension. **Ctrl+Enter / Cmd+Enter** runs the current block (statements separated by blank lines), **Ctrl+Shift+Enter** or **Run all** runs the file; only the last statement's result is shown and `console.log` goes to the Console tab. Scripts are real JavaScript (variables, loops, functions) executed in a restricted in-browser worker against simulated sample data, including simulated writes. The worker has no network, DOM, storage or credential access (page CSP `connect-src 'none'`) and stops after 5 seconds or on **Cancel run**; stopping or leaving the tool resets simulated changes. **Export .js** saves the script text only; **Import .js** loads a file without running it. Script text survives session expiry; results and data do not, and reconnecting asks for the username and password again. The editor needs the local `vendor/monaco-editor` files (a basic text editor is shown if they cannot load). An expandable note on the page describes how a production broker with mongosh would connect to a real cluster; none of it is built.
- The desktop explorer is fixed-width with independent vertical scrolling. Narrow screens stack explorer and workspace.
- The connection prompt opens over a blurred preview of Database Explorer and the "Your cluster, ready to explore" workspace. Only synthetic sample data appears behind blur; resource navigation remains available. **Prototype controls** retains inline authentication as an alternative.
- Choose rejected credentials, network failure, no accessible databases, partial statistics, denied collection listing or denied tool reads under **Prototype controls**. Outcomes apply to connection/refresh and tool reads where relevant. Select Success and retry to recover; collection listing has its own Retry action.
- Try Refresh, Disconnect, Expire session, Lose connection, Cancel connection and Not now. Refresh failure preserves timestamped previous results; invalidation clears them.
- Demo sessions expire after 5 minutes idle or 15 minutes total. Leaving for Overview ends the session; browser Back requires reconnecting. These are comparison defaults, not approved production policy.
- All data, counts, permissions and operations are synthetic. Database size and index statistics are not validated service/API claims.
- Tool reads show loading/cancellation, validation, permission and network errors without inventing success. Query text, results, inspector state and the terminal's last 20 curated output entries are memory-only and clear on session/context invalidation. Find in the terminal returns at most 5 sample matches; Documents pagination reaches all matches.
- The cluster-level **Refresh** exits the tool workspace and clears its state before refreshing inventory, including on failure. A successful subsequent tool read confirms connection health; an earlier inventory-refresh warning and its last-success timestamp remain until inventory refresh succeeds.
- This is native HTML/CSS/JavaScript with Fluent UI v9-inspired styling, **not actual Fluent React v9 components**. Real database execution, the full MongoDB API, import/export of data, index management, Query Insights performance analysis and credential-bearing clipboard actions remain deferred.

### Exploration and specifications

Installed OpenSpec **2.0.0** uses the standard change/delta-spec layout rather than the initially proposed `openspec/features/` structure. No agent integrations were initialized. The Cluster Playground prototype baseline was archived at the user's request on 2026-12-01; its requirements are now in the canonical specs.

- [Feature inventory](openspec/feature-inventory.md)
- [Archived Cluster Playground proposal](openspec/changes/archive/2026-12-01-cluster-playground/proposal.md)
- [Requirements](openspec/specs/cluster-playground/spec.md)
- [UX design and open questions](openspec/changes/archive/2026-12-01-cluster-playground/design.md)
- [Security boundaries](openspec/changes/archive/2026-12-01-cluster-playground/security.md)
- [Prototype decision log](openspec/changes/archive/2026-12-01-cluster-playground/decisions.md)
- [Terminal requirements](openspec/specs/playground-terminal/spec.md)
- [Documents requirements](openspec/specs/collection-documents/spec.md)
- [Archived terminal and Documents prototype](openspec/changes/archive/2026-12-01-cluster-playground-tools/proposal.md)
- [Tool UX, security boundaries and open questions](openspec/changes/archive/2026-12-01-cluster-playground-tools/design.md)
- [Query Playground change (active, awaiting review)](openspec/changes/cluster-playground-query-editor/design.md)
- [Database and collection management change](openspec/changes/playground-resource-management/proposal.md)

Archiving this prototype does not constitute production architecture or security approval. Validate the specs with `openspec validate --all --strict --no-interactive`. The browser cannot directly establish a MongoDB wire-protocol connection; production requires a separately approved authenticated broker/driver, TLS, networking, server-side authorization and bounded volatile credential retention if strictly necessary. This static mockup cannot guarantee browser memory zeroization, password-manager behavior, cache policy or server cleanup.

## Cluster Overview: first design pass

Open [the interactive mockup](features/cluster-overview/mockup.html) directly in a modern browser. No installation, server, build, external assets, or database is needed.

The page adapts the supplied extension dashboard and cluster-information screenshots to the existing portal Overview, immediately below Need help. It is a standalone HTML/CSS/JavaScript prototype with Fluent UI v9-compatible visual conventions, not the Fluent React library.

### Try the interactions

- On arrival, the section is expanded with blurred, explicitly labelled sample data and a section-scoped credential overlay. Other portal content remains usable.
- Enter any nonempty **dummy** password and select **Connect**. Never enter real credentials. Input is cleared immediately on submission.
- Independently collapse/expand **Essentials** and **Cluster Overview** using their heading or chevron, with mouse, Enter, or Space. Both start expanded; **Reset demo** expands both again.
- Refresh, disconnect, dismiss/reopen the connection panel, or cancel an in-progress connection. Collapsing Cluster Overview clears unsubmitted input and cancels an in-progress connection, but preserves an established session.
- Open **Demo scenarios** to choose success, rejected credentials, network failure, partial statistics, confirmed empty scope, or refresh failure. The selected outcome applies to the next Connect or Refresh.
- While connected, select **Expire session** to demonstrate reauthentication. Demo sessions also expire after five minutes idle or fifteen minutes total.
- Select **Reset demo** to restore the initial state. Reload also starts without a connection.

### Requirements and current decisions

- Only Cluster Overview is in scope. This first pass is for discussion, not final design approval.
- Six cards: Storage used, Documents, Databases, Collections, Indexes, and Index size.
- Separate cluster information: hostname, observed server count, server uptime, version, dashboard connection mode, and connection status.
- Preserve the extension's storage lower-bound qualifier. Counts represent an accessible database scope, not a guaranteed cluster-wide total.
- The generic Size card is interpreted as Index size based on the screenshot; Documents is included following user feedback.
- Ordinary refresh failures preserve previous data and its last-success timestamp. Authentication rejection, expiration, and disconnect clear database-derived data. Unavailable statistics are not zeros.
- Values, timings, permissions, and connection outcomes are synthetic. Numbers are representative, not measurements of the portal screenshot's resource.
- The read-only dashboard label describes this prototype's operations, not a verified database user's granted role.
- The blurred preview is decorative, inaccessible to assistive technology, and inert. Real restricted data must never be rendered behind blur.

### Security and production boundaries

There are no network operations, connection strings containing credentials, storage APIs, cookies, or telemetry in this prototype. The dummy password is not copied into application state or used to select outcomes. Clearing an input is not a guarantee of JavaScript memory erasure, nor does the prototype control browser extensions or password managers.

Production needs a separately approved architecture. A normal browser cannot directly open a MongoDB wire-protocol connection. An authorized backend/driver would retrieve password-free endpoint settings and authenticate without returning a secret-bearing connection string to the browser. Prefer separate driver credential options over concatenating credentials into a URI.

A proposed ephemeral broker session must be user/tenant/resource-bound, authorize every statistics request, enforce server-side idle and absolute expiration, and close on disconnect. Native SCRAM does not turn a password into a reusable database token: drivers may retain secrets for reconnect, requiring explicit approval for volatile backend retention. Nothing may persist the password. Browser teardown alone is not reliable session cleanup.

Prefer Entra data-plane authentication where enabled and authorized. Portal resource access does not imply database access; the reference portal shows native-only authentication. Azure management metadata and Azure Monitor storage can be available without the database password and should not be gated unnecessarily in production.

### Outstanding design and engineering questions

- Confirm the section-scoped overlay versus a true page-blocking modal, and initial expanded versus collapsed behavior.
- Verify supported commands, minimum statistics permissions, complete/partial inventory semantics, storage units, and aggregation across nodes.
- Confirm metric sources: Azure Monitor storage is per-node and is not interchangeable with database-reported storage. Provisioned storage is capacity, not consumption.
- Validate the backend connectivity path, private networking, authentication integration, credential lifetime, and production session policy.
- Decide which independently available management/monitoring values should remain readable before connecting.

Reference documentation: [Azure Monitor metrics](https://learn.microsoft.com/en-us/azure/azure-monitor/reference/supported-metrics/microsoft-documentdb-mongoclusters-metrics), [cluster management API](https://learn.microsoft.com/en-us/rest/api/document-db/mongo-clusters/get?view=rest-document-db-2026-06-01), [Entra database authentication](https://learn.microsoft.com/en-us/azure/documentdb/how-to-connect-role-based-access-control).

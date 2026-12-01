## Context and screenshot evidence

`cluster-terminal.png` shows a DocumentDB Shell, SCRAM username/password authentication, a current database, a prompt and a help hint. It does not show supported command semantics, collection isolation or a portal execution architecture.

`cluster-document-insights.png` shows the Documents tab selected; Indexes and Query Insights are separate tabs. Visible controls include Find Query, a JSON filter, Refresh, page size/page navigation, a table/JSON-style view selector, Playground/Shell and import/export/mutation affordances. Only read-only document browsing and terminal entry points are requested now. Do not equate Documents with query-performance insights or implement unrequested writes/import/export.

## UX design

- Keep the portal resource shell, fixed desktop explorer and confirmed blurred sample authentication preview.
- Add **Cluster terminal** to the Playground command bar. It always opens at cluster context, regardless of the current selection.
- Database and collection rows expose labelled terminal actions. Collection rows also expose **Open documents**. Selected namespace overviews provide equivalent visible actions.
- Open tools in the existing main workspace, not a blocking modal or a second credential prompt. Keep the explorer and connection status usable.
- The user-requested persistent **Terminal** toggle opens the current cluster/database/collection context. Toggling off returns to the originating overview or, when opened from Documents for the same collection, reopens Documents. Existing tool-state clearing on navigation remains unchanged; drafts and previous results are not retained across the switch.
- Provide a free-form multiline query editor rather than requiring shortcuts. Enter inserts a newline; Ctrl+Enter / Cmd+Enter or Run submits. Preserve the 2,000-character bound and explicit simulation limits: accepting arbitrary text is not arbitrary execution.
- The terminal has an explicit scope breadcrumb, dark console surface inside the light portal shell, current-context prompt, help, clear and cancel controls. A `use` command changes the current database context; context is not a permission boundary.
- A collection terminal preselects the database and collection. Mongosh does not provide collection-scoped authentication; this is a proposed context-aware portal terminal, not a claim of collection isolation.
- Documents has a JSON filter, Find, Refresh, Table/JSON selector, page size and previous/next navigation, and a read-only document inspector. Opening another namespace discards tool input/results/transcript rather than accidentally reusing another collection's context.
- Generate 75 sample documents per collection with `_id`, `phase`, `seed`, and `v`. These are a bounded preview independent of the dashboard's synthetic document-count metrics.
- Support only scalar equality and `$eq`, `$ne`, `$gt`, `$gte`, `$lt`, `$lte` on those sample fields. Unsupported operators and malformed/non-object JSON produce explicit errors; do not claim a complete MongoDB query engine.
- Shell simulation supports `help`, `clear`, `show dbs`, `use <database>`, `show collections`, `db.getCollectionNames()`, `db.stats()`, and collection `find(...)`. No JavaScript evaluation or native shell execution.
- Terminal find output is bounded to five sample matches; Documents pagination covers all matching sample records. This limit is labelled rather than presented as a complete terminal result.
- Preserve loading, cancellation, empty-result, permission-denied and network/authentication-failure states. Demo controls apply to data reads as well as connection/refresh.
- Cluster-level Refresh exits tools and clears their state before the inventory operation, including when that refresh fails. Successful tool reads confirm connection health independently of the inventory's last-success timestamp and any inventory-refresh warning.

## Security and connection lifecycle

- Both tools require the existing active simulated database session and reuse it. Do not ask for or construct another password-bearing URI.
- All current password rules remain mandatory: no storage, URLs, telemetry, application logs, history persistence or credentials in terminal output.
- Never evaluate entered text. Parse a small allowlist, clear command input on submit and retain only curated command labels with synthetic output in a bounded runtime transcript. Do not echo unsupported input or filter literals into the transcript.
- Query text/results, document selection and terminal transcript remain runtime-only. Clear them on context replacement, disconnect, expiry, loss, reset and page departure. Generation guards prevent late completions from restoring cleared data.
- Native input autocomplete hints cannot control password managers or browser extensions. Never enter real secrets in any prototype field.
- Backend authorization must govern real operations independently of the visible namespace. An arbitrary real terminal can mutate data; this prototype's read-only allowlist is not a production authorization mechanism.
- Production still requires an approved TLS broker/execution service, private-network path, bounded volatile credential retention if strictly necessary, command authorization, output sanitization, server-side timeouts and revocation. No architecture approval is implied.

## Decisions and open questions

The user explicitly requested this mockup extension. Preserve all prior approved visual choices and keep the archive immutable. Documents is implemented from the selected tab in the supplied image; Query Insights performance semantics, real terminal command support, write capabilities and advanced filtering remain open for later discussion.

On 2026-12-01, the user explicitly requested `/openspec-archive cluster-playground-tools`. This finalizes the documented terminal, toggle/editor and Documents design for the interactive prototype and authorizes archival and requirement promotion. It does not approve production connectivity, execution, authentication architecture or session policy, and does not start any deferred capability.

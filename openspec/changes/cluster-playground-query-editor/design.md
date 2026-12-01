## Context and screenshot evidence

`playground-terminal.png` shows the extension's Query Playground: a plain editable file titled "Query Playground: host:port", a context bar `host:port / migration_test | Run All`, starter comments (Ctrl+Enter runs the current block, Ctrl+Shift+Enter runs the entire file, with multiple statements only the last result is displayed), and a statement `db.getCollection('cdc_e2e').find({ })` with `Run | Collection View | Shell` actions above it. It shows no cells, markdown, output pane or variable state, so a Jupyter-style notebook is not evidenced and is not designed here. What Collection View and Shell open is not visible; the portal maps them to existing Documents and Terminal.

`vscode-documentdb` (inspected locally) uses `monaco-editor` ~0.52 and `@monaco-editor/react` ~4.7, bundled locally. It registers a custom `documentdb-query` language that reuses Monaco's JavaScript Monarch tokenizer and language configuration, deliberately avoiding the TypeScript worker (about 400-600 KB lighter), adds a completion provider (operators, BSON constructors, fields; suppressed inside strings) and a hover provider, and wraps the editor for accessibility (Fluent focus zone, Escape to exit unless suggest/snippet is active, screen-reader announcement). Real execution there runs in the extension host with `@mongosh/*` and the `mongodb` driver, not in the editor.

## Goals / Non-Goals

**Goals**

- A reviewable Query Playground mockup that preserves all approved Cluster Playground visuals and the blurred, credentials-only connection flow.
- Runtime execution of simple JavaScript against a simulated mongosh-style API, so reviewers can try real scripts.
- `.js` import/export; script text surviving session expiry.
- A written description of the production connection and execution path.

**Non-Goals**

- Real database access, real mongosh, connection-string input, notebook cells, Query Insights, Indexes, or production security approval.
- Parity with Fluent React; the editor is Monaco in plain HTML.

## Decisions

1. **Placement.** A cluster-level **Query Playground** command-bar action opens a separate workspace section (not a modal, no second credential prompt). Terminal and Documents stay and share the session and namespace context. The header shows the namespace like the extension's `host / database`.
2. **Editor.** Monaco from a local `vendor/` folder (AMD loader, core, JavaScript basic language, workers); no CDN. Register a `documentdb-query`-style language that reuses the JS tokenizer, plus a small provider for sample collection names, `db.` methods, operators and BSON constructors. Port the accessibility behaviour (Escape exits when suggest/snippet inactive; announcement). Unknown identifiers are not flagged.
3. **Run model.** Ctrl+Enter runs the current block; Ctrl+Shift+Enter and Run All run the file. Per-statement lenses show `Run | Collection View | Shell`. As in the extension, only the last statement's result is shown; `console.log` output goes to a Console tab.
4. **Runtime execution (replaces "never evaluate" for this tool only).** Scripts run in a Web Worker created from a Blob, never on the page.
   - The page declares a CSP with `connect-src 'none'`, inherited by the worker; the worker also deletes `fetch`, `XMLHttpRequest`, `WebSocket` and `importScripts`. Because a Blob worker inherits the page CSP, the page CSP must allow `'unsafe-eval'`; this is acceptable only because the prototype page loads no remote content, and production must not rely on it.
   - The worker has no DOM, cookies or storage and receives no credentials or connection data.
   - A timeout (5 s demo), output-size cap and Cancel all terminate the worker; late messages are ignored via a generation guard.
   - This protects the prototype; it is not a production sandbox.
5. **Simulated `db`.** Lives in the worker, seeded with the sample databases and 75 sample documents per collection. Supports `db.getCollection(x)`/`db.x`, `find`, `findOne`, `aggregate` (common stages), `countDocuments`, `distinct`, cursor `sort`/`limit`/`skip`/`toArray`, and `insert*`/`update*`/`delete*` on in-memory copies. Writes are labelled simulated and reset when the runtime stops (cancel, timeout, leaving the tool) and on disconnect, expiry, loss or reset. Not a real mongosh; unsupported APIs return curated errors.
6. **Results.** Reuse the Documents Table/JSON renderer, pagination and states (loading, cancel, empty, error, permission denied, network failure). Collection View opens Documents for that collection; Shell opens Terminal for the namespace.
7. **Files.** Export downloads the script text as `.js` only; outputs, data and connection details are never included. Import loads a `.js` file into the editor without running it, with a size bound and plain-text handling.
8. **Session behaviour.** Script text survives expiry/disconnect (it contains no secrets; a note warns not to paste secrets). Results, console, simulated data changes and the worker are cleared and cannot be restored by late completion. Reconnect requires username and password again.
9. **Connection handling in the mockup.** The mockup keeps only a synthetic, non-secret session (host label, username-free) and builds no connection string. The archived rule that a password is never copied into application state still holds.

## Production path (documented, not built)

A browser cannot open a MongoDB TCP connection. Production would use an approved broker/execution service, validated by security:

- The portal sends the username and password over HTTPS to the broker; the broker creates a driver session and holds credential material only in volatile memory for a bounded session, bound to the portal user, tenant and resource.
- Prefer driver credential options over a secret-bearing URI; TLS with certificate validation to the database; private-endpoint support.
- The editor posts scripts to the broker, which evaluates them with `@mongosh/shell-evaluator` over the Node driver (as the extension does) and returns sanitized, size-limited results; the worker and mock `db` are replaced by that call.
- Every run needs authorization, server-side timeouts and cancellation, rate limits, curated errors, revocation on disconnect/expiry and a write warning or read-only mode, since a real script can alter data.
- Open: broker ownership, credential retention, availability of statistics to non-admin identities, and whether Entra data-plane auth is allowed.

## Risks / Trade-offs

- A restricted worker is not a hardened sandbox; a mock `db` can diverge from real mongosh behaviour. Both are labelled.
- Monaco vendor files add several MB to the repository.
- Script text surviving expiry differs from the terminal's clear-everything rule, by design.
- Browser clients cannot guarantee memory erasure or control extensions; never enter real secrets.

## Open Questions

- Should a future version add notebook cells (not evidenced by the screenshot)?
- Should production offer a read-only mode by default?
- What backend and private-network path will host the broker?

## Review

After approval, build the mockup in `features/cluster-playground`. Review the blurred state, connect with dummy credentials, open Query Playground, run scripts (including a loop and a write), export/import `.js`, and test expiry and cancellation.

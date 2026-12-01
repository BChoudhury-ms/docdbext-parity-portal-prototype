"use strict";

(() => {
  const byId = (id) => document.getElementById(id);
  const idleDuration = 5 * 60 * 1000;
  const maximumDuration = 15 * 60 * 1000;
  const names = [
    "company_db", "funkyNames", "migration_dlq", "commerce", "inventory", "analytics",
    "recommendations", "orders_archive", "catalog", "customer_support", "events",
    "fulfillment", "marketing", "notifications", "payments", "product_reviews",
    "reporting", "returns", "search", "sessions", "shipping", "suppliers",
    "telemetry", "warehouse",
  ];
  const collectionNames = ["products", "customers", "orders", "events", "settings", "history"];
  const timers = new Set();
  const state = {
    phase: "locked",
    session: false,
    catalog: null,
    selection: null,
    expanded: new Set(),
    loaded: new Set(),
    loading: new Set(),
    denied: new Set(),
    outcome: "success",
    stale: false,
    dismissed: false,
    message: "",
    error: "",
    generation: 0,
    updated: null,
    idleAt: 0,
    expiresAt: 0,
    expiryTimer: null,
    workspaceView: "overview",
    documents: null,
    terminal: null,
    toolOperation: 0,
    query: null,
    script: "",
    scriptGenerated: "",
    mutation: null,
    nextDatabaseId: names.length,
    nextCollectionId: collectionNames.length,
    inventoryChanged: false,
    copiedCollection: null,
  };
  const dbMethodNames = new Set(["getCollection", "getCollectionNames", "getSiblingDB", "getName", "stats", "createCollection"]);
  const queryTimeout = 5000;
  const maxScriptLength = 50000;
  let queryEditor = null;
  let queryEditorLoading = null;
  let resourceMenuOpener = null;

  function icon(name) {
    return `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  }

  function announce(message) {
    byId("announcement").textContent = message;
  }

  function cancelPending() {
    state.generation += 1;
    timers.forEach(clearTimeout);
    timers.clear();
    state.loading.clear();
    cancelToolOperation();
  }

  function later(callback, delay) {
    const generation = state.generation;
    const timer = setTimeout(() => {
      timers.delete(timer);
      if (generation === state.generation) callback();
    }, delay);
    timers.add(timer);
  }

  function clearInputs() {
    byId("password").value = "";
    byId("password").removeAttribute("aria-invalid");
    byId("username").removeAttribute("aria-invalid");
  }

  function clearSession() {
    closeResourceDialog(false);
    byId("resource-menu").hidePopover();
    byId("resource-menu").replaceChildren();
    resourceMenuOpener = null;
    cancelPending();
    resetTools();
    clearTimeout(state.expiryTimer);
    state.expiryTimer = null;
    state.session = false;
    state.catalog = null;
    state.nextDatabaseId = names.length;
    state.nextCollectionId = collectionNames.length;
    state.inventoryChanged = false;
    state.copiedCollection = null;
    byId("collection-copy-status").textContent = "";
    byId("collection-copy-status").hidden = true;
    state.message = "";
    byId("operation-message").textContent = "";
    byId("operation-message").hidden = true;
    state.selection = null;
    state.expanded.clear();
    state.loaded.clear();
    state.denied.clear();
    state.updated = null;
    state.idleAt = 0;
    state.expiresAt = 0;
    state.outcome = "success";
    state.stale = false;
    byId("database-filter").value = "";
    byId("database-list").replaceChildren();
    byId("workspace-content").replaceChildren();
    clearInputs();
    byId("username").value = "";
  }

  function invalidate(phase, message) {
    const focusInside = byId("playground").contains(document.activeElement);
    clearSession();
    state.phase = phase;
    state.dismissed = false;
    state.error = "";
    state.message = message;
    render();
    announce(message);
    if (focusInside) byId("username").focus();
  }

  function expire() {
    if (state.session) invalidate("expired", "Your demo database session expired. Enter dummy credentials again to reconnect. Previous database data has been cleared.");
  }

  function checkSession() {
    if (!state.session) return false;
    if (Date.now() >= Math.min(state.idleAt, state.expiresAt)) {
      expire();
      return false;
    }
    return true;
  }

  function scheduleExpiry() {
    clearTimeout(state.expiryTimer);
    state.expiryTimer = setTimeout(expire, Math.max(0, Math.min(state.idleAt, state.expiresAt) - Date.now()));
  }

  function touchSession() {
    if (!checkSession()) return;
    state.idleAt = Date.now() + idleDuration;
    scheduleExpiry();
  }

  function sampleCatalog(outcome) {
    if (outcome === "empty") return [];
    return names.map((name, dbIndex) => ({
      id: dbIndex,
      name,
      collections: Array.from({ length: 2 + dbIndex % 5 }, (_, index) => ({
        id: index,
        name: collectionNames[index],
        documents: (dbIndex + 1) * (index + 1) * 1371,
        storage: (dbIndex + 1) * (index + 1) * 0.73,
        indexes: outcome === "partial" ? null : 1 + index,
        indexSize: outcome === "partial" ? null : (dbIndex + 1) * (index + 1) * 0.12,
      })),
    }));
  }

  function totals(collections) {
    return {
      documents: collections.reduce((sum, item) => sum + item.documents, 0),
      storage: collections.reduce((sum, item) => sum + item.storage, 0),
      indexes: collections.some((item) => item.indexes === null) ? null : collections.reduce((sum, item) => sum + item.indexes, 0),
      indexSize: collections.some((item) => item.indexSize === null) ? null : collections.reduce((sum, item) => sum + item.indexSize, 0),
    };
  }

  const count = (value) => value === null ? "Unavailable" : value.toLocaleString("en-US");
  const size = (value) => value === null ? "Unavailable" : `${(value >= 1000 ? value / 1000 : value).toLocaleString("en-US", { maximumFractionDigits: 2 })} ${value >= 1000 ? "GB" : "MB"}`;
  const card = (label, value, note = "") => `<div class="summary-card"><dt>${label}</dt><dd${value === "Unavailable" ? ' class="unavailable"' : ""}>${value}${note ? `<small>${note}</small>` : ""}</dd></div>`;

  function cancelToolOperation() {
    state.toolOperation += 1;
    if (state.documents) state.documents.busy = false;
    if (state.terminal) state.terminal.busy = false;
    if (state.query?.busy) {
      state.query.busy = false;
      QueryRuntime.cancel();
    }
  }

  function resetTools() {
    cancelToolOperation();
    // Leaving the tool ends the simulated runtime, so its in-memory data changes are discarded. Script text is kept.
    QueryRuntime.dispose();
    state.workspaceView = "overview";
    state.documents = null;
    state.terminal = null;
    state.query = null;
    ["query-results", "query-json", "query-console", "query-error", "query-status", "query-page", "query-context"].forEach((id) => { byId(id).textContent = ""; });
    byId("query-error").hidden = true;
    byId("query-workspace").hidden = true;
    byId("document-filter").value = "{}";
    byId("document-filter").removeAttribute("aria-invalid");
    byId("terminal-command").value = "";
    byId("terminal-command").placeholder = "";
    ["documents-results", "terminal-output"].forEach((id) => byId(id).replaceChildren());
    ["documents-context", "documents-json", "document-detail", "documents-error", "documents-status", "documents-page", "terminal-context", "terminal-scope", "terminal-progress"].forEach((id) => { byId(id).textContent = ""; });
    byId("terminal-prompt").textContent = "cluster>";
    byId("documents-workspace").hidden = true;
    byId("terminal-workspace").hidden = true;
    byId("document-inspector").hidden = true;
  }

  function namespace(dbId, collectionId = null) {
    if (dbId === null) return { db: null, collection: null };
    const db = state.catalog.find((item) => item.id === dbId);
    if (!db) return { error: "This database context is no longer available. Refresh the inventory." };
    const collection = collectionId === null ? null : db.collections.find((item) => item.id === collectionId);
    if (collectionId !== null && !collection) return { error: "This collection context is no longer available. Select another collection." };
    return { db, collection };
  }

  function openTool(view, dbId, collectionId = null) {
    if (!checkSession() || state.phase === "refreshing") return;
    const context = namespace(dbId, collectionId);
    if (context.error || (view === "documents" && !context.collection)) {
      state.message = context.error || "Select a collection before opening Documents.";
      render();
      announce(state.message);
      return;
    }
    const returnView = state.workspaceView === "documents" && state.documents?.db.id === dbId && state.documents.collection.id === collectionId ? "documents" : "overview";
    if (view === "query" && !state.catalog.length) {
      state.message = "No accessible databases are available to query in this demo scope.";
      render();
      announce(state.message);
      return;
    }
    resetTools();
    state.selection = context.db ? { db: context.db.id, collection: context.collection?.id ?? null } : null;
    if (context.db) state.expanded.add(context.db.id);
    state.workspaceView = view;
    if (view === "terminal") {
      state.terminal = { ...context, busy: false, returnView };
    } else if (view === "query") {
      const db = context.db || state.catalog[0];
      state.query = { db, busy: false, tab: "result", rows: null, value: undefined, kind: "none", total: 0, truncated: false, logs: [], changed: false, error: "", status: "No script has run yet.", page: 0, pageSize: 25, format: "table" };
      const collection = context.collection || db.collections[0];
      if (!state.script.trim() || state.script === state.scriptGenerated) setScript(starterScript(db.name, collection?.name || "products"), true);
    } else {
      state.documents = { ...context, filter: "{}", rows: null, page: 0, pageSize: 50, format: "table", selected: null, error: "", invalid: false, busy: false };
    }
    if (context.db) loadCollections(context.db.id);
    render();
    if (view === "query") focusQueryEditor();
    else byId(view === "terminal" ? "terminal-command" : "document-filter").focus();
    announce(`${{ terminal: "Terminal", documents: "Documents", query: "Query Playground" }[view]} opened for ${context.collection ? `${context.db.name}.${context.collection.name}` : context.db?.name || "the cluster"}. Simulated connection reused.`);
    if (view === "documents") findDocuments();
  }

  function sampleDocuments(db, collection) {
    if (collection.sampleRows) return structuredClone(collection.sampleRows);
    return Array.from({ length: collection.created ? 0 : 75 }, (_, index) => ({
      _id: index + 1,
      phase: 1 + (index + db.id + collection.id) % 3,
      seed: index % 2 === 0,
      v: (db.id + 1) * 1000 + (collection.id + 1) * 100 + index + 1,
    }));
  }

  function collectionIndexes(collection) {
    if (collection.indexDefinitions) return structuredClone(collection.indexDefinitions);
    if (collection.indexes === null) return null;
    const fields = ["_id", "phase", "seed", "v", "phase", "seed"];
    return Array.from({ length: collection.indexes }, (_, index) => ({
      name: index === 0 ? "_id_" : `sample_index_${index}`,
      key: { [fields[index]]: 1 },
    }));
  }

  const sampleSize = (items) => items.length ? new TextEncoder().encode(JSON.stringify(items)).length / 1000000 : 0;

  function parseFilter(text) {
    if (text.length > 2000) return { error: "Keep the sample JSON filter within 2,000 characters." };
    let filter;
    try {
      filter = JSON.parse(text);
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      return { error: "Enter a valid JSON object, for example {} or {\"phase\": 2}. No query was run." };
    }
    if (!filter || Array.isArray(filter) || typeof filter !== "object") return { error: "The filter must be a JSON object, not an array or scalar." };
    const fields = ["_id", "phase", "seed", "v"];
    const scalar = (value) => value === null || typeof value === "boolean" || typeof value === "string" || (typeof value === "number" && Number.isFinite(value));
    for (const [field, condition] of Object.entries(filter)) {
      if (!fields.includes(field)) return { error: "This sample supports only _id, phase, seed and v. Advanced fields and operators are not implemented." };
      if (scalar(condition)) continue;
      if (Array.isArray(condition) || !condition || !Object.keys(condition).length) return { error: "Use a scalar equality value or a supported comparison object." };
      for (const [operator, value] of Object.entries(condition)) {
        if (!["$eq", "$ne", "$gt", "$gte", "$lt", "$lte"].includes(operator)) return { error: "Supported comparisons are $eq, $ne, $gt, $gte, $lt and $lte. No query was run." };
        if (!scalar(value) || (!["$eq", "$ne"].includes(operator) && typeof value !== "number")) return { error: "Use scalar values for equality and finite numbers for ordered comparisons." };
      }
    }
    return { filter };
  }

  function matchesFilter(document, filter) {
    return Object.entries(filter).every(([field, condition]) => {
      const actual = document[field];
      if (condition === null || typeof condition !== "object") return actual === condition;
      return Object.entries(condition).every(([operator, value]) => {
        if (operator === "$eq") return actual === value;
        if (operator === "$ne") return actual !== value;
        if (typeof actual !== "number") return false;
        if (operator === "$gt") return actual > value;
        if (operator === "$gte") return actual >= value;
        if (operator === "$lt") return actual < value;
        return actual <= value;
      });
    });
  }

  function runToolRead(success, failure) {
    const operation = ++state.toolOperation;
    const outcome = byId("scenario").value;
    later(() => {
      if (operation !== state.toolOperation || !checkSession()) return;
      if (outcome === "auth") {
        invalidate("expired", "The simulated database authentication is no longer valid. Tool input and results were cleared. Reconnect with new dummy credentials.");
        return;
      }
      if (outcome === "network" || outcome === "read-denied") {
        if (outcome === "network") state.stale = true;
        const message = outcome === "network"
          ? "The simulated read failed because the network is unavailable. No new results were loaded. Connection health is unconfirmed; retry or reconnect."
          : "This simulated identity does not have permission for this read. No new results were loaded. Check database permissions or reconnect with another identity.";
        failure(message);
        render();
        announce(message);
        return;
      }
      state.stale = false;
      success();
      render();
    }, 650);
  }

  function findDocuments() {
    const docs = state.documents;
    if (!checkSession() || !docs || docs.busy || state.phase === "refreshing") return;
    const parsed = parseFilter(docs.filter);
    docs.error = parsed.error || "";
    docs.invalid = Boolean(parsed.error);
    if (parsed.error) {
      renderToolWorkspace();
      announce(parsed.error);
      byId("document-filter").focus();
      return;
    }
    docs.busy = true;
    renderToolWorkspace();
    runToolRead(() => {
      docs.rows = sampleDocuments(docs.db, docs.collection).filter((document) => matchesFilter(document, parsed.filter));
      docs.page = 0;
      docs.selected = null;
      docs.busy = false;
      announce(`${docs.rows.length} matching sample documents in ${docs.db.name}.${docs.collection.name}.`);
    }, (message) => {
      docs.busy = false;
      docs.error = message;
    });
  }

  function renderDocumentResults() {
    const docs = state.documents;
    const rows = docs.rows || [];
    const pageRows = rows.slice(docs.page * docs.pageSize, (docs.page + 1) * docs.pageSize);
    const generatedCount = sampleDocuments(docs.db, docs.collection).length;
    const focusedId = byId("documents-results").contains(document.activeElement) ? document.activeElement.dataset.document : null;
    byId("documents-results").hidden = docs.format !== "table" || !rows.length;
    byId("documents-json").hidden = docs.format !== "json" || !rows.length;
    byId("documents-empty").hidden = docs.rows === null || rows.length > 0;
    byId("documents-results").innerHTML = rows.length ? `<table class="data-table document-table"><caption class="sr-only">Sample documents in ${docs.db.name}.${docs.collection.name}</caption><thead><tr><th scope="col">_id</th><th scope="col">phase</th><th scope="col">seed</th><th scope="col">v</th></tr></thead><tbody>${pageRows.map((item) => `<tr><td><button class="text-button" data-document="${item._id}" aria-label="Inspect document ${item._id}">${item._id}</button></td><td>${item.phase}</td><td>${item.seed}</td><td>${item.v}</td></tr>`).join("")}</tbody></table>` : "";
    if (focusedId) {
      const target = byId("documents-results").querySelector(`[data-document="${focusedId}"]`) || byId("document-filter");
      target.focus({ preventScroll: true });
    }
    byId("documents-json").textContent = docs.rows === null ? "" : JSON.stringify(pageRows, null, 2);
    byId("documents-page").textContent = `Page ${docs.page + 1} of ${Math.max(1, Math.ceil(rows.length / docs.pageSize))}`;
    byId("documents-previous").disabled = docs.busy || docs.page === 0;
    byId("documents-next").disabled = docs.busy || (docs.page + 1) * docs.pageSize >= rows.length;
    byId("documents-page-size").disabled = docs.busy;
    byId("documents-status").textContent = docs.rows === null
      ? docs.busy ? "Loading sample documents..." : "No successful document read yet."
      : `${docs.busy || docs.error ? "Last successful results: " : ""}${rows.length ? docs.page * docs.pageSize + 1 : 0}-${Math.min(rows.length, (docs.page + 1) * docs.pageSize)} of ${rows.length} matching sample documents / ${generatedCount} sample documents in this collection.`;
    byId("documents-empty-hint").textContent = generatedCount ? `Change the filter or use {} to show all ${generatedCount} sample documents in this collection.` : "This collection is empty. No sample documents have been added.";
    const selected = rows.find((item) => item._id === docs.selected);
    byId("document-inspector").hidden = !selected || docs.format !== "table";
    byId("document-detail").textContent = selected ? JSON.stringify(selected, null, 2) : "";
  }

  const esc = (value) => String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character]));

  function starterScript(dbName, collectionName) {
    return `// Query Playground: docdb-commerce-demo / ${dbName}\n//\n// Use Ctrl+Enter to run the current block or Ctrl+Shift+Enter to run the entire file\n// Note: when running multiple statements, only the last result is displayed\n\ndb.getCollection('${collectionName}').find({ phase: 2 })\n`;
  }

  function setScript(text, generated) {
    state.script = text;
    state.scriptGenerated = generated ? text : "";
    if (queryEditor && queryEditor.getValue() !== text) queryEditor.setValue(text);
  }

  function collectionInScript(text, db) {
    if (!db) return null;
    const named = text.match(/db\.getCollection\(\s*['"]([^'"]+)['"]\s*\)/) || text.match(/\bdb\.([A-Za-z_]\w*)\s*\./);
    if (!named || dbMethodNames.has(named[1])) return null;
    return db.collections.find((item) => item.name === named[1]) || null;
  }

  function blockFor(line) {
    return QueryEditor.blocksOf(queryEditor.getValue()).find((block) => block.code && line >= block.start && line <= block.end) || null;
  }

  const queryHost = {
    get initialValue() { return state.script; },
    onChange(text) { state.script = text; },
    onRunBlock: (line) => runQuery("block", line),
    onRunAll: () => runQuery("all"),
    onCollectionView(line) {
      const q = state.query;
      const block = q && queryEditor ? blockFor(line) : null;
      const collection = block ? collectionInScript(block.text, q.db) : null;
      if (collection) openTool("documents", q.db.id, collection.id);
    },
    onShell(line) {
      const q = state.query;
      if (!q || !queryEditor) return;
      const block = blockFor(line);
      openTool("terminal", q.db.id, (block && collectionInScript(block.text, q.db))?.id ?? null);
    },
    onEscape: () => byId("query-run").focus(),
    announce,
    getContext: () => ({ collections: (state.query?.db.collections || []).map((item) => item.name), databases: (state.catalog || []).map((item) => item.name) }),
    collectionOf: (text) => collectionInScript(text, state.query?.db),
  };

  function ensureQueryEditor() {
    if (queryEditor) return Promise.resolve(queryEditor);
    if (!queryEditorLoading) {
      queryEditorLoading = QueryEditor.create(byId("query-editor"), queryHost).then((api) => {
        queryEditor = api;
        if (api.getValue() !== state.script) api.setValue(state.script);
        return api;
      });
    }
    return queryEditorLoading;
  }

  function focusQueryEditor() {
    ensureQueryEditor().then((api) => {
      if (state.workspaceView !== "query") return;
      renderQuery();
      api.layout();
      api.focus();
    });
  }

  function runQuery(mode, line = null) {
    const q = state.query;
    if (!checkSession() || !q || q.busy || state.phase === "refreshing") return;
    if (!queryEditor) {
      ensureQueryEditor().then(() => runQuery(mode, line));
      return;
    }
    const full = queryEditor.getValue();
    const blocks = QueryEditor.blocksOf(full).filter((block) => block.code);
    let script = full;
    let label = "all statements";
    let problem = "";
    if (full.length > maxScriptLength) problem = "Keep the script within 50,000 characters. Nothing was run.";
    else if (!blocks.length) problem = "There is no code to run. Comments are ignored.";
    else if (mode === "block") {
      const block = blockFor(line ?? queryEditor.cursorLine());
      if (block) { script = block.text; label = `lines ${block.start}-${block.end}`; }
      else problem = "Place the cursor inside a statement, or use Run all.";
    }
    if (problem) {
      q.error = problem;
      renderQuery();
      announce(problem);
      return;
    }
    q.busy = true;
    q.error = "";
    q.tab = "result";
    renderToolWorkspace();
    runToolRead(() => {
      const operation = state.toolOperation;
      QueryRuntime.run(state.catalog, q.db.name, script, queryTimeout).then((response) => {
        if (response.cancelled || operation !== state.toolOperation || state.query !== q || !checkSession()) return;
        q.busy = false;
        applyQueryResponse(q, response, label);
        render();
        announce(q.error || q.status);
      });
    }, (message) => {
      q.busy = false;
      q.error = message;
    });
  }

  function applyQueryResponse(q, response, label) {
    q.logs = response.logs || [];
    q.elapsed = response.elapsed || 0;
    if (response.changed) q.changed = true;
    if (response.restarted) q.changed = false;
    if (!response.ok) {
      q.error = response.error;
      q.status = `Run failed (${label}). The last successful result, if any, is still shown.`;
      return;
    }
    const { result } = response;
    q.error = "";
    q.kind = result.kind;
    q.page = 0;
    q.rows = result.kind === "documents" ? result.documents : null;
    q.value = result.kind === "value" ? result.value : undefined;
    q.total = result.total || 0;
    q.truncated = Boolean(result.truncated);
    q.status = result.kind === "documents"
      ? `${result.total} document${result.total === 1 ? "" : "s"} returned from ${label} in ${q.elapsed} ms${result.truncated ? `; showing the first ${result.documents.length}` : ""}. Only the last statement's result is displayed.`
      : result.kind === "value" ? `Result from ${label} in ${q.elapsed} ms. Only the last statement's result is displayed.` : `Script completed (${label}) in ${q.elapsed} ms with no return value.`;
  }

  function renderQuery() {
    const q = state.query;
    if (!q) return;
    const busy = q.busy || state.phase === "refreshing";
    byId("query-context").textContent = `docdb-commerce-demo / ${q.db.name}`;
    const select = byId("query-database");
    if (select.options.length !== state.catalog.length) select.replaceChildren(...state.catalog.map((db) => new Option(db.name, String(db.id))));
    select.value = String(q.db.id);
    select.disabled = busy;
    ["query-run", "query-run-all", "query-import"].forEach((id) => { byId(id).disabled = busy; });
    byId("query-cancel").hidden = !q.busy;
    byId("query-error").hidden = !q.error;
    byId("query-error").textContent = q.error;
    byId("query-loading").hidden = !q.busy;
    byId("query-workspace").setAttribute("aria-busy", String(q.busy));
    byId("query-editor-hint").textContent = `Ctrl+Enter / Cmd+Enter runs the current block (statements separated by blank lines); Ctrl+Shift+Enter runs the whole file. When several statements run, only the last result is displayed. Press Escape to leave the editor. Export saves the script text only, never results or connection details.${queryEditor?.fallback ? ` ${queryEditor.reason}` : ""}`;
    byId("query-status").textContent = `${q.status}${q.changed ? " Simulated sample data was changed in memory; it resets when you leave this tool or the session ends." : ""}`;
    const result = q.tab === "result";
    byId("query-tab-result").setAttribute("aria-selected", String(result));
    byId("query-tab-result").tabIndex = result ? 0 : -1;
    byId("query-tab-console").setAttribute("aria-selected", String(!result));
    byId("query-tab-console").tabIndex = result ? -1 : 0;
    byId("query-result-panel").hidden = !result;
    byId("query-console-panel").hidden = result;
    byId("query-console").textContent = q.logs.length ? q.logs.map((entry) => `${entry.level === "log" ? "" : `[${entry.level}] `}${entry.text}`).join("\n") : "No console output for the last run. Use console.log(...) or print(...).";
    const rows = q.kind === "documents" ? q.rows : null;
    const pageRows = rows ? rows.slice(q.page * q.pageSize, (q.page + 1) * q.pageSize) : [];
    const table = Boolean(rows && rows.length) && q.format === "table";
    byId("query-controls").hidden = !rows || !rows.length;
    byId("query-results").hidden = !table;
    byId("query-json").hidden = !(rows && rows.length && q.format === "json") && q.kind !== "value";
    if (table) {
      const columns = [];
      pageRows.forEach((row) => Object.keys(row).forEach((key) => { if (!columns.includes(key) && columns.length < 12) columns.push(key); }));
      const cell = (value) => { const text = value !== null && typeof value === "object" ? JSON.stringify(value) : String(value); return esc(text.length > 80 ? `${text.slice(0, 77)}...` : text); };
      byId("query-results").innerHTML = `<table class="data-table document-table"><caption class="sr-only">Result of the last simulated run</caption><thead><tr>${columns.map((column) => `<th scope="col">${esc(column)}</th>`).join("")}</tr></thead><tbody>${pageRows.map((row) => `<tr>${columns.map((column) => `<td>${row[column] === undefined ? "" : cell(row[column])}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    } else byId("query-results").replaceChildren();
    byId("query-json").textContent = q.kind === "value" ? JSON.stringify(q.value, null, 2) : rows && rows.length ? JSON.stringify(pageRows, null, 2) : "";
    byId("query-page").textContent = rows ? `Page ${q.page + 1} of ${Math.max(1, Math.ceil(rows.length / q.pageSize))}` : "";
    byId("query-previous").disabled = busy || q.page === 0;
    byId("query-next").disabled = busy || !rows || (q.page + 1) * q.pageSize >= rows.length;
    byId("query-page-size").value = String(q.pageSize);
    byId("query-format").value = q.format;
  }

  function renderToolWorkspace() {
    const terminalActive = state.workspaceView === "terminal";
    byId("query-workspace").hidden = state.workspaceView !== "query";
    if (state.query && state.workspaceView === "query") renderQuery();
    byId("terminal-toggle").setAttribute("aria-pressed", String(terminalActive));
    byId("terminal-toggle").disabled = !state.session || state.phase === "refreshing";
    byId("terminal-toggle").title = terminalActive ? "Return to the workspace" : "Open terminal for the current context";
    byId("workspace-content").hidden = state.workspaceView !== "overview";
    byId("documents-workspace").hidden = state.workspaceView !== "documents";
    byId("terminal-workspace").hidden = state.workspaceView !== "terminal";
    const docs = state.documents;
    if (docs && state.workspaceView === "documents") {
      const busy = docs.busy || state.phase === "refreshing";
      byId("documents-context").textContent = `${docs.db.name} / ${docs.collection.name}`;
      if (byId("document-filter").value !== docs.filter) byId("document-filter").value = docs.filter;
      byId("document-filter").setAttribute("aria-invalid", String(docs.invalid));
      byId("document-filter").readOnly = busy;
      byId("documents-error").hidden = !docs.error;
      byId("documents-error").textContent = docs.error;
      byId("documents-loading").hidden = !docs.busy;
      byId("find-documents").disabled = busy;
      byId("refresh-documents").disabled = busy;
      byId("cancel-documents").hidden = !docs.busy;
      byId("documents-workspace").setAttribute("aria-busy", String(docs.busy));
      byId("documents-page-size").value = String(docs.pageSize);
      byId("documents-format").value = docs.format;
      renderDocumentResults();
    }
    const terminal = state.terminal;
    if (terminal && state.workspaceView === "terminal") {
      byId("terminal-back").textContent = terminal.returnView === "documents" && terminal.collection ? "Back to Documents" : "Back to overview";
      const busy = terminal.busy || state.phase === "refreshing";
      const label = terminal.collection ? `${terminal.db.name}.${terminal.collection.name}` : terminal.db?.name || "All accessible databases";
      byId("terminal-context").textContent = `docdb-commerce-demo / ${label}`;
      byId("terminal-scope").textContent = `Context: ${terminal.collection ? "Collection" : terminal.db ? "Database" : "Cluster"} / ${label}`;
      byId("terminal-prompt").textContent = `${terminal.collection ? `${terminal.db.name}.${terminal.collection.name}` : terminal.db?.name || "cluster"}>`;
      byId("terminal-command").placeholder = terminal.collection ? `db.${terminal.collection.name}.find({})` : terminal.db ? "show collections" : "show dbs";
      byId("terminal-command").readOnly = busy;
      byId("run-terminal").disabled = busy;
      byId("cancel-terminal").hidden = !terminal.busy;
      byId("terminal-find-example").disabled = !terminal.collection;
      byId("terminal-progress").textContent = terminal.busy ? "Running simulated read..." : "No real command execution. Existing demo connection reused.";
    }
  }

  function appendTerminal(label, output, error = false) {
    const entry = document.createElement("div");
    entry.className = `terminal-entry${error ? " error" : ""}`;
    const command = document.createElement("div");
    command.className = "terminal-command-label";
    command.textContent = `> ${label}`;
    const result = document.createElement("pre");
    result.textContent = output;
    entry.append(command, result);
    const log = byId("terminal-output");
    log.append(entry);
    while (log.children.length > 20) log.firstElementChild.remove();
    log.scrollTop = log.scrollHeight;
  }

  function terminalPlan(text) {
    const terminal = state.terminal;
    const command = text.trim().replace(/;$/, "");
    if (command === "help") return { local: true, label: "help", output: "Read-only sample commands:\nhelp | clear | show dbs | use <database>\nshow collections | db.getCollectionNames() | db.stats()\ndb.<collection>.find(<JSON filter>)\nFind supports only the documented sample filter subset; output shows at most 5 matches.\nContext is not an authorization boundary. Never enter secrets." };
    if (command === "clear") return { local: true, clear: true };
    if (command === "show dbs") return { label: "show dbs", output: state.catalog.map((db) => db.name).join("\n") || "No accessible databases in this demo scope." };
    const use = command.match(/^use\s+([a-zA-Z0-9_]+)$/);
    if (use) {
      const db = state.catalog.find((item) => item.name === use[1]);
      return db ? { local: true, label: `use ${db.name}`, output: `Current database changed to ${db.name}. Collection context cleared.`, context: { db, collection: null } } : { error: "That database is not in the accessible sample inventory. Use show dbs to list available contexts." };
    }
    const listing = command === "show collections" || command === "db.getCollectionNames()";
    const find = command.match(/^db\.(?:getCollection\("([a-zA-Z0-9_]+)"\)|([a-zA-Z0-9_]+))\.find\(([\s\S]*)\)$/);
    if (!listing && command !== "db.stats()" && !find) return { error: "Unsupported or write command. Nothing was executed and the input was discarded. Use help for the read-only sample commands." };
    if (!terminal.db) return { error: "Choose a database context first with use <database>, or open a database or collection terminal." };
    if (listing) {
      if (state.outcome === "collections-error") return { error: "Collection listing is denied in this simulated scenario. No collection results were loaded." };
      return { label: command, output: terminal.db.collections.map((item) => item.name).join("\n") || "No collections in this database." };
    }
    if (command === "db.stats()") return { label: "db.stats()", output: JSON.stringify({ database: terminal.db.name, collections: terminal.db.collections.length, ...totals(terminal.db.collections), simulated: true }, null, 2) };
    const collection = terminal.db.collections.find((item) => item.name === (find[1] || find[2]));
    if (!collection) return { error: "That collection is not in this database's sample inventory. Use show collections to inspect the available names." };
    const parsed = parseFilter(find[3]);
    if (parsed.error) return parsed;
    const rows = sampleDocuments(terminal.db, collection).filter((item) => matchesFilter(item, parsed.filter));
    return { label: `db.getCollection("${collection.name}").find(<filter>)`, output: `${JSON.stringify(rows.slice(0, 5), null, 2)}\nShowing ${Math.min(5, rows.length)} of ${rows.length} matching sample documents (5-result terminal preview limit).` };
  }

  function runTerminal() {
    if (!checkSession() || !state.terminal || state.terminal.busy || state.phase === "refreshing") return;
    const text = byId("terminal-command").value;
    byId("terminal-command").value = "";
    byId("terminal-command").focus();
    const plan = text.length > 2000 ? { error: "Keep commands within 2,000 characters. Nothing was executed." } : terminalPlan(text);
    if (plan.error) {
      appendTerminal("Command not executed", plan.error, true);
      announce(plan.error);
      return;
    }
    if (plan.clear) {
      byId("terminal-output").replaceChildren();
      announce("Terminal output cleared.");
      return;
    }
    if (plan.context) {
      Object.assign(state.terminal, plan.context);
      state.selection = { db: plan.context.db.id, collection: null };
      state.expanded.add(plan.context.db.id);
      loadCollections(plan.context.db.id);
    }
    if (plan.local) {
      appendTerminal(plan.label, plan.output);
      render();
      return;
    }
    state.terminal.busy = true;
    renderToolWorkspace();
    runToolRead(() => {
      state.terminal.busy = false;
      appendTerminal(plan.label, plan.output);
      announce("Simulated terminal read completed.");
    }, (message) => {
      state.terminal.busy = false;
      appendTerminal("Read failed", message, true);
    });
  }

  function homeWorkspace(catalog) {
    const all = catalog.flatMap((db) => db.collections);
    const stats = totals(all);
    return `<div class="scope-label">SCOPE: ACCESSIBLE DATABASES / SAMPLE DATA</div><h3>Your cluster, ready to explore</h3><p>Select a database to see its collections, or expand it in Database Explorer.</p>
      <dl class="summary-cards">${card("Storage used", size(stats.storage), "Database-reported sample")}${card("Documents", count(stats.documents))}${card("Databases / Collections", `${catalog.length} / ${all.length}`)}${card("Indexes / Size", count(stats.indexes), size(stats.indexSize))}</dl>
      <div class="list-heading"><h4>Databases</h4><span>All ${catalog.length} accessible databases</span></div>
      <div class="table-scroll"><table class="data-table"><caption class="sr-only">Sample accessible database statistics</caption><thead><tr><th scope="col">Database</th><th scope="col">Storage used</th><th scope="col">Collections</th><th scope="col">Documents</th></tr></thead><tbody>${catalog.map((db) => {
        const stats = totals(db.collections);
        return `<tr><td><button class="text-button" data-action="database" data-db="${db.id}">${db.name}</button></td><td>${size(stats.storage)}</td><td>${db.collections.length}</td><td>${count(stats.documents)}</td></tr>`;
      }).join("")}</tbody></table></div><p class="workspace-footnote">Synthetic totals describe this demo's accessible scope, not the reference cluster. No first-20 limit is carried into this proposal. Production listing needs complete pagination and permission-aware results.</p>`;
  }

  function resourceMenuButton(dbId = null, collectionId = null) {
    const db = state.catalog?.find((item) => item.id === dbId);
    const collection = db?.collections.find((item) => item.id === collectionId);
    const label = collection ? `Collection actions for ${db.name}.${collection.name}` : db ? `Database actions for ${db.name}` : "Cluster actions";
    return `<button class="node-action" data-action="resource-menu"${db ? ` data-db="${dbId}"` : ""}${collection ? ` data-collection="${collectionId}"` : ""} aria-label="${esc(label)}" aria-haspopup="menu" data-focus="menu-${dbId}-${collectionId}">&#8943;</button>`;
  }

  function showResourceMenu(button) {
    resourceMenuOpener = button;
    const db = button.dataset.db;
    const collection = button.dataset.collection;
    const context = `${db === undefined ? "" : ` data-db="${db}"`}${collection === undefined ? "" : ` data-collection="${collection}"`}`;
    const menu = byId("resource-menu");
    const item = (action, label, destructive = false, disabled = false) => `<button role="menuitem" data-action="${action}"${context}${destructive ? ' class="destructive"' : ""}${disabled ? ' disabled title="Copy a collection first in this session"' : ""}>${label}</button>`;
    const paste = () => item("paste-collection", "Paste collection...", false, !state.copiedCollection);
    menu.innerHTML = collection !== undefined ? `${item("copy-collection", "Copy collection")}${paste()}${item("delete-collection", "Delete collection...", true)}`
      : `${db === undefined ? item("create-database", "Create database") : ""}${item("create-collection", "Create collection")}${db === undefined ? "" : `${paste()}${item("delete-database", "Delete database...", true)}`}`;
    menu.showPopover();
    const rect = button.getBoundingClientRect();
    menu.style.left = `${Math.max(8, Math.min(rect.left, innerWidth - menu.offsetWidth - 8))}px`;
    menu.style.top = `${Math.max(8, Math.min(rect.bottom, innerHeight - menu.offsetHeight - 8))}px`;
    menu.querySelector("button").focus();
  }

  function copyCollection(dbId, collectionId) {
    if (!checkSession() || state.phase === "refreshing") return;
    byId("resource-menu").hidePopover();
    const context = namespace(dbId, collectionId);
    const outcome = byId("scenario").value;
    if (outcome === "auth") {
      invalidate("expired", "The simulated database authentication expired. Copied collection data was cleared. Reconnect to copy again.");
      return;
    }
    const indexes = context.collection ? collectionIndexes(context.collection) : null;
    const error = context.error || (!context.collection ? "Select a source collection." : "")
      || (outcome === "read-denied" ? "Read permission denied (simulated)." : "")
      || (outcome === "network" ? "Network failure (simulated)." : "")
      || (indexes === null ? "Index information is unavailable. Refresh with Success selected before copying documents and indexes." : "");
    if (error) state.message = `Copy failed. ${error} Any previous copied snapshot is unchanged.`;
    else {
      state.copiedCollection = {
        dbId, collectionId, name: context.collection.name,
        source: `${context.db.name}.${context.collection.name}`,
        documents: sampleDocuments(context.db, context.collection),
        indexes,
      };
      state.message = `Copied ${state.copiedCollection.source}: ${state.copiedCollection.documents.length} sample documents and ${indexes.length} synthetic index definitions. Choose Paste collection from a target database or collection menu. Nothing was copied to the system clipboard.`;
    }
    const focusKey = resourceMenuOpener?.dataset.focus;
    render();
    const target = focusKey ? byId("database-list").querySelector(`[data-focus="${focusKey}"]`) : null;
    (target || byId("workspace-content")).focus();
    announce(state.message);
  }

  function closeResourceDialog(restoreFocus = true) {
    const mutation = state.mutation;
    state.mutation = null;
    if (byId("resource-dialog").open) byId("resource-dialog").close();
    byId("resource-form").reset();
    byId("resource-form").removeAttribute("aria-busy");
    byId("resource-error").textContent = "";
    byId("resource-database").replaceChildren();
    ["resource-dialog-title", "resource-dialog-description", "resource-delete-warning", "resource-confirm-label", "resource-copy-source", "resource-copy-target", "resource-copy-scope", "resource-copy-impact", "resource-copy-indexes"].forEach((id) => { byId(id).textContent = ""; });
    if (restoreFocus && mutation) {
      const target = mutation.opener?.isConnected ? mutation.opener : byId("workspace-content");
      target.focus();
    }
  }

  function openResourceDialog(action, dbId, collectionId, opener) {
    if (!checkSession() || state.phase === "refreshing") return;
    const db = state.catalog.find((item) => item.id === dbId);
    const collection = db?.collections.find((item) => item.id === collectionId);
    const deleting = action.startsWith("delete");
    const pasting = action === "paste-collection";
    if ((deleting && (!db || (action === "delete-collection" && !collection))) || (dbId !== null && !db)) {
      state.message = "This resource is no longer available. Select another resource.";
      render();
      announce(state.message);
      return;
    }
    if (pasting && !state.copiedCollection) {
      state.message = "Copy a source collection first. Copied data is available only in the current session.";
      render();
      announce(state.message);
      return;
    }
    byId("resource-menu").hidePopover();
    const databaseCreation = action === "create-database";
    const title = { "create-database": "Create database", "create-collection": "Create collection", "delete-database": "Delete database", "delete-collection": "Delete collection", "paste-collection": "Paste collection" }[action];
    state.mutation = { action, dbId, collectionId, name: collection?.name || db?.name, snapshot: pasting ? state.copiedCollection : null, opener: byId("resource-menu").contains(opener) ? resourceMenuOpener : opener, busy: false };
    const dialog = byId("resource-dialog");
    byId("resource-form").reset();
    dialog.classList.toggle("is-delete", deleting);
    byId("resource-dialog-title").textContent = title;
    byId("resource-dialog-description").textContent = pasting ? "Review the source snapshot and target. This changes only the simulated session inventory, never a real database." : deleting
      ? `Target: ${collection ? `${db.name}.${collection.name}` : db.name}. This only changes the simulated inventory.`
      : databaseCreation ? "Create a database together with its first empty collection. No real database is changed."
        : "Create an empty collection in an existing database. No real database is changed.";
    byId("resource-database-field").hidden = databaseCreation || deleting || pasting;
    const select = byId("resource-database");
    select.removeAttribute("aria-invalid");
    select.replaceChildren(new Option("Select an existing database", ""), ...state.catalog.map((item) => new Option(item.name, String(item.id))));
    select.value = db ? String(db.id) : "";
    select.disabled = Boolean(db);
    byId("resource-name-field").hidden = deleting || pasting;
    byId("resource-name-label").textContent = databaseCreation ? "Database name *" : "Collection name *";
    byId("resource-first-field").hidden = !databaseCreation;
    byId("resource-confirm-field").hidden = !deleting;
    byId("resource-copy-summary").hidden = !pasting;
    if (pasting) {
      const snapshot = state.mutation.snapshot;
      byId("resource-copy-source").textContent = `Source: ${snapshot.source} (snapshot taken at Copy).`;
      byId("resource-copy-target").textContent = `Target: ${db.name}.${collection?.name || snapshot.name}`;
      byId("resource-copy-scope").textContent = `${snapshot.documents.length} sample documents and ${snapshot.indexes.length} synthetic index definitions. Original dashboard counts are not copied as document data.`;
      byId("resource-copy-indexes").replaceChildren(...snapshot.indexes.map((index) => {
        const item = document.createElement("li");
        item.textContent = `${index.name}: ${JSON.stringify(index.key)}`;
        return item;
      }));
      byId("resource-copy-impact").textContent = collection
        ? "Append documents and add missing compatible indexes. Existing documents stay intact. Duplicate _id values or conflicting index definitions reject the entire simulated paste; nothing is overwritten."
        : "Create a new collection using the source name automatically. An existing collection with that name blocks paste; it is never overwritten. To append, use Paste collection on the existing collection instead.";
    }
    byId("resource-delete-warning").textContent = action === "delete-database"
      ? "Deleting this database removes all its collections, documents and indexes. This cannot be undone."
      : "Deleting this collection removes all its documents and indexes. This cannot be undone.";
    byId("resource-confirm-label").textContent = `Type ${state.mutation.name || ""} to confirm`;
    byId("resource-error").hidden = true;
    byId("resource-progress").hidden = true;
    byId("resource-outcome").replaceChildren(...Array.from(byId("mutation-outcome").options, (option) => new Option(option.text, option.value)));
    byId("resource-outcome").value = byId("mutation-outcome").value;
    byId("resource-submit").textContent = title;
    byId("resource-submit").classList.toggle("danger-button", deleting);
    byId("resource-submit").disabled = deleting;
    ["resource-name", "resource-first", "resource-confirm"].forEach((id) => {
      byId(id).disabled = false;
      byId(id).removeAttribute("aria-invalid");
    });
    dialog.showModal();
    byId(pasting ? "resource-submit" : deleting ? "resource-confirm" : !databaseCreation && !db ? "resource-database" : "resource-name").focus();
  }

  function submitResource(event) {
    event.preventDefault();
    const mutation = state.mutation;
    if (!checkSession() || !mutation || mutation.busy) return;
    const { action } = mutation;
    const deleting = action.startsWith("delete");
    const db = state.catalog.find((item) => item.id === (mutation.dbId ?? Number(byId("resource-database").value)));
    const name = byId("resource-name").value;
    const first = byId("resource-first").value;
    const fail = (message, field) => {
      byId("resource-error").textContent = message;
      byId("resource-error").hidden = false;
      if (field) { byId(field).setAttribute("aria-invalid", "true"); byId(field).focus(); }
    };
    const validName = (value) => /^[A-Za-z0-9_-]{1,63}$/.test(value);
    let pastePlan = null;
    if (action === "paste-collection") {
      const snapshot = mutation.snapshot;
      const target = db?.collections.find((item) => item.id === mutation.collectionId);
      if (!db || (mutation.collectionId !== null && !target)) return fail("The target is no longer available. Cancel and select another target.");
      if (!target && db.collections.some((item) => item.name === snapshot.name)) return fail("A collection with the source name already exists. Nothing changed. Use Paste collection on that existing collection to append.");
      if (target && db.id === snapshot.dbId && target.id === snapshot.collectionId) return fail("The source and target are the same collection. Choose a different target.");
      const rows = target ? sampleDocuments(db, target) : [];
      const indexes = target ? collectionIndexes(target) : [];
      if (indexes === null) return fail("Target index information is unavailable. Refresh with Success selected and retry.");
      const ids = new Set(rows.map((row) => JSON.stringify(row._id)));
      if (snapshot.documents.some((row) => ids.has(JSON.stringify(row._id)))) return fail("Duplicate _id values conflict with existing documents. Nothing was appended or overwritten. Choose an empty or non-conflicting target.");
      const mergedIndexes = [...indexes];
      for (const index of snapshot.indexes) {
        const existing = mergedIndexes.find((item) => item.name === index.name);
        if (existing && JSON.stringify(existing.key) !== JSON.stringify(index.key)) return fail(`Index ${index.name} conflicts with the target definition. Nothing changed.`);
        if (!existing) mergedIndexes.push(index);
      }
      pastePlan = { target, rows: [...rows, ...snapshot.documents], indexes: mergedIndexes };
    } else if (deleting) {
      if (byId("resource-confirm").value !== mutation.name) return fail("Type the resource name exactly to confirm deletion.", "resource-confirm");
    } else {
      if (!validName(name)) return fail("Use 1-63 letters, numbers, underscores or hyphens.", "resource-name");
      if (action === "create-database") {
        if (!validName(first)) return fail("Enter a valid first collection name.", "resource-first");
        if (state.catalog.some((item) => item.name.toLowerCase() === name.toLowerCase())) return fail("A database with that name already exists in this simulated scope.", "resource-name");
      } else {
        if (!byId("resource-database").value || !db) return fail(state.catalog.length ? "Select an existing database." : "No existing database is available. Cancel and use Create database first.", "resource-database");
        if (db.collections.some((item) => item.name === name)) return fail("A collection with that name already exists in this database.", "resource-name");
      }
    }
    mutation.busy = true;
    byId("resource-submit").disabled = true;
    ["resource-name", "resource-first", "resource-confirm", "resource-database"].forEach((id) => { byId(id).disabled = true; });
    byId("resource-error").hidden = true;
    byId("resource-progress").hidden = false;
    byId("resource-form").setAttribute("aria-busy", "true");
    const outcome = byId("mutation-outcome").value;
    later(() => {
      if (!checkSession() || state.mutation !== mutation) return;
      mutation.busy = false;
      byId("resource-form").removeAttribute("aria-busy");
      byId("resource-progress").hidden = true;
      if (outcome !== "success") {
        byId("resource-submit").disabled = false;
        ["resource-name", "resource-first", "resource-confirm"].forEach((id) => { byId(id).disabled = false; });
        byId("resource-database").disabled = mutation.dbId !== null;
        fail(outcome === "denied" ? "Write permission denied (simulated). Nothing changed. Change Prototype outcome below to Success and retry." : "Network failure (simulated). Nothing changed. Change Prototype outcome below to Success and retry.");
        return;
      }
      resetTools();
      const newCollection = (collectionName) => ({ id: state.nextCollectionId++, name: collectionName, documents: 0, storage: 0, indexes: 0, indexSize: 0, created: true });
      if (action === "create-database") {
        const collection = newCollection(first);
        const database = { id: state.nextDatabaseId++, name, collections: [collection] };
        state.catalog.push(database);
        state.selection = { db: database.id, collection: collection.id };
      } else if (action === "create-collection") {
        const collection = newCollection(name);
        db.collections.push(collection);
        state.selection = { db: db.id, collection: collection.id };
      } else if (action === "paste-collection") {
        const collection = pastePlan.target || newCollection(mutation.snapshot.name);
        collection.sampleRows = structuredClone(pastePlan.rows);
        collection.indexDefinitions = structuredClone(pastePlan.indexes);
        collection.documents += mutation.snapshot.documents.length;
        collection.storage += mutation.snapshot.documents.length ? sampleSize(mutation.snapshot.documents) : 0;
        collection.indexes = pastePlan.indexes.length;
        collection.indexSize = sampleSize(pastePlan.indexes);
        if (!pastePlan.target) db.collections.push(collection);
        state.selection = { db: db.id, collection: collection.id };
      } else if (action === "delete-database") {
        state.catalog = state.catalog.filter((item) => item.id !== mutation.dbId);
        state.expanded.delete(mutation.dbId);
        state.loaded.delete(mutation.dbId);
        state.denied.delete(mutation.dbId);
        state.selection = null;
      } else {
        db.collections = db.collections.filter((item) => item.id !== mutation.collectionId);
        state.selection = { db: db.id, collection: null };
      }
      if (state.selection) {
        state.expanded.add(state.selection.db);
        state.loaded.add(state.selection.db);
        state.denied.delete(state.selection.db);
      }
      byId("database-filter").value = "";
      state.inventoryChanged = true;
      state.updated = new Date();
      state.message = `${byId("resource-dialog-title").textContent} completed (simulated). Changes last until disconnect, expiry or Reset demo.`;
      closeResourceDialog(false);
      render();
      byId("workspace-content").focus();
      announce(state.message);
    }, 650);
  }

  function renderPreview() {
    const catalog = sampleCatalog("success");
    byId("restricted-preview").innerHTML = `<div class="connected-layout">
      <div class="database-explorer">
        <div class="explorer-heading"><h3>Database Explorer</h3><span class="count">${catalog.length}</span></div>
        <div class="explorer-filter"><input placeholder="Filter databases" disabled></div>
        <div class="explorer-home"><button tabindex="-1" aria-current="true">${icon("db")}All databases</button></div>
        <div class="explorer-scroll"><ul class="database-list">${catalog.map((db) => `<li class="database-row"><span class="disclosure">${icon("chevron")}</span><span class="database-button">${icon("db")}<span class="node-name">${db.name}</span><span class="node-count">${db.collections.length}</span></span></li>`).join("")}</ul></div>
        <div class="explorer-footer">Sample database preview / not connected</div>
      </div>
      <div class="workspace-content">${homeWorkspace(catalog)}</div>
    </div>`;
  }

  function renderExplorer() {
    const focused = document.activeElement;
    const focusKey = byId("database-list").contains(focused) ? focused.dataset.focus : null;
    const scrollTop = byId("explorer-scroll").scrollTop;
    const filter = byId("database-filter").value.trim().toLowerCase();
    const visible = state.catalog.filter((db) => db.name.toLowerCase().includes(filter));
    byId("database-count").textContent = String(state.catalog.length);
    if (state.selection) byId("all-databases").removeAttribute("aria-current");
    else byId("all-databases").setAttribute("aria-current", "true");
    byId("explorer-footer").textContent = filter ? `${visible.length} of ${state.catalog.length} databases match` : `All ${state.catalog.length} accessible databases loaded`;
    byId("explorer-empty").hidden = visible.length > 0;
    byId("explorer-empty").textContent = state.catalog.length ? "No database names match your filter." : "No accessible databases.";
    byId("database-list").innerHTML = visible.map((db) => {
      const expanded = state.expanded.has(db.id);
      const selectedDb = state.selection?.db === db.id && state.selection.collection === null;
      let children = "";
      if (expanded) {
        if (state.loading.has(db.id)) children = '<li class="tree-message" role="status">Loading collections...</li>';
        else if (state.denied.has(db.id)) children = `<li class="tree-message">Collection listing denied.<button class="text-button" data-action="retry" data-db="${db.id}" data-focus="retry-${db.id}">Retry ${db.name}</button></li>`;
        else if (state.loaded.has(db.id)) children = db.collections.length ? db.collections.map((collection) => `<li class="collection-row"><button class="collection-button" data-action="collection" data-db="${db.id}" data-collection="${collection.id}" data-focus="collection-${db.id}-${collection.id}"${state.selection?.db === db.id && state.selection.collection === collection.id ? ' aria-current="true"' : ""}>${icon("grid")}<span class="node-name">${collection.name}</span></button><button class="node-action" data-action="documents" data-db="${db.id}" data-collection="${collection.id}" data-focus="documents-${db.id}-${collection.id}" aria-label="Open documents for ${db.name}.${collection.name}" title="Open documents">${icon("document")}</button><button class="node-action" data-action="terminal" data-db="${db.id}" data-collection="${collection.id}" data-focus="terminal-${db.id}-${collection.id}" aria-label="Open terminal for collection ${db.name}.${collection.name}" title="Open collection terminal">${icon("play")}</button>${resourceMenuButton(db.id, collection.id)}</li>`).join("") : '<li class="tree-message">No collections. Use Create collection to add one.</li>';
      }
      return `<li><div class="database-row"><button class="disclosure" data-action="expand" data-db="${db.id}" data-focus="expand-${db.id}" aria-expanded="${expanded}" aria-controls="collections-${db.id}" aria-label="${expanded ? "Collapse" : "Expand"} ${db.name}">${icon("chevron")}</button><button class="database-button" data-action="database" data-db="${db.id}" data-focus="database-${db.id}" title="${db.name}"${selectedDb ? ' aria-current="true"' : ""}>${icon("db")}<span class="node-name">${db.name}</span><span class="node-count" aria-label="${db.collections.length} collections">${db.collections.length}</span></button><button class="node-action" data-action="terminal" data-db="${db.id}" data-focus="terminal-${db.id}" aria-label="Open terminal for database ${db.name}" title="Open database terminal">${icon("play")}</button>${resourceMenuButton(db.id)}</div><ul id="collections-${db.id}" class="collection-list"${expanded ? "" : " hidden"}>${children}</ul></li>`;
    }).join("");
    if (focusKey) {
      const target = byId("database-list").querySelector(`[data-focus="${focusKey}"]`)
        || byId("database-list").querySelector(`[data-focus="expand-${focused.dataset.db}"]`);
      target?.focus({ preventScroll: true });
    }
    byId("explorer-scroll").scrollTop = scrollTop;
  }

  function collectionRows(db) {
    return db.collections.map((item) => `<tr><td><button class="text-button" data-action="collection" data-db="${db.id}" data-collection="${item.id}">${item.name}</button></td><td>${size(item.storage)}</td><td>${count(item.documents)}</td><td>${count(item.indexes)}</td><td>${size(item.indexSize)}</td><td><span class="row-actions"><button class="text-button" data-action="documents" data-db="${db.id}" data-collection="${item.id}" aria-label="Open documents for ${db.name}.${item.name}">Documents</button><button class="text-button" data-action="terminal" data-db="${db.id}" data-collection="${item.id}" aria-label="Open terminal for collection ${db.name}.${item.name}">Terminal</button></span></td></tr>`).join("");
  }

  function renderWorkspace() {
    const workspace = byId("workspace-content");
    if (!state.catalog.length) {
      workspace.innerHTML = `<div class="workspace-empty">${icon("db")}<h3>No accessible databases</h3><p>This simulated identity has no visible databases. This does not confirm that the cluster is empty. Create a simulated database above, verify database permissions or disconnect and use another identity.</p><button class="secondary-button" data-action="refresh">Refresh databases</button></div>`;
      return;
    }
    if (!state.selection) {
      workspace.innerHTML = homeWorkspace(state.catalog);
      return;
    }
    const db = state.catalog.find((item) => item.id === state.selection.db);
    const collection = db.collections.find((item) => item.id === state.selection.collection);
    const stats = collection || totals(db.collections);
    workspace.innerHTML = `<div class="selection-path"><button class="text-button" data-action="home">All databases</button><span>/</span>${collection ? `<button class="text-button" data-action="database" data-db="${db.id}">${db.name}</button><span>/ ${collection.name}</span>` : `<span>${db.name}</span>`}</div>
      <h3>${collection ? collection.name : db.name}</h3><p>${collection ? `Collection in ${db.name}` : "Database overview"} <span aria-hidden="true">/</span> Sample data</p>
      <div class="namespace-actions">${collection ? `<button class="primary-button" data-action="documents" data-db="${db.id}" data-collection="${collection.id}">${icon("document")}Open documents</button>` : `<button class="primary-button" data-action="create-collection" data-db="${db.id}">+ Create collection</button>`}<button class="secondary-button" data-action="terminal" data-db="${db.id}"${collection ? ` data-collection="${collection.id}"` : ""}>${icon("play")}Open ${collection ? "collection" : "database"} terminal</button>${resourceMenuButton(db.id, collection?.id ?? null)}</div>
      <dl class="summary-cards">${card("Storage used", size(stats.storage))}${card("Documents", count(stats.documents))}${card("Indexes", count(stats.indexes))}${card("Index size", size(stats.indexSize))}</dl>`;
    if (collection) {
      workspace.insertAdjacentHTML("beforeend", `<h4>Collection information</h4><dl class="detail-facts"><div><dt>Database</dt><dd>${db.name}</dd></div><div><dt>Collection</dt><dd>${collection.name}</dd></div><div><dt>Connection</dt><dd>${state.stale ? "Health unconfirmed (simulated)" : "Connected (simulated)"}</dd></div><div><dt>Prototype scope</dt><dd>Simulated inventory, documents, statistics and terminal</dd></div></dl><p class="workspace-footnote">${collection.sampleRows ? `This collection contains ${collection.sampleRows.length} sample documents after paste.` : collection.created ? "This newly created collection is empty." : "Open documents to filter and inspect a 75-document synthetic preview."} Real database execution, index management and Query Insights performance analysis are not implemented.</p>`);
    } else if (state.loading.has(db.id)) {
      workspace.insertAdjacentHTML("beforeend", '<div class="workspace-loading" role="status"><span class="spinner" aria-hidden="true"></span>Loading collections...</div>');
    } else if (state.denied.has(db.id)) {
      workspace.insertAdjacentHTML("beforeend", `<div class="message warning" role="status">Collection listing is denied in this simulated scenario. Database statistics remain available; collection inventory is unknown, not empty.</div><p><button class="secondary-button" data-action="retry" data-db="${db.id}">Retry collections</button></p>`);
    } else {
      workspace.insertAdjacentHTML("beforeend", `<div class="list-heading"><h4>Collections</h4><span>${db.collections.length} in this database</span></div><div class="table-scroll"><table class="data-table"><caption class="sr-only">Collections in ${db.name}</caption><thead><tr><th scope="col">Collection</th><th scope="col">Storage used</th><th scope="col">Documents</th><th scope="col">Indexes</th><th scope="col">Index size</th><th scope="col">Explore</th></tr></thead><tbody>${collectionRows(db)}</tbody></table></div><p class="workspace-footnote">Database statistics are independently simulated. Actual permissions and command support require validation.</p>`);
    }
  }

  function render() {
    const busy = state.phase === "connecting" || state.phase === "refreshing";
    const labels = { locked: "Not connected", connecting: "Connecting...", connected: "Connected (simulated)", refreshing: "Refreshing...", expired: "Session expired", lost: "Connection lost", disconnected: "Disconnected" };
    byId("connection-label").textContent = state.stale && state.phase !== "refreshing" ? "Connection unverified" : labels[state.phase];
    byId("connection-badge").className = `connection-badge ${state.stale ? "lost" : state.session ? "connected" : state.phase}`;
    byId("refresh").disabled = !state.session || busy;
    byId("cluster-terminal").disabled = !state.session || busy;
    byId("query-playground").disabled = !state.session || busy;
    ["create-database", "create-collection", "cluster-actions"].forEach((id) => { byId(id).disabled = !state.session || busy; });
    byId("refresh").querySelector("span").textContent = state.phase === "refreshing" ? "Refreshing..." : "Refresh";
    byId("connect").hidden = state.session || state.phase === "connecting";
    byId("disconnect").hidden = !state.session;
    byId("expire").disabled = !state.session;
    byId("lose-connection").disabled = !state.session;
    byId("connection-panel").hidden = state.session || state.dismissed;
    byId("connection-form").hidden = state.phase === "connecting";
    byId("connecting").hidden = state.phase !== "connecting";
    byId("disconnected-state").hidden = state.session || !state.dismissed;
    byId("connected-layout").hidden = !state.session;
    byId("connection-title").textContent = ["expired", "lost", "disconnected"].includes(state.phase) ? "Reconnect to Cluster Playground" : "Connect to Cluster Playground";
    byId("auth-error").hidden = !state.error;
    byId("auth-error").textContent = state.error;
    byId("operation-message").hidden = !state.message;
    byId("operation-message").textContent = state.message;
    byId("collection-copy-status").hidden = !state.copiedCollection;
    byId("collection-copy-status").textContent = state.copiedCollection ? `Copied: ${state.copiedCollection.source} / ${state.copiedCollection.documents.length} sample documents + ${state.copiedCollection.indexes.length} synthetic indexes. Session-only snapshot; use a target database or collection's overflow menu to paste.` : "";
    byId("connected-layout").setAttribute("aria-busy", String(state.phase === "refreshing"));
    byId("updated-at").textContent = state.updated ? `Last successful update ${state.updated.toLocaleTimeString()} / demo session: 5 min idle, 15 min maximum` : "No database session";
    const obscured = byId("presentation").value === "obscured";
    byId("playground-stage").classList.toggle("is-obscured", obscured);
    byId("restricted-preview").hidden = state.session || !obscured;
    byId("preview-note").hidden = !obscured;
    if (state.session) {
      renderExplorer();
      if (state.workspaceView === "overview") renderWorkspace();
    }
    renderToolWorkspace();
  }

  function loadCollections(dbId) {
    if (!checkSession() || state.loading.has(dbId) || state.loaded.has(dbId)) return;
    state.denied.delete(dbId);
    state.loading.add(dbId);
    later(() => {
      if (!checkSession()) return;
      state.loading.delete(dbId);
      if (state.outcome === "collections-error") state.denied.add(dbId);
      else state.loaded.add(dbId);
      render();
      announce(state.denied.has(dbId) ? "Collection listing denied. Retry is available." : "Collections loaded.");
    }, 500);
  }

  function finishOperation(outcome, refreshing) {
    if (refreshing && !checkSession()) return;
    if (outcome === "auth") {
      clearSession();
      state.phase = "locked";
      state.error = "The simulated database rejected these credentials. Enter a database username and new dummy password to try again.";
      state.message = "";
    } else if (outcome === "network") {
      if (refreshing) {
        state.phase = "connected";
        state.stale = true;
        state.message = "Refresh failed (simulated network error). Previously loaded inventory and statistics are shown with their last-success timestamp. Try Refresh again.";
      } else {
        clearSession();
        state.phase = "locked";
        state.error = "The simulated database could not be reached. Check the connection path and try again. No firewall settings were changed.";
      }
    } else {
      resetTools();
      state.session = true;
      state.stale = false;
      if (!refreshing) {
        state.expiresAt = Date.now() + maximumDuration;
        state.idleAt = Date.now() + idleDuration;
        scheduleExpiry();
      }
      state.phase = "connected";
      state.outcome = outcome;
      if (!refreshing || !state.inventoryChanged) state.catalog = sampleCatalog(outcome);
      else {
        state.catalog.forEach((db) => db.collections.forEach((collection) => {
          collection.indexes = outcome === "partial" ? null : collection.indexDefinitions ? collection.indexDefinitions.length : collection.created ? 0 : 1 + collection.id;
          collection.indexSize = outcome === "partial" ? null : collection.indexDefinitions ? sampleSize(collection.indexDefinitions) : collection.created ? 0 : (db.id + 1) * (collection.id + 1) * 0.12;
        }));
      }
      state.updated = new Date();
      state.selection = null;
      state.expanded.clear();
      state.loaded.clear();
      state.denied.clear();
      state.message = outcome === "partial" ? "Some index statistics are unavailable in this sample. Missing values are not zero." : outcome === "collections-error" ? "Collection listing will be denied in this scenario. Expand a database to try it; the reported count is independent sample metadata." : "";
    }
    render();
    announce(state.error || state.message || "Connected. Sample databases loaded.");
    if (!refreshing) byId(state.session ? "all-databases" : "username").focus();
    else if (!state.session) byId("username").focus();
    else if (byId("workspace-content").contains(document.activeElement) || document.activeElement === document.body) byId("workspace-content").focus();
  }

  function refresh() {
    if (!checkSession() || state.phase === "refreshing") return;
    closeResourceDialog(false);
    byId("resource-menu").hidePopover();
    cancelPending();
    resetTools();
    state.phase = "refreshing";
    state.message = "";
    const outcome = byId("scenario").value;
    render();
    later(() => finishOperation(outcome, true), 850);
  }

  function showConnection() {
    state.dismissed = false;
    render();
    byId(byId("username").value ? "password" : "username").focus();
  }

  byId("connection-form").addEventListener("submit", (event) => {
    event.preventDefault();
    if (state.phase === "connecting" || state.session) return;
    const invalid = !byId("username").value.trim() ? "username" : !byId("password").value.length ? "password" : null;
    clearInputs();
    if (invalid) {
      state.error = invalid === "username" ? "Enter a database username and dummy password." : "Enter dummy text as the demo password. Never use a real password.";
      render();
      byId(invalid).setAttribute("aria-invalid", "true");
      byId(invalid).focus();
      return;
    }
    // Dummy input is discarded, not copied into state or used to select an outcome.
    byId("username").value = "";
    state.error = "";
    state.message = "";
    state.phase = "connecting";
    state.dismissed = false;
    cancelPending();
    const outcome = byId("scenario").value;
    render();
    byId("cancel").focus();
    later(() => finishOperation(outcome, false), 950);
  });

  byId("playground").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button || !checkSession()) return;
    const action = button.dataset.action;
    const dbId = button.dataset.db === undefined ? null : Number(button.dataset.db);
    const collectionId = button.dataset.collection === undefined ? null : Number(button.dataset.collection);
    const fromWorkspace = byId("workspace-content").contains(button);
    if (action === "resource-menu") {
      if (state.phase !== "refreshing") showResourceMenu(button);
      return;
    }
    if (action === "copy-collection") {
      copyCollection(dbId, collectionId);
      return;
    }
    if (["create-database", "create-collection", "delete-database", "delete-collection", "paste-collection"].includes(action)) {
      openResourceDialog(action, dbId, collectionId, button);
      return;
    }
    if (action === "terminal" || action === "documents") {
      openTool(action, dbId, collectionId);
      return;
    }
    if (action === "refresh") {
      refresh();
      return;
    }
    if (action === "home") {
      resetTools();
      state.selection = null;
    }
    else if (action === "expand") {
      if (state.expanded.has(dbId)) state.expanded.delete(dbId);
      else {
        state.expanded.add(dbId);
        loadCollections(dbId);
      }
    } else if (action === "retry") {
      if (byId("scenario").value !== "collections-error") state.outcome = byId("scenario").value === "partial" ? "partial" : "success";
      loadCollections(dbId);
    } else {
      resetTools();
      state.selection = { db: dbId, collection: action === "collection" ? Number(button.dataset.collection) : null };
      state.expanded.add(dbId);
      if (action === "database") loadCollections(dbId);
    }
    render();
    if (fromWorkspace) byId("workspace-content").focus();
    if (state.selection) announce(`Selected ${action === "collection" ? "collection" : "database"}. Workspace updated.`);
  });

  byId("resource-form").addEventListener("submit", submitResource);
  byId("resource-outcome").addEventListener("change", () => { byId("mutation-outcome").value = byId("resource-outcome").value; });
  ["resource-close", "resource-cancel"].forEach((id) => byId(id).addEventListener("click", () => closeResourceDialog()));
  byId("resource-dialog").addEventListener("cancel", (event) => { event.preventDefault(); closeResourceDialog(); });
  byId("resource-confirm").addEventListener("input", () => {
    if (state.mutation && !state.mutation.busy) byId("resource-submit").disabled = byId("resource-confirm").value !== state.mutation.name;
  });
  byId("resource-form").addEventListener("input", (event) => event.target.removeAttribute("aria-invalid"));
  byId("resource-menu").addEventListener("keydown", (event) => {
    const items = [...byId("resource-menu").querySelectorAll("button:not(:disabled)")];
    const index = items.indexOf(document.activeElement);
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items[next].focus();
    } else if (event.key === "Escape" || event.key === "Tab") {
      byId("resource-menu").hidePopover();
      resourceMenuOpener?.focus();
      if (event.key === "Escape") event.preventDefault();
    }
  });
  byId("all-databases").addEventListener("click", () => {
    if (!checkSession()) return;
    resetTools();
    state.selection = null;
    render();
    announce("All databases. Workspace updated.");
  });
  byId("database-filter").addEventListener("input", () => {
    if (checkSession()) renderExplorer();
  });
  byId("connect").addEventListener("click", showConnection);
  byId("reopen").addEventListener("click", showConnection);
  byId("not-now").addEventListener("click", () => {
    clearInputs();
    byId("username").value = "";
    state.dismissed = true;
    state.error = "";
    render();
    byId("reopen").focus();
  });
  byId("cancel").addEventListener("click", () => {
    cancelPending();
    state.phase = "locked";
    clearInputs();
    render();
    byId("username").focus();
    announce("Connection cancelled. No session created.");
  });
  byId("disconnect").addEventListener("click", () => invalidate("disconnected", "Disconnected. Demo session, database data, and connection inputs have been cleared."));
  byId("refresh").addEventListener("click", refresh);
  byId("cluster-terminal").addEventListener("click", () => openTool("terminal", null));
  byId("query-playground").addEventListener("click", () => openTool("query", state.selection?.db ?? null, state.selection?.collection ?? null));
  byId("query-back").addEventListener("click", () => closeTool());
  byId("query-run").addEventListener("click", () => runQuery("block"));
  byId("query-run-all").addEventListener("click", () => runQuery("all"));
  byId("query-cancel").addEventListener("click", () => {
    const q = state.query;
    if (!checkSession() || !q) return;
    cancelToolOperation();
    q.error = "Run cancelled. The simulated runtime was stopped and its changes were reset.";
    q.changed = false;
    renderQuery();
    byId("query-run").focus();
    announce(q.error);
  });
  byId("query-database").addEventListener("change", () => {
    const q = state.query;
    const db = state.catalog?.find((item) => String(item.id) === byId("query-database").value);
    if (!checkSession() || !q || q.busy || !db) return;
    const untouched = state.script === state.scriptGenerated;
    q.db = db;
    state.selection = { db: db.id, collection: null };
    state.expanded.add(db.id);
    loadCollections(db.id);
    if (untouched) setScript(starterScript(db.name, db.collections[0]?.name || "products"), true);
    else queryEditor?.refreshLenses();
    render();
    announce(`Database changed to ${db.name}.`);
  });
  byId("query-import").addEventListener("click", () => byId("query-file").click());
  byId("query-file").addEventListener("change", () => {
    const file = byId("query-file").files[0];
    byId("query-file").value = "";
    const q = state.query;
    if (!file || !q || !checkSession()) return;
    const fail = (message) => { q.error = message; renderQuery(); announce(message); };
    if (!/\.js$/i.test(file.name)) return fail("Choose a .js file. Nothing was imported.");
    if (file.size > 100 * 1024) return fail("Choose a script smaller than 100 KB. Nothing was imported.");
    file.text().then((text) => {
      if (state.query !== q || !checkSession()) return;
      if (text.includes("\u0000") || text.length > maxScriptLength) return fail("That file is not a plain-text script within 50,000 characters. Nothing was imported.");
      setScript(text, false);
      q.error = "";
      q.status = `Imported ${file.name}. Nothing was run.`;
      renderQuery();
      announce(q.status);
      focusQueryEditor();
    });
  });
  byId("query-export").addEventListener("click", () => {
    if (!checkSession() || !queryEditor) return;
    const url = URL.createObjectURL(new Blob([queryEditor.getValue()], { type: "text/javascript" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "cluster-playground-query.js";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    announce("Script text exported as a .js file. Results and connection details are not included.");
  });
  const selectQueryTab = (tab, focus) => {
    if (!state.query) return;
    state.query.tab = tab;
    renderQuery();
    if (focus) byId(`query-tab-${tab}`).focus();
  };
  byId("query-tab-result").addEventListener("click", () => selectQueryTab("result"));
  byId("query-tab-console").addEventListener("click", () => selectQueryTab("console"));
  document.querySelector(".query-tabs").addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      selectQueryTab(state.query?.tab === "result" ? "console" : "result", true);
    }
  });
  byId("query-previous").addEventListener("click", () => {
    if (!checkSession() || !state.query || state.query.busy) return;
    state.query.page = Math.max(0, state.query.page - 1);
    renderQuery();
  });
  byId("query-next").addEventListener("click", () => {
    if (!checkSession() || !state.query || state.query.busy || !state.query.rows) return;
    state.query.page = Math.min(Math.ceil(state.query.rows.length / state.query.pageSize) - 1, state.query.page + 1);
    renderQuery();
  });
  byId("query-page-size").addEventListener("change", () => {
    if (!checkSession() || !state.query) return;
    state.query.pageSize = Number(byId("query-page-size").value);
    state.query.page = 0;
    renderQuery();
  });
  byId("query-format").addEventListener("change", () => {
    if (!checkSession() || !state.query) return;
    state.query.format = byId("query-format").value;
    renderQuery();
  });
  byId("documents-form").addEventListener("submit", (event) => {
    event.preventDefault();
    findDocuments();
  });
  byId("document-filter").addEventListener("input", () => {
    if (state.documents) state.documents.filter = byId("document-filter").value;
  });
  byId("refresh-documents").addEventListener("click", findDocuments);
  byId("cancel-documents").addEventListener("click", () => {
    if (!checkSession() || !state.documents) return;
    cancelToolOperation();
    state.documents.error = "Find cancelled. No new results were loaded.";
    renderToolWorkspace();
    byId("find-documents").focus();
    announce(state.documents.error);
  });
  byId("documents-terminal").addEventListener("click", () => {
    if (state.documents) openTool("terminal", state.documents.db.id, state.documents.collection.id);
  });
  const closeTool = () => {
    if (!checkSession()) return;
    resetTools();
    if (state.selection && state.selection.collection === null) loadCollections(state.selection.db);
    render();
    byId("workspace-content").focus();
  };
  const toggleTerminal = () => {
    if (!checkSession() || state.phase === "refreshing") return;
    if (state.workspaceView === "terminal") {
      const terminal = state.terminal;
      if (terminal.returnView === "documents" && terminal.collection) openTool("documents", terminal.db.id, terminal.collection.id);
      else closeTool();
    } else {
      openTool("terminal", state.selection?.db ?? null, state.selection?.collection ?? null);
    }
  };
  byId("terminal-toggle").addEventListener("click", toggleTerminal);
  byId("documents-back").addEventListener("click", closeTool);
  byId("terminal-back").addEventListener("click", toggleTerminal);
  const changeDocumentPage = (delta) => {
    if (!checkSession() || !state.documents || state.documents.busy || !state.documents.rows) return;
    const docs = state.documents;
    docs.page = Math.max(0, Math.min(Math.max(0, Math.ceil(docs.rows.length / docs.pageSize) - 1), docs.page + delta));
    docs.selected = null;
    renderToolWorkspace();
    announce(byId("documents-page").textContent);
  };
  byId("documents-previous").addEventListener("click", () => changeDocumentPage(-1));
  byId("documents-next").addEventListener("click", () => changeDocumentPage(1));
  byId("documents-page-size").addEventListener("change", () => {
    if (!checkSession() || !state.documents || state.documents.busy) return;
    state.documents.pageSize = Number(byId("documents-page-size").value);
    state.documents.page = 0;
    state.documents.selected = null;
    renderToolWorkspace();
    announce("Document page size changed. Returned to page 1.");
  });
  byId("documents-format").addEventListener("change", () => {
    if (!checkSession() || !state.documents) return;
    state.documents.format = byId("documents-format").value;
    renderToolWorkspace();
  });
  byId("documents-results").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-document]");
    if (!button || !checkSession() || !state.documents) return;
    state.documents.selected = Number(button.dataset.document);
    renderToolWorkspace();
    byId("close-inspector").focus();
  });
  byId("close-inspector").addEventListener("click", () => {
    if (!checkSession() || !state.documents) return;
    const selected = state.documents.selected;
    state.documents.selected = null;
    renderToolWorkspace();
    byId("documents-results").querySelector(`[data-document="${selected}"]`)?.focus();
  });
  byId("terminal-form").addEventListener("submit", (event) => {
    event.preventDefault();
    runTerminal();
  });
  byId("terminal-command").addEventListener("keydown", (event) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !event.isComposing) {
      event.preventDefault();
      byId("terminal-form").requestSubmit();
    }
  });
  byId("cancel-terminal").addEventListener("click", () => {
    if (!checkSession() || !state.terminal) return;
    cancelToolOperation();
    appendTerminal("Command cancelled", "No new result was produced.");
    renderToolWorkspace();
    byId("terminal-command").focus();
  });
  byId("clear-terminal").addEventListener("click", () => {
    if (!checkSession() || !state.terminal) return;
    cancelToolOperation();
    byId("terminal-command").value = "";
    byId("terminal-output").replaceChildren();
    renderToolWorkspace();
    byId("terminal-command").focus();
    announce("Terminal input and output cleared.");
  });
  document.querySelectorAll("[data-terminal-example]").forEach((button) => {
    button.addEventListener("click", () => {
      if (!checkSession() || !state.terminal || state.terminal.busy) return;
      const examples = { help: "help", databases: "show dbs", collections: "show collections", find: state.terminal.collection ? `db.${state.terminal.collection.name}.find({})` : "" };
      byId("terminal-command").value = examples[button.dataset.terminalExample];
      byId("terminal-command").focus();
    });
  });
  byId("expire").addEventListener("click", expire);
  byId("lose-connection").addEventListener("click", () => invalidate("lost", "The simulated connection was lost. Database data has been cleared. Enter dummy credentials again to reconnect."));
  byId("presentation").addEventListener("change", render);
  byId("reset").addEventListener("click", () => {
    clearSession();
    state.phase = "locked";
    state.error = "";
    state.message = "";
    state.dismissed = false;
    byId("username").value = "mongouser";
    byId("scenario").value = "success";
    byId("presentation").value = "obscured";
    setScript("", false);
    render();
    announce("Demo reset. No database connection.");
  });
  byId("playground").addEventListener("pointerdown", touchSession);
  byId("playground").addEventListener("keydown", touchSession);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && state.session) checkSession();
  });
  window.addEventListener("pagehide", clearSession);
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      clearSession();
      state.phase = "locked";
      state.dismissed = false;
      state.error = "";
      state.message = "The previous demo connection ended when you left this blade. Reconnect to continue.";
      render();
    }
  });
  renderPreview();
  render();
})();

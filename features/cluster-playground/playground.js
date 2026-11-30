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
  };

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
    cancelPending();
    clearTimeout(state.expiryTimer);
    state.expiryTimer = null;
    state.session = false;
    state.catalog = null;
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
        else if (state.loaded.has(db.id)) children = db.collections.map((collection) => `<li><button class="collection-button" data-action="collection" data-db="${db.id}" data-collection="${collection.id}" data-focus="collection-${db.id}-${collection.id}"${state.selection?.db === db.id && state.selection.collection === collection.id ? ' aria-current="true"' : ""}>${icon("grid")}<span class="node-name">${collection.name}</span></button></li>`).join("");
      }
      return `<li><div class="database-row"><button class="disclosure" data-action="expand" data-db="${db.id}" data-focus="expand-${db.id}" aria-expanded="${expanded}" aria-controls="collections-${db.id}" aria-label="${expanded ? "Collapse" : "Expand"} ${db.name}">${icon("chevron")}</button><button class="database-button" data-action="database" data-db="${db.id}" data-focus="database-${db.id}" title="${db.name}"${selectedDb ? ' aria-current="true"' : ""}>${icon("db")}<span class="node-name">${db.name}</span><span class="node-count" aria-label="${db.collections.length} collections">${db.collections.length}</span></button></div><ul id="collections-${db.id}" class="collection-list"${expanded ? "" : " hidden"}>${children}</ul></li>`;
    }).join("");
    if (focusKey) {
      const target = byId("database-list").querySelector(`[data-focus="${focusKey}"]`)
        || byId("database-list").querySelector(`[data-focus="expand-${focused.dataset.db}"]`);
      target?.focus({ preventScroll: true });
    }
    byId("explorer-scroll").scrollTop = scrollTop;
  }

  function collectionRows(db) {
    return db.collections.map((item) => `<tr><td><button class="text-button" data-action="collection" data-db="${db.id}" data-collection="${item.id}">${item.name}</button></td><td>${size(item.storage)}</td><td>${count(item.documents)}</td><td>${count(item.indexes)}</td><td>${size(item.indexSize)}</td></tr>`).join("");
  }

  function renderWorkspace() {
    const workspace = byId("workspace-content");
    if (!state.catalog.length) {
      workspace.innerHTML = `<div class="workspace-empty">${icon("db")}<h3>No accessible databases</h3><p>This simulated identity has no visible databases. This does not confirm that the cluster is empty. Verify database permissions or disconnect and use another identity.</p><button class="secondary-button" data-action="refresh">Refresh databases</button></div>`;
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
      <dl class="summary-cards">${card("Storage used", size(stats.storage))}${card("Documents", count(stats.documents))}${card("Indexes", count(stats.indexes))}${card("Index size", size(stats.indexSize))}</dl>`;
    if (collection) {
      workspace.insertAdjacentHTML("beforeend", `<h4>Collection information</h4><dl class="detail-facts"><div><dt>Database</dt><dd>${db.name}</dd></div><div><dt>Collection</dt><dd>${collection.name}</dd></div><div><dt>Connection</dt><dd>${state.stale ? "Health unconfirmed (simulated)" : "Connected (simulated)"}</dd></div><div><dt>Prototype scope</dt><dd>Metadata and statistics only</dd></div></dl><p class="workspace-footnote">Document browsing, queries, indexes management, and writes are not specified by the supplied screenshot. They are not implemented or implied here.</p>`);
    } else if (state.loading.has(db.id)) {
      workspace.insertAdjacentHTML("beforeend", '<div class="workspace-loading" role="status"><span class="spinner" aria-hidden="true"></span>Loading collections...</div>');
    } else if (state.denied.has(db.id)) {
      workspace.insertAdjacentHTML("beforeend", `<div class="message warning" role="status">Collection listing is denied in this simulated scenario. Database statistics remain available; collection inventory is unknown, not empty.</div><p><button class="secondary-button" data-action="retry" data-db="${db.id}">Retry collections</button></p>`);
    } else {
      workspace.insertAdjacentHTML("beforeend", `<div class="list-heading"><h4>Collections</h4><span>${db.collections.length} in this database</span></div><div class="table-scroll"><table class="data-table"><caption class="sr-only">Collections in ${db.name}</caption><thead><tr><th scope="col">Collection</th><th scope="col">Storage used</th><th scope="col">Documents</th><th scope="col">Indexes</th><th scope="col">Index size</th></tr></thead><tbody>${collectionRows(db)}</tbody></table></div><p class="workspace-footnote">Database statistics are independently simulated. Actual permissions and command support require validation.</p>`);
    }
  }

  function render() {
    const busy = state.phase === "connecting" || state.phase === "refreshing";
    const labels = { locked: "Not connected", connecting: "Connecting...", connected: "Connected (simulated)", refreshing: "Refreshing...", expired: "Session expired", lost: "Connection lost", disconnected: "Disconnected" };
    byId("connection-label").textContent = state.stale && state.phase !== "refreshing" ? "Connection unverified" : labels[state.phase];
    byId("connection-badge").className = `connection-badge ${state.stale ? "lost" : state.session ? "connected" : state.phase}`;
    byId("refresh").disabled = !state.session || busy;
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
    byId("connected-layout").setAttribute("aria-busy", String(state.phase === "refreshing"));
    byId("updated-at").textContent = state.updated ? `Last successful update ${state.updated.toLocaleTimeString()} / demo session: 5 min idle, 15 min maximum` : "No database session";
    const obscured = byId("presentation").value === "obscured";
    byId("playground-stage").classList.toggle("is-obscured", obscured);
    byId("restricted-preview").hidden = state.session || !obscured;
    byId("preview-note").hidden = !obscured;
    if (state.session) {
      renderExplorer();
      renderWorkspace();
    }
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
        state.message = "Refresh failed (simulated network error). Previously loaded data is shown with its last-success timestamp. Try Refresh again. Connection health is not confirmed.";
      } else {
        clearSession();
        state.phase = "locked";
        state.error = "The simulated database could not be reached. Check the connection path and try again. No firewall settings were changed.";
      }
    } else {
      state.session = true;
      state.stale = false;
      if (!refreshing) {
        state.expiresAt = Date.now() + maximumDuration;
        state.idleAt = Date.now() + idleDuration;
        scheduleExpiry();
      }
      state.phase = "connected";
      state.outcome = outcome;
      state.catalog = sampleCatalog(outcome);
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
    cancelPending();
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
    const dbId = Number(button.dataset.db);
    const fromWorkspace = byId("workspace-content").contains(button);
    if (action === "refresh") {
      refresh();
      return;
    }
    if (action === "home") state.selection = null;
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
      state.selection = { db: dbId, collection: action === "collection" ? Number(button.dataset.collection) : null };
      state.expanded.add(dbId);
      if (action === "database") loadCollections(dbId);
    }
    render();
    if (fromWorkspace) byId("workspace-content").focus();
    if (state.selection) announce(`Selected ${action === "collection" ? "collection" : "database"}. Workspace updated.`);
  });

  byId("all-databases").addEventListener("click", () => {
    if (!checkSession()) return;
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

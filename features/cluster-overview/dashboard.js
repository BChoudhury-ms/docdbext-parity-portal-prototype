"use strict";

(() => {
  const byId = (id) => document.getElementById(id);
  const metricNames = ["storage", "documents", "databases", "collections", "indexes", "indexSize"];
  const sampleMetrics = {
    storage: ["\u2265 54.93 GB", "Database-reported \u00b7 lower bound"],
    documents: ["71.7M", "Across accessible collections"],
    databases: ["12", "Accessible to this connection"],
    collections: ["58", "Across accessible databases"],
    indexes: ["159", "Across accessible collections"],
    indexSize: ["2.86 GB", "Reported index storage"],
  };
  const idleDuration = 5 * 60 * 1000;
  const maximumDuration = 15 * 60 * 1000;
  const operationTimers = new Set();
  const state = {
    phase: "locked",
    session: false,
    metrics: null,
    updatedAt: null,
    expiresAt: 0,
    idleAt: 0,
    expiryTimer: null,
    operation: 0,
    dismissed: false,
    message: "",
    error: "",
  };

  function announce(message) {
    byId("live-announcement").textContent = message;
  }

  function focusConnection() {
    byId(byId("cluster-body").hidden ? "accordion-toggle" : "password").focus();
  }

  function clearInput() {
    byId("password").value = "";
    byId("password").removeAttribute("aria-invalid");
    byId("username").removeAttribute("aria-invalid");
  }

  function cancelOperation() {
    state.operation += 1;
    operationTimers.forEach((timer) => clearTimeout(timer));
    operationTimers.clear();
  }

  function schedule(callback, delay) {
    const operation = state.operation;
    const timer = setTimeout(() => {
      operationTimers.delete(timer);
      if (operation === state.operation) callback();
    }, delay);
    operationTimers.add(timer);
  }

  function clearSession() {
    clearTimeout(state.expiryTimer);
    state.expiryTimer = null;
    state.session = false;
    state.metrics = null;
    state.updatedAt = null;
    state.expiresAt = 0;
    state.idleAt = 0;
    clearInput();
  }

  function expireSession() {
    if (!state.session) return;
    const focusedSessionAction = document.activeElement === byId("refresh-button") || document.activeElement === byId("disconnect-button");
    cancelOperation();
    clearSession();
    state.phase = "expired";
    state.dismissed = false;
    state.error = "";
    state.message = "Your demo database session has expired. Connect again to load metrics.";
    render();
    announce(state.message);
    if (focusedSessionAction) focusConnection();
  }

  function scheduleExpiry() {
    clearTimeout(state.expiryTimer);
    state.expiryTimer = setTimeout(expireSession, Math.max(0, Math.min(state.idleAt, state.expiresAt) - Date.now()));
  }

  function touchSession() {
    if (!state.session) return;
    if (Date.now() >= Math.min(state.idleAt, state.expiresAt)) {
      expireSession();
      return;
    }
    state.idleAt = Date.now() + idleDuration;
    scheduleExpiry();
  }

  function startSession() {
    state.session = true;
    state.expiresAt = Date.now() + maximumDuration;
    state.idleAt = Date.now() + idleDuration;
    scheduleExpiry();
  }

  function badge(label, tone) {
    byId("session-label").textContent = label;
    byId("session-badge").className = `badge ${tone}`;
  }

  function renderMetrics() {
    const metrics = state.metrics || sampleMetrics;
    metricNames.forEach((name) => {
      const metric = metrics[name];
      byId(`${name}-value`).textContent = metric[0];
      byId(`${name}-description`).textContent = metric[1];
      byId(`${name}-value`).classList.toggle("unavailable", metric[0] === "Unavailable");
    });
  }

  function render() {
    const restricted = !state.session;
    const busy = state.phase === "connecting" || state.phase === "refreshing";
    const connectionCard = byId("connection-overlay");
    const surface = byId("metrics-surface");
    surface.classList.toggle("is-restricted", restricted);
    surface.inert = restricted;
    if (restricted) surface.setAttribute("aria-hidden", "true");
    else surface.removeAttribute("aria-hidden");
    surface.setAttribute("aria-busy", String(busy));
    connectionCard.hidden = !restricted || state.dismissed;
    byId("dismissed-panel").hidden = !restricted || !state.dismissed;
    byId("connection-form").hidden = state.phase === "connecting";
    byId("connecting-panel").hidden = state.phase !== "connecting";
    byId("refresh-button").disabled = restricted || busy;
    byId("disconnect-button").hidden = !state.session;
    byId("expire-button").disabled = !state.session;
    byId("refresh-button").querySelector("span").textContent = state.phase === "refreshing" ? "Refreshing..." : "Refresh";
    document.querySelector(".cluster-section").classList.toggle("is-refreshing", state.phase === "refreshing");

    const labels = {
      locked: ["Not connected", "neutral"],
      connecting: ["Connecting", "busy"],
      connected: ["Connected", "success"],
      refreshing: ["Refreshing", "busy"],
      "auth-failed": ["Authentication failed", "error"],
      "network-failed": ["Connection failed", "error"],
      expired: ["Session expired", "warning"],
      partial: ["Connected", "success"],
      empty: ["Connected", "success"],
      stale: ["Refresh failed", "warning"],
      disconnected: ["Disconnected", "neutral"],
    };
    badge(...labels[state.phase]);
    byId("connection-title").textContent = state.phase === "expired" ? "Reconnect to your cluster" : state.phase === "disconnected" ? "You're disconnected" : "Your cluster, at a glance";
    byId("connection-error").hidden = !state.error;
    byId("connection-error").textContent = state.error;
    byId("connection-description").textContent = state.phase === "expired"
      ? "Your demo session ended. Connect again to view current database metrics."
      : state.phase === "disconnected"
        ? "The demo session and its database metrics have been cleared. Connect again when you're ready."
        : "Connect to view database metrics. Azure portal sign-in does not automatically grant database access.";

    const message = byId("dashboard-message");
    message.hidden = !state.message;
    message.className = `message ${state.phase === "empty" ? "info" : "warning"}`;
    message.textContent = state.message;
    byId("updated-label").textContent = state.updatedAt
      ? `${state.phase === "stale" ? "Last successful update" : "Updated"} ${state.updatedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`
      : "Sample preview";
    byId("session-note").textContent = state.session ? "Demo session \u00b7 5 min idle / 15 min maximum" : "No database session";
    byId("info-connection").textContent = state.phase === "stale" ? "Last known: connected (simulated)" : "Connected (simulated)";
    renderMetrics();
  }

  function makeMetrics(outcome) {
    const metrics = Object.fromEntries(Object.entries(sampleMetrics).map(([name, value]) => [name, [...value]]));
    if (outcome === "partial") {
      metrics.indexes = ["Unavailable", "Statistics permission unavailable"];
      metrics.indexSize = ["Unavailable", "Statistics permission unavailable"];
    }
    if (outcome === "empty") {
      metricNames.forEach((name) => {
        metrics[name] = [name === "storage" || name === "indexSize" ? "0 B" : "0", "Confirmed in this simulated scope"];
      });
    }
    return metrics;
  }

  function finishOperation(outcome, refreshing) {
    if (refreshing && Date.now() >= Math.min(state.idleAt, state.expiresAt)) {
      expireSession();
      return;
    }
    if (outcome === "auth-failed") {
      clearSession();
      state.phase = "auth-failed";
      state.error = "The demo credentials were rejected. Check the username and try again. This is a simulated failure.";
      state.message = "";
    } else if (outcome === "network-failed" || outcome === "refresh-failed") {
      if (refreshing && state.metrics) {
        state.phase = "stale";
        state.message = "Could not refresh the simulated metrics. Previously loaded values are shown and may be out of date. Check connectivity and try Refresh again.";
      } else {
        clearSession();
        state.phase = "network-failed";
        state.error = "Could not reach the simulated database. Check network access and try again. No firewall settings have been changed.";
      }
    } else {
      if (!state.session) startSession();
      state.metrics = makeMetrics(outcome);
      state.updatedAt = new Date();
      state.phase = outcome === "partial" ? "partial" : outcome === "empty" ? "empty" : "connected";
      state.message = outcome === "partial"
        ? "Some statistics are unavailable to this connection. Available metrics are shown; missing index statistics are not zero."
        : outcome === "empty"
          ? "The simulated connection succeeded, but no databases are accessible in this scope. These zeros are confirmed sample results, not a cluster-wide inventory."
          : "";
    }
    render();
    announce(state.error || state.message || "Connected. Simulated dashboard metrics are up to date.");
    if (!refreshing && state.session) byId("refresh-button").focus();
    else if (!state.session) focusConnection();
  }

  byId("connection-form").addEventListener("submit", (event) => {
    event.preventDefault();
    if (state.phase === "connecting" || state.session) return;
    let invalidField = null;
    if (!byId("username").value.trim()) {
      state.error = "Enter a database username for this simulation.";
      invalidField = byId("username");
    } else if (!byId("password").value.length) {
      state.error = "Enter any dummy text as the demo password. Do not use a real password.";
      invalidField = byId("password");
    }
    if (invalidField) {
      byId("password").value = "";
      render();
      invalidField.setAttribute("aria-invalid", "true");
      invalidField.focus();
      return;
    }
    // Validate presence only; never retain the dummy password or construct a secret-bearing URI.
    clearInput();
    cancelOperation();
    state.phase = "connecting";
    state.error = "";
    state.message = "";
    const outcome = byId("scenario").value;
    byId("connecting-progress").textContent = "Simulating password-free connection settings...";
    render();
    byId("cancel-button").focus();
    announce("Connecting to the simulated database.");
    schedule(() => {
      byId("connecting-progress").textContent = "Simulating database authentication...";
    }, 500);
    schedule(() => {
      byId("connecting-progress").textContent = "Loading simulated cluster statistics...";
    }, 1000);
    schedule(() => finishOperation(outcome, false), 1550);
  });

  byId("refresh-button").addEventListener("click", () => {
    touchSession();
    if (!state.session || state.phase === "refreshing") return;
    cancelOperation();
    const outcome = byId("scenario").value;
    state.phase = "refreshing";
    state.error = "";
    state.message = "";
    render();
    announce("Refreshing simulated metrics. Previous values remain visible.");
    schedule(() => finishOperation(outcome, true), 1100);
  });

  function disconnect() {
    cancelOperation();
    clearSession();
    state.phase = "disconnected";
    state.dismissed = false;
    state.error = "";
    state.message = "";
    render();
    announce("Disconnected. The demo database session and its metrics have been cleared.");
    focusConnection();
  }

  byId("disconnect-button").addEventListener("click", disconnect);
  byId("expire-button").addEventListener("click", expireSession);
  byId("cancel-button").addEventListener("click", () => {
    cancelOperation();
    clearSession();
    state.phase = "locked";
    state.error = "";
    state.message = "";
    render();
    announce("Connection cancelled.");
    byId("password").focus();
  });

  byId("not-now-button").addEventListener("click", () => {
    clearInput();
    state.dismissed = true;
    state.error = "";
    render();
    byId("reopen-button").focus();
  });
  byId("reopen-button").addEventListener("click", () => {
    state.dismissed = false;
    render();
    byId("password").focus();
  });

  document.querySelectorAll(".section-toggle").forEach((toggle) => {
    toggle.addEventListener("click", () => {
      const expanded = toggle.getAttribute("aria-expanded") === "true";
      if (toggle.id === "accordion-toggle") {
        clearInput();
        if (expanded && state.phase === "connecting") {
          cancelOperation();
          state.phase = "locked";
          state.error = "";
          state.message = "";
          render();
        }
      }
      toggle.setAttribute("aria-expanded", String(!expanded));
      byId(toggle.getAttribute("aria-controls")).hidden = expanded;
    });
  });

  byId("reset-demo-button").addEventListener("click", () => {
    cancelOperation();
    clearSession();
    state.phase = "locked";
    state.dismissed = false;
    state.error = "";
    state.message = "";
    byId("username").value = "mongouser";
    byId("scenario").value = "success";
    byId("portal-notice").hidden = true;
    document.querySelectorAll(".section-toggle").forEach((toggle) => {
      toggle.setAttribute("aria-expanded", "true");
      byId(toggle.getAttribute("aria-controls")).hidden = false;
    });
    render();
    announce("Demo reset. No database session or submitted password is retained.");
  });

  document.querySelectorAll("[data-portal-action]").forEach((button) => {
    button.addEventListener("click", () => {
      const action = button.dataset.portalAction;
      const notice = byId("portal-notice");
      notice.hidden = false;
      notice.textContent = action === "Reset password"
        ? "Prototype only: production would open the existing Reset password experience. No password or Azure resource has been changed."
        : action === "Refresh"
          ? "Prototype only: this is the existing resource refresh action. Use Refresh inside Cluster Overview to refresh the simulated database metrics."
          : `Prototype only: ${action} is outside this dashboard exploration. No external service has been opened and no Azure resource has been changed.`;
      announce(notice.textContent);
    });
  });

  document.querySelector(".cluster-section").addEventListener("pointerdown", touchSession);
  document.querySelector(".cluster-section").addEventListener("keydown", touchSession);
  window.addEventListener("pagehide", () => {
    cancelOperation();
    clearSession();
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      state.phase = "locked";
      state.error = "";
      state.message = "";
      state.dismissed = false;
      render();
    }
  });
  render();
})();

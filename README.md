# Azure DocumentDB portal UX prototype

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

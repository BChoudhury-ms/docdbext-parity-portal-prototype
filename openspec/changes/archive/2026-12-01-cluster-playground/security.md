# Security boundary: proposed UX, not approved production architecture

## Authentication and credential handling

- Listing databases/collections and database-derived statistics requires database authentication and sufficient database permissions. Portal management-plane authorization is not database authorization.
- The reference portal specifies native-only authentication. Prompt for an editable database username and password at connection/reconnection; never assume a creation/reset password can be retrieved.
- The mockup accepts dummy text only. It checks for nonempty input, clears it synchronously on submission, never copies it into application state and selects outcomes using a separate demo control.
- No connection strings, requests, storage APIs, cookies, telemetry, diagnostics or application logs are produced by this mockup. No external scripts or assets are requested.
- The blurred background is an isolated synthetic preview of the database sidebar and ready-to-explore workspace, not authenticated inventory. It is inert, hidden from assistive technology and explicitly labelled sample data outside the blur. Blur is never an authorization boundary.
- Dismissal, cancellation, disconnect, invalidation and page departure clear connection inputs. Invalidated sessions also clear rendered database data and pending operation callbacks.
- Input autocomplete hints are not enforceable password-manager policy. JavaScript cannot guarantee memory zeroization or control browser extensions, browser process snapshots or user-installed instrumentation. Never enter real secrets.
- The static no-store metadata is not a production cache-control mechanism. Production must enforce HTTPS response headers and prevent caching of authentication/data responses; the mockup has no authentication transport.

## Connection state

Only synthetic session state exists in JavaScript runtime memory. Demo idle expiry is five minutes and absolute expiry fifteen minutes; these values are not product policy. Check expiry on return from a hidden tab as well as with timers. Failed authentication, lost connection, explicit disconnect and expired sessions clear data. New authentication requires new input; no saved-password auto-reconnect.

A transient refresh failure keeps previous data marked with a timestamp and an unconfirmed-health warning. It must not be reported as a successful refresh. The next valid request can retry while the bounded demo session remains active.

Navigating to Overview ends the standalone demo session. Back-forward cache restoration must require reconnection. Closing a tab is not reliable proof that a future backend session has been closed.

## Production decisions requiring validation

- A browser cannot directly create a native MongoDB TCP connection. Validate an authorized broker or execution service and its networking, including private endpoints.
- Use HTTPS for browser-to-broker requests and TLS with certificate validation for broker-to-database connections.
- Never persist passwords in localStorage, sessionStorage, IndexedDB, cookies, caches, telemetry, logs, traces, URLs, analytics, backend stores, queues or crash diagnostics.
- If strictly necessary, a driver may retain credential material only in explicitly approved volatile memory for a bounded session. Native SCRAM does not produce a reusable browser token that removes all driver secret-retention needs.
- Prefer separate driver credential options instead of constructing a full secret-bearing connection string.
- Bind any ephemeral broker session to the authenticated portal user, tenant and resource. Authorize every operation and enforce server-side idle and absolute expiry, explicit revocation and cleanup.
- Review XSS/CSRF protections, session-handle handling, rate limits, authentication errors, reauthentication, resource/tenant changes and cancellation races.
- Errors must use curated descriptions and must never echo raw credential-bearing driver messages.
- Do not enable credential caching or silently assume Microsoft Entra data-plane authentication; it may be considered only where enabled and independently authorized.
- Enforce permission-aware complete listings. Do not call inaccessible or failed-to-load inventory empty.

## Deliberately excluded

Open Shell, New Database and Copy Connection String are inventoried but not implemented. Their execution, write-permission, clipboard and credential-lifecycle designs require separate feature exploration.

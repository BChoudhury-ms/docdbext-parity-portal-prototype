## Context

The extension screenshot shows a dark dashboard with database rows and summary statistics. The portal screenshot shows a white resource blade with left resource navigation, command bar and Essentials. Collection expansion is requested by the user but not evidenced in the extension screenshot. Do not invent query or shell semantics.

The repository already uses standalone HTML/CSS/JavaScript with Fluent-inspired native controls. OpenSpec CLI 2.0.0 is installed; there was no existing OpenSpec root. Use the standard `spec-driven` change structure, not the initially suggested `openspec/features/` layout. No agent integrations or global configuration are changed.

## Goals / Non-Goals

**Goals**

- One reviewable Cluster Playground mockup, not all screenshot capabilities.
- Portal resource chrome and accessible native disclosure navigation.
- Fixed 280px explorer at desktop widths, independent vertical scroll, selection and separate workspace.
- Visible simulation labels and dummy-only authentication.
- Loading, filtering, empty, connected, disconnected, expired, denied and failed-request states.

**Non-Goals**

- Actual database access, shell, document/query editor, creation, mutation or secret-bearing clipboard.
- Claiming native HTML is Fluent React v9.
- Final product decisions or an approved security architecture.

## Decisions

The blurred sample Playground background is confirmed for this prototype. Other choices remain provisional; see [decisions.md](decisions.md).

1. **Default to a blade-scoped connection overlay over the blurred Playground.** The user requested the database sidebar and ready-to-explore workspace as the background, replacing the first pass's empty skeleton and inline default. Keep the inline panel as a comparison, not the default. A true modal would interrupt unrelated portal work.
2. **Render only an isolated synthetic sample preview behind blur.** Reuse the ready-to-explore workspace renderer so the preview matches the connected layout. The preview is inert and hidden from assistive technology; its unblurred explanation explicitly labels it sample data. Never load actual database names or statistics and rely on blur to protect them. The scoped overlay is not marked `aria-modal`; it does not block the rest of the portal.
3. **Keep the authenticated explorer unavailable before authentication.** The preview does not populate authenticated session state. On disconnect or expiration, clear the session's database data and show only the same synthetic preview. Resource Essentials remain independently available.
4. **Use native nested lists and disclosure buttons.** Keyboard Tab/Enter/Space works without falsely advertising an ARIA tree's arrow-key behavior. Maintain focus when dynamic navigation changes; announce outcomes.
5. **Use selection for metadata/statistics only.** A database shows collection inventory; a collection shows statistics and identity. No assumed document fields or query language.
6. **List all accessible synthetic databases.** The screenshot's first-20 truncation is a limitation to improve, not reproduce. Production needs permission-aware pagination, progressive loading and an explicit incomplete-results state.
7. **Conservative connection policy for comparison.** Disconnect on leaving this standalone blade; refresh does not extend the absolute session lifetime. Five-minute idle and fifteen-minute absolute expiry are demo timings only. Do not silently reconnect after invalidation.
8. **Separate refresh failure from lost connection.** A refresh failure preserves previous data with its last-success timestamp and an explicit unconfirmed-health warning. Expiry, authentication invalidation, explicit loss and disconnect clear data.

## Risks / Trade-offs

- CSS reuses the existing Overview stylesheet via an import; actual Fluent component integration remains future implementation work.
- JavaScript cannot guarantee physical memory erasure, control password managers, or reliably notify a server at page teardown.
- Browser clients cannot directly speak MongoDB wire protocol. A secure broker/driver and private-network access require separate validation.
- Totals are generated from synthetic complete-scope records, not copied from the screenshot's potentially truncated scope.
- Storage, index and topology APIs/permissions must be verified before a production information model is finalized.
- Narrow layouts stack the explorer above the workspace rather than squeezing three columns; the resource breadcrumb still provides a way back to Overview.

## Open Questions

- Refine the chosen blurred Playground presentation as needed; the rest of Cluster Playground is not yet approved complete.
- Should an approved production broker preserve a session across resource blades? Current demo deliberately does not.
- Which statistics are available to non-admin identities, and what are their exact completeness/size semantics?
- What backend, credential-retention duration and private-network path can satisfy the security constraints?

## Review

Prototype: [Cluster Playground](../../../../features/cluster-playground/mockup.html).
Review the initial connection state, then use dummy credentials and Prototype controls. The blurred sample Playground presentation is confirmed for this archived prototype; production architecture and session policy remain open.

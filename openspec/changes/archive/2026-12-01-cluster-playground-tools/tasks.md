## 1. Scope and specification

- [x] 1.1 Analyze the two supplied screenshots and distinguish Documents from Query Insights.
- [x] 1.2 Record context, authentication reuse, simulation limits and lifecycle/security requirements without modifying the archive.

## 2. Prototype implementation

- [x] 2.1 Add cluster/database/collection terminal entry points and safe command simulation.
- [x] 2.2 Add collection Documents filtering, pagination, Table/JSON views and inspection.
- [x] 2.3 Integrate loading, cancellation, failure states and session/context cleanup.
- [x] 2.4 Update the feature inventory and usage documentation.
- [x] 2.5 Add the requested context-aware Terminal toggle and free-form multiline editor; verify navigation, submission, cancellation and session cleanup.

## 3. Validation

- [x] 3.1 Verify namespace selection, supported/unsupported commands and query result boundaries.
- [x] 3.2 Verify cancellation races, authentication/expiry cleanup, keyboard interaction and responsive layout.
- [x] 3.3 Validate JavaScript and OpenSpec; leave this change active for user review.

### Validation evidence

- Browser checks covered all terminal entry scopes, context changes, supported commands, rejected writes/JavaScript, a 20-entry transcript cap and the five-result terminal find bound.
- Documents checks covered all 75 records without skipped/duplicate page boundaries, page sizes, Table/JSON, inspection/focus, equality/comparison filters, empty results and invalid filters.
- Verified permission/network failure and successful-read recovery, authentication invalidation, cancellation, disconnect, simulated expiry and loss. Confirmed pending operations before testing namespace replacement, expiry, disconnect and successful/failed global refresh.
- Fixed the inventory-refresh race that could leave old documents displayed beneath an interrupted filter. Tools now clear before the refresh request; inventory warnings remain distinct from later successful connection-health checks.
- Actual CSS widths 320, 390, 768, 1024 and 1440 retained usable tool controls without page/workspace horizontal overflow. Keyboard entry, focus restoration and editor preservation during explorer loading passed; no browser application errors were reported.
- Passed `node --check .\features\cluster-playground\playground.js`, `openspec validate --all --strict --no-interactive` with telemetry disabled, and `git --no-pager diff --check`.
- Archived baseline and canonical baseline requirements remain unchanged. The user explicitly requested archival of this completed prototype on 2026-12-01; no production connectivity or security approval is implied.
- Toggle follow-up: verified keyboard activation/pressed state, cluster/database/collection context, return to Documents, and return to the new overview after `use` changes databases. Enter inserts a newline; Ctrl+Enter, Cmd+Enter and Run submit, including a user-written multiline Find. Unsupported text is accepted by the editor but never evaluated or echoed.
- Verified toggle navigation cancels a confirmed pending query; refresh and expiry clear the editor/output and reset/disable the toggle appropriately. The toggle and editor fit actual CSS widths 320, 390, 768, 1024 and 1440 without page/workspace overflow; browser application errors remained empty.

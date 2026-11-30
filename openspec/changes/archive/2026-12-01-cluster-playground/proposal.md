## Why

The extension dashboard exposes database inventory and statistics that are absent from the supplied portal Overview. Explore a portal-native Cluster Playground, preserving the existing Overview prototype and avoiding persistent database credentials.

The user requested a first mockup before finalizing design. This change is an exploratory prototype, not product or security approval.

## What Changes

- Add a separate Cluster Playground resource-navigation destination.
- Simulate explicit native database authentication, database/collection exploration, statistics and connection lifecycle.
- Default to a section-scoped connection overlay over an inert, blurred sample Database Explorer and ready-to-explore workspace, following user feedback. Keep inline authentication as an alternative.
- Record screenshot-evidenced feature inventory and provisional security/UX decisions.
- Reuse existing standalone prototype styling without introducing a framework or claiming actual Fluent UI v9 components.

## Capabilities

### New Capabilities

- `cluster-playground`: Password-safe simulated connection and read-only database/collection discovery.

### Modified Capabilities

None. The existing Cluster Overview receives only a navigation link.

## Impact

- New prototype under `features/cluster-playground/`.
- New OpenSpec 2 change under `openspec/changes/cluster-playground/`, with delta requirements under `specs/cluster-playground/`.
- Existing Overview authentication and dashboard behavior remain unchanged.
- No dependencies, network requests, real credentials, backend services or Azure resources are introduced.
- Actual Fluent React integration, session broker, networking, data-plane commands and production expiry policy remain out of scope.

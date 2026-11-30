# Cluster Playground decision log

## User requirements preserved

- New Cluster Playground resource-menu blade.
- Databases contain collections; neither is a cluster.
- Fixed-width, vertically scrollable desktop explorer with a separate workspace.
- Explicit authentication, visible connection state and secure reconnection.
- Never persist database passwords; no assumed password retrieval from the portal.
- Work on Cluster Playground only until explicitly approved complete.
- Create the first mockup, then discuss and refine it.

## Provisional choices implemented for review

| Topic | First-pass choice | Alternative / review point |
| --- | --- | --- |
| Authentication | Blurred sample Playground with a scoped connection overlay, confirmed by user feedback | Inline panel remains an alternative in Prototype controls |
| Pre-auth explorer | No real names or statistics | Structural placeholders only in overlay comparison |
| Database selection | Statistics and collections table | Confirm required information before adding operations |
| Collection selection | Metadata and statistics | Querying/documents not inferred from screenshot |
| Blade navigation | End session when leaving | Broker-owned cross-blade session requires explicit product/security approval |
| Expiration | Clear data and request fresh input | Production timeouts still undefined |
| UI technology | Native controls with Fluent v9-inspired styling | Actual Fluent React v9 requires a different dependency/build setup |
| OpenSpec | OpenSpec 2.0.0 standard change/delta-spec structure | Archive into canonical specs only after approval |

## Confirmed prototype decisions

- The unauthenticated Playground shows a blurred Database Explorer sidebar and the "Your cluster, ready to explore" workspace behind the connection prompt.
- This replaces the first pass's default inline panel and structural skeleton. The background contains only synthetic sample data and remains inert and hidden from assistive technology.
- User feedback: "playground screen also should show as blur having background as database sidebar and ready to explore screen".

This confirms the prototype presentation only, not the entire feature, production authentication architecture or session policy. Other decisions remain provisional; do not overwrite confirmed choices without discussion.

## Archive authorization

The user explicitly requested `/openspec-archive cluster-playground` on 2026-12-01. Archive this prototype baseline and its specifications; retain the documented production architecture, session policy and engineering questions as unresolved. Archiving does not authorize implementation of another feature or real database connectivity.

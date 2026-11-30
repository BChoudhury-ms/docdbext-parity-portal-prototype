## 1. First-pass exploration

- [x] 1.1 Inventory only screenshot-evidenced extension capabilities and mark unverified interactions.
- [x] 1.2 Document provisional connection UX and security boundaries.
- [x] 1.3 Add the separate native-HTML mockup and the Overview navigation link.
- [x] 1.4 Validate keyboard navigation, state transitions, cancellation, expiry, responsive layout and OpenSpec syntax.

Validation completed: JavaScript syntax check; strict OpenSpec validation; browser interaction checks for login failures, filtering, collection selection/denial/retry, cancellation, refresh failures, invalidation, navigation and reconnect. Browser-clock tests verified idle expiration at exactly 5 minutes and absolute expiration at exactly 15 minutes despite intervening activity. Layout checks covered 320, 390, 768, 1024 and 1440 CSS pixels without page overflow, internal stage clipping or wrapped metric values. Keyboard disclosure and retry focus were checked; this is not a full accessibility conformance audit.

## 2. User review

- [x] 2.1 Review the first mockup with the user and choose the authentication presentation: blurred sample Database Explorer and ready-to-explore workspace behind the scoped connection prompt.

Blur refinement verified in the browser: default/reset presentation, isolated sample background, clear credential panel, inaccessible/inert preview controls, successful connection, collection selection, disconnect, authentication error and expiration. Preview and overlay fit at 320, 390, 768, 1024 and 1440 CSS pixels without page or stage overflow.

- [x] 2.2 Resolve the supplied Cluster Playground feedback: blurred database sidebar and ready-to-explore background.
- [x] 2.3 Record the confirmed prototype presentation; preserve unresolved production decisions as open questions.
- [x] 2.4 Obtain explicit archive approval: the user requested `/openspec-archive cluster-playground`. No next feature is started.

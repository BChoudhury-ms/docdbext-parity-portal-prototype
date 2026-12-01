## 1. Specification and approval

- [x] 1.1 Analyze the Query Playground screenshot and `vscode-documentdb` Monaco usage.
- [x] 1.2 User reviews and approves this proposal, design and spec before any mockup work.

## 2. Prototype implementation

- [x] 2.1 Add Monaco under `features/cluster-playground/vendor/` and verify it loads offline.
- [x] 2.2 Add the cluster-level Query Playground command and separate workspace section.
- [x] 2.3 Add editor language setup, sample completions/hover, Escape and screen-reader behaviour.
- [x] 2.4 Add Run, Run All, per-statement lenses and the results/Console panes reusing the Documents renderer.
- [x] 2.5 Add the restricted worker, CSP, simulated `db`, timeout, cancel and generation guard.
- [x] 2.6 Add `.js` export/import and script-text persistence across expiry.
- [x] 2.7 Integrate session cleanup, existing demo scenarios and the feature inventory/usage docs.

## 3. Validation

- [x] 3.1 Verify Run/Run All/lenses, Collection View and Shell navigation, loops, writes and unsupported API errors.
- [x] 3.2 Verify timeout, cancel, expiry during a run, reconnect, blocked network calls and keyboard/responsive behaviour.
- [x] 3.3 Validate JavaScript and OpenSpec; leave this change active for review.

### Validation evidence

- Verified in Chrome over http and `file://`: Monaco loads from `vendor/` (main-thread editor worker fallback on `file://`), code lenses render per block, Ctrl+Enter runs the current block, Escape moves focus out of the editor.
- Scripts verified: find, countDocuments, aggregate ($group/$sort), insertOne/updateMany (reflected in later counts), variables/loops with `console.log`, `fetch` blocked, unsupported method error, `while(true){}` stopped by the 5 s timeout with reset of simulated changes.
- Verified Collection View and Shell lenses open Documents and Terminal for the namespace, Cancel run, read-denied/network/auth demo scenarios, session expiry keeping the script and clearing results, `.js` export (script text only), `.js` import (no auto-run, non-`.js` rejected), Reset demo, and a 600 px layout.
- Limitations: `await` is unsupported by the simulated engine; the Monaco editor worker runs on the main thread when opened from `file://`.

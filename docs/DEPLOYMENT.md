# App deployment and rollback

The calling app and WebSocket signaling service run together as one Node process. The product site has its own deployment. Confirm the production app's service and source binding in the hosting dashboard before choosing an artifact. `render.yaml` is a reference configuration.

## Prepare

1. Record the current static asset fingerprint, deployment ID, source revision, image digest if applicable, and a reachable rollback artifact. Confirm the host's app configuration and ownership.
2. From the selected clean revision with Node 24, run `npm ci && npm run build && npm test && npm audit --audit-level=high`. Build a container with `docker build --build-arg IMICALL_REVISION="$(git rev-parse HEAD)" -t imicall:review .` if the app uses containers. Record the digest of the artifact that passes staging.
3. In an HTTPS staging service using the same runtime and edge policy, set `PUBLIC_URL` to the exact staging origin and allow only intended origins. Forward WebSocket upgrades on `/ws`. Configure a staging-only TURN shared secret, stable VAPID keys, and a monitored notification address. Set operator-level TURN allocation and bandwidth quotas, inbound connection and upgrade limits, and verify approved log retention and redaction.
4. Run the test matrix from the same artifact. Put the phones on separate networks and repeat with UDP blocked to exercise the configured TURN TCP/TLS path. Verify a selected relay candidate at each end, two-way speech, hang-up and a second call. Verify optional push from a backgrounded app separately. Record OS, browser, network category and time with synthetic invitations. Keep full invites and packet or browser logs with credentials out of release records.
5. Verify that users can download the exact Corresponding Source for the staged artifact, including build and installation instructions. Record the source URL with the deployed revision and review the notice and asset checks in [LICENSE-SCOPE.md](../LICENSE-SCOPE.md).
6. Confirm rollback can run with the existing deployment environment and browser local data. Rehearse the prior image plus the candidate on staging, including an already-open tab and a fresh profile.

## Deploy after approval

1. Use the hosting dashboard to deploy the staged artifact or exact reviewed revision to the existing app service. Set `IMICALL_REVISION` to the matching 40-character commit if the host does not supply `RENDER_GIT_COMMIT`. Keep secrets in the host's secret store. Use one replica while room state is process-local.
2. Check `curl -fsS https://app.imicall.com/health` for the expected revision. Check the home page, canonical and social tags, `/sw.js`, and the sitemap. Check that `imicall.com` still opens the app link correctly.
3. Repeat staging's relay and push smoke tests with disposable contacts during the approved verification window. Monitor aggregate error counts and relay allocations. A successful health check only establishes that HTTP is reachable.
4. Have a returning browser accept the update, reload, and confirm an existing local contact and a fresh cached shell. Avoid changing versions during an active call.

## Roll back

Roll back if health or signaling fails, two independent networks cannot complete a protected smoke call, or backup/offline smoke regresses.

1. Restore the recorded prior deployment or image. Restore changed edge routing or environment settings from the recorded configuration. Retain rotated secrets if a previous value was exposed.
2. Confirm prior health and asset fingerprint. Retest fresh and returning profiles, allow the worker update when prompted, and confirm two-way relay audio.
3. A process restart clears in-memory rooms and push subscriptions. Allow clients to reconnect and renew push. Existing calls may end. If a returning browser has a stale shell, use its update prompt; preserve browser data and backups during recovery.

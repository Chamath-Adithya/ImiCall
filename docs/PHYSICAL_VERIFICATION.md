# Physical release verification

Record app commit, phone models, OS and browser versions, access networks, TURN version and test date. Use disposable contacts. Keep credentials, invitation links, private file contents and raw ICE addresses out of shared reports.

## Prepare an isolated TURN test

Start from [the coturn upstream example](https://github.com/coturn/coturn/blob/master/examples/etc/turnserver.conf) and this [lab profile](turn/turnserver.conf.example). Use an approved test hostname, a publicly trusted certificate for that TURN hostname, and a dedicated test server. Where the server sits behind NAT, specify the mapped public/private addresses. Configure the host firewall for 3478 UDP/TCP, 5349 TCP and the configured UDP relay range. Restrict access to the test clients where practical, and block egress to private and metadata networks at the firewall. Confirm effective quotas and teardown after the test.

Create a high-entropy shared secret privately, for example with `openssl rand -hex 32`. Set the same value in coturn's private config and ImiCall's server-side `TURN_SECRET`. Use `TURN_URLS=turn:TURN_HOSTNAME:3478?transport=udp,turns:TURN_HOSTNAME:5349?transport=tcp` with the approved hostname. Configure `PUBLIC_URL` and exact `ALLOWED_ORIGINS` for the HTTPS app test origin. The app should report relay configured. Confirm a successful allocation and relay candidate selection for each advertised transport. A healthy page alone does not establish a functional relay.

This profile has not been started against a remote host. Deployment, certificate setup and remote network access require approval.

## Phone matrix

Repeat with iOS Safari and Android Chrome, then installed PWA where supported. Test both caller directions and at least one Wi-Fi to cellular combination.

- [ ] Open a test invitation and establish a private line. Try a wrong passcode and confirm the test contacts are unchanged.
- [ ] Deny microphone permission, confirm the error is actionable, grant permission, and retry.
- [ ] Make a protected call. With both devices on different networks, confirm two-way audio, call setup time, hang-up and reconnect. Inspect the selected ICE candidate pair using browser diagnostics or trusted WebRTC telemetry. Record candidate types and transport only and verify both candidates are relay.
- [ ] Repeat with UDP unavailable on the approved bench network and only TURN over TLS configured. Confirm the selected relay path. Restore the network.
- [ ] Remove the relay from the lab app configuration. Confirm protected calls stop before microphone capture or peer creation and Direct requires explicit choice. Record Direct as a separate run.
- [ ] Switch networks and background and return to each browser. Record call and audio behavior. Repeat ringing with push enabled and disabled.
- [ ] Export encrypted connections to the native Downloads or Files UI. Check a wrong restore password leaves contacts unchanged. Restore the file using the correct password in a separate test profile, and verify the restored connection works.
- [ ] Load the shell once and reopen offline. Clear app data and verify saved contacts, presets and cache are removed. Record whether the expected update UI appears after a new build.

## License decision

| Option | Implication for ImiCall |
| --- | --- |
| [MIT](https://opensource.org/license/mit) | Permissive adoption and redistribution with notices. The text includes no explicit patent grant. |
| [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0) | Permissive use with an explicit contributor patent grant and redistribution and attribution terms. |
| [AGPL-3.0-only](https://opensource.org/license/agpl-v3) | Copyleft. Section 13 requires a corresponding-source offer for users interacting over a network with a modified version. That commitment affects hosted forks as well as distribution decisions. |

Choose based on the desired policy for hosted forks and patent grants. Before adopting any license, confirm rights in the app, assets and contributor code, verify dependency compatibility and decide the scope of any brand or trademark policy. Keep the existing dependency notices. There is no license selection in this branch.

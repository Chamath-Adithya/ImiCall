# Contributing to ImiCall

Help make the first conversation easier, especially on modest devices and weak networks. Contribute first-party code and documentation under [AGPL-3.0-only](LICENSE). See the [license scope](LICENSE-SCOPE.md) for exclusions.

## Local setup

Use Node 24 (minimum 22.12). Run `npm ci`, then `npm start`. The app and signaling server are available at `http://localhost:8080`.

Run `npm run build` before `npm test`; HTTP integration tests inspect the generated production assets. Browser scripts in `scripts/` use Chrome and fake microphones for reproducible local checks. They do not replace physical iPhone, Pixel or real-network testing. The standard call scripts explicitly select Direct mode. Use `scripts/verifyRelay.mjs` with a configured TURN server to check the selected relay pair and packet delivery. Report these results separately.

## Useful contributions

- Reproduce a permission or audio issue on a named browser/device version.
- Improve keyboard, screen-reader, touch or narrow-screen usability.
- Review signaling validation, bounds, encrypted backups and relay behavior.
- Measure packet loss, latency and load performance without overclaiming results.
- Improve an explanation or add a focused regression test for a real bug.

Keep changes scoped. Explain the problem, resulting behavior and validation in the pull request. Avoid large dependencies for small features. Preserve default-off voice effects, explicit permissions and relay-only fail-closed behavior.

## Protect private data

Never include complete invitation links, contact exports, recordings, credentials, push addresses or personal data in public issues. Use fresh synthetic examples. Security vulnerabilities belong in a private report; see SECURITY.md.

Read the README privacy model before changing claims. Encryption is not total anonymity, local deletion is not revocation, and a desktop browser simulation is not a real 2G or mobile-device certification.

## Cross-browser checks

Use a local server and synthetic contacts. Install the optional Playwright tooling with `npm install --no-save --package-lock=false playwright@1.65.2`, then `npx playwright install firefox webkit`. On Linux use `npx playwright install-deps firefox webkit` if the browser libraries are missing. The scripts use Google Chrome at `/usr/bin/google-chrome`.

- `IMICALL_TEST_URL=http://localhost:8080 node scripts/verifyBrowserMatrix.mjs` exercises settings keyboard behavior, download, offline reload, clear and restore. The browser permission state is simulated. The Pixel and iPhone profiles test layout and the browser workflow in emulation.
- `IMICALL_TEST_URL=http://localhost:8080 node scripts/verifyCallMatrix.mjs` attempts Direct calls from Chrome to Firefox and WebKit. The Linux runners need usable media capture. Chrome and Firefox use configured fake microphone input.

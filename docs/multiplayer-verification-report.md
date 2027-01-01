# Multiplayer Verification Report

Date: 2026-12-31

## Current zero-paid policy and Authority Pages candidate (2027-01-01; not deployed)

- The user requires no paid plans or services that can automatically bill. The currently deployed Pages version uses free STUN-assisted WebRTC direct connections; the unshipped candidate switches public multiplayer to the Workers Free SQLite Durable Object Authority over WSS. The browser does not request `/turn-credentials`; the Worker compatibility endpoint always returns HTTP 503 and never calls a TURN provider, even if legacy secrets are present. No paid TURN is configured. Current P2P may fail on restricted NAT or UDP-blocked networks.
- The Pages candidate sets `VITE_AUTH_SERVER_URL` to the Worker `/authority` endpoint and `VITE_AUTH_TRANSPORT=websocket`; the post-deployment rebuild uses matching values and a new two-browser live smoke requires both clients to exchange Worker packets. Static review only; no tests, build, E2E, or deployment were run. Free quota failures must stop/report without paid fallback. Older TURN provisioning notes below are historical and superseded.

## Historical TURN implementation notes (2026-12-28; superseded by zero-paid policy)

- At that historical point V2 obtained TURN ICE servers from the signaling Worker before opening the signaling socket, with six-hour credentials. That design is superseded: current code does not request credentials and the Worker compatibility endpoint always returns HTTP 503.
- The historical relay-policy design rejected create/join when credentials were unavailable. Current public V2 rejects relay-only configuration before signaling and supports free STUN/direct P2P only.
- Public match result storage now keeps a seven-day durable receipt for `roomCode:roundId`: identical retries are idempotent, conflicting payloads are rejected, and the existing recent-history entry is not replaced. The Worker E2E includes a conflicting same-round case but has not been run.
- 2026-12-28 read-only Cloudflare inspection found no Worker secrets and a public HTTP 503. That was the historical unconfigured-service state; the current Worker deliberately keeps the endpoint disabled regardless of legacy secrets.
- No TURN key or Worker secret should be created under the current zero-paid policy. Historical provider pricing and credential research are retained only as background, not as implementation or release instructions. Restricted NAT relay-only verification is excluded from release gates.

## Current local worktree: nuclear-era authority room rule

- The eight-seat 4v4 authority browser E2E was rerun with the nuclear-era rule enabled. Both `AUTHORITY_TRANSPORT=websocket` and the default WebRTC authority transport passed; all eight seats received the enabled rule, and the match still started, handled disconnect/reconnect, and kept private resources isolated.
- `npm run test:authority` passed and now asserts that all eight authoritative start checkpoints carry `nuclearEraEnabled: true`.
- This verifies room-rule delivery and match-start checkpoint contents. It does not run a nuclear warning, interception, detonation, or long match through the authority server; those remain open.

## Current deployed build and open network tests

- Local worktree based on `HEAD` `6dc03a3` (with uncommitted edits) passed a 3-minute P2P soak on room `5XCNJU`: 12/12 fifteen-second snapshot intervals, zero recovered disconnects, DataChannel open throughout. No delay or packet loss was injected; this is a local dual-browser check, not cross-network evidence. The Pages-ordered local V2 network E2E and V2 desktop/mobile/tablet E2E also passed.
- Current public app code SHA is `1c033a5c118a607d9f798b71f884d2e17fd669f5`; Pages run `50260348019` passed tests, P2P sync, room lifecycle and public-invite E2E, balance matrix, both Worker suites, build, and deployment. The public homepage and emitted JavaScript return HTTP 200. The deployed building atlas returns HTTP 200, is 1254×1254 with an alpha channel, and has transparent corners and gutters.
- Latest 120-minute cross-network lossy soak: run `50209167017`, test candidate `42aa3b3b6813002d3aeac6bd86e8b49e84f028b5`, completed PASS after 120 minutes and 479/479 guest intervals. GitHub-hosted guest egress used 80±20 ms delay and 2% packet loss; zero ICE recovery disconnects, snapshot maximum age 187 ms, and the guest's direct DataChannel gameplay action reached the host simulation. Both ends nominated `srflx/srflx`; measured RTT was 262 ms at the host and 269 ms at the guest. The room's 120-minute expiry was reported after the soak window while ICE/DataChannel remained open for the final samples; teardown followed the passing result. `src/v2/network.ts` and the P2P E2E sources are unchanged from the test candidate through the current `8081b62` release, so this covers the current network implementation, not the later audio/art changes.
- Repeated the stronger guest-egress profile in two independent GitHub-hosted guest sessions on the current published app. Both used 140±40 ms delay and 5% packet loss for 10 minutes, passed all 40/40 fifteen-second intervals with zero recovered ICE disconnects, and delivered a gameplay action to the host simulation over nominated `srflx/srflx` pairs. Run `50228816338`: maximum snapshot age 133 ms; guest/host RTT 299/293 ms. Run `50234361712`: maximum snapshot age 162 ms; guest/host RTT 313/320 ms. These repeated samples improve confidence for this STUN route only; they do not prove resilience to arbitrary loss bursts, UDP-restricted NAT, or every access network.
- High-loss stress profile: run `50238756145` on public app SHA `acb39db`, test harness SHA `94ea994`, PASS for five minutes. The GitHub-hosted guest egress was actually impaired at 180±60 ms and 8% loss. All 20/20 fifteen-second intervals passed, with zero recovered ICE disconnects, maximum snapshot age 147 ms, and a guest action applied by the host. The nominated route was `srflx/srflx`; guest RTT 408 ms and host observation 397 ms. This is one five-minute sample on one STUN route, not evidence for all NATs, loss bursts, or longer sessions.
- Independent longer high-loss sample: run `50243554738` on the same public app build, harness SHA `b88f1df`, PASS for 15 minutes with the same measured 180±60 ms / 8% guest-egress impairment. All 60/60 fifteen-second intervals passed, with zero recovered ICE disconnects, maximum snapshot age 149 ms, and the guest action applied on the host. The route remained `srflx/srflx`; guest RTT was 336 ms and host observation 293 ms. During the final samples signaling was unavailable but the direct DataChannel stayed open and snapshots remained live. This adds one longer sample on one STUN route; it does not establish performance through restricted NAT, loss bursts, or all ISPs.
- 60-minute high-loss stress: GitHub Actions run `50247956771` PASS on app/test checkout `96d0211`, with an actually impaired remote guest egress at 180±60 ms and 8% packet loss. All 240/240 fifteen-second guest intervals passed, zero recovered ICE disconnects, maximum snapshot age 334 ms, direct DataChannel stayed open, and a gameplay action reached the host. ICE nominated `srflx/srflx`; guest RTT was 338 ms. A paired local host soak also passed 60 minutes (room `YK3GEZ`), with the action applied to host simulation and ICE `srflx/srflx` at 360 ms RTT. The run validates one STUN route under this profile; it does not establish restricted-NAT/TURN support, arbitrary burst loss, or all ISP paths.
- Latest UDP-egress-blocked boundary: PASS on app SHA `33f38a4f479a909c66cbd8b8c50a602863d06215`, run `50147002633`, room `WV9SL8`. The guest retained TCP signaling but could not open the P2P DataChannel and displayed the explicit no-TURN limitation. This verifies the supported failure boundary, not connectivity through UDP-restricted NAT.
- Lossy cross-network runs `50106398239` (`f0bc349`) and `50111830250` (`107e49f`) completed 120 minutes with 478/478 intervals, zero recovered ICE disconnects, and a guest action applied on the host. Run `50111830250` nominated `srflx/srflx`, RTT 224 ms, and snapshots remained fresh after signaling became unavailable (maximum age 3,126 ms). Run `50136922663` (`56ae95e`) completed 120 minutes: 479/479 intervals, zero recovered ICE disconnects, guest action applied, nominated `srflx/srflx`, RTT 238 ms, and maximum snapshot age 3,285 ms while the signaling service was unavailable and the DataChannel stayed open. Lossy 120-minute runs `50146516356` (`33f38a4`), `50154881063` (`e2bf6c2`), and `50209167017` (`42aa3b3`) completed successfully; `50209167017` is the newest test of the unchanged current network implementation.
- Two earlier lossy 120-minute runs have now completed successfully: run `50094085262` on app SHA `e73be8879123ac9aac146af1744750821f9240aa` completed 480/480 intervals, applied a guest game action, had zero recovered ICE disconnects, and kept snapshots live after signaling became unavailable (max snapshot age 715 ms). Run `50073749814` on app SHA `349da9e583acc06e52d0e280732d3480e8ad109b` completed 478 intervals, applied a guest game action and had zero recovered ICE disconnects (max snapshot age 2,141 ms). These confirm two tested lossy STUN routes on those app revisions; they do not prove TURN or all NAT/ISP conditions.
- Current public code does not vend TURN credentials: the compatibility endpoint always returns HTTP 503 without contacting a provider, and relay-only configuration is rejected before signaling. TURN relay success is excluded by the zero-paid policy. Multi-ISP coverage, human usability, and player balance remain open within the free STUN/direct-P2P path.

## Historical five-minute cross-network P2P retests (2026-12-16/17)

- Test guest-flow repair: run `49955284345` initially failed because its browser script filled the hidden room-code field without opening “Join Room.” Commit `7b26f1d` fixed the test workflow; this was a harness/UI sequencing failure, not an ICE result.
- Normal network: PASS on app SHA `7b26f1d`, Mac host + GitHub Actions guest, run `49957561010`. Five-minute soak passed with fresh host snapshots throughout; gameplay action reached host simulation. Selected ICE route was `srflx/srflx`, observed RTT 191 ms.
- Impaired guest egress (80±20 ms delay, 2% packet loss): PASS on app SHA `7b26f1d`, run `49958445457`. Five-minute soak and gameplay action passed; nominated `srflx/srflx` ICE pair, observed RTT 259 ms.
- Current public app retest: PASS on app SHA `bcc1756`, remote harness SHA `aa2488b`, run `49997729099`. With the same 80±20 ms / 2% guest-egress impairment, the guest applied an infantry-training action and held the DataChannel for five minutes; all 20 snapshot intervals were fresh, with 0 recovered ICE disconnects. Both sides nominated `srflx/srflx`; observed RTT was 242 ms at the guest and 248 ms at the host. An initial attempt (`49997180807`) stopped at a stale toast assertion after the training feedback copy changed; no network failure was observed, and the harness assertion was updated before this passing rerun.
- Earlier impaired runs were intermittent: one passed (`49834910895`), while a prior attempt failed before lobby readiness (`49863145896`). The new pass is one additional sample, not a general reliability guarantee.
- UDP-restricted path: expected direct-connect failure PASS on public app SHA `c6107f5`, run `49960771365`. The guest runner blocked all UDP egress while TCP WebSocket signaling remained reachable; no direct ICE route formed and the UI explicitly said TURN is not configured. This confirms the current no-TURN support boundary, not successful relay support.
- Still unverified: TURN relay connectivity, NAT paths that require a relay, multi-ISP coverage, and human playtest outcomes. The 120-minute light-loss and 10-minute moderate-loss results above cover only STUN-assisted routes. Public game simulation remains in the host browser; the signaling Worker exchanges connection metadata only. The historical normal and lossy runs were on `7b26f1d`; the current UDP-blocked boundary remains unsupported without TURN.

## ICE configuration diagnostics

- Historical behavior only: an older build parsed `VITE_ICE_SERVERS` at runtime and reported malformed lists or credential-less TURN URLs. The current public candidate deliberately does not read this variable; `rtcConfiguration()` supplies built-in free STUN servers and rejects any `VITE_ICE_TRANSPORT_POLICY` value other than `all` before signaling. Node Authority separately rejects TURN URLs in `AUTHORITY_ICE_SERVERS`.
- Historical behavior on the then-deployed build: `VITE_ICE_TRANSPORT_POLICY=relay` attempted TURN-only candidate selection. This behavior is superseded; the current candidate rejects relay policy and all TURN URLs before signaling. The old browser checks are historical evidence only, not current expectations.
- Local verification: `npm run build` and `npm run test:v2-network-e2e` passed. The network E2E also passed eight-seat RTC mesh, action delivery, disconnect AI takeover, and seat reclaim.
- Those validation results apply to the historical build and do not verify current candidate behavior. No TURN service or credentials were configured; successful relay connectivity remains outside the current zero-paid release scope.

## Public signaling service

- Endpoint: `wss://nanhai-conquest-signal.vote-platform-api.workers.dev`; `/health` returned HTTP 200.
- Live public smoke connected a host and guest from the public GitHub Pages origin, created and joined a room, routed WebRTC offer/answer, and delivered the guest departure notification.
- Eight Chromium game clients then completed the existing V2 4v4 P2P E2E while using the public WSS signaling endpoint: RTC star, lobby readiness, match start, synchronized commands, AI takeover and seat restoration all passed.
- The eight-client run verifies public signaling plus same-machine browser clients. By itself it does not verify separate public networks, TURN relay, or a public authoritative simulation server.
- A reproducible cross-network P2P test is available as `npm run test:cross-network-p2p`: a local browser hosts the public Pages game while a manually dispatched GitHub Actions Chrome runner joins through the public signaling Worker, plays a guest action over RTCDataChannel, and reports the selected ICE candidate pair. The first attempt reached the lobby and battle start but failed on an incorrect assumption about the guest HUD text before sending an action; that assertion was removed.
- Rerun: PASS, local Mac host + GitHub Actions hosted Chrome guest on an independent external network; room `YE72TF`, GitHub Actions run `49800738597`. The guest trained infantry, its food changed to 365 from the host simulation snapshot, and the host received the action over the `game-*` DataChannel. Both ends selected `srflx/srflx` ICE candidates; host measured 158 ms RTT. This verifies one STUN-assisted cross-network path only, not UDP-restricted NAT, TURN relay, packet loss, or long-duration reliability.
- Impaired-network rerun: PASS, same independent-network topology with `tc netem` applied only to the disposable GitHub guest runner's egress: 80±20 ms delay and 2% packet loss. GitHub Actions run `49804349650`; guest and host both verified the infantry training action and DataChannel traffic. Selected candidates remained `srflx/srflx`; observed RTT was 219 ms on the guest and 212 ms on the host. This is one impairment profile and one route, not a multi-hour or restricted-NAT result.

## Public P2P state synchronization

- The browser-hosted game now sends hash-checked checkpoint deltas to guests, with a full checkpoint at match start and periodically thereafter. If a guest cannot apply a delta, it requests a full checkpoint; the host keeps retrying that recovery while the channel is back-pressured.
- Local two-browser integration E2E created a real WebRTC room, observed host deltas, deliberately requested resynchronization, and verified that the guest received a full checkpoint. One recorded smoke captured 148 bytes of deltas versus a 2,362-byte initial checkpoint; this is an example match snapshot, not a universal compression ratio. Pages CI runs the same regression.
- This reduces normal snapshot traffic and verifies application-level recovery. WebRTC's ordered reliable channel still handles packet retransmission; the test does not establish multi-hour stability, severe packet-loss tolerance, or TURN connectivity.

## Local P2P continuity soak

- Command: `CHROME_PATH="/path/to/Chrome" P2P_LOCAL_SOAK_MINUTES=5 npm run test:v2-p2p-soak-e2e`.
- PASS on 2026-12-17, local Chromium host and guest joined through the local signaling process; twenty consecutive 15-second checks passed. The guest DataChannel stayed open and a fresh host checkpoint arrived in every interval; no ICE recovery was needed.
- Scope: both browser contexts share one computer and network. This catches local app/channel stalls but does not verify external NAT paths, packet-loss tolerance, TURN, multi-hour reliability, or separate ISP connectivity. Cross-network runs are tracked separately above.

## Authority endpoint and Pages candidate

- Endpoint: `wss://nanhai-conquest-signal.vote-platform-api.workers.dev/authority`.
- Cloudflare Durable Object Authority is the selected public target for the unshipped Pages candidate. The deployed Pages version remains P2P until a complete candidate is published. The new live Authority smoke and exact-SHA validation have not run.
- A recent Worker deployment received a new version ID, but the first public E2E ran before the existing Durable Object adopted that code and timed out on an expected error response. Do not treat that run as verification of the latest authority code.
- Local authority E2E remains covered by the Pages workflow. Neither it nor the older cross-network WSS smoke verifies public WebRTC P2P or TURN relay behavior.

## Two-device 2v2

- Devices: one Windows machine (Node.js 24.18.0, Chrome 159.0.8154.59) and one macOS machine (Node.js 26.8.2, Chrome Headless 159).
- Setup for the recorded run: Node authority server and Vite app ran on Windows; the Mac reached their loopback ports through an SSH forward. One Windows host, one Windows guest, and two Mac guests completed a 2v2 match.
- Transport in the recorded run: the test inspected each browser's `RTCPeerConnection.getStats()`. All four peers reached `connected`, exchanged DataChannel packets with the authority host, and had a nominated, successful ICE candidate pair carrying traffic. The latest rerun after trickle ICE candidate buffering selected `host` / `host` pairs; sampled round-trip times were 1–7 ms (the earlier run measured 1–4 ms).
- Gameplay: a Mac player trained infantry. Its food wallet changed from 420 to 365; the other three players remained at 420, including its ally on the Windows device. The Windows Node authority server ran the simulation and sent snapshots over RTCDataChannels.
- Result: `CROSS-DEVICE E2E PASS`.
- Reproduce with the remote Chrome debugging endpoint forwarded to local port 9222:

  ```sh
  REMOTE_CHROME_CDP_URL=http://127.0.0.1:9222 \
    CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
    npm run test:cross-device
  ```

That recorded run verifies two physical devices using server-authoritative DataChannel. The cross-device script has now been changed to use the public-default host-simulated WebRTC P2P mode; its next Windows/macOS run is pending. Neither run verifies cross-NAT public internet, TURN relay, packet loss, or long-duration reconnect behavior.

## Authority reconnect soak

- Command: `npm run test:authority-soak`.
- Result: PASS on the local Wrangler Cloudflare Worker runtime; 300 seconds, 20 repeated disconnect/reconnect cycles for the same seat in an 8-seat active match, latest restored authoritative tick `11170`.
- Each reconnect reclaimed seat 7, returned a newer authoritative state, preserved per-seat resource isolation, and left the match active at the end of the soak.
- Scope: this is a five-minute local Worker soak. It does not establish multi-hour public uptime, cross-NAT connectivity, TURN relay, or packet-loss recovery.
- The same five-minute soak was then run against `wss://nanhai-conquest-signal.vote-platform-api.workers.dev/authority`: PASS, 20 reconnect cycles, latest restored tick `6131`, match active. The test originated from one Mac network and eight clients shared that network, so it does not establish independent-network connectivity.

## Cross-network authoritative WSS

- Command: `npm run test:cross-network-wss`.
- A Mac host created a temporary match on the public Worker; a GitHub Actions Linux runner in AWS `us-east-1` joined from a separate external network.
- The remote player reached the ready/start flow, sent a surrender action, and received the authoritative final snapshot showing the host as winner. Result: PASS, Actions run `49783577439`.
- This verifies public WSS authority across the tested external networks. It does not test the legacy WebRTC P2P transport, TURN, or packet-loss recovery.

## Cross-network P2P packet-loss soak

- Command: `P2P_NETWORK_PROFILE=lossy P2P_SOAK_MINUTES=8 npm run test:cross-network-p2p`.
- Mac host and GitHub Actions Chrome guest (`us-east-1`) connected through the public signaling Worker, with 80±20 ms delay and 2% packet loss applied to the guest runner's egress.
- PASS, Actions run `49889014960`: eight minutes, 32 consecutive 15-second checks, zero ICE disconnects, DataChannel stayed open, snapshots remained fresh, and a guest training action applied in the host simulation. Both selected ICE candidates were `srflx`; guest measured 268 ms RTT.
- This verifies one lossy network profile and one STUN-assisted path. TURN, some UDP-restricted NAT configurations, transient recovery during longer runs, and multi-hour stability remain unverified.

## Historical TURN relay feasibility research (2026-12-17; rejected by zero-paid policy)

- Cloudflare Realtime TURN was researched as a possible P2P relay. It can incur usage charges after its free allowance and does not fit the user's no-paid-services requirement.
- Do not provision a TURN key, store TURN secrets, deploy a relay path, or schedule relay-only validation. Public multiplayer stays on free STUN/direct P2P; UDP-restricted networks may fail. Current implementation and release gates are recorded at the top of this report.

## UDP-restricted cross-network boundary

- Command: `P2P_NETWORK_PROFILE=udp-blocked P2P_SOAK_MINUTES=0 npm run test:cross-network-p2p`.
- PASS, Actions run `49894874494`, room `A7R9SW`: the GitHub guest runner's UDP egress was rejected on `eth0`; TCP WebSocket signaling still reached the room and created an RTC peer, but ICE only gathered a `host` candidate and no game DataChannel opened.
- The guest UI explicitly reported that WebRTC direct connection failed, the network may restrict UDP/NAT traversal, and this version has no TURN relay. The guest workflow completed successfully only after asserting this exact supported-boundary message; its cleanup removed the temporary firewall rule.
- This is a controlled UDP-egress-block experiment, not a test of every symmetric/restricted NAT implementation. Under the current zero-paid policy this path remains unsupported; the UI must state that direct P2P failed and the room cannot start on this network.
- The current unrun fixture now accepts only a direct TCP ICE pair if a connection succeeds, rejects either candidate being `relay`, and otherwise requires the explicit free-direct failure message. This tightens the release contract; it is not a new network result.

## UDP-restricted retest on deployed SHA `349da9e`

- Actions run `50075153324` applied an `iptables` UDP egress rejection, but the guest reached a visible “準備開戰” button. That button is intentionally shown while the P2P connection is still negotiating, so its visibility did not prove a data channel had opened. Run `50076006719` added route inspection but confirmed the measurement error: the lobby looked ready while no nominated ICE candidate pair existed.
- Commit `e25076f` added nominated ICE route inspection, and `8dc35b3` changed the probe to wait for an open `game-*` RTCDataChannel or the explicit no-TURN error. Actions run `50079993444` confirmed a real UDP-blocked failure: only `host` candidates were gathered, STUN returned 701 timeouts, and the data channel stayed closed after 90 seconds.
- That run exposed a recovery bug: handling an offer or answer called `markPeerRecovered()` before ICE connected, resetting retry counts during repeated unsuccessful negotiations. The fix now resets retry counts only after the peer connection, ICE transport, or RTCDataChannel actually recovers. Re-run the UDP-blocked case against the fix before claiming its user-facing failure path is verified.
- The guest-side candidate now treats TURN relay as forbidden even if a route is nominated; direct TCP is the only acceptable success route. This specification change has not been executed against a cross-network runner.

## Historical Cloudflare TURN research (2026-12-28; not a current task)

- The earlier candidate could vend six-hour credentials when Worker secrets were configured. It is superseded by the current zero-paid policy: the browser never requests TURN credentials and the Worker endpoint always returns HTTP 503, even if legacy secrets exist. Do not create TURN keys or configure Worker secrets.
- Historical provider research found that TURN egress could incur charges after the listed free allowance. The provider's transport and pricing notes are retained as background only: [service ports and limits](https://developers.cloudflare.com/realtime/turn/) · [pricing FAQ](https://developers.cloudflare.com/realtime/turn/faq/).
- TURN provisioning, relay-only validation, and UDP-blocked relay success are excluded from current release gates. Current multiplayer work covers free STUN/direct P2P, explicit restrictive-NAT messaging, and separately tracked duration/ISP coverage.
- Both 120-minute lossy soaks listed in the previous revision completed successfully; see the current status at the top of this report for interval counts and observed snapshot ages.

## Public match record multi-seat attestation (candidate, not validated)

- The signaling Worker now binds each first-join guest nickname and optional location to its issued room seat token. Reconnects retain the original nickname and location; a host cannot rename a registered guest, hide that registered seat as AI, or substitute a different host display name for the public invite name.
- The host and every consented human seat must submit the same normalized result fingerprint over their own Worker-authenticated room connection. A host-only result is stored as a pending attestation and is not visible in `/matches`; the Worker writes history only when all required human seats agree. Guests submit after restoring their own final checkpoint. A disconnected participant can rejoin with its seat token and attest later; if a required seat never returns, the record remains unpublished.
- Worker E2E candidate covers single-seat pending, unanimous result persistence, duplicate-round idempotence, conflicting overwrite, nickname impersonation, reconnect rename, and hiding a registered human as AI. This candidate has not been executed. It reduces host-only result forgery but is not cryptographic proof that every client ran an uncompromised simulation; public match history remains unverified until exact-SHA validation.

## Historical connection diagnosis (2026-12-28; superseded by zero-paid policy)

- 公開 signaling Worker `/health` 回 HTTP 200，`{"ok":true,"sockets":0}`；服務有回應。
- At that time the Worker had no TURN secrets and the endpoint returned HTTP 503. The current compatibility endpoint is deliberately disabled regardless of secrets, and the browser uses free STUN/direct P2P only.
- Historical key provisioning and relay-only verification instructions are superseded and are not current work items. Do not create TURN keys or Worker secrets; restricted NAT and UDP-blocked networks may fail under the zero-paid policy.

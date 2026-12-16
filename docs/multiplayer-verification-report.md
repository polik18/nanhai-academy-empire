# Multiplayer Verification Report

Date: 2026-12-16

## Public signaling service

- Endpoint: `wss://nanhai-conquest-signal.vote-platform-api.workers.dev`; `/health` returned HTTP 200.
- Live public smoke connected a host and guest from the public GitHub Pages origin, created and joined a room, routed WebRTC offer/answer, and delivered the guest departure notification.
- Eight Chromium game clients then completed the existing V2 4v4 P2P E2E while using the public WSS signaling endpoint: RTC star, lobby readiness, match start, synchronized commands, AI takeover and seat restoration all passed.
- This verifies public signaling plus same-machine browser clients. It does not verify clients on separate public networks, TURN relay, or a public authoritative simulation server.

## Public authoritative match service

- Endpoint: `wss://nanhai-conquest-signal.vote-platform-api.workers.dev/authority`.
- Cloudflare Durable Object authority was deployed and checked from the public Pages build. Public browser E2E exercised eight clients in 4v4, authoritative commands and snapshots, isolated per-seat resources, disconnect takeover, seat reclaim, and final-result broadcast.
- This verifies the deployed authority service and Pages integration. The eight browser clients ran on one machine; it does not establish cross-NAT or TURN relay behavior.

## Two-device 2v2

- Devices: one Windows machine (Node.js 24.18.0, Chrome 159.0.8154.59) and one macOS machine (Node.js 26.8.2, Chrome Headless 159).
- Setup: Node authority server and Vite app ran on Windows; the Mac reached their loopback ports through an SSH forward. One Windows host, one Windows guest, and two Mac guests completed a 2v2 match.
- Transport: the test inspected each browser's `RTCPeerConnection.getStats()`. All four peers reached `connected`, exchanged DataChannel packets, and had a nominated, successful ICE candidate pair carrying traffic. The latest rerun after trickle ICE candidate buffering selected `host` / `host` pairs; sampled round-trip times were 1–7 ms (the earlier run measured 1–4 ms).
- Gameplay: a Mac player trained infantry. Its food wallet changed from 420 to 365; the other three players remained at 420, including its ally on the Windows device.
- Result: `CROSS-DEVICE E2E PASS`.
- Reproduce with the remote Chrome debugging endpoint forwarded to local port 9222:

  ```sh
  REMOTE_CHROME_CDP_URL=http://127.0.0.1:9222 \
    CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
    npm run test:cross-device
  ```

This verifies two physical devices and direct host-candidate transport on the tested LAN. It does not verify cross-NAT public internet, TURN relay, packet loss, or long-duration reconnect behavior. Those remain release gates.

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

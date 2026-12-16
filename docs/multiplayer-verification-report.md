# Multiplayer Verification Report

Date: 2026-12-16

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

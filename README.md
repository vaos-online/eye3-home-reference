# eye3 HOME — reference application

**v0.1.0-alpha.1 · Engineering preview · Apache-2.0**

Independent reference interface for VAOS developers, using the public VAOS
JavaScript SDK v0.2.0-alpha.2. The governed Runtime and private product
implementation are not included.

## Quick start

Use Node.js 20 or later and npm. From the extracted archive or repository:

```sh
npm install --offline --ignore-scripts --no-audit --no-fund --package-lock=false
npm test
npm start
```

Open http://127.0.0.1:8766/. Default mode is synthetic only, without camera or
Runtime. Select zero candidates, one candidate or expired observation.
The SDK checks fixture structure; counts do not establish presence or absence.
Activity is session-only, not validated memory. Assistant guidance is fixed
and evidence-limited, not Runtime cognition.

## Optional read-only Runtime

Start a compatible local Hub independently. The reference app does not start,
configure or control a camera or Runtime. Example:

```sh
npm start -- --runtime-readonly --origin http://127.0.0.1:8000 --camera-id cpu-uvc-01
```

Replace the port and source with the actual configured local Hub values.
Only IPv4 loopback is supported. The SDK uses health and latest reads; the
gateway rejects writes. A matching response does not establish freshness,
presence, risk, validated memory, prediction or authority to act.

## Qualification and limitations

Qualified on Ubuntu with VAOS Governed Runtime 0.1.0a1, camera off, isolated
read-only HTTP: health response, no observation, Runtime disconnection and
gateway shutdown. Chrome DOM checks verified those three connection states.
Synthetic and mock HTTP tests check the authority boundary.

Positive live Runtime observation readback, physical perception, Raspberry Pi
hardware, production transport, validated memory and PWA installation/offline
operation have not been qualified. The manifest is a web-app shell with no
offline service worker. This preview is not a production security or
home-monitoring system and does not authorize actions.

## SDK and licence

The unmodified published SDK archive is vendored for offline installation,
with the three separately versioned schemas. See [LICENSE](LICENSE) and
[third-party notices](THIRD_PARTY_NOTICES.md).

SDK release: https://github.com/vaos-online/vaos-sdk/releases/tag/v0.2.0-alpha.2

The npm metadata remains private to prevent accidental registry publication;
the reference source is intended for distribution under Apache-2.0.

# Steam × AreWeAntiCheatYet (Local Proxy)

A small local web app that fetches your owned Steam games and cross-references them with the AreWeAntiCheatYet database. It runs a Node/Express proxy to avoid Steam CORS issues and serves a single-page UI with charts and tables.

## Features

- Local proxy to Steam Web API
- Cross-reference with AreWeAntiCheatYet data
- Status breakdown chart and tables
- CSP hardening with per-request script nonces
- Simple, dependency-light setup

## Prerequisites

- Node.js 18+ (for native `fetch` and ESM support)

## Setup

```zsh
cd /Users/dnasir/projects/steam-areweanticheatyet
npm install
```

## Run (Local)

```zsh
node server.js
```

Open: `http://localhost:8787`

## Notes

- `server.js` injects a per-request nonce into `index.html` (`{{NONCE}}`) and sets the CSP header.
- The Steam Web API key is only sent to your local proxy.

## License

MIT

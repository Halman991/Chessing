# Chessing

Chessing is a web-first chess platform built around a custom TypeScript chess core.

## Current release target

**0.3.0 · Workshop**

### Implemented in 0.2.0
- Account registration and sign-in with scrypt password hashing.
- Local JSON-backed user/session storage for the early development server.
- Player profiles and username-based friend requests.
- Friend request acceptance and friend lists.
- Quick matchmaking queue.
- WebSocket game rooms with server-authoritative legal move validation.
- Locally served Chessing SVG piece artwork (no third-party texture requests).

This is an early online milestone, not a production-ready public service. The development server currently stores data in `server/data/chessing.json`, keeps active matchmaking/game rooms in memory, and has not yet had a security review. Use a unique test password. PostgreSQL, deployment hardening, abuse controls, and robust reconnection/room recovery remain future work.

## 0.3.0 Workshop

- Import and install `.cm` ZIP packages and `.cmp` modpacks in the browser.
- Create `.cm` packages containing a root `meta.json` and DawgScript `.ds` entry file.
- Export installed mods as portable `.cmp` modpacks containing real `mods/*.cm` ZIP files and `settings/settings.json`.
- Validate manifests, API version, entry files, archive paths and package size limits.
- Keep installed packages in browser IndexedDB.
- Define a capability-limited extension API with read-only game events and explicit permissions.

**Runtime limitation:** 0.3.0 provides the package pipeline, local mod manager, creator and API contract. It does not execute `.ds` scripts yet. The DawgScript compiler/VM must be integrated before gameplay mods or extensions can run. Imported scripts are treated as data and are never evaluated as JavaScript.

## Architecture
- **Client:** React + TypeScript + Vite
- **Chess rules:** custom TypeScript core for local play
- **Online server:** Node.js + TypeScript, REST API, WebSockets
- **Live move validation:** `chess.js` on the server
- **Early persistence:** JSON file; PostgreSQL is planned for a later infrastructure pass
- **Mod packages:** `.cm` ZIP archives and `.cmp` ZIP modpacks
- **Mod storage:** browser IndexedDB (local to the current browser)
- **Extension contract:** capability-limited TypeScript API; DawgScript runtime integration remains pending

## Run locally

Requirements: Node.js 20.19+ or 22.12+, and npm.

Terminal 1, start the online server:
```bash
npm run server
```

Terminal 2, start the web app:
```bash
npm run dev
```

The Vite development server proxies `/api` and `/ws` to the online server on port 3001.

## Checks
```bash
npm test
npm run build
npm run typecheck:server
```

## Roadmap
- **0.1.0 · Foundation:** custom core, board model, local play foundation
- **0.2.0 · Online:** accounts, multiplayer, friend system, matchmaking
- **0.3.0 · Workshop:** mod format, mod installation, extension API, developer tools
- **0.4.0 · Advanced Chess:** engine analysis, puzzles, game reviews, statistics
- **1.0.0 · Release:** stable platform, public Workshop, ranked matches, documentation, security review
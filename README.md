# Chessing

Chessing is a web-first chess platform built around a custom TypeScript chess core.

## Current release target

**0.2.0 · Online foundations**

### Implemented in 0.2.0
- Account registration and sign-in with scrypt password hashing.
- Local JSON-backed user/session storage for the early development server.
- Player profiles and username-based friend requests.
- Friend request acceptance and friend lists.
- Quick matchmaking queue.
- WebSocket game rooms with server-authoritative legal move validation.
- Open-source Cburnett vector piece artwork on the board, chosen for a polished Staunton look.

This is an early online milestone, not a production-ready public service. The development server currently stores data in `server/data/chessing.json`, keeps active matchmaking/game rooms in memory, and has not yet had a security review. Use a unique test password. PostgreSQL, deployment hardening, abuse controls, and robust reconnection/room recovery remain future work.

## Architecture
- **Client:** React + TypeScript + Vite
- **Chess rules:** custom TypeScript core for local play
- **Online server:** Node.js + TypeScript, REST API, WebSockets
- **Live move validation:** `chess.js` on the server
- **Early persistence:** JSON file; PostgreSQL is planned for a later infrastructure pass
- **Future modding:** DawgScript gameplay mods (`.cm`) and extensions, with separate APIs and permissions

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
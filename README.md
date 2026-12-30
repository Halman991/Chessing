# Chessing

Chessing is a web-first chess platform built around a custom TypeScript chess core.

## Project status

**Current target:** 0.1.0 · Foundation

The first milestone establishes the application shell, board model, and local board interaction. Accounts, multiplayer, friends, matchmaking, Workshop/mods, analysis, puzzles, reviews, statistics, and ranked matches are later milestones.

## Architecture

- **Client:** React + TypeScript + Vite
- **Core:** standalone TypeScript package, independent of the UI
- **Future backend:** Node.js + TypeScript API and realtime services
- **Future modding:** DawgScript-based gameplay mods (`.cm`) and extensions, with separate APIs and permissions

The core is kept separate so the UI can be replaced without rewriting chess rules.

## Development

Requirements: Node.js 20.19+ or 22.12+, and npm.

```bash
npm install
npm run dev
```

Run the production build with:

```bash
npm run build
```

## Roadmap

- **0.1.0 · Foundation:** custom core, board model, local play foundation
- **0.2.0 · Online:** accounts, multiplayer, friend system, matchmaking
- **0.3.0 · Workshop:** mod format, mod installation, extension API, developer tools
- **0.4.0 · Advanced Chess:** engine analysis, puzzles, game reviews, statistics
- **1.0.0 · Release:** stable platform, public Workshop, ranked matches, documentation, security review

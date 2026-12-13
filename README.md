# TexFlow CAD — Phase 1

TexFlow CAD is a phase-one frontend focused on two modules:

1. **3D Studio / Pattern CAD**
2. **Academy / EdTech**

This phase intentionally excludes workshop, QC, warehouse and export operations from the main experience so the CAD and training workflow can be built properly first.

## Stack

- React + TypeScript + Vite
- Tailwind CSS
- Three.js
- Zustand
- Single-file production build via Vite plugin

## Current product scope

### 1. Studio
- Lectra / Gerber inspired pattern-CAD UI
- Anchor-point based pattern editing
- Bezier/curve-ready contour logic
- Notch, grainline and seam-allowance visualization
- Freehand sketch overlay for textile artwork
- Real-time 2D canvas -> shared texture -> 3D mannequin sync
- Live fabric color switching
- ML-style consumption estimator

### 2. Academy
- Module-based lessons
- Quiz flow with XP
- AI simulator for waste optimization
- Certificate unlock at XP threshold

## Run locally

```bash
npm install
npm run dev
```

## Production build

```bash
npm run build
```

## Main frontend files

- `src/App.tsx` — phase shell, hero, roadmap, sector switching
- `src/sectors/studio/Studio.tsx` — CAD studio + 3D mannequin
- `src/sectors/edtech/EdTech.tsx` — academy UI
- `src/services/api.ts` — mock API contract layer
- `src/store/useAppStore.ts` — shared state

## Backend handoff

See `docs/BACKEND_HANDOFF.md` for:
- required endpoints
- payload and response shapes
- suggested backend priorities
- integration notes for CAD / academy workflows

## Git push notes

Before pushing to GitHub, make sure `node_modules` and `dist` are excluded via `.gitignore`.
This repository is prepared for a clean frontend handoff commit.

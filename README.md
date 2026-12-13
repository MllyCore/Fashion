# ATELIER.OS — Factory Ops

A production-floor web app for a garment factory, with three sections:

1. **Workspace** — finished designs arrive here from the design side (preview, cut file, job sheet). Workers inspect the drawing, mark it ready to produce, start a production batch, and queue the cut file for the plotter. Batches move through Yangi → Pechatda → Tikuvda, then go to QC.
2. **QC** — inspect batches from sewing, log defects, approve them or send them back.
3. **Warehouse** — QC-passed batches, stock, shipments and their history.

Administrators get a fourth tab, **Users**, for accounts, roles and the audit log.

## Stack

- Front-end: React + TypeScript + Vite + Tailwind CSS + Zustand
- Back-end: Node.js 22 + Express + SQLite (Node's built-in `node:sqlite`), in `server/`
- No native add-ons; the whole API is `express` + `zod`

## Run locally

```bash
# API on http://127.0.0.1:3000
cd server
npm install
npm run build
DB_PATH=./data/texflow.db COOKIE_SECURE=false npm start

# front-end on http://localhost:5173 (proxies /api to :3000)
npm install
npm run dev
```

Create the first admin:

```bash
cd server
TEXFLOW_PASSWORD='<at least 12 characters>' DB_PATH=./data/texflow.db node dist/cli.js create-user admin admin
```

## Tests

```bash
cd server && npm test
```

Starts the real API against a throwaway database and drives it over HTTP: permissions, validation, CSRF, the full workspace → QC → warehouse flow, the design intake, the plotter queue, persistence across a restart and the login rate limiter.

## Design intake

The design side posts finished design packages to `POST /api/v1/jobs` with an API key. The contract is in `docs/DESIGN_SIDE_HANDOFF.md`.

```bash
cd server
node dist/cli.js create-api-key design-side intake    # prints the key once
```

## Plotter

Cut files queued in the Workspace are picked up by `plotter-bridge/bridge.mjs`, a small program that runs on the computer the plotter is attached to. See `plotter-bridge/README.md`.

## Roles

| Role | May do |
|---|---|
| `admin` | Everything, plus manage users and read the audit log |
| `workshop` | Create batches, move them through printing and sewing (shown as "Workspace") |
| `qc` | Log and remove defects, approve batches or send them back |
| `warehouse` | Ship units and cancel shipments |

Everyone signed in can read all three sections. Permissions are enforced by the server, not just hidden in the interface.

## Deployment

See `deploy/README.md` for server setup and `deploy/deploy.sh` for updates.

## Other parts of the repository

`src/sectors/studio` (3D Studio / pattern CAD) and `src/sectors/edtech` (Academy) are an earlier phase. They are not part of the factory app or its build; their code is kept here and can be wired back into `src/App.tsx` if needed.

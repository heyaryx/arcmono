# Arcmono

AI Voice Studio powered by **`mono1`** (`k2-fsa/OmniVoice`), featuring Text to Speech across **646 languages**, instant **Voice Cloning** from a 3–10s audio sample, and a searchable **Voice Library**.

## Quick Start (3 Commands)

```bash
npm i
npm run setup
npm start
```

Open **http://localhost:3001**.

`npm run setup` launches an interactive step-by-step TUI wizard that:
1. Checks **Node.js**, **`ffmpeg`**, and **`uv`** (offering Homebrew install on macOS if missing).
2. Prompts for your `.env.local` values (Clerk keys from [dashboard.clerk.com](https://dashboard.clerk.com)).
3. Initializes **SQLite** (`./data/arcmono.db`) and seeds the **20 built-in voices**.
4. Creates `engine/.venv` (Python 3.11), installs **`mono1`** (`omnivoice`, `torch`, `fastapi`, `uvicorn`), and pre-downloads the `k2-fsa/OmniVoice` model weights.
5. Runs `npm run build`.

`npm start` launches **both** the `mono1` voice engine (`127.0.0.1:8001`) and the Next.js studio (`http://localhost:3001`) together in one unified process — no separate terminals required.

---

## Stack

- **Frontend:** Next.js 16 (App Router), React 19, Tailwind CSS v4, HeroUI v3, Zustand
- **Auth:** Clerk (`@clerk/nextjs`) with custom HeroUI sign-in/sign-up & profile UI
- **Database:** SQLite (`./data/arcmono.db`) via Prisma 7 + `better-sqlite3`
- **Audio Storage:** Local disk (`./data/audio/`) with HTTP `206` range streaming
- **Speech Engine (`mono1`):** FastAPI + `omnivoice` (PyTorch MPS `float16` on Apple Silicon / CPU fallback)

---

## Scripts

| Script | Description |
| --- | --- |
| `npm run setup` | Interactive TUI wizard for env, DB, `mono1` engine, weights, and build (`--yes` for non-interactive) |
| `npm start` | Start `mono1` engine + production web app together on port `3001` |
| `npm run dev` | Start `mono1` engine + Next.js dev server together on port `3001` |
| `npm run build` | Production build (`next build`) |
| `npm run lint` | Run ESLint |
| `npm run db:push` | Push Prisma schema to SQLite |
| `npm run db:seed` | Seed 20 built-in voices |
| `npm run web` | Start only the Next.js web server |
| `npm run engine` | Start only the `mono1` FastAPI server (`127.0.0.1:8001`) |
| `npm run tunnel` | Optional Cloudflare Tunnel (`~/.cloudflared/arcmono.yml`) |

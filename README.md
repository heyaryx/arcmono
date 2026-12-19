# Arcmono

AI Voice Studio powered by **`mono1`** (`k2-fsa/OmniVoice`), featuring Text to Speech across **646 languages**, instant **Voice Cloning** from a 3–10s audio sample, and a searchable **Voice Library**.

Works **offline without login or database** by default, or with optional Clerk multi-user auth & SQLite.

## Quick Start (macOS / Windows / Linux)

```bash
git clone https://github.com/heyaryx/arcmono.git
cd arcmono
npm i
npm run setup
npm start
```

Open **http://localhost:3001**.

## Downloads

Pre-built binaries for every platform are published on [**GitHub Releases**](https://github.com/heyaryx/arcmono/releases/latest) and the container image on [**GitHub Packages**](https://github.com/heyaryx/arcmono/pkgs/container/arcmono):

| Platform | Package | Link |
| --- | --- | --- |
| **macOS** (Apple Silicon) | `.dmg` installer & `.zip` | [Latest Release](https://github.com/heyaryx/arcmono/releases/latest) |
| **Windows** (x64) | Setup `.exe` & Portable `.exe` | [Latest Release](https://github.com/heyaryx/arcmono/releases/latest) |
| **Linux** (x64) | `.AppImage`, `.deb`, `.rpm`, `.tar.gz` | [Latest Release](https://github.com/heyaryx/arcmono/releases/latest) |
| **Android** | Companion `.apk` (`app-debug.apk`) | [Latest Release](https://github.com/heyaryx/arcmono/releases/latest) |
| **Web / Self-host** | Standalone `.tar.gz` | [Latest Release](https://github.com/heyaryx/arcmono/releases/latest) |
| **Docker** | `ghcr.io/heyaryx/arcmono:latest` | [GitHub Packages](https://github.com/heyaryx/arcmono/pkgs/container/arcmono) |

### Interactive Setup TUI (`npm run setup`)
Auto-detects your OS & GPU (`Apple Silicon MPS`, `NVIDIA CUDA`, or `CPU`) and lets you toggle:
- **Standalone Mode (No Login / Offline-Ready)** — skips Clerk auth and opens the studio immediately (`ARCMONO_AUTH=off`)
- **Zero-DB JSON Storage** — stores voices & clips in `./data/arcmono-store.json` (`ARCMONO_STORAGE=json`), or toggle off for Prisma SQLite
- **Mobile QR Tunnel (`cloudflared`)** — spins up a `trycloudflare.com` URL and prints a scannable QR code on `npm start`
- **Install & Cache `mono1` Engine** — provisions `engine/.venv` (Python 3.11) and caches `k2-fsa/OmniVoice` weights
- **Build Production Web App** — runs `next build`

### Mobile QR Connect (`cloudflared`)
Run with `--tunnel` to expose your local studio via a temporary `trycloudflare.com` URL and display a scannable QR code both in your terminal and inside **Mobile QR & About** in the sidebar:

```bash
npm start -- --tunnel
```

---

## Multi-Platform Builds (Release Assets)

- **Desktop (macOS `.dmg`/`.zip`, Windows `.exe`, Linux `.AppImage`/`.deb`/`.rpm`/`.tar.gz`):**
  ```bash
  cd desktop && npm install
  npm run dist:mac     # macOS
  npm run dist:win     # Windows
  npm run dist:linux   # Linux
  ```
- **Android Companion (`.apk`):**
  ```bash
  cd mobile && npm install
  npx cap add android && npx cap sync android
  cd android && ./gradlew assembleDebug
  ```
- **Docker (GitHub Packages / GHCR):**
  ```bash
  docker pull ghcr.io/heyaryx/arcmono:latest
  docker run -p 3001:3001 -v $(pwd)/data:/app/data ghcr.io/heyaryx/arcmono:latest
  ```
- **Automated GitHub Releases & Packages:** Tagging a release (`git tag v0.1.1 && git push --tags`) triggers [`.github/workflows/release.yml`](.github/workflows/release.yml) to build and attach Web, macOS `.dmg`/`.zip`, Windows `.exe`, Linux `.AppImage`/`.deb`/`.rpm`/`.tar.gz`, and Android `.apk` assets — and publishes the Docker image to `ghcr.io/heyaryx/arcmono`.
- **GitHub Pages:** Enable GitHub Pages from `/docs` on `main` to publish [`docs/index.html`](docs/index.html).

---

## Scripts

| Script | Description |
| --- | --- |
| `npm run setup` | Universal interactive TUI setup (`--yes` unattended, `--check` prerequisites) |
| `npm start` | Start `mono1` engine + web studio together (`--tunnel` for `cloudflared` + QR) |
| `npm run dev` | Start `mono1` engine + Next.js dev server together |
| `npm run build` | Production build (`next build`) |
| `npm run lint` | Run ESLint |
| `npm run tunnel` | Run standalone `cloudflared tunnel --url http://localhost:3001` |
| `npm run db:push` | Push Prisma schema to SQLite (when using SQLite mode) |
| `npm run db:seed` | Seed 20 built-in voices into SQLite |

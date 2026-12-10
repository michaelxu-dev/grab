# Grab — self-hosted video downloader

Paste a YouTube / TikTok / Instagram / X link, pick a format, save the file.
React 19 + Vite on the front, Express 5 on the back, [yt-dlp](https://github.com/yt-dlp/yt-dlp) doing the work.

```
browser ──https──▶ Cloudflare (Access login) ──tunnel──▶ cloudflared ──▶ Express :3002 (127.0.0.1)
                                                                           ├─ /api/*  → yt-dlp + ffmpeg
                                                                           └─ /*      → dist/ (React)
```

The server runs on a home PC on purpose: YouTube blocks most datacenter IPs, while a home
connection downloads normally. Cloudflare only carries the traffic and handles the login;
nothing is hosted on Workers/Pages, which cannot run yt-dlp or ffmpeg.

## Requirements

- Node 22+
- yt-dlp on PATH (`python -m pip install -U yt-dlp`; update it often, site extractors break)
- ffmpeg (found at `C:\ffmpeg\bin` automatically, or set `FFMPEG_LOCATION`)

## Develop

```powershell
npm install
npm run dev          # API on 127.0.0.1:3002, UI on http://localhost:5174 (proxies /api)
npm run typecheck
npm run lint
```

## Run for real

```powershell
npm run build        # emits dist/
npm start            # one server: UI + API on http://127.0.0.1:3002
# or keep it running with pm2:
pm2 start node_modules/tsx/dist/cli.mjs --name grab -- server/index.ts
```

| Env var | Default | |
| --- | --- | --- |
| `PORT` / `HOST` | `3002` / `127.0.0.1` | Keep loopback; the tunnel connects locally. |
| `YTDLP_PATH` | `yt-dlp` | |
| `FFMPEG_LOCATION` | `C:\ffmpeg\bin` if present | |
| `MAX_CONCURRENT` | `2` | Parallel downloads; the rest queue. |
| `WORK_DIR` | `%TEMP%\video-downloader` | Wiped on start; files expire 1 h after finishing. |

## Run with Docker (recommended for self-hosting)

The image bundles Node, yt-dlp and ffmpeg, runs on amd64 and arm64 (PCs, Macs, Raspberry Pi,
most NAS boxes), and upgrades yt-dlp on every start (set `YTDLP_UPDATE_ON_START=0` to pin
the bundled version).

```sh
docker run -d --name grab --restart unless-stopped -p 127.0.0.1:3002:3002 ghcr.io/michaelxu-dev/grab:latest
```

Open http://127.0.0.1:3002. Or, from a clone of this repo, `docker compose up -d`
(add `--build` to build from source).

Run it on a home machine or NAS if you want YouTube: home IPs download normally,
while cloud and datacenter IPs are often blocked with "Sign in to confirm you're not a bot".

## Put it online with Cloudflare

Needs a domain on your Cloudflare account.

1. **Tunnel** — Cloudflare dashboard → Zero Trust → Networks → Tunnels → *Create a tunnel*
   (Cloudflared). It shows a `cloudflared service install <token>` command: install cloudflared
   (`winget install --id Cloudflare.cloudflared`) and run that command in an admin terminal.
   It installs as a Windows service and survives reboots.
2. **Public hostname** — in the tunnel, add `grab.<your-domain>` → `HTTP` → `127.0.0.1:3002`.
3. **Login gate (do not skip)** — Zero Trust → Access → Applications → *Self-hosted*, hostname
   `grab.<your-domain>`, policy *Allow* → *Emails* → the family's addresses. Login is a one-time
   code by email. Free for up to 50 users.

Without Access, anyone who finds the URL can use your home connection to download.

## Safety notes

- yt-dlp is spawned with an argument array (no shell), and the URL always follows `--`.
- Only `http(s)` links are accepted, and yt-dlp's *generic* extractor is disabled, so the site
  cannot be used to fetch arbitrary URLs or probe the home network.
- Only download what you have the right to save.

## Layout

```
shared/types.ts                  API contract used by both sides
server/index.ts                  Express app, static hosting
server/routes/downloads.ts       /api/info, /api/jobs
server/services/ytdlp.ts         yt-dlp CLI wrapper (info, download, progress parsing)
server/services/jobStore.ts      in-memory queue, per-job temp dir, expiry sweep
src/features/downloader/         form, preview, job list, polling hook
```

New feature areas get their own `server/routes/<feature>.ts` router and `src/features/<feature>/` folder.

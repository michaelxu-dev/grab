# Grab

**A self-hosted video downloader you can use from your phone.** Paste a YouTube, TikTok,
Instagram or X link, pick a format, and save the file — straight into iPhone Photos.

[![CI](https://github.com/michaelxu-dev/grab/actions/workflows/ci.yml/badge.svg)](https://github.com/michaelxu-dev/grab/actions/workflows/ci.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![docker image](https://img.shields.io/badge/ghcr.io-michaelxu--dev%2Fgrab-2496ED?logo=docker&logoColor=white)](https://github.com/michaelxu-dev/grab/pkgs/container/grab)
[![platforms](https://img.shields.io/badge/platforms-amd64%20%7C%20arm64-lightgrey.svg)](#run-with-docker-recommended)
[![node](https://img.shields.io/badge/node-22%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![powered by yt-dlp](https://img.shields.io/badge/powered%20by-yt--dlp-red.svg)](https://github.com/yt-dlp/yt-dlp)

**Live demo: [grab.whaleproduction.com](https://grab.whaleproduction.com/)**

<p align="center">
  <img src="docs/screenshot.png" alt="Grab on a phone: a pasted YouTube link, the format chips Best, 1080p, 720p and MP3, a preview with thumbnail and title, and the Download button" width="430">
</p>

## Why this exists

Downloading a video on a phone usually means an ad-filled website, a sketchy app, or
both. Grab is one small page you run yourself: no ads, no accounts, no tracking. It was
built for a family — kids saving clips on their iPhones — and is open source so anyone
can run their own copy.

It is a thin, careful wrapper around [yt-dlp](https://github.com/yt-dlp/yt-dlp), which
supports [thousands of sites](https://github.com/yt-dlp/yt-dlp/blob/master/supportedsites.md).
The interesting work is in the details:

- **Saves to iPhone Photos.** Photos only accepts H.264/HEVC video with AAC audio, but
  YouTube's best streams are AV1/VP9 with Opus. The `1080p` and `720p` options pick
  H.264 + AAC streams so the file saves in one tap. `Best` keeps the highest quality
  (up to 4K/8K) for computers.
- **Built for phones.** Mobile-first layout, a Paste button, a preview before you
  commit, live progress, and a download list that survives iOS reloading the tab.
- **Safe to expose.** No shell, strict URL checks, and yt-dlp's generic extractor is
  disabled so the server can't be used to fetch arbitrary URLs or probe your network.
  See [Security](#security).
- **Runs at home on purpose.** YouTube blocks most datacenter IPs. A home connection
  downloads normally, and Cloudflare Tunnel publishes it without opening a port.

## Features

| | |
| --- | --- |
| Formats | Best (any codec, up to 4K/8K), 1080p and 720p (iPhone-compatible MP4), MP3 audio |
| Sites | YouTube, TikTok, Instagram, X/Twitter, Facebook, Reddit, Vimeo, Bilibili and [more](https://github.com/yt-dlp/yt-dlp/blob/master/supportedsites.md) |
| Preview | Title, thumbnail, channel and duration before you download |
| Queue | Up to 2 downloads at a time (configurable), the rest wait in line |
| Cleanup | Files are deleted one hour after they finish; nothing is kept |
| Counter | "N videos downloaded" at the bottom of the page, in English or Chinese to match the browser |
| Image | Multi-arch Docker image with Node, yt-dlp and ffmpeg; yt-dlp self-updates on start |

## How it works

```
 phone / browser
      │ https
      ▼
 Cloudflare ── Tunnel ──▶ cloudflared (home PC)
                               │
                               ▼  http://127.0.0.1:3002
                    ┌──────────────────────────┐
                    │ Express 5                │
                    │  ├─ /api/*  → job queue ─┼──▶ yt-dlp + ffmpeg ──▶ temp dir (1 h)
                    │  └─ /*      → React app  │
                    └──────────────────────────┘
```

1. The React app looks up the link (`GET /api/info`) and shows a preview.
2. **Download** creates a job (`POST /api/jobs`). The server queues it and spawns
   yt-dlp in a per-job temp directory.
3. The app polls `GET /api/jobs/:id` every second; the server parses yt-dlp's progress
   output into a percentage.
4. When the job is done, **Save to device** fetches `GET /api/jobs/:id/file`.

One Node process serves both the API and the built UI, so there is one port and no CORS.

## Quick start

### Run with Docker (recommended)

The image bundles Node, yt-dlp and ffmpeg, and runs on amd64 and arm64 (PCs, Macs,
Raspberry Pi, most NAS boxes).

```sh
docker run -d --name grab --restart unless-stopped \
  -p 127.0.0.1:3002:3002 -v grab-data:/app/data ghcr.io/michaelxu-dev/grab:latest
```

Open <http://127.0.0.1:3002>. Or, from a clone of this repo:

```sh
docker compose up -d            # add --build to build from source
```

yt-dlp is upgraded every time the container starts, because site extractors break
often. Set `YTDLP_UPDATE_ON_START=0` to pin the bundled version.

> Run it on a home machine or NAS if you want YouTube. Cloud and datacenter IPs are
> often blocked with *"Sign in to confirm you're not a bot"*.

### Run from source

Requirements: Node 22+, [yt-dlp](https://github.com/yt-dlp/yt-dlp#installation) on
`PATH` (`python -m pip install -U yt-dlp`), and [ffmpeg](https://ffmpeg.org/download.html).

```sh
git clone https://github.com/michaelxu-dev/grab && cd grab
npm install
npm run build        # builds the UI into dist/
npm start            # UI + API on http://127.0.0.1:3002
```

## Configuration

All settings are environment variables.

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3002` | Port to listen on. |
| `HOST` | `127.0.0.1` | Keep it on loopback; the tunnel connects locally. The Docker image uses `0.0.0.0` inside the container. |
| `MAX_CONCURRENT` | `2` | Parallel downloads; the rest wait in line. |
| `WORK_DIR` | `<tmp>/grab` | Temp folder for downloads. Wiped on start. |
| `DATA_DIR` | `./data` (`/app/data` in Docker) | Holds the download counter, access log and admin password hash. Mount a volume here to keep them. |
| `YTDLP_PATH` | `yt-dlp` | Path to the yt-dlp binary. |
| `FFMPEG_LOCATION` | `C:\ffmpeg\bin` if present | Folder containing ffmpeg. |
| `YTDLP_UPDATE_ON_START` | `1` (Docker only) | Upgrade yt-dlp when the container starts. |

### Access log

Each lookup, download and save is logged as one line to stdout; progress polls are not.
Behind Cloudflare, the visitor's IP and country come from the `CF-Connecting-IP` and
`CF-IPCountry` headers.

```
2026-12-11T22:09:59Z  203.0.113.7  CA  201  download 720p https://youtu.be/…  iPhone
```

Read it with `docker compose logs grab`, or in the browser on `/admin`. The admin page
stays locked until you choose a password (run it again to change it):

```sh
docker compose exec -it grab npm run -s admin:password
```

The compose file caps the container log at 5 × 10 MB; the copy in `DATA_DIR` that
`/admin` reads is capped at about 4 MB. The log contains visitors' IP addresses, so if you run a public instance, say so in a
privacy notice.

## Put it online with Cloudflare Tunnel

You need a domain on a (free) Cloudflare account. No router changes, no open ports.

1. **Create a tunnel.** Cloudflare dashboard → Zero Trust → Networks → Tunnels →
   *Create a tunnel* → *Cloudflared*. Install cloudflared
   (`winget install --id Cloudflare.cloudflared` on Windows) and run the
   `cloudflared service install <token>` command it shows in an admin terminal. It runs
   as a service and starts on boot.
2. **Add a public hostname.** In the tunnel, route `grab.<your-domain>` to
   `HTTP` → `127.0.0.1:3002`.
3. **Optional: add a login.** Zero Trust → Access → Applications → *Self-hosted*, for
   `grab.<your-domain>`, with an *Allow* policy listing your family's email addresses.
   Free for up to 50 users, no code changes.

Without step 3, anyone with the URL can use your connection to download. That is fine
for a demo; for a private copy, add the login.

## Security

- yt-dlp is started with an argument array, never through a shell, and the URL always
  comes after `--`, so a link cannot inject options.
- Only `http(s)` URLs are accepted, and yt-dlp's *generic* extractor is disabled: the
  server only talks to sites yt-dlp explicitly supports, not to arbitrary hosts or your
  LAN.
- The server binds to `127.0.0.1` by default, and the container runs as a non-root user.
- Request bodies are capped at 16 KB; the queue is bounded; finished files expire after
  an hour.

Found a security issue? Please open a private
[security advisory](https://github.com/michaelxu-dev/grab/security/advisories/new)
rather than a public issue.

## Development

```sh
npm install
npm run dev          # API on 127.0.0.1:3002, UI on http://localhost:5174 (proxies /api)
npm run typecheck
npm run lint
```

### Project layout

```
shared/types.ts                  API contract shared by client and server
src/
  App.tsx                        page shell
  api.ts                         every call to the server goes through here
  features/downloader/           form, preview, job cards, polling hook
server/
  index.ts                       Express app: middleware order, static hosting, listen
  routes/downloads.ts            /api/info and /api/jobs endpoints
  services/jobStore.ts           in-memory queue, per-job temp dir, expiry sweep
  services/ytdlp.ts              yt-dlp wrapper: format selection, spawn, progress parsing
Dockerfile, compose.yaml         container build and run
.github/workflows/ci.yml         typecheck, lint, build, publish multi-arch image to GHCR
```

New features get their own `server/routes/<feature>.ts` router and
`src/features/<feature>/` folder.

## Tech stack

**Frontend:** React 19, TypeScript, Vite ·
**Backend:** Node.js 22, Express 5, tsx ·
**Downloader:** yt-dlp, ffmpeg ·
**Ops:** Docker (multi-arch), GitHub Actions, GHCR, Cloudflare Tunnel

## Disclaimer

Grab is a tool for saving videos you have the right to download: your own uploads,
Creative Commons content, or anything the platform and creator allow. Respect each
site's terms of service and copyright law. The authors are not responsible for how it
is used.

## License

[MIT](LICENSE) © 2026 Michael Xu

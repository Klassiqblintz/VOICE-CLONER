# Wav2Lip Worker

Free CPU worker that re-syncs the lips of a face video to a given audio track, using the
official [Wav2Lip](https://github.com/Rudrabha/Wav2Lip) (MIT) model.

The Klassiq-Klones server (`src/lib/lipsync.ts`) talks to this worker over three endpoints:

| Endpoint | Purpose |
|---|---|
| `POST /jobs` (multipart `video` + `audio`) | Enqueue a job, returns `{ job_id }` |
| `GET /job/{job_id}` | `{ status: queued\|running\|done\|error, error?, result_url? }` |
| `GET /result/{job_id}.mp4` | Download the lipsynced video |

## Run locally (free, recommended)

Requires Python 3.9+ and ffmpeg on PATH (`winget install ffmpeg` if missing). No GPU needed.

```powershell
.\run-local.ps1
```

That creates a `.venv`, installs CPU-only torch + deps, and starts the worker on
`http://localhost:7860`. First run clones the pinned Wav2Lip repo and downloads ~500MB of
weights into `C:\wav2lip` (override with the `WAV2LIP_DIR` env var); later starts are fast.

Then point the app at it. In `.env.local` (local dev):

```
LIPSYNC_SPACE_URL=http://localhost:7860
```

Restart the dev server afterwards.

### Exposing it to Vercel (production)

Vercel can't reach your localhost, so expose the worker with a free Cloudflare quick tunnel:

```powershell
winget install Cloudflare.cloudflared
cloudflared tunnel --url http://localhost:7860
```

Set `LIPSYNC_SPACE_URL` to the `https://<random>.trycloudflare.com` URL it prints (Vercel
Settings → Environment Variables, then redeploy). Notes:

- Your PC must be running for the feature to work.
- Quick tunnels get a new URL on every restart; for a stable URL use a named tunnel with
  your own domain (`cloudflared tunnel login` + `cloudflared tunnel route dns`), or
  `ngrok http 7860` for another free option.
- Free tunnels are fine for a personal project, not for public scale.

## Host on Hugging Face (paid)

As of July 2026 Hugging Face requires a PRO subscription (~$9/mo) to create any compute
Space (Gradio or Docker SDK). If you're on PRO, create a Space with SDK **Docker**,
upload `space.yaml`, `Dockerfile`, `requirements.txt`, `app.py`, set the Space URL as
`LIPSYNC_SPACE_URL`, and skip the local setup above. The `Dockerfile` builds the same
worker with weights pre-downloaded.

## Config

| Env var | Default | Meaning |
|---|---|---|
| `WAV2LIP_DIR` | `C:\wav2lip` (win) / `/wav2lip` | Where the repo + weights live |
| `WORKER_HOST` | `127.0.0.1` | Bind address |
| `WORKER_PORT` | `7860` | HTTP port |
| `JOBS_DIR` | temp dir | Where job files are staged |

## Notes

- Jobs run one at a time; short videos take ~1–3 min on CPU.
- Inputs are deleted after inference; only the last 15 results are kept on disk.
- The Wav2Lip repo is pinned to commit `bac9a81e63ecc153202353372e5724b83d9e6322`;
  weights come from public mirrors (`tensorbanana/wav2lip`, `rippertnt/wav2lip`).

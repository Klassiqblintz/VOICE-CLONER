# Wav2Lip Worker Space

Free CPU worker that re-syncs the lips of a face video to a given audio track, using the
official [Wav2Lip](https://github.com/Rudrabha/Wav2Lip) (MIT) model on a Hugging Face
[Space](https://huggingface.co/docs/hub/spaces-overview).

The Klassiq-Klones server (`src/lib/lipsync.ts`) talks to this Space over three endpoints:

| Endpoint | Purpose |
|---|---|
| `POST /jobs` (multipart `video` + `audio`) | Enqueue a job, returns `{ job_id }` |
| `GET /job/{job_id}` | `{ status: queued\|running\|done\|error, error?, result_url? }` |
| `GET /result/{job_id}.mp4` | Download the lipsynced video |

## Deploy

1. Go to <https://huggingface.co/new-space> and create a Space:
   - Name: `wav2lip-worker`
   - SDK: **Docker**
   - Hardware: **CPU small** (free)
   - License: MIT
   - Visibility: Public (the server fetches without auth)
2. Upload the files from this folder (`space.yaml`, `Dockerfile`, `requirements.txt`, `app.py`) —
   or push them with git.
3. Wait for the build to finish (pulls the Wav2Lip repo + ~500 MB of weights, a few minutes).
   The Space URL becomes `https://<username>-wav2lip-worker.hf.space`.
4. On the Vercel app set:
   ```
   LIPSYNC_SPACE_URL=https://<username>-wav2lip-worker.hf.space
   ```
   (locally: `LIPSYNC_SPACE_URL=...` in `.env.local`)

## Notes

- Free Spaces sleep after inactivity. The first request after a nap wakes the Space and can take
  ~30–60s — the server allows 180s for enqueueing and simply retries the status poll, so the
  user-visible behaviour is a slightly slower first job.
- Jobs run one at a time on a single CPU core; short videos take ~1–3 min.
- No audio or video is stored permanently — inputs are deleted after inference and only the last
  15 results are kept on disk. Use a private Space if you prefer not to use the shared free infra.
- Weights are fetched from public mirrors (`tensorbanana/wav2lip`, `rippertnt/wav2lip`); the
  Wav2Lip repo is pinned to commit `bac9a81e63ecc153202353372e5724b83d9e6322`.

## Local test

```bash
curl -X POST https://<username>-wav2lip-worker.hf.space/jobs \
  -F "video=@face.mp4" -F "audio=@speech.mp3"
# -> {"job_id":"..."}
curl https://<username>-wav2lip-worker.hf.space/job/<job_id>
# -> {"status":"done","result_url":"/result/<job_id>.mp4",...}
```

# Klassiq-Klones

Full-stack voice cloning & TTS studio built with **Next.js 16 (App Router)**, TypeScript, Tailwind CSS, **Supabase (Auth + Postgres + Storage)**, and the **Fish Audio `s2.1-pro`** API.

## Features

- **Authentication** — Supabase Auth (email/password with email confirmation; Google OAuth ready via `signInWithOAuth`), protected `/dashboard`, `/clone`, `/studio` routes (`src/proxy.ts`)
- **Instant Voice Cloning** (`/clone`) — live audio recorder (auto-stops at 60s), drag-and-drop upload (`.mp3`/`.wav`/`.m4a`, 10–60s validated), fast-mode training via `POST https://api.fish.audio/model`, voice cards with sample playback & state badges
- **Generation Studio** (`/studio`) — model selector (`s2.1-pro` / `s2.1-pro-free`), voice dropdown, volume (−20…+10 dB), speed (0.5–2.0×), loudness + text normalization toggles, **Tag Compatible Mode** with 8 emotion-tag chips inserted at the cursor, wavesurfer.js waveform playback, and `.mp3` download
- **API key management** — global `FISH_API_KEY` env var with optional per-user override stored in Settings

## Getting Started

```bash
npm install
cp .env.example .env.local   # fill in keys
npx prisma generate           # regenerates the TS client into src/generated/prisma
npx prisma db push            # sync schema to Supabase Postgres
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Required environment variables (`.env.local`)

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL (Project Settings → API) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon (public) key — safe for the browser |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service_role key — **server only**, never expose to the browser |
| `DATABASE_URL` | Supabase Postgres **Session pooler** URI (`postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres`) — the direct `db.<ref>.supabase.co` host is IPv6-only and won't work from most networks |
| `FISH_API_KEY` | Fish Audio API key (https://fish.audio → dashboard → API keys) |

Users can also enter their own Fish API key in **Settings** (navbar gear), which overrides `FISH_API_KEY` for their requests.

> Email confirmation is **ON** by default: new users must click the link in their inbox before their first login (UI shows a "check your inbox" state).

## Supabase setup (one-time)

1. Create a project at supabase.com.
2. In **Project Settings → API**, copy the project URL, anon key, and service_role key into `.env.local`.
3. In **Project Settings → Database → Connection strings**, copy the **Session pooler** URI into `DATABASE_URL`.
4. Run `npx prisma db push` — creates `public.User` and `public.Voice`.
5. Optional Google sign-in: enable Google in **Auth → Providers** and it works without code changes.
6. The `voice-samples` Storage bucket is created automatically on first upload (via the service role).

## API Routes

| Route | Purpose |
|---|---|
| `POST /api/voices/clone` | Multipart proxy → Fish Audio `/model` (private, `train_mode=fast`); saves `_id`, uploads the sample to Supabase Storage, stores the row in Postgres |
| `GET /api/voices` | Current user's cloned voices |
| `GET /api/voices/:id/sample` | Redirects to a 1-hour signed URL for the stored reference sample |
| `DELETE /api/voices/:id` | Deletes a voice record + its sample from Storage |
| `POST /api/tts/generate` | JSON → Fish Audio `/v1/tts` (`model: s2.1-pro` header, prosody payload); streams `audio/mpeg` back |
| `GET/PATCH /api/user/apikey` | Read/update the user's personal Fish API key |

All routes authenticate with the Supabase session cookie (`src/lib/auth.ts` → `requireUser`).

## Scripts

```bash
npm run dev    # dev server (Turbopack)
npm run build  # production build
npm run lint   # ESLint
```

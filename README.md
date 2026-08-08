# Klassiq-Klones

Full-stack voice cloning & TTS studio built with **Next.js 16 (App Router)**, TypeScript, Tailwind CSS, and the **Fish Audio `s2.1-pro`** API.

## Features

- **Authentication** — Email/password + Google OAuth (Auth.js v5), protected `/dashboard`, `/clone`, `/studio` routes (`src/proxy.ts`)
- **Instant Voice Cloning** (`/clone`) — live audio recorder (auto-stops at 60s), drag-and-drop upload (`.mp3`/`.wav`/`.m4a`, 10–60s validated), fast-mode training via `POST https://api.fish.audio/model`, voice cards with sample playback & state badges
- **Generation Studio** (`/studio`) — model selector (`s2.1-pro` / `s2.1-pro-free`), voice dropdown, volume (−20…+10 dB), speed (0.5–2.0×), loudness + text normalization toggles, **Tag Compatible Mode** with 8 emotion-tag chips inserted at the cursor, wavesurfer.js waveform playback, and `.mp3` download
- **API key management** — global `FISH_API_KEY` env var with optional per-user override stored in Settings

## Getting Started

```bash
npm install
cp .env.example .env.local   # fill in keys
npx prisma generate           # regenerates the TS client into src/generated/prisma
npx prisma db push            # sync schema to the SQLite db (creates ./dev.db + ./prisma/dev.db)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Required environment variables (`.env.local`)

| Variable | Purpose |
|---|---|
| `AUTH_SECRET` | Auth.js session secret (`openssl rand -base64 32`) |
| `FISH_API_KEY` | Fish Audio API key (https://fish.audio → dashboard → API keys) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Optional — Google sign-in; button auto-hides when empty |
| `DATABASE_URL` | SQLite `file:./dev.db` locally; Postgres URL when migrating to Supabase |

Users can also enter their own Fish API key in **Settings** (navbar gear), which overrides `FISH_API_KEY` for their requests.

## API Routes

| Route | Purpose |
|---|---|
| `POST /api/voices/clone` | Multipart proxy → Fish Audio `/model` (private, `train_mode=fast`); saves `_id` + sample to DB/disk |
| `GET /api/voices` | Current user's cloned voices |
| `GET /api/voices/:id/sample` | Serves the stored reference sample audio |
| `DELETE /api/voices/:id` | Deletes a voice record |
| `POST /api/tts/generate` | JSON → Fish Audio `/v1/tts` (`model: s2.1-pro` header, prosody payload); streams `audio/mpeg` back |
| `GET/PATCH /api/user/apikey` | Read/update the user's personal Fish API key |
| `POST /api/register` | Email/password account creation (bcrypt) |

## Moving to Supabase (Postgres) later

1. Create a Supabase project with its Postgres URL
2. Set `DATABASE_URL` to the Postgres connection string and run `npx prisma db push`
3. For Supabase Auth: swap the Auth.js adapter/providers in `src/lib/auth.ts` (or keep Auth.js with the Postgres adapter — same `next-auth` flow works against Supabase Postgres)

## Scripts

```bash
npm run dev    # dev server (Turbopack)
npm run build  # production build
npm run lint   # ESLint
```
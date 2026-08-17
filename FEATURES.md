# Klassiq-Klones — Feature Guide

Everything new on the platform, where to find it, and how to use it. Live at **www.webdeploy.click**.

---

## 1. Shareable Audio Links

**Where:** Studio → **Generation History** → each audio item has a **link icon** button (next to the delete button).

**How to use:**

1. Generate any audio.
2. Click the link icon — the link is copied to your clipboard automatically.
3. Paste it anywhere: WhatsApp, Discord, email, a client's chat.

**What happens:** Anyone who opens `www.webdeploy.click/s/<token>` sees a clean player page with your audio — no account or login needed. The token is unguessable, so audio is private until you share it.

---

## 2. Voice Landing Pages

**Where:** Clone page → **Your Voices** tab → each voice card has a **link icon** button (next to the delete button).

**How to use:**

1. Click the link icon — the link is copied.
2. Share it — e.g. "Here is my new voice demo".

**What happens:** Opens `www.webdeploy.click/v/<token>` — a dedicated landing page for that voice with a play button. The demo line is generated on the fly, so the page always has fresh audio. Ideal for showing a clone to a client or audience.

---

## 3. Referral Codes

**Where:** Dashboard → **Referral** card (right column, under Activity) and **Settings** dialog → same card.

**How to use:**

1. Your code is auto-generated (format `kx-xxxxxx`) — no setup needed.
2. Copy the invite link and share it.
3. Anyone who signs up **with email** through that link becomes your referral.

**Notes:** Referrals are tracked on the account (no rewards wired up yet — ready for future bonuses). Google sign-ups can't be attributed, so use the email signup for invites.

---

## 4. Batch Multi-Line Generation

**Where:** Studio → **Text Canvas** → **Batch mode** switch above the text area.

**How to use:**

1. Turn **Batch mode** on.
2. Write one line per paragraph — each line becomes a segment of your audio.
3. Click Generate. Lines are processed one by one (up to **20 lines**), with a "Generating line X of Y…" progress indicator.
4. When all lines are done, they're **combined into a single MP3** — one file of the full interaction, with a short pause between lines. It lands in Generation History as one clean entry.

**Great for:** voiceovers, podcast dialogues, ad reads, multi-paragraph narration — a whole script in one run and one file.

**Prefer separate files?** Flip the **"Keep separate files"** switch next to Batch mode — each line then becomes its own history entry instead.

---

## 5. Multi-Voice Scripts

**Where:** Studio → **Text Canvas** → **Batch mode**.

**How to use:** Start any line with a `[voice: Name]` marker to route it to a different clone:

```
[voice: Sarah] Welcome to the show!
[voice: Mike] Thanks for having me.
Welcome back after the break.
```

- Lines **without** a marker use the voice selected at the top of the Studio.
- Voice names match your clones by title, case-insensitively.
- With merge on (default), the whole dialogue comes out as **one combined MP3** — a complete conversation in a single file.

**Great for:** podcast dialogues, character scenes, two-person reads.

---

## 6. Voice Presets

**Where:** Studio → **Presets** section (below the settings panel). Manage/delete in **Settings** dialog → preset list.

**How to use:**

1. Tune the Studio exactly how you like: voice, speed, volume, normalization, emotion/tag mode, expressiveness.
2. Type a name and click **Save** (max **20 presets**).
3. Load any preset from the dropdown — one click restores the voice and every setting.

**Example presets:** "Podcast voice", "YouTube narration", "Dramatic reading", "Fast promo read".

---

## 7. Regenerate

**Where:** Studio → **Generation History** → each item has a **refresh icon** button.

**How to use:** Click regenerate — it re-runs the exact same text and settings and appends **2 new variants** to the same item. Browse variants with the left/right arrows on the player.

**Why:** If a take sounds flat, you get two fresh attempts without retyping. If one variant fails, the other is still returned.

---

## 8. Emotion Tags (incl. Timed Pauses & Emphasis)

**Where:** Studio → **Tag Compatible Mode** panel → expand the tag library with the chevron button.

**What's inside:**

- **Pauses:** `[pause]`, `[long pause]`, `[pause 0.5s]`, `[pause 1s]`, `[pause 2s]` — timed pauses for dramatic pacing.
- **Emphasis:** `[emphasize]` / `[emphasis]` — make the following word land harder.
- **Delivery:** whisper, soft whisper, shouting, screaming, singing, laughing, sighing, crying and more.
- **Emotions:** happy, sad, angry, excited, nervous, sleepy, confused, dramatic and more.
- Search field — type `whisper`, `laugh`, `pause`, etc. to find a tag instantly.

**How to use:**

1. Switch **Tag Compatible Mode** ON (chips are disabled while off).
2. Click a chip — the tag is inserted at your cursor position in the text.
3. Keep one emotion per sentence; tags work best at the start of a sentence.

**Notes:** With **Strong emotions** on, simple tags are auto-intensified (max 3 tags per request). With Tag Compatible Mode off, tags Fish can't render are stripped instead of being spoken literally.

---

## 9. Dark Mode

**Where:** Sidebar bottom → **Dark mode / Light mode** button. Also **Settings** → **Dark mode** switch.

**How it works:** Choice is remembered in your browser; first visit follows your system preference. The whole UI adapts — backgrounds, cards, waveform and the waves backdrop.

---

## 10. Dashboard Analytics

**Where:** Dashboard → **Activity — last 14 days** card.

**What you see:**

- **Generations (30d)** — total audio files generated
- **Words spoken** — total words processed
- **Audio minutes** — estimated from word count
- **14-day bar chart** — hover a bar to see the exact daily count
- **Most used voices** — your top 5 clones by usage

Data is yours only, from `/api/analytics`.

---

## 11. PWA (Installable App)

**Where:** Your browser.

**How to use:**

- **Desktop (Chrome/Edge):** install icon in the address bar, or menu → "Install Klassiq-Klones".
- **Android:** browser menu → "Add to Home screen".
- **iOS (Safari):** Share → "Add to Home Screen".

**What happens:** Launches fullscreen like a native app, with its own icon, splash and theme colors.

---

## 12. Bulk Voice Management — Delete & Export

**Where:** Clone page → **Your Voices** tab → **Select multiple** button.

**How to use:**

1. Click **Select multiple** — checkboxes appear on every card (play/share/delete buttons hide while selecting).
2. Tick the voices you want.
3. Toolbar options:
   - **Select all / Clear all** — bulk tick everything
   - **Export (N)** — downloads a JSON file per voice: title, model, state, creation date, generation count, total words
   - **Delete (N)** — removes the voices plus their generation history and any presets that use them (audio files are cleaned from storage too). Confirmation required.
   - **Cancel** — exit selection mode

---

## Bonus Polish

- **Dashboard audio-bars background** — subtle animated waveform artwork behind the dashboard.
- **Compact voice cards** — denser cards, smaller buttons, "Ready" badge removed (Training/Failed still shown).
- **Clone-page tabs** — "Clone a Voice" / "Your Voices" with a live voice count badge; auto-switches to your voices after cloning.
- **Waves background** — site-wide backdrop (`waves-bg.jpg`, 18% opacity light / 8% dark).
- **Delete all history** — red "Delete all" button in the Generation History header.

---

## Quick Reference — Where Everything Lives

| Feature | Page | Control |
|---|---|---|
| Share audio link | Studio → History | Link icon per item |
| Voice landing page | Clone → Your Voices | Link icon per card |
| Referral code | Dashboard / Settings | Referral card |
| Batch mode | Studio → Text Canvas | Batch mode switch |
| Multi-voice scripts | Studio → Text Canvas | `[voice: Name]` marker |
| Presets | Studio → Presets / Settings | Save + load dropdown |
| Regenerate | Studio → History | Refresh icon per item |
| Emotion tags | Studio → Tag Compatible Mode | Chips + search |
| Dark mode | Sidebar / Settings | Toggle switch |
| Analytics | Dashboard | Activity card |
| PWA install | Browser | Install / Add to Home screen |
| Bulk delete + export | Clone → Your Voices | Select multiple |
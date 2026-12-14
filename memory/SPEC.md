# When is my patée ? — SPEC

Single-pet weekly random planner (French UI). User picks 0–21 patée meals per week (7 days × Matin/Midi/Soir).
A "Tirer au sort" button draws random slots ONCE per calendar week (Mon→Sun, Europe/Paris via APP_TZ default).
After drawing, button is locked until next Monday; count selector disabled while locked. Result shown as 7×3 calendar below.
No history: only the current week's draw is shown. A "Débloquer le tirage (mode test)" footer button resets the current draw.

## Data
Mongo `plans` collection, single doc id="main": {patee_count, week_start (Monday ISO or null), schedule: bool[21] (index = day*3+meal), drawn_at}.

## API (all /api)
- GET /plan → PlanState {patee_count, week_start, week_end, today, today_index, current_slot, locked, next_unlock, schedule|null, drawn_at|null}
- PUT /plan/count {patee_count 0..21} (422 otherwise)
- POST /plan/draw → 409 if already drawn this week
- POST /plan/reset → clears current draw (demo)

No auth.

## Pet profile & daily cap (v2)
- Doc also stores pet_name (default "Mon compagnon"), pet_photo (client-resized 320px JPEG data URL, or null), max_per_day (1..3, default 1).
- PUT /plan/pet {pet_name 1..40 chars, pet_photo data:image/... | null}; header shows name + photo (edit via "Modifier le profil" dialog).
- PUT /plan/max-per-day {1..3} clamps patee_count to max*7. PUT /plan/count rejects > max_per_day*7 (422).
- Count & max-per-day changes return 409 while the week is locked. Draw respects max patées per day.

## Theme (v3)
- `theme` field (ciel|sauge|rose|lavande|peche|menthe, default ciel); PUT /plan/theme (422 on unknown). Header "Couleur" popover switches it.
- Frontend: CSS vars --brand/--brand-hover/--brand-soft overridden by `html[data-theme]`; cached in localStorage "patee-theme" to avoid flash.

## PWA / mobile (v4)
- public/manifest.webmanifest (name "When is my patée ?", short "Ma patée", standalone), icons icon-192/512 + apple-touch-icon, public/sw.js (navigation network-first, /api never cached) registered in main.tsx.
- InstallBanner: Android/Chrome native install button (beforeinstallprompt), iOS "Partager → Sur l'écran d'accueil" hint; dismiss stored in localStorage "patee-install-dismissed".
- Mobile (<md): day tabs (day-tab-{jour}) show one day at a time (default today) with big meal cards; desktop keeps the 7-column grid.

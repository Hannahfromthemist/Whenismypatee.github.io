# When is my pâtée ? — SPEC

Single-pet weekly random planner (French UI). User picks 0–21 pâtée meals per week (7 days × Matin/Midi/Soir).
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

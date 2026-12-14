// Mirrors backend/models/plan.py::ThemeUpdate literal
export type ThemeKey = "ciel" | "sauge" | "rose" | "lavande" | "peche" | "menthe";

// Mirrors backend/models/plan.py::PlanState
export interface PlanState {
  patee_count: number;
  max_per_day: number;
  pet_name: string;
  pet_photo: string | null;
  theme: ThemeKey;
  week_start: string;
  week_end: string;
  today: string;
  today_index: number;
  current_slot: number;
  locked: boolean;
  next_unlock: string;
  schedule: boolean[] | null;
  drawn_at: string | null;
}

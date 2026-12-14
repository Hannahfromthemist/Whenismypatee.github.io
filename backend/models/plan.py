from typing import List, Optional
from pydantic import BaseModel, Field


class PlanState(BaseModel):
    patee_count: int
    week_start: str  # YYYY-MM-DD (Monday)
    week_end: str  # YYYY-MM-DD (Sunday)
    today: str
    today_index: int  # 0 = Monday ... 6 = Sunday
    current_slot: int  # day*3 + meal (0 Matin, 1 Midi, 2 Soir)
    locked: bool
    next_unlock: str  # YYYY-MM-DD (next Monday)
    schedule: Optional[List[bool]] = None  # 21 slots, index = day*3 + meal
    drawn_at: Optional[str] = None


class CountUpdate(BaseModel):
    patee_count: int = Field(ge=0, le=21)

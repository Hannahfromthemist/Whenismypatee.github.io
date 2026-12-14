from typing import List, Literal, Optional
from pydantic import BaseModel, Field


class PlanState(BaseModel):
    patee_count: int
    max_per_day: int  # 1..3 patées max per day
    pet_name: str
    pet_photo: Optional[str] = None  # resized image data URL
    theme: str = "ciel"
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


class MaxPerDayUpdate(BaseModel):
    max_per_day: int = Field(ge=1, le=3)


class ThemeUpdate(BaseModel):
    theme: Literal["ciel", "sauge", "rose", "lavande", "peche", "menthe"]


class PetUpdate(BaseModel):
    pet_name: str = Field(min_length=1, max_length=40)
    pet_photo: Optional[str] = Field(default=None, max_length=600_000)  # data:image/... URL or null to remove

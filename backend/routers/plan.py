import os
import random
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from fastapi import APIRouter, HTTPException

from lib.db import db
from models.plan import CountUpdate, MaxPerDayUpdate, PetUpdate, PlanState, ThemeUpdate

router = APIRouter()

PLAN_ID = "main"
DEFAULT_COUNT = 4
DEFAULT_MAX_PER_DAY = 1
DEFAULT_PET_NAME = "Mon compagnon"


def _now() -> datetime:
    return datetime.now(ZoneInfo(os.environ.get("APP_TZ", "Europe/Paris")))


def _week_info():
    now = _now()
    today = now.date()
    monday = today - timedelta(days=today.weekday())
    sunday = monday + timedelta(days=6)
    meal = 0 if now.hour < 11 else (1 if now.hour < 16 else 2)
    return now, today, monday, sunday, meal


async def _get_doc() -> dict:
    doc = await db.plans.find_one({"id": PLAN_ID}, {"_id": 0})
    if not doc:
        doc = {
            "id": PLAN_ID,
            "patee_count": DEFAULT_COUNT,
            "max_per_day": DEFAULT_MAX_PER_DAY,
            "pet_name": DEFAULT_PET_NAME,
            "pet_photo": None,
            "week_start": None,
            "schedule": None,
            "drawn_at": None,
        }
        await db.plans.insert_one(dict(doc))
    return doc


def _to_state(doc: dict) -> PlanState:
    _, today, monday, sunday, meal = _week_info()
    current = doc.get("week_start") == monday.isoformat() and doc.get("schedule") is not None
    max_per_day = doc.get("max_per_day", DEFAULT_MAX_PER_DAY)
    return PlanState(
        patee_count=min(doc.get("patee_count", DEFAULT_COUNT), max_per_day * 7),
        max_per_day=max_per_day,
        pet_name=doc.get("pet_name") or DEFAULT_PET_NAME,
        pet_photo=doc.get("pet_photo"),
        theme=doc.get("theme") or "ciel",
        week_start=monday.isoformat(),
        week_end=sunday.isoformat(),
        today=today.isoformat(),
        today_index=today.weekday(),
        current_slot=today.weekday() * 3 + meal,
        locked=current,
        next_unlock=(monday + timedelta(days=7)).isoformat(),
        schedule=doc["schedule"] if current else None,
        drawn_at=doc.get("drawn_at") if current else None,
    )


def _random_schedule(count: int, max_per_day: int) -> list[bool]:
    """Pick `count` random slots out of 21 with at most `max_per_day` per day."""
    slots = list(range(21))
    random.shuffle(slots)
    per_day = [0] * 7
    chosen: set[int] = set()
    for s in slots:
        if len(chosen) == count:
            break
        if per_day[s // 3] < max_per_day:
            chosen.add(s)
            per_day[s // 3] += 1
    return [i in chosen for i in range(21)]


async def _ensure_unlocked(doc: dict):
    if _to_state(doc).locked:
        raise HTTPException(status_code=409, detail="Réglages verrouillés jusqu'au prochain tirage.")


@router.get("/plan", response_model=PlanState)
async def get_plan():
    return _to_state(await _get_doc())


@router.put("/plan/count", response_model=PlanState)
async def set_count(body: CountUpdate):
    doc = await _get_doc()
    await _ensure_unlocked(doc)
    max_total = doc.get("max_per_day", DEFAULT_MAX_PER_DAY) * 7
    if body.patee_count > max_total:
        raise HTTPException(status_code=422, detail=f"Maximum {max_total} patées avec la limite par jour actuelle.")
    await db.plans.update_one({"id": PLAN_ID}, {"$set": {"patee_count": body.patee_count}})
    return _to_state(await _get_doc())


@router.put("/plan/max-per-day", response_model=PlanState)
async def set_max_per_day(body: MaxPerDayUpdate):
    doc = await _get_doc()
    await _ensure_unlocked(doc)
    count = min(doc.get("patee_count", DEFAULT_COUNT), body.max_per_day * 7)
    await db.plans.update_one({"id": PLAN_ID}, {"$set": {"max_per_day": body.max_per_day, "patee_count": count}})
    return _to_state(await _get_doc())


@router.put("/plan/pet", response_model=PlanState)
async def set_pet(body: PetUpdate):
    if body.pet_photo is not None and not body.pet_photo.startswith("data:image/"):
        raise HTTPException(status_code=422, detail="Photo invalide.")
    await _get_doc()
    await db.plans.update_one(
        {"id": PLAN_ID}, {"$set": {"pet_name": body.pet_name.strip(), "pet_photo": body.pet_photo}}
    )
    return _to_state(await _get_doc())


@router.put("/plan/theme", response_model=PlanState)
async def set_theme(body: ThemeUpdate):
    await _get_doc()
    await db.plans.update_one({"id": PLAN_ID}, {"$set": {"theme": body.theme}})
    return _to_state(await _get_doc())


@router.post("/plan/draw", response_model=PlanState)
async def draw():
    doc = await _get_doc()
    state = _to_state(doc)
    if state.locked:
        raise HTTPException(status_code=409, detail=f"Tirage déjà effectué cette semaine. Prochain tirage le {state.next_unlock}.")
    schedule = _random_schedule(state.patee_count, state.max_per_day)
    await db.plans.update_one(
        {"id": PLAN_ID},
        {"$set": {"week_start": state.week_start, "schedule": schedule, "drawn_at": datetime.now(timezone.utc).isoformat()}},
    )
    return _to_state(await _get_doc())


@router.post("/plan/reset", response_model=PlanState)
async def reset():
    """Demo/test helper: unlock the draw for the current week."""
    await _get_doc()
    await db.plans.update_one({"id": PLAN_ID}, {"$set": {"week_start": None, "schedule": None, "drawn_at": None}})
    return _to_state(await _get_doc())

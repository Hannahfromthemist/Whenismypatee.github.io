import os
import random
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from fastapi import APIRouter, HTTPException

from lib.db import db
from models.plan import CountUpdate, PlanState

router = APIRouter()

PLAN_ID = "main"
DEFAULT_COUNT = 4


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
        doc = {"id": PLAN_ID, "patee_count": DEFAULT_COUNT, "week_start": None, "schedule": None, "drawn_at": None}
        await db.plans.insert_one(dict(doc))
    return doc


def _to_state(doc: dict) -> PlanState:
    _, today, monday, sunday, meal = _week_info()
    current = doc.get("week_start") == monday.isoformat() and doc.get("schedule") is not None
    return PlanState(
        patee_count=doc.get("patee_count", DEFAULT_COUNT),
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


@router.get("/plan", response_model=PlanState)
async def get_plan():
    return _to_state(await _get_doc())


@router.put("/plan/count", response_model=PlanState)
async def set_count(body: CountUpdate):
    await _get_doc()
    await db.plans.update_one({"id": PLAN_ID}, {"$set": {"patee_count": body.patee_count}})
    return _to_state(await _get_doc())


@router.post("/plan/draw", response_model=PlanState)
async def draw():
    doc = await _get_doc()
    state = _to_state(doc)
    if state.locked:
        raise HTTPException(status_code=409, detail=f"Tirage déjà effectué cette semaine. Prochain tirage le {state.next_unlock}.")
    slots = set(random.sample(range(21), doc.get("patee_count", DEFAULT_COUNT)))
    schedule = [i in slots for i in range(21)]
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

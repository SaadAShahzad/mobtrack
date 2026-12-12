import asyncio
import math
import random
import secrets
import time
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path

from fastapi import Depends, FastAPI, File, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from sqlmodel import Session, SQLModel, create_engine, select

import crowd_model
from models import (utcnow_naive, Alert, BaseStation, Dispatch, Drone, Mob, MobLog, RedZone, Unit, User)
from seed import hash_pw, seed

engine = create_engine("sqlite:///mobtrack.db", connect_args={"check_same_thread": False})

# Annotated photos made by the crowd model are saved here and served at /frames/...
FRAMES_DIR = Path(__file__).parent / "frames"
FRAMES_DIR.mkdir(exist_ok=True)

# mob id -> time until which the real model count is kept (tick() must not overwrite it with fake numbers)
MODEL_LOCK: dict[int, float] = {}


def get_session():
    with Session(engine) as session:
        yield session


# ---------------------------------------------------------------- simulation
def tick():
    """Fake 'live' data until the real model exists: move mobs, drain batteries, raise alerts."""
    with Session(engine) as s:
        zones = {z.id: z for z in s.exec(select(RedZone)).all()}
        for m in s.exec(select(Mob).where(Mob.status == "tracking")).all():
            if MODEL_LOCK.get(m.id, 0) < time.time():   # a count from the real model is kept for 2 minutes
                m.prev_headcount = m.headcount
                m.headcount = max(10, m.headcount + random.randint(-4, 9))
            if m.tx is not None:
                dx, dy = m.tx - m.x, m.ty - m.y
                dist = math.hypot(dx, dy)
                if dist > 6:
                    m.x += dx / dist * 0.4
                    m.y += dy / dist * 0.4
                if m.dest_zone_id:
                    m.eta_min = max(1, round(dist / 7.5))
            s.add(m)
            s.add(MobLog(mob_id=m.id, headcount=m.headcount, x=m.x, y=m.y))
        for d in s.exec(select(Drone)).all():
            if d.status == "active" and random.random() < 0.3:
                d.battery = max(0, d.battery - 1)
                d.minutes_left = max(0, d.battery // 2)
                if d.battery <= 15:
                    d.status, d.task, d.zone = "returning", "Returning to base", "BS-07"
                    s.add(Alert(kind="battery", severity="Medium", title=f"Drone {d.label} low battery",
                                body=f"{d.battery}% left, returning to base.", audience="base",
                                zone_label=d.zone))
            elif d.status == "charging":
                d.battery = min(100, d.battery + 1)
                if d.battery >= 100:
                    d.status, d.task = "standby", "Standby · ready"
            elif d.status == "returning" and random.random() < 0.2:
                d.status, d.task, d.minutes_left, d.battery = "charging", "Charging", None, max(d.battery, 10)
            elif d.status == "enroute" and random.random() < 0.15:
                d.status, d.task = "active", "Covering Sector"
            s.add(d)
        s.commit()


async def sim_loop():
    while True:
        await asyncio.sleep(8)
        try:
            tick()
        except Exception as e:  # keep the simulation alive
            print("tick error:", e)


@asynccontextmanager
async def lifespan(app: FastAPI):
    SQLModel.metadata.create_all(engine)
    with Session(engine) as s:
        seed(s)
    task = asyncio.create_task(sim_loop())
    yield
    task.cancel()


app = FastAPI(title="MobTrack API", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
app.mount("/frames", StaticFiles(directory=FRAMES_DIR), name="frames")


# ---------------------------------------------------------------- auth
class LoginIn(BaseModel):
    role: str
    id_a: str
    id_b: str
    password: str


def current_user(authorization: str = Header(default=""), session: Session = Depends(get_session)) -> User:
    token = authorization.removeprefix("Bearer ").strip()
    user = session.exec(select(User).where(User.token == token)).first() if token else None
    if not user:
        raise HTTPException(401, "Not signed in")
    return user


def need(*roles):
    def check(user: User = Depends(current_user)):
        if user.role not in roles:
            raise HTTPException(403, "Not allowed for this role")
        return user
    return check


def user_out(u: User):
    return {"id": u.id, "role": u.role, "name": u.name, "ident_a": u.ident_a, "ident_b": u.ident_b,
            "unit_id": u.unit_id, "base_station_id": u.base_station_id}


@app.post("/auth/login")
def login(body: LoginIn, session: Session = Depends(get_session)):
    u = session.exec(select(User).where(User.role == body.role, User.ident_a == body.id_a.strip(),
                                        User.ident_b == body.id_b.strip())).first()
    if not u or u.password_hash != hash_pw(body.password):
        raise HTTPException(401, "Wrong credentials")
    u.token = secrets.token_hex(16)
    session.add(u)
    session.commit()
    return {"token": u.token, "user": user_out(u)}


@app.get("/me")
def me(user: User = Depends(current_user)):
    return user_out(user)


# ---------------------------------------------------------------- drones
def drone_out(d: Drone, session: Session):
    mob = session.get(Mob, d.mob_id) if d.mob_id else None
    out = d.model_dump()
    out["mob_label"] = mob.label if mob else None
    return out


@app.get("/drones")
def list_drones(session: Session = Depends(get_session), user: User = Depends(need("base", "police"))):
    return [drone_out(d, session) for d in session.exec(select(Drone).order_by(Drone.label)).all()]


@app.get("/summary")
def summary(session: Session = Depends(get_session), user: User = Depends(need("base", "police"))):
    drones = session.exec(select(Drone)).all()
    covering = [d for d in drones if d.status == "active"]
    away = [d for d in drones if d.status in ("returning", "enroute")]
    at_base = [d for d in drones if d.status in ("charging", "standby")]
    gaps = session.exec(select(Alert).where(Alert.kind == "coverage", Alert.resolved == False)).all()  # noqa: E712
    return {"total": len(drones),
            "covering": [d.label for d in covering], "away": [d.label for d in away],
            "at_base": [f"{d.label} {d.status}" for d in at_base],
            "airborne": len(covering) + len(away),
            "gaps": [{"alert_id": g.id, "zone_id": g.zone_id, "zone": g.zone_label} for g in gaps]}


class DroneIn(BaseModel):
    label: str


@app.post("/drones")
def add_drone(body: DroneIn, session: Session = Depends(get_session), user: User = Depends(need("base"))):
    d = Drone(label=body.label.strip().upper(), base_station_id=user.base_station_id, status="standby",
              battery=100, zone="BS-07", task="Standby · ready", x=12, y=90)
    session.add(d)
    session.commit()
    session.refresh(d)
    return drone_out(d, session)


class LaunchIn(BaseModel):
    zone_id: int


@app.post("/drones/{drone_id}/launch")
def launch_drone(drone_id: int, body: LaunchIn, session: Session = Depends(get_session),
                 user: User = Depends(need("base"))):
    d = session.get(Drone, drone_id)
    zone = session.get(RedZone, body.zone_id)
    if not d or not zone:
        raise HTTPException(404, "Drone or zone not found")
    if d.status != "standby":
        raise HTTPException(400, "Only a standby drone can be launched")
    d.status, d.zone, d.task = "enroute", zone.name, f"Launching to {zone.name}"
    d.minutes_left, d.x, d.y = d.battery // 2, zone.x, zone.y
    session.add(d)
    for a in session.exec(select(Alert).where(Alert.kind == "coverage", Alert.zone_id == zone.id,
                                              Alert.resolved == False)).all():  # noqa: E712
        a.resolved, a.outcome = True, "Drone assigned"
        session.add(a)
    session.commit()
    return drone_out(d, session)


@app.post("/drones/{drone_id}/return")
def return_drone(drone_id: int, session: Session = Depends(get_session), user: User = Depends(need("base"))):
    d = session.get(Drone, drone_id)
    if not d:
        raise HTTPException(404, "Drone not found")
    d.status, d.task, d.zone, d.mob_id = "returning", "Returning to base", "BS-07", None
    d.minutes_left = 2
    session.add(d)
    session.commit()
    return drone_out(d, session)


# ---------------------------------------------------------------- mobs & zones
def mob_out(m: Mob, session: Session):
    out = m.model_dump()
    drone = session.get(Drone, m.drone_id) if m.drone_id else None
    zone = session.get(RedZone, m.dest_zone_id) if m.dest_zone_id else None
    out["drone_label"] = drone.label if drone else None
    out["dest_zone"] = zone.name if zone else None
    out["parent_label"] = session.get(Mob, m.parent_id).label if m.parent_id else None
    out["change"] = m.headcount - m.prev_headcount
    return out


@app.get("/mobs")
def list_mobs(session: Session = Depends(get_session), user: User = Depends(current_user)):
    return [mob_out(m, session) for m in session.exec(select(Mob).order_by(Mob.label)).all()]


@app.get("/mobs/{mob_id}")
def get_mob(mob_id: int, session: Session = Depends(get_session), user: User = Depends(current_user)):
    m = session.get(Mob, mob_id)
    if not m:
        raise HTTPException(404, "Mob not found")
    logs = session.exec(select(MobLog).where(MobLog.mob_id == mob_id).order_by(MobLog.ts.desc()).limit(30)).all()
    out = mob_out(m, session)
    out["log"] = [{"ts": l.ts, "headcount": l.headcount} for l in reversed(logs)]
    first = out["log"][0]["headcount"] if out["log"] else m.headcount
    out["change_window"] = m.headcount - first
    return out


# ---------------------------------------------------------------- crowd model
@app.get("/model/status")
def model_status(user: User = Depends(current_user)):
    """Which model packages are installed (the app shows this so you know what will run)."""
    return crowd_model.status()


@app.post("/mobs/{mob_id}/analyze")
def analyze_mob(mob_id: int, file: UploadFile = File(...), session: Session = Depends(get_session),
                user: User = Depends(need("base", "police"))):
    """Upload a drone photo or video: the model counts the people and the mob's headcount is updated.
    (A plain `def`, not `async def`, so FastAPI runs this slow job in a worker thread and the app stays responsive.)"""
    m = session.get(Mob, mob_id)
    if not m:
        raise HTTPException(404, "Mob not found")
    try:
        result = crowd_model.analyze(file.file.read())
    except ValueError as e:                      # unreadable file
        raise HTTPException(400, str(e))
    except RuntimeError as e:                    # model packages missing
        raise HTTPException(503, str(e))
    previous = m.headcount
    m.prev_headcount, m.headcount = previous, result["count"]
    session.add(m)
    session.add(MobLog(mob_id=m.id, headcount=m.headcount, x=m.x, y=m.y))
    session.commit()
    MODEL_LOCK[m.id] = time.time() + 120          # keep this real count for 2 minutes
    (FRAMES_DIR / f"mob_{m.id}.jpg").write_bytes(result["jpeg"])
    return {"count": result["count"], "previous": previous, "engine": result["engine"],
            "annotated_url": f"/frames/mob_{m.id}.jpg?t={int(time.time())}"}


@app.get("/zones")
def list_zones(session: Session = Depends(get_session), user: User = Depends(current_user)):
    return session.exec(select(RedZone)).all()


class ZoneIn(BaseModel):
    name: str
    kind: str = "red"
    x: float
    y: float


@app.post("/zones")
def add_zone(body: ZoneIn, session: Session = Depends(get_session), user: User = Depends(need("police"))):
    z = RedZone(name=body.name, kind=body.kind, x=body.x, y=body.y, created_by=user.id)
    session.add(z)
    session.commit()
    session.refresh(z)
    return z


@app.get("/risk")
def risk(session: Session = Depends(get_session), user: User = Depends(need("police", "base"))):
    """Rule-based convergence check: mobs heading to the same zone are summed."""
    by_zone: dict[int, list[Mob]] = {}
    for m in session.exec(select(Mob).where(Mob.status == "tracking")).all():
        if m.dest_zone_id:
            by_zone.setdefault(m.dest_zone_id, []).append(m)
    out = []
    for zid, mobs in by_zone.items():
        zone = session.get(RedZone, zid)
        combined = sum(m.headcount for m in mobs)
        eta = min(m.eta_min or 99 for m in mobs)
        level = "Critical" if (len(mobs) > 1 and eta <= 10) else ("Elevated" if combined > 150 else "Normal")
        out.append({"zone_id": zid, "zone": zone.name, "level": level, "combined": combined, "eta_min": eta,
                    "recommended_officers": max(1, math.ceil(combined / 50)),
                    "mobs": [{"id": m.id, "label": m.label, "headcount": m.headcount, "direction": m.direction}
                             for m in mobs]})
    out.sort(key=lambda r: {"Critical": 0, "Elevated": 1, "Normal": 2}[r["level"]])
    return out


# ---------------------------------------------------------------- alerts & history
@app.get("/alerts")
def list_alerts(session: Session = Depends(get_session), user: User = Depends(need("base", "police"))):
    audience = "police" if user.role == "police" else "base"
    rows = session.exec(select(Alert).where(Alert.audience == audience, Alert.resolved == False)  # noqa: E712
                        .order_by(Alert.created_at.desc())).all()
    order = {"High": 0, "Medium": 1, "Low": 2}
    return sorted(rows, key=lambda a: order[a.severity])


@app.post("/alerts/{alert_id}/resolve")
def resolve_alert(alert_id: int, session: Session = Depends(get_session),
                  user: User = Depends(need("base", "police"))):
    a = session.get(Alert, alert_id)
    if not a:
        raise HTTPException(404, "Alert not found")
    a.resolved, a.outcome = True, a.outcome or "Dismissed"
    session.add(a)
    session.commit()
    return a


@app.get("/history")
def history(q: str = "", session: Session = Depends(get_session), user: User = Depends(need("base", "police"))):
    rows = session.exec(select(Alert).where(Alert.resolved == True).order_by(Alert.created_at.desc())).all()  # noqa: E712
    ql = q.lower().strip()
    return [a for a in rows if not ql or ql in a.title.lower() or ql in a.zone_label.lower()]


# ---------------------------------------------------------------- units
@app.get("/units")
def list_units(session: Session = Depends(get_session), user: User = Depends(need("police", "base"))):
    return session.exec(select(Unit).order_by(Unit.id)).all()


@app.get("/stations")
def stations(session: Session = Depends(get_session), user: User = Depends(need("police", "base"))):
    units = session.exec(select(Unit)).all()
    names = ["Central", "North", "Riverside"]
    return [{"name": n, "units": len([u for u in units if u.station == n]),
             "officers": sum(u.officers for u in units if u.station == n), "capacity": 12,
             "shift": "Day shift 08:00–16:00"} for n in names]


class ReassignIn(BaseModel):
    station: str
    sector: str


@app.post("/units/{unit_id}/reassign")
def reassign(unit_id: int, body: ReassignIn, session: Session = Depends(get_session),
             user: User = Depends(need("police"))):
    u = session.get(Unit, unit_id)
    if not u:
        raise HTTPException(404, "Unit not found")
    u.station, u.sector = body.station, body.sector
    session.add(u)
    session.commit()
    return u


@app.post("/units/{unit_id}/return")
def return_unit(unit_id: int, session: Session = Depends(get_session), user: User = Depends(need("police"))):
    u = session.get(Unit, unit_id)
    if not u:
        raise HTTPException(404, "Unit not found")
    u.status, u.sector, u.eta_min = "returning", u.station, 4
    session.add(u)
    session.commit()
    return u


class ContactIn(BaseModel):
    kind: str = "radio"          # radio | message
    message: str = ""


@app.post("/units/{unit_id}/contact")
def contact_unit(unit_id: int, body: ContactIn, user: User = Depends(current_user)):
    # Placeholder: real radio / messaging integration comes later.
    return {"ok": True, "channel": "Radio channel 07", "kind": body.kind, "sent_at": utcnow_naive()}


# ---------------------------------------------------------------- dispatch
class DispatchIn(BaseModel):
    zone_id: int
    unit_ids: list[int]
    alert_id: int | None = None
    priority: str = "High"
    instructions: str = ""


def dispatch_out(d: Dispatch, session: Session):
    unit, zone = session.get(Unit, d.unit_id), session.get(RedZone, d.zone_id)
    out = d.model_dump()
    out.update(unit_name=unit.name, unit_type=unit.type, callsign=unit.callsign, zone=zone.name,
               zone_x=zone.x, zone_y=zone.y)
    return out


@app.post("/dispatches")
def create_dispatch(body: DispatchIn, session: Session = Depends(get_session),
                    user: User = Depends(need("police"))):
    if not body.unit_ids:
        raise HTTPException(400, "Select at least one unit")
    zone = session.get(RedZone, body.zone_id)
    if not zone:
        raise HTTPException(404, "Zone not found")
    made = []
    for uid in body.unit_ids:
        u = session.get(Unit, uid)
        if not u or u.status != "available":
            raise HTTPException(400, f"Unit {uid} is not available")
        d = Dispatch(zone_id=zone.id, unit_id=u.id, alert_id=body.alert_id, officers=u.officers,
                     priority=body.priority, instructions=body.instructions, created_by=user.id)
        u.status, u.sector = "assigned", zone.name
        session.add_all([d, u])
        made.append(d)
    if body.alert_id and (a := session.get(Alert, body.alert_id)):
        a.resolved, a.outcome, a.officers = True, "Dispatched", sum(d.officers for d in made)
        session.add(a)
    session.commit()
    for d in made:
        session.refresh(d)
    return [dispatch_out(d, session) for d in made]


@app.get("/dispatches")
def list_dispatches(session: Session = Depends(get_session), user: User = Depends(need("police", "base"))):
    rows = session.exec(select(Dispatch).order_by(Dispatch.created_at.desc())).all()
    return [dispatch_out(d, session) for d in rows]


@app.get("/dispatches/mine")
def my_dispatch(session: Session = Depends(get_session), user: User = Depends(need("officer"))):
    d = session.exec(select(Dispatch).where(Dispatch.unit_id == user.unit_id)
                     .order_by(Dispatch.created_at.desc())).first()
    unit = session.get(Unit, user.unit_id)
    if not d:
        return {"unit": unit, "dispatch": None}
    out = dispatch_out(d, session)
    mobs = [mob_out(m, session) for m in session.exec(select(Mob).where(Mob.dest_zone_id == d.zone_id)).all()]
    return {"unit": unit, "dispatch": out, "mobs": mobs,
            "combined": sum(m["headcount"] for m in mobs), "eta_min": min([m["eta_min"] or 99 for m in mobs] or [0])}


class StatusIn(BaseModel):
    status: str  # acknowledged | arrived


@app.post("/dispatches/{dispatch_id}/status")
def set_dispatch_status(dispatch_id: int, body: StatusIn, session: Session = Depends(get_session),
                        user: User = Depends(need("officer"))):
    d = session.get(Dispatch, dispatch_id)
    if not d or d.unit_id != user.unit_id:
        raise HTTPException(404, "Dispatch not found")
    if body.status not in ("acknowledged", "arrived"):
        raise HTTPException(400, "Bad status")
    d.status = body.status
    session.add(d)
    session.commit()
    session.refresh(d)
    return dispatch_out(d, session)


@app.post("/sim/tick")
def manual_tick(user: User = Depends(current_user)):
    tick()
    return {"ok": True}

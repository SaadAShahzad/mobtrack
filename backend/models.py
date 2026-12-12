from datetime import datetime, timezone
from pydantic import NaiveDatetime
from sqlmodel import SQLModel, Field


def utcnow_naive() -> datetime:
    # newer SQLModel rejects naive datetimes unless the field is NaiveDatetime; we store naive UTC
    return datetime.now(timezone.utc).replace(tzinfo=None)


class BaseStation(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    callsign: str
    name: str
    sector: str


class Unit(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    name: str                      # "Unit 12"
    type: str                      # "Sector 7 patrol"
    callsign: str                  # "U12"
    officers: int
    station: str                   # Central / North / Riverside
    sector: str
    status: str = "available"      # available | assigned | returning
    eta_min: int = 5
    lead: str = ""


class User(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    role: str                      # base | police | officer
    name: str
    ident_a: str                   # BS id / station id / badge number
    ident_b: str                   # operator id / badge / unit call sign
    password_hash: str
    token: str | None = None
    base_station_id: int | None = Field(default=None, foreign_key="basestation.id")
    unit_id: int | None = Field(default=None, foreign_key="unit.id")


class RedZone(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    name: str
    kind: str = "red"              # red (no-go) | watch
    x: float                       # map coordinates 0-100 (swap for lat/lng later)
    y: float
    w: float = 14
    h: float = 12
    created_by: int | None = Field(default=None, foreign_key="user.id")


class Drone(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    label: str                     # D1
    base_station_id: int | None = Field(default=None, foreign_key="basestation.id")
    status: str = "standby"        # active | returning | charging | standby | enroute
    battery: int = 100
    minutes_left: int | None = None
    zone: str = "BS-07"
    task: str = "Idle"
    x: float = 10
    y: float = 90
    mob_id: int | None = None      # mob being monitored (no FK: Drone<->Mob would be circular)


class Mob(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    label: str                     # "A", "A.1", "B"
    parent_id: int | None = Field(default=None, foreign_key="mob.id")
    headcount: int
    prev_headcount: int = 0
    direction: str = "N"
    status: str = "tracking"       # tracking | split | dispersed
    x: float
    y: float
    tx: float | None = None        # target point
    ty: float | None = None
    dest_zone_id: int | None = Field(default=None, foreign_key="redzone.id")
    eta_min: int | None = None
    sector: str = ""
    drone_id: int | None = Field(default=None, foreign_key="drone.id")
    tracked_since: NaiveDatetime = Field(default_factory=utcnow_naive)


class MobLog(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    mob_id: int = Field(foreign_key="mob.id")
    headcount: int
    x: float
    y: float
    ts: NaiveDatetime = Field(default_factory=utcnow_naive)


class Alert(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    kind: str                      # convergence | growth | battery | coverage | charging
    severity: str                  # High | Medium | Low
    title: str
    body: str
    audience: str                  # police | base
    mob_id: int | None = Field(default=None, foreign_key="mob.id")
    zone_id: int | None = Field(default=None, foreign_key="redzone.id")
    resolved: bool = False
    zone_label: str = ""
    peak_size: int | None = None
    officers: int | None = None
    outcome: str | None = None     # Dispersed | No action | Handed over | Dispatched
    created_at: NaiveDatetime = Field(default_factory=utcnow_naive)


class Dispatch(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    zone_id: int = Field(foreign_key="redzone.id")
    unit_id: int = Field(foreign_key="unit.id")
    alert_id: int | None = Field(default=None, foreign_key="alert.id")
    officers: int = 0
    priority: str = "High"
    instructions: str = ""
    status: str = "sent"           # sent | acknowledged | arrived
    created_by: int | None = Field(default=None, foreign_key="user.id")
    created_at: NaiveDatetime = Field(default_factory=utcnow_naive)

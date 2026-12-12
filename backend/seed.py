"""Demo data that mirrors the Figma screens. Runs once when the DB is empty."""
import hashlib
import random
from datetime import datetime, timedelta
from sqlmodel import Session, select

from models import (utcnow_naive, Alert, BaseStation, Drone, Mob, MobLog, RedZone, Unit, User)


def hash_pw(pw: str) -> str:
    return hashlib.sha256(pw.encode()).hexdigest()


def seed(session: Session):
    if session.exec(select(User)).first():
        return
    now = utcnow_naive()

    bs = BaseStation(callsign="BS-07", name="Civic Road launch pad", sector="Sector 7")
    session.add(bs)

    units = [
        Unit(name="Unit 12", type="Sector 7 patrol", callsign="U12", officers=4, station="Central",
             sector="Sector 7-A", status="available", eta_min=2, lead="Sgt. Ali Khan"),
        Unit(name="Unit 5", type="Rapid response", callsign="U05", officers=3, station="North",
             sector="North", status="available", eta_min=5, lead="Insp. Raza"),
        Unit(name="Unit 9", type="Crowd control", callsign="U09", officers=6, station="Riverside",
             sector="Riverside", status="available", eta_min=9, lead="Insp. Malik"),
        Unit(name="Unit 3", type="Traffic support", callsign="U03", officers=4, station="Central",
             sector="7-C", status="assigned", eta_min=0, lead="Sgt. Hamid"),
        Unit(name="Unit 8", type="Area patrol", callsign="U08", officers=3, station="North",
             sector="7-B", status="assigned", eta_min=0, lead="Sgt. Noor"),
        Unit(name="Unit 14", type="Patrol support", callsign="U14", officers=5, station="Central",
             sector="Central", status="returning", eta_min=4, lead="Insp. Shah"),
    ]
    session.add_all(units)
    session.commit()
    session.refresh(bs)
    u12 = units[0]

    session.add_all([
        User(role="base", name="Operator 0417", ident_a="BS-07", ident_b="OP-0417",
             password_hash=hash_pw("demo123"), base_station_id=bs.id),
        User(role="police", name="Station Officer", ident_a="PST-042", ident_b="B-5502",
             password_hash=hash_pw("demo123")),
        User(role="officer", name="Sgt. Ali Khan", ident_a="B-7741", ident_b="U12",
             password_hash=hash_pw("demo123"), unit_id=u12.id),
    ])

    z7c = RedZone(name="Red Zone 7-C", kind="red", x=60, y=44, w=15, h=13)
    z4 = RedZone(name="Zone 4", kind="watch", x=6, y=44, w=15, h=13)
    session.add_all([z7c, z4])
    session.commit()
    session.refresh(z7c)
    session.refresh(z4)

    drones = [
        Drone(label="D1", base_station_id=bs.id, status="active", battery=82, minutes_left=41,
              zone="Sector 7-A", task="Covering Mob A", x=34, y=60),
        Drone(label="D2", base_station_id=bs.id, status="returning", battery=14, minutes_left=2,
              zone="BS-07", task="Returning to base", x=38, y=70),
        Drone(label="D3", base_station_id=bs.id, status="active", battery=67, minutes_left=29,
              zone="Sector 7-C", task="Covering Mob B", x=80, y=34),
        Drone(label="D4", base_station_id=bs.id, status="charging", battery=38,
              zone="BS-07", task="Charging", x=10, y=90),
        Drone(label="D5", base_station_id=bs.id, status="enroute", battery=96, minutes_left=54,
              zone="Sector 7-B", task="Replacing D2", x=20, y=80),
        Drone(label="D6", base_station_id=bs.id, status="standby", battery=100,
              zone="BS-07", task="Standby · ready", x=12, y=90),
    ]
    session.add_all(drones)
    session.commit()
    for d in drones:
        session.refresh(d)
    d1, d2, d3 = drones[0], drones[1], drones[2]

    a = Mob(label="A", headcount=340, prev_headcount=278, direction="SW", status="split",
            x=30, y=62, sector="Sector 7-A", drone_id=d1.id, tracked_since=now - timedelta(minutes=16))
    session.add(a)
    session.commit()
    session.refresh(a)
    a1 = Mob(label="A.1", parent_id=a.id, headcount=140, prev_headcount=100, direction="N→S",
             x=44, y=22, tx=62, ty=46, dest_zone_id=z7c.id, eta_min=4, sector="Sector 7-A", drone_id=d1.id)
    a2 = Mob(label="A.2", parent_id=a.id, headcount=190, prev_headcount=170, direction="SE",
             x=40, y=66, tx=58, ty=88, sector="Sector 7-A", drone_id=d1.id)
    b = Mob(label="B", headcount=210, prev_headcount=150, direction="E→W", x=84, y=30,
            tx=68, ty=44, dest_zone_id=z7c.id, eta_min=4, sector="Sector 7-C", drone_id=d3.id)
    session.add_all([a1, a2, b])
    session.commit()
    for m in (a, a1, a2, b):
        session.refresh(m)
    d1.mob_id = a.id
    d3.mob_id = b.id
    session.add_all([d1, d3])

    for m in (a, a1, a2, b):
        for i in range(10):
            f = (i + 1) / 10
            session.add(MobLog(mob_id=m.id, headcount=int(m.prev_headcount + (m.headcount - m.prev_headcount) * f),
                               x=m.x, y=m.y, ts=now - timedelta(minutes=(10 - i) * 2)))

    session.add_all([
        Alert(kind="convergence", severity="High", title="Convergence risk — A.1 × B",
              body="Two mobs (~350 people combined) reach the Sector 7-C bottleneck in about 4 minutes.",
              audience="police", zone_id=z7c.id, mob_id=a1.id, zone_label="Sector 7-C", peak_size=350),
        Alert(kind="growth", severity="High", title="Mob B rapid growth",
              body="Crowd size up 40% in the last 5 minutes near the Sector 7-C entrance.",
              audience="police", zone_id=z7c.id, mob_id=b.id, zone_label="Sector 7-C", peak_size=210),
        Alert(kind="battery", severity="Medium", title="Drone D2 low battery",
              body="14% left, returning to base. Substitute D5 is on the way, ETA 3 minutes.",
              audience="base", zone_label="Sector 7-A"),
        Alert(kind="coverage", severity="Low", title="Coverage gap — Zone 4",
              body="No drone assigned. Last reading showed low density.",
              audience="base", zone_id=z4.id, zone_label="Zone 4"),
        Alert(kind="charging", severity="Low", title="Drone D4 charging",
              body="About 22 minutes until fully charged.", audience="base", zone_label="BS-07"),
    ])

    def past(days_ago, hour, minute, title, kind, aud, zone, peak, off, outcome):
        session.add(Alert(kind=kind, severity="High", title=title, body="", audience=aud, resolved=True,
                          zone_label=zone, peak_size=peak, officers=off, outcome=outcome,
                          created_at=datetime(2026, 9, 26 - days_ago, hour, minute)))

    past(0, 18, 42, "Convergence — Mob C × D", "convergence", "police", "Sector 3-A", 410, 8, "Dispersed")
    past(1, 21, 10, "Rapid growth — Mob A", "growth", "police", "Sector 7-A", 290, 5, "Dispersed")
    past(1, 14, 5, "Coverage gap", "coverage", "base", "Zone 4", None, 0, "No action")
    past(2, 9, 33, "Convergence — A.1 × A.2", "convergence", "police", "Sector 7-C", 180, 4, "Dispersed")
    past(3, 17, 20, "Rapid growth — Mob B", "growth", "police", "Sector 5", 240, 5, "Dispersed")
    past(4, 12, 48, "Drone D3 low battery", "battery", "base", "Sector 7-C", None, 0, "Handed over")
    session.commit()

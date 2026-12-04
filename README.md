# MobTrack (FYP prototype, ~60% functional)


Figma file (view and inspect): https://www.figma.com/design/oUACtvQPPkQ3RCVLVI3K7b/2023-ARID-3887-SAAD-ABDULLAH-SHAHZAD-s-team-library--Copy-?t=76DTNeeALkkl0uPi-1


Drone-footage crowd monitoring. React (Vite, .jsx) frontend + FastAPI/SQLModel/SQLite backend.
Three roles: **base station**, **police station**, **field officer**. Crowd/drone data is simulated
(`tick()` in `backend/main.py`) until the ML model replaces it next semester.

## Run it (two terminals)

```bash
# 1) backend  → http://127.0.0.1:8000  (API docs at /docs)
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload

# 2) frontend → http://localhost:5173
cd frontend
npm install
npm run dev
```

The first start creates `backend/mobtrack.db` and fills it with demo data. Delete that file to reset.
Open on a phone-sized window (or Chrome DevTools device mode) to match the Figma screens.

## Demo logins (password `demo123`)

| Role | Field 1 | Field 2 |
|---|---|---|
| Base station | BS-07 | OP-0417 |
| Police station | PST-042 | B-5502 |
| Field officer | B-7741 | U12 |

## End-to-end demo

1. Police: Dashboard shows A.1 × B converging on Red Zone 7-C → **Choose units & dispatch** → select Unit 12 (+ Unit 5) → Confirm.
2. Field officer (second browser/incognito): My Assignment shows Unit 12's dispatch → Acknowledge → Mark arrival.
3. Base station: Dashboard → launch standby drone D6 to Zone 4 (closes the coverage gap); Return an active drone.
4. Police: Units & stations shows the dispatch; History lists closed alerts.

## Layout

- `backend/models.py` tables from the ERD (BaseStation, Drone, Mob + parent split, RedZone, Alert, Unit, Dispatch, MobLog, User)
- `backend/main.py` all routes + simulation; `backend/seed.py` demo data
- `frontend/src/pages/*.jsx` one page per screen; `components/MapView.jsx` is an SVG stand-in for Google Maps

## Not done yet (next)

Real drone video/model feed, Google Maps, push notifications, WebSockets (polling every 8 s now), password hashing with salt/JWT, tests.

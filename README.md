# MobTrack (FYP prototype, ~60% functional)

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
- `frontend/src/pages/*.jsx` one page per screen; `components/MapView.jsx` picks the map (OpenStreetMap, Google or SVG)

## Map (OpenStreetMap by default, Google optional)

`MapView.jsx` is the only map component the pages use. It picks one of three maps:

1. **OpenStreetMap** (`OsmMap.jsx`): the normal map. Free, no key, no card. Needs internet for the map tiles.
2. **Google Maps** (`GoogleMap.jsx`): used only if `frontend/.env` has `VITE_GOOGLE_MAPS_KEY=...` and Google accepts it.
3. **SVG map** (`SvgMap.jsx`): drawn by us, shown automatically when there is no internet, so the demo never breaks.

After pulling this version run `npm install` once in `frontend/` (it adds the `leaflet` package).

To place the demo in your own city, change `TOP_LEFT` in `frontend/src/geo.js` (the one place that turns the
0-100 grid into latitude / longitude).

For a Google key: console.cloud.google.com -> create a project -> enable **Maps JavaScript API** -> Credentials ->
API key (billing card required), paste after `VITE_GOOGLE_MAPS_KEY=` in `.env`, restart `npm run dev`.

How it fits together: `MapView` (chooses) -> `OsmMap` / `GoogleMap` / `SvgMap` (draws) -> `geo.js` (grid to lat/lng).

## Crowd model (counts people in a drone photo or video)

`backend/crowd_model.py` finds every person in a photo with a small pretrained detector (YOLOv8 nano) and counts
the boxes. If YOLO is not installed it falls back to OpenCV's built-in detector. It is not accurate on very dense
crowds, but it is real and it runs on a laptop CPU.

1. Install once (a big download): `cd backend`, activate the venv, then `pip install -r requirements.txt`
   (this now includes `python-multipart`) and `pip install -r requirements-model.txt`.
2. Restart the backend. The first count downloads the 6 MB YOLO weights (needs internet once), then it works offline.
3. In the app, open a mob (tap it on the map, or use the Drone Feeds page) and press **Count people**. Pick a
   crowd photo or an MP4 from `backend/samples/`.
4. The mob's headcount changes to the model's count, the picture shows a box around each person, and the new
   number feeds the risk rules (combined size, recommended officers) and the dispatch screens. The model count is
   kept for 2 minutes before the simulator starts moving the numbers again.

Where it lives: `crowd_model.py` (the model), `POST /mobs/{id}/analyze` and `GET /model/status` in `main.py`,
`frontend/src/components/AnalyzeBox.jsx` (the button). Annotated pictures are saved in `backend/frames/`.

## Not done yet (next)

A model trained for dense drone crowds, live video streaming, push notifications, WebSockets (polling every 8 s now), password hashing with salt/JWT, tests.

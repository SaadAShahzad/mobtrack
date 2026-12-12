# MobTrack: handoff for the React Native and SwiftUI frontends

MobTrack is a drone-footage crowd monitoring system. The backend (FastAPI + SQLite) is done and shared.
Each team member builds the same screens in their own frontend: React JS (done, in `frontend/`), React Native, SwiftUI.
Do NOT change the backend without telling Saad. It is the shared contract.

## 1. Run the backend

Needs Python 3.11+.
```
cd backend
python -m venv .venv
.venv\Scripts\activate        # Windows        (Mac: source .venv/bin/activate)
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```
Check http://127.0.0.1:8000/docs: it lists every route and lets you try them. First start creates `mobtrack.db` with demo data (delete the file to reset).

## 2. Base URL per platform

| Where the app runs | Base URL |
|---|---|
| iOS Simulator (Mac) | http://127.0.0.1:8000 |
| Android emulator | http://10.0.2.2:8000 |
| Real phone | http://<laptop LAN IP>:8000 (same Wi-Fi; allow port 8000 in the firewall) |

iOS blocks plain http by default: for dev add an App Transport Security exception for the host (Info.plist `NSAppTransportSecurity`).
The React web app uses a Vite proxy (`/api` -> :8000); native apps call the base URL directly (no `/api` prefix).

## 3. Auth

`POST /auth/login` with `{"role","id_a","id_b","password"}` returns `{"token","user"}`.
Send `Authorization: Bearer <token>` on every other request. A 401 means log in again; a 403 means wrong role.
Password for all demo users is `demo123`.

| role | id_a | id_b |
|---|---|---|
| base | BS-07 | OP-0417 |
| police | PST-042 | B-5502 |
| officer | B-7741 | U12 |

## 4. Endpoints (JSON in / JSON out)

| Method + path | Roles | Body / notes |
|---|---|---|
| POST /auth/login | all | see above |
| GET /me | all | current user |
| GET /summary | base, police | drone counts (`total, covering[], away[], at_base[], airborne, gaps[]`) |
| GET /drones | base, police | list with `status, battery, minutes_left, zone, task, mob_label` |
| POST /drones | base | `{label}` adds a standby drone |
| POST /drones/{id}/launch | base | `{zone_id}` (drone must be `standby`) |
| POST /drones/{id}/return | base | none |
| GET /mobs, GET /mobs/{id} | all | detail adds `log[]` (headcount over time), `change_window`, `dest_zone`, `drone_label` |
| GET /zones | all | `x,y,w,h` on a 0-100 map grid, `kind` red or watch |
| GET /risk | base, police | convergence per zone: `level, combined, eta_min, recommended_officers, mobs[]` |
| GET /alerts | base, police | police see crowd alerts, base sees drone/coverage alerts |
| POST /mobs/{id}/analyze | base, police | multipart form with `file` (photo or video). Runs the crowd model, updates the headcount, returns `{count, previous, engine, annotated_url}`. The picture is at `{base url}{annotated_url}` |
| GET /model/status | all | which model packages are installed |
| POST /alerts/{id}/resolve | base, police | dismiss |
| GET /history?q= | base, police | resolved alerts (search by zone/title) |
| GET /units, GET /stations | base, police | |
| POST /units/{id}/reassign | police | `{station, sector}` |
| POST /units/{id}/return | police | |
| POST /units/{id}/contact | all | `{kind: "radio"|"message", message}` (placeholder) |
| POST /dispatches | police | `{zone_id, unit_ids:[...], alert_id?, priority, instructions}` units must be `available` |
| GET /dispatches | base, police | |
| GET /dispatches/mine | officer | `{unit, dispatch, mobs[], combined, eta_min}` (`dispatch` null if none) |
| POST /dispatches/{id}/status | officer | `{status: "acknowledged"|"arrived"}` |

Data is simulated and changes about every 8 seconds, so poll (every 8 s) for live screens.
Dates are ISO strings in UTC without a timezone suffix.

## 5. Screens by role (one per Figma screen; React reference is `frontend/src/pages/`)

- **Base station:** Login, Drone Operations dashboard (Base), Drone Feeds, Drones, Alerts, History, Base station (add drone).
- **Police:** Login, Crowd Intelligence dashboard (Police), Dispatch, Units & Stations, Zone detail, Alerts, History, Drone Feeds, Drones.
- **Field officer:** Login, My Assignment (acknowledge, mark arrival, route map, radio).

Navigation: base and police use a 6-item bottom nav (see `components/Shell.jsx`). The officer has no nav.
The map is an SVG stand-in on a 0-100 x 0-100 grid (`components/MapView.jsx`); Google Maps comes later.

## 6. Demo flow to verify your app against

1. Police: dashboard shows mobs A.1 and B converging on Red Zone 7-C, then Dispatch, select Unit 12 (+ Unit 5), confirm.
2. Officer: My Assignment shows the dispatch, then acknowledge, then mark arrival.
3. Base: launch standby drone D6 to Zone 4 (closes the coverage-gap alert); return an active drone.

---

## Prompt to give your AI assistant (Claude / ChatGPT / Cursor)

Copy everything below into your AI together with this file, the Figma screenshots, and `backend/main.py` + `backend/models.py`.

> I'm a student on a final-year project called MobTrack. The backend (FastAPI + SQLite) is already built and runs on my laptop; I'm building one of the three frontends: **[React Native (Expo) | SwiftUI]**. Attached are: the HANDOFF.md (API reference, roles, screens), the Figma screenshots of every screen, and the backend source.
>
> Please:
> 1. Walk me through setting up my environment step by step for **[Windows/Mac]** (I'm a beginner; check each step worked before moving on), including running the backend and confirming http://127.0.0.1:8000/docs loads.
> 2. Set up a new **[Expo React Native / SwiftUI]** project with a clean folder structure: an API client with the Bearer token, auth state, role-based navigation (base / police / officer), and a polling helper (every 8 s).
> 3. Then build the screens **one at a time**, matching the Figma screenshots, calling the real endpoints in HANDOFF.md. After each screen, tell me how to run and test it before we move on. Start with Login, then the officer's My Assignment (simplest), then the rest.
> 4. Use the correct base URL for my platform (see the table in section 2), and explain any network errors.
> 5. Do not change the backend. If you think an endpoint is missing or wrong, tell me and I will ask the backend owner.
> 6. Keep the code simple and readable: I have to explain and modify it myself in an evaluation without AI or internet.

---

Notes for Saad: send the whole `mobtrack.zip` (backend + this file) plus the Figma export (PNG screenshots of every screen). Add `frontend/` as a reference, not a requirement.

import { Link, useNavigate } from 'react-router-dom'
import { useApi } from '../api.js'
import Shell from '../components/Shell.jsx'
import MapView from '../components/MapView.jsx'
import { Loading, Pill } from '../components/ui.jsx'

export default function PoliceDashboard() {
  const risk = useApi('/risk')
  const mobs = useApi('/mobs')
  const zones = useApi('/zones')
  const drones = useApi('/drones')
  const units = useApi('/units')
  const alerts = useApi('/alerts')
  const nav = useNavigate()

  if (!risk.data || !mobs.data || !zones.data || !drones.data || !units.data || !alerts.data)
    return <Shell title="Crowd Intelligence"><Loading error={risk.error} /></Shell>

  const top = risk.data[0]
  const crit = top?.level === 'Critical'
  const alert = top && alerts.data.find((a) => a.zone_id === top.zone_id && a.kind === 'convergence')
  const free = units.data.filter((u) => u.status === 'available').sort((a, b) => a.eta_min - b.eta_min)
  const goDispatch = () => nav(`/dispatch/${top.zone_id}${alert ? `?alert=${alert.id}` : ''}`)
  const nonSplit = mobs.data.filter((m) => m.status !== 'dispersed')

  return (
    <Shell title="Crowd Intelligence" sub="Sector 7 · Police Station Command · City Centre"
      live={top ? `${top.level} · Convergence in ~${top.eta_min} min` : 'All clear'} crit={crit}>
      {top ? (
        <div className={`card ${crit ? 'red' : ''}`}>
          <Pill tone={crit ? 'High' : 'Medium'}>{top.level}</Pill>
          <h3 style={{ marginTop: 8 }}>Convergence Risk — {top.mobs.map((m) => m.label).join(' × ')}</h3>
          <p className="muted" style={{ color: crit ? 'var(--red)' : undefined }}>
            ~{top.combined} people meeting at {top.zone} in ~{top.eta_min} min.
          </p>
          <div className="grid2">
            {top.mobs.map((m) => (
              <div className="kv" key={m.id}><small>Mob {m.label}</small><span>~{m.headcount} · {m.direction}</span></div>
            ))}
          </div>
        </div>
      ) : <div className="card"><h3>No convergence risk</h3><p className="muted">Mobs are not heading to a red zone.</p></div>}

      <MapView mobs={mobs.data} zones={zones.data} drones={drones.data} highlightZoneId={top?.zone_id} />

      <div className="card">
        <h3>Crowd Overview</h3>
        {nonSplit.map((m) => (
          <Link className="link" to={`/mobs/${m.id}`} key={m.id}>
            <div className="row" style={{ padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
              <span>{m.label.includes('.') ? `Mob ${m.label} (split)` : `Mob ${m.label}${m.status === 'split' ? ' (main)' : ''}`}</span>
              <span><b>~{m.headcount}</b> <Pill tone={m.dest_zone ? 'High' : 'blue'}>{m.dest_zone ? `→ ${m.dest_zone.replace('Red Zone ', '')}` : m.direction}</Pill></span>
            </div>
          </Link>
        ))}
      </div>

      {top && (
        <div className="card blue">
          <h3>Assign Officers · {top.zone.replace('Red Zone ', '')}</h3>
          <Pill tone="blue">Recommended: {top.recommended_officers} officers</Pill>
          {free.slice(0, 3).map((u) => (
            <div className="row" key={u.id} style={{ marginTop: 10 }}>
              <div><b>{u.name}</b> · {u.type}<div className="tiny">{u.officers} officers · {u.station} Station · {u.eta_min} min</div></div>
            </div>
          ))}
          <button className="btn primary" style={{ marginTop: 12 }} onClick={goDispatch}>Choose units & dispatch</button>
        </div>
      )}
    </Shell>
  )
}

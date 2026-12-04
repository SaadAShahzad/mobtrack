import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, useApi } from '../api.js'
import { useAuth } from '../auth.jsx'
import Shell from '../components/Shell.jsx'
import { Loading, Pill } from '../components/ui.jsx'

export default function Alerts() {
  const { user } = useAuth()
  const alerts = useApi('/alerts')
  const [filter, setFilter] = useState('All')
  const nav = useNavigate()
  if (!alerts.data) return <Shell title="Alerts"><Loading error={alerts.error} /></Shell>

  const count = (sev) => alerts.data.filter((a) => a.severity === sev).length
  const shown = alerts.data.filter((a) => filter === 'All' || a.severity === filter)
  const dismiss = async (id) => { await api(`/alerts/${id}/resolve`, { method: 'POST' }); alerts.reload() }

  const actions = (a) => {
    if (a.kind === 'convergence' || a.kind === 'growth') {
      return (
        <div className="btns">
          <button className="btn" onClick={() => nav(`/mobs/${a.mob_id}`)}>View zone</button>
          {a.kind === 'convergence' && user.role === 'police' &&
            <button className="btn danger" onClick={() => nav(`/dispatch/${a.zone_id}?alert=${a.id}`)}>Dispatch</button>}
        </div>
      )
    }
    if (a.kind === 'coverage') return <button className="btn" onClick={() => nav(user.role === 'base' ? '/base' : '/drones')}>Assign drone</button>
    return <button className="btn" onClick={() => nav('/drones')}>View drones</button>
  }

  return (
    <Shell title="Alerts" sub={user.role === 'police' ? 'Crowd and red-zone alerts' : 'Drone and coverage alerts'}
      live={`${alerts.data.length} active`}>
      <div className="chips">
        {[['All', alerts.data.length], ['High', count('High')], ['Medium', count('Medium')], ['Low', count('Low')]].map(([k, n]) => (
          <button key={k} className={`chip ${filter === k ? 'on' : ''}`} onClick={() => setFilter(k)}>{k} {n}</button>
        ))}
      </div>
      {shown.length === 0 && <p className="muted">No alerts.</p>}
      {shown.map((a) => (
        <div className="card" key={a.id}>
          <div className="row"><Pill tone={a.severity}>{a.severity}</Pill>
            <button className="chip" onClick={() => dismiss(a.id)}>Dismiss</button></div>
          <h3 style={{ marginTop: 8 }}>{a.title}</h3>
          <p className="muted">{a.body}</p>
          {actions(a)}
        </div>
      ))}
    </Shell>
  )
}

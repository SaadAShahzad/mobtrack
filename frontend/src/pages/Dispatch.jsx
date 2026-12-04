import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api, useApi } from '../api.js'
import Shell from '../components/Shell.jsx'
import { Loading, Pill } from '../components/ui.jsx'

export default function Dispatch() {
  const { zoneId } = useParams()
  const [params] = useSearchParams()
  const alertId = params.get('alert')
  const risk = useApi('/risk')
  const units = useApi('/units', 0)
  const [selected, setSelected] = useState([])
  const [count, setCount] = useState(null)
  const [instr, setInstr] = useState('Approach via Civic Road')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const nav = useNavigate()

  if (!risk.data || !units.data) return <Shell title="Dispatch"><Loading error={risk.error || units.error} /></Shell>

  const r = risk.data.find((x) => String(x.zone_id) === zoneId)
  const recommended = r?.recommended_officers ?? 4
  const requested = count ?? recommended
  const free = units.data.filter((u) => u.status === 'available').sort((a, b) => a.eta_min - b.eta_min)
  const chosen = free.filter((u) => selected.includes(u.id))
  const officers = chosen.reduce((n, u) => n + u.officers, 0)
  const toggle = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))

  const confirm = async () => {
    setBusy(true); setErr('')
    try {
      await api('/dispatches', { method: 'POST', body: { zone_id: Number(zoneId), unit_ids: selected,
        alert_id: alertId ? Number(alertId) : null, instructions: instr, priority: 'High' } })
      nav('/units')
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  return (
    <Shell title="Dispatch" sub={r?.zone || 'Select units'}>
      {r && (
        <div className="card">
          <Pill tone="High">High</Pill>
          <h3 style={{ marginTop: 8 }}>Convergence risk — {r.mobs.map((m) => m.label).join(' × ')}</h3>
          <p className="muted">~{r.combined} people meeting at {r.zone} in about {r.eta_min} minutes</p>
        </div>
      )}
      <div className="card">
        <div className="row"><div><small className="muted">Recommended officers</small><div><b>{recommended} officers</b></div></div><Pill tone="blue">Recommendation</Pill></div>
        <div className="counter">
          <button onClick={() => setCount(Math.max(1, requested - 1))}>−</button>
          <span className="num">{requested}</span>
          <button onClick={() => setCount(requested + 1)}>+</button>
        </div>
        <p className="tiny">Requested officers: {requested}. Unit selection is separate.</p>
      </div>

      <h2 className="sec">Select units</h2>
      {free.length === 0 && <p className="muted">No units available right now.</p>}
      {free.map((u) => (
        <div className="card" key={u.id}>
          <div className="row">
            <label style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <input type="checkbox" checked={selected.includes(u.id)} onChange={() => toggle(u.id)} />
              <span><b>{u.name} · {u.type}</b><div className="tiny">{u.officers} officers · {u.station} Station</div></span>
            </label>
            <Pill tone={selected.includes(u.id) ? 'green' : ''}>{selected.includes(u.id) ? 'Selected' : 'Not selected'}</Pill>
          </div>
          <div className="row" style={{ margin: '10px 0' }}><span className="muted">Response ETA</span><b>{u.eta_min} min away</b></div>
          <button className="btn" onClick={() => toggle(u.id)}>{selected.includes(u.id) ? 'Deselect' : 'Select'} {u.name}</button>
        </div>
      ))}

      <div className="card">
        <div className="grid2">
          <div className="kv"><small>Selected units</small><span>{chosen.length} units</span></div>
          <div className="kv"><small>Selected officers</small><span>{officers} officers</span></div>
        </div>
        {officers < requested && <p className="tiny" style={{ color: 'var(--amber)' }}>Below the {requested} requested. Add more units to reach the target.</p>}
        <input className="input" style={{ marginTop: 10 }} value={instr} onChange={(e) => setInstr(e.target.value)} placeholder="Instructions" />
      </div>
      {err && <div className="error">{err}</div>}
      <button className="btn danger" disabled={!selected.length || busy} onClick={confirm}>Confirm dispatch</button>
      <button className="btn" onClick={() => nav(-1)}>Cancel</button>
    </Shell>
  )
}

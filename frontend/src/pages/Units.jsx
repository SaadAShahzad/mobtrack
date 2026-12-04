import { useState } from 'react'
import { api, useApi } from '../api.js'
import Shell from '../components/Shell.jsx'
import { Kv, Loading, Pill } from '../components/ui.jsx'

const tone = { available: 'green', assigned: 'blue', returning: 'amber' }

export default function Units() {
  const units = useApi('/units')
  const stations = useApi('/stations')
  const disp = useApi('/dispatches')
  const [status, setStatus] = useState('all')
  const [station, setStation] = useState('all')
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(null)
  const [newStation, setNewStation] = useState('Central')
  const [newSector, setNewSector] = useState('Sector 7-B')
  const [msg, setMsg] = useState('')

  if (!units.data || !stations.data) return <Shell title="Police Units & Stations"><Loading error={units.error} /></Shell>

  const all = units.data
  const shown = all.filter((u) =>
    (status === 'all' || u.status === status) && (station === 'all' || u.station === station) &&
    (!q || `${u.name} ${u.type} ${u.lead} ${u.sector}`.toLowerCase().includes(q.toLowerCase())))
  const unit = all.find((u) => u.id === sel)
  const avail = all.filter((u) => u.status === 'available')
  const run = async (fn, ok) => { try { await fn(); setMsg(ok); units.reload() } catch (e) { setMsg(e.message) } }

  return (
    <Shell title="Police Units & Stations" sub="Sector 7 · Unit readiness and station capacity" live={`Live · ${all.length} units on duty`}>
      <div className="card"><div className="grid2">
        <Kv k="Units on duty" v={`${all.length} units · ${all.reduce((n, u) => n + u.officers, 0)} officers`} />
        <Kv k="Available for dispatch" v={`${avail.length} units · ${avail.reduce((n, u) => n + u.officers, 0)} officers`} />
        <Kv k="Assigned / returning" v={`${all.filter((u) => u.status === 'assigned').length} assigned / ${all.filter((u) => u.status === 'returning').length} returning`} />
        <Kv k="Stations operational" v={`${stations.data.length}`} />
      </div></div>

      <input className="input" placeholder="Search unit, officer or sector" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="grid2">
        <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">All statuses</option><option>available</option><option>assigned</option><option>returning</option>
        </select>
        <select className="input" value={station} onChange={(e) => setStation(e.target.value)}>
          <option value="all">All stations</option>{stations.data.map((s) => <option key={s.name}>{s.name}</option>)}
        </select>
      </div>
      <p className="tiny">{shown.length} units shown</p>

      {shown.map((u) => (
        <div key={u.id} className={`card ${sel === u.id ? 'blue' : ''}`} style={{ cursor: 'pointer' }} onClick={() => { setSel(u.id); setMsg('') }}>
          <div className="row"><div><h3>{u.name}</h3><div className="muted">{u.type}</div></div><Pill tone={tone[u.status]}>{u.status}</Pill></div>
          <div className="grid2" style={{ marginTop: 8 }}>
            <Kv k="Officers / station" v={`${u.officers} · ${u.station}`} />
            <Kv k={u.status === 'assigned' ? 'Sector' : 'ETA to 7-C'} v={u.status === 'assigned' ? u.sector : `${u.eta_min} min away`} />
          </div>
        </div>
      ))}

      {unit && (
        <>
          <h2 className="sec">{unit.name} actions</h2>
          <div className="card">
            <p className="muted" style={{ marginTop: 0 }}>Lead: {unit.lead} · Call sign {unit.callsign}</p>
            <h3>Reassign unit</h3>
            <div className="grid2" style={{ margin: '8px 0' }}>
              <select className="input" value={newStation} onChange={(e) => setNewStation(e.target.value)}>
                {stations.data.map((s) => <option key={s.name}>{s.name}</option>)}
              </select>
              <input className="input" value={newSector} onChange={(e) => setNewSector(e.target.value)} />
            </div>
            <button className="btn" onClick={() => run(() => api(`/units/${unit.id}/reassign`, { method: 'POST', body: { station: newStation, sector: newSector } }), 'Unit reassigned.')}>Confirm reassignment</button>
          </div>
          <div className="card">
            <h3>Contact unit</h3>
            <p className="tiny">● Radio channel 07</p>
            <div className="btns">
              <button className="btn" onClick={() => run(() => api(`/units/${unit.id}/contact`, { method: 'POST', body: { kind: 'radio' } }), 'Radio call placed.')}>Radio unit</button>
              <button className="btn" onClick={() => run(() => api(`/units/${unit.id}/contact`, { method: 'POST', body: { kind: 'message', message: 'Status check' } }), 'Message sent.')}>Send message</button>
            </div>
          </div>
          <div className="card">
            <h3>Return to station</h3>
            <p className="muted">Destination: {unit.station} Station</p>
            <button className="btn" onClick={() => run(() => api(`/units/${unit.id}/return`, { method: 'POST' }), 'Unit returning to station.')}>Return to {unit.station} Station</button>
          </div>
          {msg && <p className="note">{msg}</p>}
        </>
      )}

      <h2 className="sec">Stations</h2>
      {stations.data.map((s) => (
        <div className="card" key={s.name}>
          <div className="row"><b>{s.name}</b><span className="muted">{s.units} units</span></div>
          <p className="tiny" style={{ margin: '4px 0 0' }}>{s.officers} of {s.capacity} officer positions staffed · {s.shift}</p>
        </div>
      ))}

      {disp.data?.length > 0 && (
        <>
          <h2 className="sec">Dispatches</h2>
          {disp.data.slice(0, 6).map((d) => (
            <div className="card" key={d.id}>
              <div className="row"><b>{d.unit_name} → {d.zone}</b><Pill tone={d.status === 'sent' ? 'amber' : 'green'}>{d.status}</Pill></div>
              <p className="tiny" style={{ margin: '4px 0 0' }}>{d.instructions}</p>
            </div>
          ))}
        </>
      )}
    </Shell>
  )
}

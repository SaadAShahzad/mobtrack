import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, useApi } from '../api.js'
import Shell from '../components/Shell.jsx'
import MapView from '../components/MapView.jsx'
import { Battery, Loading, Pill, Stat, droneText, droneTone } from '../components/ui.jsx'

export default function BaseDashboard() {
  const sum = useApi('/summary')
  const drones = useApi('/drones')
  const zones = useApi('/zones')
  const mobs = useApi('/mobs')
  const alerts = useApi('/alerts')
  const [droneId, setDroneId] = useState('')
  const [zoneId, setZoneId] = useState('')
  const [msg, setMsg] = useState('')

  if (!sum.data || !drones.data || !zones.data || !mobs.data || !alerts.data)
    return <Shell title="Drone Operations"><Loading error={sum.error || drones.error} /></Shell>

  const s = sum.data
  const standby = drones.data.filter((d) => d.status === 'standby')
  const gap = s.gaps[0]
  const top = alerts.data.find((a) => a.kind === 'battery') || alerts.data[0]
  const dId = droneId || standby[0]?.id
  const zId = zoneId || gap?.zone_id || zones.data[0]?.id

  const reload = () => { sum.reload(); drones.reload(); alerts.reload() }
  const launch = async () => {
    setMsg('')
    try {
      await api(`/drones/${dId}/launch`, { method: 'POST', body: { zone_id: Number(zId) } })
      setMsg('Drone launched.'); reload()
    } catch (e) { setMsg(e.message) }
  }
  const ret = async (id) => { await api(`/drones/${id}/return`, { method: 'POST' }); reload() }

  return (
    <Shell title="Drone Operations" sub="Sector 7 · Base Station BS-07 · City Centre" live={`Live · ${s.airborne} drones airborne`}>
      <div className="grid2">
        <Stat label="Total drones" value={s.total} sub="BS-07 fleet" />
        <Stat label="Covering" value={s.covering.length} sub={s.covering.join(' · ') || '—'} color="var(--green)" />
        <Stat label="Returning / en route" value={s.away.length} sub={s.away.join(' · ') || '—'} color="var(--amber)" />
        <Stat label="At base" value={s.at_base.length} sub={s.at_base.join(' · ') || '—'} />
      </div>

      {top && (
        <div className={`card ${top.severity === 'High' || top.kind === 'battery' ? 'red' : ''}`}>
          <h3>{top.title}</h3>
          <p className="muted" style={{ marginTop: 0 }}>{top.body}</p>
          <Link to="/drones"><button className="btn">View drones</button></Link>
        </div>
      )}

      <div className="card">
        <h3>{gap ? `Close the ${gap.zone} coverage gap` : 'Assign & launch a drone'}</h3>
        {gap && <Pill tone="amber">No drone coverage</Pill>}
        <div className="grid2" style={{ margin: '12px 0' }}>
          <select className="input" value={dId || ''} onChange={(e) => setDroneId(e.target.value)}>
            {standby.length === 0 && <option value="">No standby drone</option>}
            {standby.map((d) => <option key={d.id} value={d.id}>{d.label} · {d.battery}%</option>)}
          </select>
          <select className="input" value={zId || ''} onChange={(e) => setZoneId(e.target.value)}>
            {zones.data.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
          </select>
        </div>
        <button className="btn primary" disabled={!dId} onClick={launch}>Assign & launch</button>
        <p className="tiny">Launches require a zone assignment and preflight check.</p>
        {msg && <p className="note">{msg}</p>}
      </div>

      <h2 className="sec">Coverage & movement</h2>
      <MapView mobs={mobs.data} zones={zones.data} drones={drones.data} />

      <h2 className="sec">Fleet control</h2>
      {drones.data.map((d) => (
        <div className="card" key={d.id}>
          <div className="row"><h3>{d.label}</h3><Pill tone={droneTone[d.status]}>{droneText[d.status]}</Pill></div>
          <p style={{ margin: '0 0 8px' }}>{d.task}</p>
          <div className="grid2">
            <div className="kv"><small>Zone</small><span>{d.zone}</span></div>
            <div className="kv"><small>Time left</small><span>{d.minutes_left != null ? `${d.minutes_left} min` : '—'}</span></div>
          </div>
          <Battery value={d.battery} />
          {d.status === 'active' && <button className="btn" style={{ marginTop: 10 }} onClick={() => ret(d.id)}>Return to base</button>}
        </div>
      ))}
    </Shell>
  )
}

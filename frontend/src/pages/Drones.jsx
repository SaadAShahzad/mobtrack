import { api, useApi } from '../api.js'
import { useAuth } from '../auth.jsx'
import Shell from '../components/Shell.jsx'
import { Battery, Loading, Pill, Stat, droneText, droneTone } from '../components/ui.jsx'

export default function Drones() {
  const { user } = useAuth()
  const sum = useApi('/summary')
  const drones = useApi('/drones')
  if (!sum.data || !drones.data) return <Shell title="Drones"><Loading error={sum.error || drones.error} /></Shell>
  const s = sum.data
  const ret = async (id) => { await api(`/drones/${id}/return`, { method: 'POST' }); drones.reload(); sum.reload() }

  return (
    <Shell title="Drones" sub="Fleet status and battery" live={`Live · ${s.airborne} drones active`}>
      <div className="grid2">
        <Stat label="Total drones" value={s.total} sub="BS-07 fleet" />
        <Stat label="Covering" value={s.covering.length} sub={s.covering.join(' · ') || '—'} color="var(--green)" />
        <Stat label="Returning / en route" value={s.away.length} sub={s.away.join(' · ') || '—'} color="var(--amber)" />
        <Stat label="At base" value={s.at_base.length} sub={s.at_base.join(' · ') || '—'} />
      </div>
      <h2 className="sec">Fleet telemetry</h2>
      {drones.data.map((d) => (
        <div className="card" key={d.id}>
          <div className="row"><h3>{d.label}</h3><Pill tone={droneTone[d.status]}>{droneText[d.status]}</Pill></div>
          <p style={{ margin: '0 0 8px' }}>{d.mob_label && d.status === 'active' ? `Covering Mob ${d.mob_label}` : d.task}</p>
          <div className="grid2">
            <div className="kv"><small>Zone</small><span>{d.zone}</span></div>
            <div className="kv"><small>Flight time left</small><span>{d.minutes_left != null ? `${d.minutes_left} min` : '—'}</span></div>
          </div>
          <Battery value={d.battery} />
          {user.role === 'base' && d.status === 'active' && (
            <button className="btn" style={{ marginTop: 10 }} onClick={() => ret(d.id)}>Return to base</button>
          )}
        </div>
      ))}
    </Shell>
  )
}

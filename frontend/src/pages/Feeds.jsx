import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApi } from '../api.js'
import Shell from '../components/Shell.jsx'
import MapView from '../components/MapView.jsx'
import AnalyzeBox from '../components/AnalyzeBox.jsx'
import { Battery, Loading, Pill, droneText, droneTone } from '../components/ui.jsx'

export default function Feeds() {
  const drones = useApi('/drones')
  const mobs = useApi('/mobs')
  const zones = useApi('/zones')
  const [filter, setFilter] = useState('all')
  const nav = useNavigate()
  if (!drones.data || !mobs.data || !zones.data) return <Shell title="Drone Feeds"><Loading error={drones.error} /></Shell>

  const live = drones.data.filter((d) => d.status === 'active')
  const ret = drones.data.filter((d) => d.status === 'returning')
  const off = drones.data.filter((d) => d.status === 'charging' || d.status === 'standby')
  const list = { all: drones.data, live, returning: ret, offline: off }[filter]

  return (
    <Shell title="Drone Feeds" sub="All drones · feed refreshes every 8 seconds" live={`Live · ${live.length} drones active`}>
      <div className="chips">
        {[['all', `All ${drones.data.length}`], ['live', `Live ${live.length}`], ['returning', `Returning ${ret.length}`], ['offline', `Offline ${off.length}`]].map(([k, l]) => (
          <button key={k} className={`chip ${filter === k ? 'on' : ''}`} onClick={() => setFilter(k)}>{l}</button>
        ))}
      </div>
      {list.map((d) => {
        const mob = mobs.data.find((m) => m.id === d.mob_id && m.status !== 'split') || mobs.data.find((m) => m.drone_id === d.id && m.status === 'tracking')
        const hasFeed = d.status === 'active' || d.status === 'returning'
        return (
          <div className="card" key={d.id}>
            <div className="row"><h3>{d.label} · {d.zone}</h3><Pill tone={droneTone[d.status]}>{d.status === 'active' ? 'Live' : droneText[d.status]}</Pill></div>
            {hasFeed ? (
              <MapView height={170} mobs={mob ? [mob] : []} zones={zones.data} linkMobs={false} />
            ) : (
              <div style={{ background: '#e9edf4', borderRadius: 12, padding: '36px 10px', textAlign: 'center', color: 'var(--muted)' }}>
                {d.status === 'charging' ? 'Charging' : 'Idle at base'} · Feed unavailable
              </div>
            )}
            <div style={{ margin: '10px 0' }}><Battery value={d.battery} /></div>
            <p className="tiny">{mob ? `Tracking Mob ${mob.label} · ~${mob.headcount} people` : d.task}</p>
            {mob && <button className="btn" onClick={() => nav(`/mobs/${mob.id}`)}>View zone & feed</button>}
            {mob && <AnalyzeBox mob={mob} onDone={mobs.reload} />}
          </div>
        )
      })}
    </Shell>
  )
}

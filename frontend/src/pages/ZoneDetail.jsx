import { useParams } from 'react-router-dom'
import { useApi } from '../api.js'
import Shell from '../components/Shell.jsx'
import MapView from '../components/MapView.jsx'
import AnalyzeBox from '../components/AnalyzeBox.jsx'
import { Kv, Loading, Pill } from '../components/ui.jsx'

function Chart({ log }) {
  if (!log || log.length < 2) return <p className="muted">Not enough readings yet.</p>
  const vals = log.map((l) => l.headcount)
  const min = Math.min(...vals), max = Math.max(...vals)
  const pts = vals.map((v, i) => `${(i / (vals.length - 1)) * 300},${90 - ((v - min) / Math.max(1, max - min)) * 80}`)
  return (
    <svg className="chart" viewBox="0 0 300 100" preserveAspectRatio="none">
      <polygon points={`0,100 ${pts.join(' ')} 300,100`} fill="#e4ecfd" />
      <polyline points={pts.join(' ')} fill="none" stroke="#2f6fed" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export default function ZoneDetail() {
  const { id } = useParams()
  const mob = useApi(`/mobs/${id}`)
  const zones = useApi('/zones')
  if (!mob.data || !zones.data) return <Shell title="Zone detail"><Loading error={mob.error} /></Shell>
  const m = mob.data
  const risky = !!m.dest_zone
  return (
    <Shell title={`${m.sector || 'Sector'} · Mob ${m.label}`} sub={m.parent_label ? `Split from Mob ${m.parent_label}` : `Status: ${m.status}`}>
      {risky && <div><Pill tone="High">Convergence risk · {m.dest_zone}</Pill></div>}
      <div className="card">
        <small className="muted">Estimated headcount</small>
        <div className="big">{m.headcount}</div>
        <Pill tone={m.change_window > 0 ? 'High' : 'green'}>{m.change_window >= 0 ? '+' : ''}{m.change_window} over the last readings</Pill>
        <p className="tiny">{m.drone_label ? `${m.drone_label} · ` : ''}updated just now</p>
      </div>
      <MapView mobs={[m]} zones={zones.data} linkMobs={false} height={240} />
      <AnalyzeBox mob={m} onDone={mob.reload} />
      <div className="card"><h3>Crowd size, recent readings</h3><Chart log={m.log} /></div>
      <div className="card"><h3>Track information</h3>
        <div className="grid2">
          <Kv k="Track ID" v={m.label} /><Kv k="Status" v={m.status} />
          <Kv k="Flow direction" v={m.direction} /><Kv k="Covering drone" v={m.drone_label || '—'} />
          <Kv k="Destination" v={m.dest_zone || 'None flagged'} /><Kv k="ETA" v={m.eta_min ? `${m.eta_min} min` : '—'} />
        </div>
      </div>
    </Shell>
  )
}

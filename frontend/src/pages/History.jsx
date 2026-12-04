import { useState } from 'react'
import { useApi } from '../api.js'
import Shell from '../components/Shell.jsx'
import { Kv, Loading, Pill, fmtDate } from '../components/ui.jsx'

const tone = { Dispersed: 'green', 'No action': '', 'Handed over': 'blue', Dispatched: 'blue', 'Drone assigned': 'green' }

export default function History() {
  const [q, setQ] = useState('')
  const hist = useApi(`/history?q=${encodeURIComponent(q)}`, 0)
  return (
    <Shell title="History" sub="Past alerts and dispatches">
      <input className="input" placeholder="Search zone or mob ID" value={q} onChange={(e) => setQ(e.target.value)} />
      {!hist.data ? <Loading error={hist.error} /> : (
        <>
          <p className="tiny">{hist.data.length} records</p>
          {hist.data.map((a) => (
            <div className="card" key={a.id}>
              <div className="tiny">{fmtDate(a.created_at)}</div>
              <div className="row"><h3 style={{ margin: '4px 0' }}>{a.title}</h3><Pill tone={tone[a.outcome] || ''}>{a.outcome || 'Closed'}</Pill></div>
              <div className="grid2">
                <Kv k="Zone" v={a.zone_label || '—'} />
                <Kv k="Peak size" v={a.peak_size ?? '—'} />
                <Kv k="Officers" v={a.officers ?? 0} />
              </div>
            </div>
          ))}
        </>
      )}
    </Shell>
  )
}

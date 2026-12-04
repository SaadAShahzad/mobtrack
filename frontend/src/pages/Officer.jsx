import { useState } from 'react'
import { api, useApi } from '../api.js'
import Shell from '../components/Shell.jsx'
import MapView from '../components/MapView.jsx'
import { Loading, Pill } from '../components/ui.jsx'

export default function Officer() {
  const mine = useApi('/dispatches/mine')
  const zones = useApi('/zones')
  const [msg, setMsg] = useState('')
  if (!mine.data || !zones.data) return <Shell title="My Assignment"><Loading error={mine.error} /></Shell>

  const { unit, dispatch: d, mobs = [], combined, eta_min } = mine.data
  const setStatus = async (status) => { await api(`/dispatches/${d.id}/status`, { method: 'POST', body: { status } }); mine.reload() }
  const radio = async (kind) => {
    const r = await api(`/units/${unit.id}/contact`, { method: 'POST', body: { kind, message: 'Update from field' } })
    setMsg(kind === 'radio' ? `Radio call placed on ${r.channel}.` : 'Update sent to command.')
  }

  return (
    <Shell title="My Assignment" sub={`${unit.name} · ${unit.callsign} · ${unit.station} Station`}>
      {!d ? (
        <div className="card"><h3>No active assignment</h3><p className="muted">You'll be notified when command dispatches your unit. This page refreshes every 8 seconds.</p></div>
      ) : (
        <>
          <div className="card blue">
            <Pill tone={d.status === 'sent' ? 'amber' : 'green'}>{d.status === 'sent' ? 'Awaiting acknowledgement' : d.status}</Pill>
            <h3 style={{ marginTop: 8 }}>Your assignment</h3>
            <p style={{ fontSize: 22, margin: '4px 0' }}><b>{d.zone}</b></p>
            <div className="grid2">
              <div className="kv"><small>Priority</small><span>{d.priority}</span></div>
              <div className="kv"><small>Instructions</small><span>{d.instructions || '—'}</span></div>
              <div className="kv"><small>Your unit</small><span>{unit.name} · {unit.officers} officers</span></div>
              <div className="kv"><small>Crowd arrives in</small><span>~{eta_min} min</span></div>
            </div>
            <div className="btns" style={{ marginTop: 12 }}>
              <button className="btn primary" disabled={d.status !== 'sent'} onClick={() => setStatus('acknowledged')}>Acknowledge assignment</button>
              <button className="btn" disabled={d.status !== 'acknowledged'} onClick={() => setStatus('arrived')}>Mark arrival</button>
            </div>
          </div>

          <h2 className="sec">Approach route & crowd movement</h2>
          <MapView mobs={mobs} zones={zones.data} linkMobs={false} highlightZoneId={d.zone_id} />
          <div className="card red">
            <h3>{d.zone}</h3>
            <p style={{ margin: '0 0 6px' }}>~{combined} people may converge at the bottleneck in ~{eta_min} min.</p>
            {mobs.map((m) => <div className="tiny" key={m.id}>Mob {m.label}: ~{m.headcount} · {m.direction}</div>)}
          </div>
        </>
      )}

      <div className="card">
        <h3>Radio contact</h3>
        <p className="tiny">● Channel 07 · Station command online</p>
        <div className="btns">
          <button className="btn" onClick={() => radio('radio')}>Radio command</button>
          <button className="btn" onClick={() => radio('message')}>Send update</button>
        </div>
        {msg && <p className="note">{msg}</p>}
      </div>
    </Shell>
  )
}

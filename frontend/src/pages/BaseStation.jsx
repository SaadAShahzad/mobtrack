import { useState } from 'react'
import { api, useApi } from '../api.js'
import { useAuth } from '../auth.jsx'
import Shell from '../components/Shell.jsx'
import { Kv } from '../components/ui.jsx'

export default function BaseStation() {
  const { user } = useAuth()
  const drones = useApi('/drones')
  const [label, setLabel] = useState('')
  const [msg, setMsg] = useState('')

  const add = async (e) => {
    e.preventDefault()
    try { await api('/drones', { method: 'POST', body: { label } }); setMsg(`${label.toUpperCase()} added to the fleet.`); setLabel(''); drones.reload() }
    catch (ex) { setMsg(ex.message) }
  }

  return (
    <Shell title="Base station" sub="Mobile unit · about 500 m from the crowd">
      <div className="card">
        <div className="grid2">
          <Kv k="Call sign" v={user.ident_a} /><Kv k="Operator" v={user.ident_b} />
          <Kv k="Location" v="Civic Road launch pad" /><Kv k="Drones in fleet" v={drones.data?.length ?? '…'} />
        </div>
      </div>
      <form className="card" onSubmit={add}>
        <h3>Add a drone</h3>
        <p className="muted">New drones start on standby at 100% battery.</p>
        <input className="input" placeholder="Label, e.g. D7" value={label} onChange={(e) => setLabel(e.target.value)} required style={{ marginBottom: 10 }} />
        <button className="btn primary">Add drone</button>
        {msg && <p className="note">{msg}</p>}
      </form>
    </Shell>
  )
}

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import { homeFor, useAuth } from '../auth.jsx'

const ROLES = {
  base: { label: 'Base Station User', a: ['Base Station ID / Call sign', 'e.g. BS-07'], b: ['Operator ID', 'e.g. OP-0417'],
          tag: 'Launch drones · Manage fleet coverage · Monitor live feeds', demo: ['BS-07', 'OP-0417'] },
  police: { label: 'Police Station Officer', a: ['Station ID — Police Station', 'e.g. PST-042'], b: ['Badge Number', 'e.g. B-5502'],
            tag: 'Monitor mob movements · Manage red zone alerts · Assign field officers', demo: ['PST-042', 'B-5502'] },
  officer: { label: 'Field Officer', a: ['Officer ID / Badge Number', 'e.g. B-7741'], b: ['Unit Call Sign', 'e.g. U12'],
             tag: 'View your assignment · Follow crowd movements · Stay connected to station command', demo: ['B-7741', 'U12'] },
}

export default function Login() {
  const [role, setRole] = useState('base')
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const [pw, setPw] = useState('')
  const [show, setShow] = useState(false)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const { signIn } = useAuth()
  const nav = useNavigate()
  const cfg = ROLES[role]

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setErr('')
    try {
      const res = await api('/auth/login', { method: 'POST', body: { role, id_a: a, id_b: b, password: pw } })
      signIn(res)
      nav(homeFor(res.user.role))
    } catch (ex) { setErr(ex.message) } finally { setBusy(false) }
  }

  return (
    <div className="phone">
      <form className="login" onSubmit={submit}>
        <div className="logo">Mob<b>Track</b></div>
        <div className="tabs">
          {Object.entries(ROLES).map(([k, v]) => (
            <button type="button" key={k} className={`chip ${role === k ? 'on' : ''}`}
              onClick={() => { setRole(k); setErr('') }}>{v.label}</button>
          ))}
        </div>
        <p className="muted">Sign in with your credentials</p>
        <div className="field"><label>{cfg.a[0]}</label>
          <input className="input" placeholder={cfg.a[1]} value={a} onChange={(e) => setA(e.target.value)} required /></div>
        <div className="field"><label>{cfg.b[0]}</label>
          <input className="input" placeholder={cfg.b[1]} value={b} onChange={(e) => setB(e.target.value)} required /></div>
        <div className="field"><label>Password</label>
          <div style={{ position: 'relative' }}>
            <input className="input" type={show ? 'text' : 'password'} value={pw} onChange={(e) => setPw(e.target.value)} required />
            <button type="button" onClick={() => setShow(!show)}
              style={{ position: 'absolute', right: 10, top: 10, background: 'none', border: 0, cursor: 'pointer' }}>
              {show ? 'Hide' : 'Show'}
            </button>
          </div>
        </div>
        {err && <div className="error">{err}</div>}
        <button className="btn primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <p className="demo">Authorized personnel only<br />{cfg.tag}</p>
        <p className="demo">
          Demo login: <b>{cfg.demo[0]}</b> / <b>{cfg.demo[1]}</b> / <b>demo123</b>{' '}
          <button type="button" className="chip" onClick={() => { setA(cfg.demo[0]); setB(cfg.demo[1]); setPw('demo123') }}>Fill</button>
        </p>
      </form>
    </div>
  )
}

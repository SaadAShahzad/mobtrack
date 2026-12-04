import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth.jsx'

const NAV = {
  base: [['/base', 'Dashboard'], ['/feeds', 'Drone Feeds'], ['/alerts', 'Alerts'],
         ['/drones', 'Drones'], ['/history', 'History'], ['/base/station', 'Base station']],
  police: [['/police', 'Dashboard'], ['/feeds', 'Drone Feeds'], ['/alerts', 'Alerts'],
           ['/drones', 'Drones'], ['/history', 'History'], ['/units', 'Units & stations']],
  officer: [],
}

export default function Shell({ title, sub, live, crit, children }) {
  const { user, signOut } = useAuth()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const initials = user.role === 'base' ? 'BS' : user.role === 'police' ? 'PS' : 'FO'
  const logout = () => { signOut(); nav('/') }

  return (
    <div className="phone">
      <div className="topbar" style={{ position: 'relative' }}>
        <div className="logo">Mob<b>Track</b></div>
        <button className="avatar" onClick={() => setOpen(!open)}>{initials}</button>
        {open && (
          <div className="menu">
            <p>{user.name}<br />{user.ident_a} · {user.ident_b}</p>
            <button onClick={logout}>Sign out</button>
          </div>
        )}
      </div>
      <div className="head">
        <h1>{title}</h1>
        {sub && <div className="sub">{sub}</div>}
        {live && <div className={`live ${crit ? 'crit' : ''}`}>● {live}</div>}
      </div>
      <div className="content">{children}</div>
      {NAV[user.role].length > 0 && (
        <nav className="nav">
          {NAV[user.role].map(([to, label]) => (
            <NavLink key={to} to={to} end className={({ isActive }) => (isActive ? 'active' : '')}>{label}</NavLink>
          ))}
        </nav>
      )}
    </div>
  )
}

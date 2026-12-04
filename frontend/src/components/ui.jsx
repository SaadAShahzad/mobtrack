export const Pill = ({ tone = '', children }) => <span className={`pill ${tone}`}>{children}</span>

const batteryColor = (b) => (b <= 20 ? 'var(--red)' : b <= 50 ? 'var(--amber)' : 'var(--green)')

export function Battery({ value }) {
  return (
    <div>
      <div className="row"><span className="muted">Battery</span><b style={{ color: batteryColor(value) }}>{value}%</b></div>
      <div className="bar"><i style={{ width: `${value}%`, background: batteryColor(value) }} /></div>
    </div>
  )
}

export const Stat = ({ label, value, sub, color }) => (
  <div className="stat">
    <small>{label}</small>
    <div className="n" style={color ? { color } : undefined}>{value}</div>
    <div className="s">{sub}</div>
  </div>
)

export const Kv = ({ k, v }) => (
  <div className="kv"><small>{k}</small><span>{v}</span></div>
)

export const droneTone = { active: 'green', returning: 'amber', enroute: 'blue', charging: '', standby: '' }
export const droneText = { active: 'Active', returning: 'Returning', enroute: 'En route', charging: 'Charging', standby: 'Standby' }

export const Loading = ({ error }) => (
  <p className={error ? 'error' : 'muted'}>{error ? `Could not load: ${error}` : 'Loading…'}</p>
)

export const fmtDate = (iso) =>
  new Date(iso + (iso.endsWith('Z') ? '' : 'Z')).toLocaleString('en-GB', {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC',
  })

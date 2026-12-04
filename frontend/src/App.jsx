import { Navigate, Route, Routes } from 'react-router-dom'
import { homeFor, useAuth } from './auth.jsx'
import Login from './pages/Login.jsx'
import BaseDashboard from './pages/BaseDashboard.jsx'
import PoliceDashboard from './pages/PoliceDashboard.jsx'
import Drones from './pages/Drones.jsx'
import Feeds from './pages/Feeds.jsx'
import Alerts from './pages/Alerts.jsx'
import History from './pages/History.jsx'
import ZoneDetail from './pages/ZoneDetail.jsx'
import Dispatch from './pages/Dispatch.jsx'
import Units from './pages/Units.jsx'
import BaseStation from './pages/BaseStation.jsx'
import Officer from './pages/Officer.jsx'

function Guard({ roles, children }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />
  return children
}

export default function App() {
  const { user } = useAuth()
  const both = ['base', 'police']
  return (
    <Routes>
      <Route path="/" element={user ? <Navigate to={homeFor(user.role)} replace /> : <Login />} />
      <Route path="/base" element={<Guard roles={['base']}><BaseDashboard /></Guard>} />
      <Route path="/base/station" element={<Guard roles={['base']}><BaseStation /></Guard>} />
      <Route path="/police" element={<Guard roles={['police']}><PoliceDashboard /></Guard>} />
      <Route path="/units" element={<Guard roles={['police']}><Units /></Guard>} />
      <Route path="/dispatch/:zoneId" element={<Guard roles={['police']}><Dispatch /></Guard>} />
      <Route path="/officer" element={<Guard roles={['officer']}><Officer /></Guard>} />
      <Route path="/drones" element={<Guard roles={both}><Drones /></Guard>} />
      <Route path="/feeds" element={<Guard roles={both}><Feeds /></Guard>} />
      <Route path="/alerts" element={<Guard roles={both}><Alerts /></Guard>} />
      <Route path="/history" element={<Guard roles={both}><History /></Guard>} />
      <Route path="/mobs/:id" element={<Guard roles={both}><ZoneDetail /></Guard>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

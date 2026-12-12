import { useEffect, useState } from 'react'
import SvgMap from './SvgMap.jsx'
import GoogleMap from './GoogleMap.jsx'
import OsmMap from './OsmMap.jsx'
import { loadGoogleMaps } from '../googleLoader.js'

// Every page uses <MapView .../>. This wrapper decides which map to show:
//   1. Google Maps, only if there is a key in frontend/.env and Google accepts it
//   2. OpenStreetMap (OsmMap.jsx): free, no key. This is the normal map now.
//   3. the drawn SVG map (SvgMap.jsx) when there is no internet, so the project never breaks
const KEY = import.meta.env.VITE_GOOGLE_MAPS_KEY

export default function MapView(props) {
  // start with OpenStreetMap, or the SVG map if the browser already knows it is offline
  const [mode, setMode] = useState(navigator.onLine ? 'osm' : 'svg')

  useEffect(() => {
    if (!KEY) return
    // Google calls this function when it rejects the key (wrong key, billing off, ...)
    window.gm_authFailure = () => setMode('osm')
    loadGoogleMaps(KEY).then(() => setMode('google')).catch(() => {})
  }, [])

  if (mode === 'google') return <GoogleMap {...props} />
  if (mode === 'osm') return <OsmMap {...props} onTilesFailed={() => setMode('svg')} />
  return <SvgMap {...props} />
}

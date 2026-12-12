import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { MAP_CENTER, toLatLng } from '../geo.js'

// OpenStreetMap version of the map (free, no key, no card). Needs internet only for the map tiles.
// Same props as SvgMap and GoogleMap, so every page can use it through <MapView />.
// Step 1 creates the map once. Step 2 redraws zones, mobs and drones every time the data changes.

const DRONE_COLOR = { active: '#1f9d63', returning: '#b7791f', enroute: '#2f6fed', charging: '#8a94a6', standby: '#8a94a6' }
const ll = (p) => [p.lat, p.lng]   // our {lat,lng} -> Leaflet's [lat,lng]

// a piece of text on the map (used for zone names and mob labels)
const textIcon = (text, color) => L.divIcon({
  className: 'osm-label',
  html: `<span style="color:${color};font:700 12px sans-serif;text-shadow:0 0 3px #fff,0 0 3px #fff,0 0 3px #fff;white-space:nowrap">${text}</span>`,
  iconSize: [0, 0],
})

export default function OsmMap({ mobs = [], zones = [], drones = [], height = 280, linkMobs = true, highlightZoneId, onTilesFailed }) {
  const nav = useNavigate()
  const box = useRef(null)      // the <div> Leaflet draws into
  const map = useRef(null)      // the Leaflet map object
  const layer = useRef(null)    // one group that holds everything we draw, cleared before each redraw
  const centred = useRef(false)

  // 1) create the map once
  useEffect(() => {
    map.current = L.map(box.current, { center: ll(MAP_CENTER), zoom: 15, zoomControl: true })
    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map.current)
    // if the tiles cannot load (no internet) tell MapView to switch to the SVG map
    let errors = 0
    tiles.on('tileerror', () => { if (++errors >= 4 && onTilesFailed) onTilesFailed() })
    layer.current = L.layerGroup().addTo(map.current)
    setTimeout(() => map.current && map.current.invalidateSize(), 100)
    return () => { map.current.remove(); map.current = null }
  }, [])

  // 2) draw everything
  useEffect(() => {
    if (!map.current) return
    const g = layer.current
    g.clearLayers()

    // red / watch zones
    zones.forEach((z) => {
      const nw = toLatLng(z.x, z.y), se = toLatLng(z.x + z.w, z.y + z.h)
      const color = z.kind === 'red' ? '#dc4444' : '#b7791f'
      L.rectangle([ll(nw), ll(se)], {
        color, weight: z.id === highlightZoneId ? 4 : 2, fillColor: color, fillOpacity: 0.18,
      }).addTo(g)
      L.marker(ll(toLatLng(z.x + z.w / 2, z.y + z.h / 2)), { icon: textIcon(z.name, color), interactive: false }).addTo(g)
    })

    // mobs: a circle (bigger crowd = bigger circle), a dashed line to where it is heading, and a label
    mobs.filter((m) => m.status !== 'split' && m.status !== 'dispersed').forEach((m) => {
      const pos = toLatLng(m.x, m.y)
      if (m.tx != null) {
        L.polyline([ll(pos), ll(toLatLng(m.tx, m.ty))], { color: '#2f6fed', weight: 3, dashArray: '6 8', interactive: false }).addTo(g)
      }
      const circle = L.circle(ll(pos), {
        radius: 50 + m.headcount * 0.5, color: '#2f6fed', weight: 2, fillColor: '#2f6fed', fillOpacity: 0.35,
      }).addTo(g)
      if (linkMobs) circle.on('click', () => nav(`/mobs/${m.id}`))
      L.marker(ll(pos), { icon: textIcon(`${m.label} · ~${m.headcount}`, '#0f2a66'), interactive: false }).addTo(g)
    })

    // drones that are in the air
    drones.filter((d) => d.status !== 'charging' && d.status !== 'standby').forEach((d) => {
      L.circleMarker(ll(toLatLng(d.x, d.y)), {
        radius: 11, color: '#fff', weight: 2, fillColor: DRONE_COLOR[d.status] || '#8a94a6', fillOpacity: 1,
      }).bindTooltip(`${d.label} · ${d.status}`).addTo(g)
      L.marker(ll(toLatLng(d.x, d.y)), { icon: textIcon(d.label, '#fff'), interactive: false }).addTo(g)
    })

    // small maps that show one mob (feeds, zone detail, officer) start centred on it
    if (!centred.current && mobs.length === 1) {
      map.current.setView(ll(toLatLng(mobs[0].x, mobs[0].y)), 16)
      centred.current = true
    }
  }, [mobs, zones, drones, highlightZoneId, linkMobs, nav])

  return <div ref={box} className="map" style={{ height, borderRadius: 12 }} />
}

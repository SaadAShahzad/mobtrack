import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { MAP_CENTER, toLatLng } from '../geo.js'

const DRONE_COLOR = { active: '#1f9d63', returning: '#b7791f', enroute: '#2f6fed', charging: '#8a94a6', standby: '#8a94a6' }

// Same props as SvgMap, but drawn on a real Google map.
// Step 1 creates the map once. Step 2 redraws zones, mobs and drones every time the data changes.
export default function GoogleMap({ mobs = [], zones = [], drones = [], height = 280, linkMobs = true, highlightZoneId }) {
  const nav = useNavigate()
  const box = useRef(null)        // the <div> Google draws into
  const map = useRef(null)        // the Google map object
  const shapes = useRef([])       // everything drawn last time, so we can remove it before drawing again
  const centred = useRef(false)

  // 1) create the map once
  useEffect(() => {
    const g = window.google.maps
    map.current = new g.Map(box.current, {
      center: MAP_CENTER, zoom: 15, disableDefaultUI: true, zoomControl: true, gestureHandling: 'greedy',
    })
    return () => { shapes.current.forEach((s) => s.setMap(null)); shapes.current = [] }
  }, [])

  // 2) draw everything
  useEffect(() => {
    const g = window.google.maps
    shapes.current.forEach((s) => s.setMap(null))
    shapes.current = []
    const add = (shape) => { shapes.current.push(shape); return shape }
    // a Marker with scale 0 is just a text label
    const label = (pos, text, color) => add(new g.Marker({
      map: map.current, position: pos, clickable: false,
      icon: { path: g.SymbolPath.CIRCLE, scale: 0 },
      label: { text, color, fontSize: '12px', fontWeight: '700' },
    }))

    // red / watch zones
    zones.forEach((z) => {
      const nw = toLatLng(z.x, z.y), se = toLatLng(z.x + z.w, z.y + z.h)
      const color = z.kind === 'red' ? '#dc4444' : '#b7791f'
      add(new g.Rectangle({
        map: map.current, bounds: { north: nw.lat, south: se.lat, west: nw.lng, east: se.lng },
        strokeColor: color, strokeWeight: z.id === highlightZoneId ? 4 : 2, fillColor: color, fillOpacity: 0.18,
      }))
      label(toLatLng(z.x + z.w / 2, z.y + z.h / 2), z.name, color)
    })

    // mobs: a circle (bigger crowd = bigger circle), a dashed line to where it is heading, and a label
    mobs.filter((m) => m.status !== 'split' && m.status !== 'dispersed').forEach((m) => {
      const pos = toLatLng(m.x, m.y)
      if (m.tx != null) {
        add(new g.Polyline({
          map: map.current, path: [pos, toLatLng(m.tx, m.ty)], strokeOpacity: 0, clickable: false,
          icons: [{ icon: { path: 'M 0,-1 0,1', strokeOpacity: 1, strokeColor: '#2f6fed', scale: 3 }, offset: '0', repeat: '14px' }],
        }))
      }
      const circle = add(new g.Circle({
        map: map.current, center: pos, radius: 50 + m.headcount * 0.5,
        strokeColor: '#2f6fed', strokeWeight: 2, fillColor: '#2f6fed', fillOpacity: 0.35,
      }))
      if (linkMobs) circle.addListener('click', () => nav(`/mobs/${m.id}`))
      label(pos, `${m.label} · ~${m.headcount}`, '#0f2a66')
    })

    // drones that are in the air
    drones.filter((d) => d.status !== 'charging' && d.status !== 'standby').forEach((d) => {
      add(new g.Marker({
        map: map.current, position: toLatLng(d.x, d.y), title: `${d.label} · ${d.status}`,
        icon: { path: g.SymbolPath.CIRCLE, scale: 11, fillColor: DRONE_COLOR[d.status], fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2 },
        label: { text: d.label, color: '#fff', fontSize: '11px', fontWeight: '700' },
      }))
    })

    // small maps that show one mob (feeds, zone detail, officer) start centred on it
    if (!centred.current && mobs.length === 1) {
      map.current.setCenter(toLatLng(mobs[0].x, mobs[0].y))
      map.current.setZoom(16)
      centred.current = true
    }
  }, [mobs, zones, drones, highlightZoneId, linkMobs, nav])

  return <div ref={box} className="map" style={{ height, borderRadius: 12 }} />
}

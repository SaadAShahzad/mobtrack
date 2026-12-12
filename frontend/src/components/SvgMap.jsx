import { useNavigate } from 'react-router-dom'

const BLOCKS = []
for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) BLOCKS.push([6 + c * 24, 6 + r * 24])

const DRONE_COLOR = { active: '#1f9d63', returning: '#b7791f', enroute: '#2f6fed', charging: '#8a94a6', standby: '#8a94a6' }

// The simple SVG map (a 0-100 x 0-100 city grid). It needs no internet and no API key, so MapView.jsx
// falls back to it whenever Google Maps is unavailable.
export default function SvgMap({ mobs = [], zones = [], drones = [], height = 280, linkMobs = true, highlightZoneId }) {
  const nav = useNavigate()
  return (
    <svg className="map" style={{ height }} viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet">
      <rect width="100" height="100" fill="#eef1f6" />
      {BLOCKS.map(([x, y], i) => <rect key={i} x={x} y={y} width="16" height="16" rx="1.5" fill="#cfd5df" />)}
      {zones.map((z) => (
        <g key={z.id}>
          <rect x={z.x} y={z.y} width={z.w} height={z.h} rx="1.5"
            fill={z.kind === 'red' ? 'rgba(220,68,68,.18)' : 'rgba(183,121,31,.12)'}
            stroke={z.kind === 'red' ? '#dc4444' : '#b7791f'} strokeWidth={z.id === highlightZoneId ? 0.9 : 0.5}
            strokeDasharray="1.5 1" />
          <text x={z.x + 1} y={z.y + 4} fontSize="3.2" fill={z.kind === 'red' ? '#dc4444' : '#b7791f'}>{z.name}</text>
        </g>
      ))}
      {mobs.filter((m) => m.status !== 'split' && m.status !== 'dispersed').map((m) => (
        <g key={m.id} style={{ cursor: linkMobs ? 'pointer' : 'default' }}
          onClick={() => linkMobs && nav(`/mobs/${m.id}`)}>
          {m.tx != null && <line x1={m.x} y1={m.y} x2={m.tx} y2={m.ty} stroke="#2f6fed" strokeWidth="0.5" strokeDasharray="1.5 1.2" />}
          <circle cx={m.x} cy={m.y} r={2 + m.headcount / 120} fill="#2f6fed" opacity=".85" />
          <rect x={m.x - 7} y={m.y - 8} width="14" height="4.2" rx="1" fill="#2f6fed" />
          <text x={m.x} y={m.y - 5} fontSize="2.8" fill="#fff" textAnchor="middle">{m.label} · ~{m.headcount}</text>
        </g>
      ))}
      {drones.filter((d) => d.status !== 'charging' && d.status !== 'standby').map((d) => (
        <g key={d.id}>
          <rect x={d.x - 2.2} y={d.y - 2.2} width="4.4" height="4.4" rx="1" fill={DRONE_COLOR[d.status]} />
          <text x={d.x} y={d.y + 1} fontSize="2.6" fill="#fff" textAnchor="middle">{d.label}</text>
        </g>
      ))}
      <text x="94" y="6" fontSize="3" fill="#5b6577">N ↑</text>
    </svg>
  )
}

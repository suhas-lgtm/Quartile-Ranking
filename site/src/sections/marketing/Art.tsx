// src/sections/marketing/Art.tsx — the pictures on the Marketing Materials pages:
// a world map with each market pinned, an India map, and simple drawn
// illustrations (trophy, coins, plant, balance, rocket…). All inline SVG, so they
// print and save as PNG exactly as shown. Map outlines: world-atlas (Natural Earth,
// public domain), loaded only when a page with a map is open.

import { useEffect, useState, type ReactNode } from 'react'
import { geoNaturalEarth1, geoPath, geoMercator, type GeoPermissibleObjects } from 'd3-geo'
import { feature } from 'topojson-client'
import type { FeatureCollection, Feature, Geometry } from 'geojson'

type Countries = FeatureCollection<Geometry, { name: string }>
let countriesCache: Promise<Countries> | null = null
function useCountries() {
  const [c, setC] = useState<Countries | null>(null)
  useEffect(() => {
    countriesCache ??= import('world-atlas/countries-110m.json').then(m => {
      const topo = (m as unknown as { default: Parameters<typeof feature>[0] }).default ?? m
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return feature(topo as any, (topo as any).objects.countries) as unknown as Countries
    })
    countriesCache.then(setC).catch(() => undefined)
  }, [])
  return c
}

/** A market on the map; dx/dy move its label away from the pin (a line joins them) where markets crowd together. */
export interface Pin { label: string; lon: number; lat: number; value: number | null; highlight?: boolean; dx?: number; dy?: number }

/** The world with each market pinned, the pin coloured by its return. */
export function WorldMap({ pins, width = 780, height = 330, dark }: { pins: Pin[]; width?: number; height?: number; dark?: boolean }) {
  const c = useCountries()
  const proj = geoNaturalEarth1().fitExtent([[6, 6], [width - 6, height - 6]], { type: 'Sphere' } as GeoPermissibleObjects)
  const path = geoPath(proj)
  const land = dark ? '#22375A' : '#D9E3EF', edge = dark ? '#0E1F3D' : '#FFFFFF'
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" style={{ display: 'block' }}>
      <path d={path({ type: 'Sphere' } as GeoPermissibleObjects) ?? ''} fill={dark ? '#13284A' : '#EEF4FA'} />
      {c?.features.map((f, i) => (
        <path key={i} d={path(f as Feature) ?? ''} fill={f.properties?.name === 'India' ? '#F2B544' : land} stroke={edge} strokeWidth={0.5} />
      ))}
      {pins.map(p => {
        const xy = proj([p.lon, p.lat])
        if (!xy) return null
        const col = p.highlight ? '#E8A33D' : (p.value ?? 0) >= 0 ? '#1E9E6A' : '#D9534F'
        const txt = p.value == null ? '' : `${p.value >= 0 ? '+' : ''}${(p.value * 100).toFixed(1)}%`
        const dx = p.dx ?? 9, dy = p.dy ?? -19
        const w = Math.max(p.label.length, txt.length) * 5.4 + 12
        return (
          <g key={p.label} transform={`translate(${xy[0]},${xy[1]})`}>
            <circle r={13} fill={col} opacity={0.18} />
            {(p.dx != null || p.dy != null) && <line x1={0} y1={0} x2={dx + (dx < 0 ? w : 0)} y2={dy + 13} stroke={col} strokeWidth={1} />}
            <circle r={6} fill={col} stroke="#fff" strokeWidth={1.5} />
            <rect x={dx} y={dy} rx={4} width={w} height={26} fill={dark ? '#0B1A33' : '#fff'} opacity={0.95} stroke={col} strokeWidth={0.8} />
            <text x={dx + 6} y={dy + 11} fontSize={8.5} fontWeight={700} fill={dark ? '#E8EEF7' : '#0B2545'}>{p.label}</text>
            <text x={dx + 6} y={dy + 22} fontSize={8.5} fontWeight={800} fill={col}>{txt}</text>
          </g>
        )
      })}
    </svg>
  )
}

/** India's outline with a label, for the market page. */
export function IndiaMap({ value, label, size = 170 }: { value: number | null; label: string; size?: number }) {
  const c = useCountries()
  const india = c?.features.find(f => f.properties?.name === 'India')
  if (!india) return <svg width={size} height={size} />
  const proj = geoMercator().fitExtent([[8, 8], [size - 8, size - 8]], india as Feature)
  const path = geoPath(proj)
  const mumbai = proj([72.88, 19.08])
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} style={{ display: 'block' }}>
      <defs>
        <linearGradient id="india-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F7A541" /><stop offset="55%" stopColor="#F4F1EA" /><stop offset="100%" stopColor="#2E9E5B" />
        </linearGradient>
      </defs>
      <path d={path(india as Feature) ?? ''} fill="url(#india-fill)" stroke="#fff" strokeWidth={1.2} opacity={0.95} />
      <text x={size / 2} y={size - 2} fontSize={9} fontWeight={800} fill="#fff" textAnchor="middle" stroke="#0B2545" strokeWidth={2.5} paintOrder="stroke">
        {label} {value == null ? '' : `${value >= 0 ? '+' : ''}${(value * 100).toFixed(1)}%`}
      </text>
      {mumbai && (
        <g transform={`translate(${mumbai[0]},${mumbai[1]})`}>
          <circle r={9} fill="#0B2545" opacity={0.25} /><circle r={4} fill="#0B2545" stroke="#fff" strokeWidth={1.2} />

        </g>
      )}
    </svg>
  )
}

/* ── drawn illustrations (simple, flat, brand colours) ─────────────────── */

const NAVY = '#0B2545', GREEN = '#1E9E6A', BLUE = '#1F6FB2', SKY = '#5AA9E6', GOLD = '#E8A33D'
const Svg = ({ children }: { children: ReactNode }) =>
  <svg viewBox="0 0 170 130" width="100%" height="100%" style={{ display: 'block' }}>{children}</svg>

/** An illustration at a given size (they are drawn on a 170 × 130 canvas). */
export const Art = ({ children, w = 104 }: { children: ReactNode; w?: number }) => <div style={{ width: w, height: w * 130 / 170 }}>{children}</div>

export const Trophy = () => (
  <Svg>
    <circle cx={85} cy={62} r={58} fill={GOLD} opacity={0.12} />
    <path d="M58 22h54v22c0 18-12 32-27 32S58 62 58 44z" fill={GOLD} />
    <path d="M58 30H42c0 16 8 24 18 26M112 30h16c0 16-8 24-18 26" stroke={GOLD} strokeWidth={6} fill="none" strokeLinecap="round" />
    <rect x={78} y={76} width={14} height={16} fill="#C98A2B" />
    <rect x={62} y={92} width={46} height={12} rx={3} fill={NAVY} />
    <path d="M85 32l4.5 9 10 1.4-7.2 7 1.7 10-9-4.7-9 4.7 1.7-10-7.2-7 10-1.4z" fill="#fff" />
  </Svg>
)
export const Coins = () => (
  <Svg>
    <circle cx={85} cy={65} r={58} fill={GREEN} opacity={0.1} />
    {[0, 1, 2, 3, 4].map(i => <g key={`a${i}`}><ellipse cx={52} cy={104 - i * 9} rx={20} ry={6} fill={i % 2 ? '#F2C14E' : GOLD} /></g>)}
    {[0, 1, 2, 3, 4, 5, 6, 7].map(i => <g key={`b${i}`}><ellipse cx={92} cy={104 - i * 9} rx={20} ry={6} fill={i % 2 ? '#F2C14E' : GOLD} /></g>)}
    {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => <g key={`c${i}`}><ellipse cx={132} cy={104 - i * 8} rx={20} ry={6} fill={i % 2 ? '#F2C14E' : GOLD} /></g>)}
    <path d="M30 40 L70 30 L110 18 L150 8" stroke={GREEN} strokeWidth={4} fill="none" strokeLinecap="round" />
    <path d="M142 6 L152 7 L149 17" stroke={GREEN} strokeWidth={4} fill="none" strokeLinecap="round" />
  </Svg>
)
export const Plant = () => (
  <Svg>
    <circle cx={85} cy={62} r={58} fill={GREEN} opacity={0.1} />
    {[0, 1, 2].map(i => <ellipse key={i} cx={85} cy={108 - i * 8} rx={30} ry={8} fill={i % 2 ? '#F2C14E' : GOLD} />)}
    <path d="M85 92 C85 70 85 50 85 28" stroke={GREEN} strokeWidth={4} fill="none" />
    <path d="M85 62 C70 60 58 48 58 34 C74 36 84 46 85 62z" fill={GREEN} />
    <path d="M85 48 C100 46 112 34 112 20 C96 22 86 32 85 48z" fill="#2BB57E" />
    <path d="M85 30 C80 24 80 16 85 10 C90 16 90 24 85 30z" fill="#41C98F" />
  </Svg>
)
export const Scale = () => (
  <Svg>
    <circle cx={85} cy={62} r={58} fill={BLUE} opacity={0.1} />
    <rect x={82} y={24} width={6} height={74} fill={NAVY} />
    <rect x={62} y={98} width={46} height={8} rx={3} fill={NAVY} />
    <rect x={34} y={30} width={102} height={5} rx={2} fill={NAVY} />
    <path d="M42 35 L28 70 M42 35 L56 70 M128 35 L114 70 M128 35 L142 70" stroke={NAVY} strokeWidth={1.5} />
    <path d="M24 70 h36 a18 10 0 0 1 -36 0z" fill={GREEN} />
    <path d="M110 70 h36 a18 10 0 0 1 -36 0z" fill={BLUE} />
    <text x={42} y={64} textAnchor="middle" fontSize={10} fontWeight={800} fill={GREEN}>EQUITY</text>
    <text x={128} y={64} textAnchor="middle" fontSize={10} fontWeight={800} fill={BLUE}>DEBT</text>
  </Svg>
)
export const Rocket = () => (
  <Svg>
    <circle cx={85} cy={62} r={58} fill={SKY} opacity={0.14} />
    <g transform="rotate(35 85 62)">
      <path d="M85 12 C100 26 104 52 100 82 H70 C66 52 70 26 85 12z" fill="#fff" />
      <circle cx={85} cy={46} r={9} fill={SKY} stroke={NAVY} strokeWidth={3} />
      <path d="M70 70 L56 90 L70 86z M100 70 L114 90 L100 86z" fill={BLUE} />
      <path d="M74 82 L85 112 L96 82z" fill={GOLD} />
      <path d="M79 82 L85 100 L91 82z" fill="#F7D46B" />
    </g>
    {[[30, 30], [140, 24], [24, 96], [146, 100]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={2.5} fill="#fff" />)}
  </Svg>
)
export const Shield = () => (
  <Svg>
    <circle cx={85} cy={62} r={58} fill={GREEN} opacity={0.1} />
    <path d="M85 14 L124 28 V60 C124 86 106 104 85 114 C64 104 46 86 46 60 V28z" fill={NAVY} />
    <path d="M85 24 L114 35 V60 C114 80 101 94 85 102 C69 94 56 80 56 60 V35z" fill={GREEN} />
    <path d="M70 62 L81 73 L101 50" stroke="#fff" strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
)
export const Flows = () => (
  <Svg>
    <circle cx={85} cy={62} r={58} fill={BLUE} opacity={0.1} />
    <path d="M18 34 C60 34 60 62 92 62 M18 62 H92 M18 90 C60 90 60 62 92 62" stroke={SKY} strokeWidth={7} fill="none" strokeLinecap="round" />
    <circle cx={110} cy={62} r={28} fill={NAVY} />
    <text x={110} y={72} textAnchor="middle" fontSize={30} fontWeight={900} fill={GOLD}>₹</text>
    <path d="M140 62 h18 M150 54 l8 8 -8 8" stroke={GREEN} strokeWidth={5} fill="none" strokeLinecap="round" />
  </Svg>
)
export const Chart = ({ up = true }: { up?: boolean }) => (
  <Svg>
    <circle cx={85} cy={62} r={58} fill={GREEN} opacity={0.12} />
    {[[30, 70, 26], [52, 58, 38], [74, 64, 32], [96, 44, 52], [118, 34, 62]].map(([x, y, h], i) => (
      <g key={i}><rect x={x} y={y} width={14} height={h} rx={2} fill={i % 2 ? BLUE : NAVY} /></g>
    ))}
    <path d={up ? 'M24 84 L56 62 L80 70 L104 42 L144 18' : 'M24 30 L56 52 L80 44 L104 72 L144 96'} stroke={GREEN} strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx={144} cy={up ? 18 : 96} r={6} fill={GREEN} />
  </Svg>
)
export const Stars = () => (
  <Svg>
    <circle cx={85} cy={62} r={58} fill={GOLD} opacity={0.12} />
    {[[85, 52, 30], [40, 78, 16], [130, 78, 16]].map(([x, y, r], i) => {
      const pts = Array.from({ length: 10 }, (_, k) => {
        const a = (Math.PI / 5) * k - Math.PI / 2, rr = k % 2 ? r * 0.45 : r
        return `${x + rr * Math.cos(a)},${y + rr * Math.sin(a)}`
      }).join(' ')
      return <polygon key={i} points={pts} fill={i ? '#F2C14E' : GOLD} stroke="#fff" strokeWidth={2} />
    })}
  </Svg>
)
export const Dial = () => (
  <Svg>
    <circle cx={85} cy={62} r={58} fill={BLUE} opacity={0.1} />
    <path d="M30 92 A55 55 0 0 1 140 92" stroke="#E3E9F1" strokeWidth={16} fill="none" />
    <path d="M30 92 A55 55 0 0 1 120 50" stroke={GREEN} strokeWidth={16} fill="none" />
    <path d="M85 92 L118 56" stroke={NAVY} strokeWidth={5} strokeLinecap="round" />
    <circle cx={85} cy={92} r={8} fill={NAVY} />
  </Svg>
)
export const SectorGrid = () => (
  <Svg>
    <circle cx={85} cy={62} r={58} fill={BLUE} opacity={0.1} />
    {['🏦', '💊', '💻', '🚗', '🏭', '⚡', '🛒', '🏗️', '📺'].map((e, i) => (
      <g key={i} transform={`translate(${42 + (i % 3) * 43},${22 + Math.floor(i / 3) * 34})`}>
        <rect width={34} height={28} rx={7} fill="#fff" stroke="#D9E3EF" />
        <text x={17} y={20} textAnchor="middle" fontSize={16}>{e}</text>
      </g>
    ))}
  </Svg>
)
export const Globe = () => (
  <Svg>
    <circle cx={85} cy={62} r={52} fill={SKY} opacity={0.25} />
    <circle cx={85} cy={62} r={44} fill="none" stroke="#fff" strokeWidth={2} />
    <ellipse cx={85} cy={62} rx={20} ry={44} fill="none" stroke="#fff" strokeWidth={1.5} />
    <path d="M41 62 H129 M48 40 H122 M48 84 H122" stroke="#fff" strokeWidth={1.5} />
  </Svg>
)

/** A band under the page heading: a line of text on the left, a picture on the right. */
export function Hero({ kicker, line, art, dark, tint = '#EAF3FB' }: { kicker: string; line: string; art: ReactNode; dark?: boolean; tint?: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '12px 24px', margin: '0', position: 'relative', overflow: 'hidden',
                  background: dark ? 'linear-gradient(90deg,#102A52,#0E1F3D)' : `linear-gradient(90deg,${tint},#ffffff)`,
                  borderBottom: dark ? '1px solid rgba(255,255,255,.08)' : '1px solid #E3E9F1' }}>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1, textTransform: 'uppercase', color: dark ? SKY : GREEN }}>{kicker}</div>
        <div style={{ fontSize: 17, fontWeight: 800, lineHeight: 1.25, color: dark ? '#fff' : NAVY, marginTop: 4 }}>{line}</div>
      </div>
      <div style={{ flexShrink: 0 }}>{art}</div>
    </div>
  )
}

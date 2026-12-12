// src/sections/marketing/ui.tsx — the design system of the Marketing Materials
// one-pagers, after the team's reference designs: a title bar with the logo,
// KPI cards with sparklines and trend chips, smooth line and area charts,
// donuts, progress rings and bars, status pills, podium medals, fund-house
// monograms and a navy footer bar. Inline styles and SVG only, so a page looks
// the same on screen, printed to PDF and saved as PNG.

import { Children, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'

export const A3 = { w: 842, h: 1191 }
export const C = {
  navy: '#0F2747', navy2: '#16345E', ink: '#13243A', mute: '#62738A', line: '#E6ECF3', bg: '#F3F6FA',
  green: '#1FA36B', green2: '#2FC383', blue: '#2D7FD3', teal: '#24A1B5', sky: '#6BB6F0', grey: '#A9B4C2',
  amber: '#F0A43A', red: '#E05A4F', gold: '#D9A21B', silver: '#9AA7B6', bronze: '#B87333',
  dark: '#0D1C36', dark2: '#132848', darkLine: 'rgba(255,255,255,.09)', darkMute: '#9AB0CC',
}
export const HEAD = "Montserrat, Inter, 'Segoe UI', Arial, sans-serif"
export const BODY = "Inter, 'Segoe UI', Arial, sans-serif"
export const SERIES_COLOURS = [C.green, C.blue, C.amber, C.grey, C.teal, C.red, C.navy2, C.sky]

export const pct = (v: number | null | undefined, d = 1) => (v == null ? '—' : `${(v * 100).toFixed(d)}%`)
export const spct = (v: number | null | undefined, d = 1) => (v == null ? '—' : `${v >= 0 ? '+' : ''}${(v * 100).toFixed(d)}%`)
export const cr = (v: number | null | undefined) => (v == null ? '—' : Math.abs(v) >= 1e5 ? `₹${(v / 1e5).toFixed(2)} L Cr` : `₹${Math.round(v).toLocaleString('en-IN')} Cr`)
export const short = (n: string) => n.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s*-\s*(Regular|Growth|Direct).*$/i, '').replace(/\s+Fund\b.*$/i, ' Fund').replace(/\s+/g, ' ').trim()
export const dateText = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
export const monthText = (d: string) => new Date(d).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }).toUpperCase()

export const DISCLAIMER = 'Mutual Fund investments are subject to market risks, read all scheme related documents carefully. Past performance may or may not be sustained in future and is not a guarantee of future returns. Returns are of regular growth plans; up to 1 year absolute, above 1 year compounded annual (CAGR). SIP returns are XIRR of monthly instalments.'

/* ── the sheet ─────────────────────────────────────────────────────────── */

/**
 * An A3 page: 842 × 1191 (A3 at 72 points to the inch). The body's sections are
 * spread down the sheet; if a page ever holds more than fits, it is scaled down
 * to fit rather than cut off.
 */
export function Sheet({ id, dark, children }: { id: string; dark?: boolean; children: ReactNode }) {
  const inner = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = inner.current
    if (!el) return
    const fit = () => {
      el.style.zoom = '1'; el.style.width = `${A3.w}px`; el.style.height = `${A3.h}px`
      const need = el.scrollHeight
      if (need > A3.h + 1) {
        const z = A3.h / need
        el.style.zoom = String(z); el.style.width = `${A3.w / z}px`; el.style.height = `${A3.h / z}px`
      }
    }
    fit()
    document.fonts?.ready.then(fit).catch(() => undefined)
  })
  return (
    <div id={id} className="mm-page" style={{
      width: A3.w, height: A3.h, margin: '0 auto 28px', overflow: 'hidden', fontFamily: BODY,
      background: dark ? `linear-gradient(180deg, ${C.dark2} 0%, ${C.dark} 100%)` : C.bg, color: dark ? '#E9EFF8' : C.ink,
      boxShadow: '0 8px 34px rgba(0,0,0,.28)', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact',
    } as CSSProperties}>
      <div ref={inner} style={{ display: 'flex', flexDirection: 'column', width: A3.w, height: A3.h }}>{children}</div>
    </div>
  )
}

/** The body between the title bar and the footer: sections spread evenly down the sheet. */
export function Body({ children, pad = 26, gap = 14 }: { children: ReactNode; pad?: number; gap?: number }) {
  // Sections never shrink: when there is more than fits, the whole sheet is scaled down instead (Sheet).
  return (
    <div style={{ flex: '1 0 auto', padding: `${pad - 8}px ${pad}px`, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap }}>
      {Children.map(children, c => c && <div style={{ flexShrink: 0 }}>{c}</div>)}
    </div>
  )
}

export function TitleBar({ title, sub, asOf, badge, dark, art }: { title: string; sub: string; asOf: string; badge?: string; dark?: boolean; art?: ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 18, padding: '20px 26px 16px', background: dark ? 'transparent' : '#fff',
                  borderBottom: `1px solid ${dark ? C.darkLine : C.line}` }}>
      <div style={{ background: '#fff', borderRadius: 10, padding: '7px 12px', boxShadow: dark ? 'none' : '0 1px 4px rgba(15,39,71,.08)' }}>
        <img src="/logo-full.png" alt="Armstrong" style={{ height: 40, display: 'block' }} />
      </div>
      <div style={{ width: 1, alignSelf: 'stretch', background: dark ? C.darkLine : C.line }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: 25, letterSpacing: .2, lineHeight: 1.1, color: dark ? '#fff' : C.navy }}>{title}</div>
        <div style={{ fontSize: 11.5, marginTop: 4, color: dark ? C.darkMute : C.mute }}>{sub}</div>
      </div>
      {art && <div style={{ flexShrink: 0, marginRight: -6 }}>{art}</div>}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, flexShrink: 0 }}>
        {badge && <Pill tone="navy" big>{badge}</Pill>}
        <Pill tone="green">● UPDATED: {monthText(asOf)}</Pill>
      </div>
    </div>
  )
}

export function Footer({ title, note, asOf, dark }: { title: string; note?: string; asOf: string; dark?: boolean }) {
  return (
    <div>
      <div style={{ padding: '8px 26px 8px', fontSize: 7.6, lineHeight: 1.45, color: dark ? C.darkMute : C.mute }}>
        {note && <div style={{ marginBottom: 2 }}>{note}</div>}
        {DISCLAIMER} Data as of close {dateText(asOf)}.
      </div>
      <div style={{ background: dark ? '#081226' : C.navy, color: '#fff', textAlign: 'center', fontSize: 9.5, padding: '9px 0', letterSpacing: .3 }}>
        Armstrong <span style={{ opacity: .5 }}>•</span> Strong Values <span style={{ opacity: .5 }}>•</span> {title}
        <span style={{ opacity: .5 }}> •</span> Generated {monthText(asOf)} <span style={{ opacity: .5 }}>•</span> Page 1 of 1
      </div>
    </div>
  )
}

/* ── building blocks ───────────────────────────────────────────────────── */

const TONES: Record<string, [string, string]> = {
  green: [C.green, '#E4F6EE'], blue: [C.blue, '#E6F0FB'], amber: [C.amber, '#FDF2E2'], red: [C.red, '#FCE9E7'],
  navy: [C.navy, '#E7ECF3'], grey: [C.mute, '#EEF1F5'], teal: [C.teal, '#E2F4F7'],
}
export function Pill({ children, tone = 'green', solid, big }: { children: ReactNode; tone?: keyof typeof TONES | string; solid?: boolean; big?: boolean }) {
  const [fg, bg] = TONES[tone] ?? TONES.green
  return (
    <span style={{ display: 'inline-block', fontSize: big ? 10 : 9, fontWeight: 800, letterSpacing: .3, padding: big ? '4px 10px' : '3px 8px', borderRadius: 999,
                   whiteSpace: 'nowrap', color: solid ? '#fff' : fg, background: solid ? fg : bg, border: `1px solid ${solid ? fg : fg + '55'}` }}>{children}</span>
  )
}
export function Trend({ v, dark, text }: { v: number | null | undefined; dark?: boolean; text?: string }) {
  if (v == null) return null
  const up = v >= 0
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 9.5, fontWeight: 800, padding: '2px 7px', borderRadius: 999,
                   color: up ? (dark ? '#5BE3A2' : C.green) : (dark ? '#FF8A80' : C.red), background: up ? (dark ? 'rgba(47,195,131,.14)' : '#E4F6EE') : (dark ? 'rgba(224,90,79,.16)' : '#FCE9E7') }}>
      {up ? '▲' : '▼'} {text ?? spct(v)}
    </span>
  )
}

export function Card({ children, dark, style, pad = 14 }: { children: ReactNode; dark?: boolean; style?: CSSProperties; pad?: number }) {
  return <div style={{ borderRadius: 14, padding: pad, background: dark ? 'rgba(255,255,255,.045)' : '#fff',
                       border: `1px solid ${dark ? C.darkLine : C.line}`, boxShadow: dark ? 'none' : '0 2px 10px rgba(15,39,71,.06)', ...style }}>{children}</div>
}
export function H({ children, dark, sub, right }: { children: ReactNode; dark?: boolean; sub?: string; right?: ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, marginBottom: 10 }}>
      <div style={{ flex: 1 }}>
        <div style={{ fontFamily: HEAD, fontWeight: 800, fontSize: 12.5, letterSpacing: .5, textTransform: 'uppercase', color: dark ? '#fff' : C.navy }}>{children}</div>
        {sub && <div style={{ fontSize: 9.5, color: dark ? C.darkMute : C.mute, marginTop: 2 }}>{sub}</div>}
      </div>
      {right}
    </div>
  )
}

export function Kpi({ label, value, sub, delta, deltaText, spark, colour, dark, chip }: {
  label: string; value: string; sub?: string; delta?: number | null; deltaText?: string; spark?: number[]; colour?: string; dark?: boolean; chip?: ReactNode
}) {
  return (
    <Card dark={dark} pad={12} style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: .6, textTransform: 'uppercase', color: dark ? C.darkMute : C.mute }}>{label}</div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, marginTop: 4 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: value.length > 12 ? 16 : 23, lineHeight: 1.1, color: colour ?? (dark ? '#fff' : C.navy) }}>{value}</div>
          {sub && <div style={{ fontSize: 9.5, marginTop: 3, lineHeight: 1.35, color: dark ? C.darkMute : C.mute }}>{sub}</div>}
        </div>
        {spark && spark.length > 2 && <Spark points={spark} colour={(spark[spark.length - 1] >= spark[0]) ? C.green2 : C.red} />}
      </div>
      {(delta != null || chip) && <div style={{ marginTop: 6, display: 'flex', gap: 6 }}>{delta != null && <Trend v={delta} dark={dark} text={deltaText} />}{chip}</div>}
    </Card>
  )
}

/** A small line with a soft fill under it. */
export function Spark({ points, colour = C.green, w = 74, h = 30 }: { points: number[]; colour?: string; w?: number; h?: number }) {
  const lo = Math.min(...points), hi = Math.max(...points), span = hi - lo || 1
  const xy = points.map((v, i) => [(i / (points.length - 1)) * w, h - 3 - ((v - lo) / span) * (h - 6)])
  const d = smooth(xy)
  const id = `sp${Math.abs(hash(points.join(',') + colour))}`
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ display: 'block', flexShrink: 0 }}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={colour} stopOpacity={0.35} /><stop offset="100%" stopColor={colour} stopOpacity={0} /></linearGradient></defs>
      <path d={`${d} L${w},${h} L0,${h} Z`} fill={`url(#${id})`} />
      <path d={d} stroke={colour} strokeWidth={2} fill="none" strokeLinecap="round" />
      <circle cx={xy[xy.length - 1][0] - 1.5} cy={xy[xy.length - 1][1]} r={2.6} fill={colour} />
    </svg>
  )
}

/** A smooth path through points (Catmull-Rom as cubic Béziers). */
function smooth(pts: number[][]) {
  if (pts.length < 2) return ''
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`
  }
  return d
}
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)

/** Lines over time, with grid, axis labels, a legend and end dots; the first line can carry a soft fill. */
export function LineChart({ series, labels, height = 220, width = 760, dark, area = true, format = (v: number) => v.toFixed(0), ticks = 4 }: {
  series: { name: string; points: number[]; colour: string }[]; labels: string[]; height?: number; dark?: boolean; area?: boolean
  /** The drawing's own width: about the card's width in pixels, so text stays its real size. */
  width?: number
  format?: (v: number) => string; ticks?: number
}) {
  const W = width, H = height, L = 40, R = 14, T = 12, B = 24
  const all = series.flatMap(s => s.points)
  if (!all.length) return null
  let lo = Math.min(...all), hi = Math.max(...all)
  const pad = (hi - lo) * 0.08 || 1; lo -= pad; hi += pad
  const n = Math.max(...series.map(s => s.points.length))
  const x = (i: number) => L + (i / (n - 1)) * (W - L - R)
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B)
  const grid = dark ? 'rgba(255,255,255,.08)' : '#EDF1F6', txt = dark ? C.darkMute : C.mute
  const tickVals = Array.from({ length: ticks + 1 }, (_, i) => lo + ((hi - lo) * i) / ticks)
  const step = Math.max(1, Math.round((labels.length - 1) / 4))
  return (
    <div>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginBottom: 6, fontSize: 9.5, color: dark ? '#C9D6E8' : C.ink }}>
        {series.map(s => <span key={s.name} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <span style={{ width: 9, height: 9, borderRadius: 9, background: s.colour, display: 'inline-block' }} />{s.name}</span>)}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block' }}>
        <defs>{series.map((s, i) => (
          <linearGradient key={i} id={`lc${i}${hash(s.name)}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={s.colour} stopOpacity={dark ? 0.35 : 0.22} /><stop offset="100%" stopColor={s.colour} stopOpacity={0} />
          </linearGradient>))}</defs>
        {tickVals.map((v, i) => <g key={i}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke={grid} /><text x={L - 6} y={y(v) + 3} fontSize={9} fill={txt} textAnchor="end">{format(v)}</text></g>)}
        {labels.map((l, i) => (i % step === 0 || i === labels.length - 1) && <text key={i} x={x(i)} y={H - 6} fontSize={9} fill={txt} textAnchor="middle">{new Date(l).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })}</text>)}
        {series.map((s, si) => {
          const pts = s.points.map((v, i) => [x(i), y(v)])
          const d = smooth(pts)
          return (
            <g key={s.name}>
              {area && si === 0 && <path d={`${d} L${pts[pts.length - 1][0]},${H - B} L${pts[0][0]},${H - B} Z`} fill={`url(#lc${si}${hash(s.name)})`} />}
              <path d={d} stroke={s.colour} strokeWidth={si === 0 ? 2.8 : 2.2} fill="none" strokeLinecap="round" />
              <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r={4} fill={s.colour} stroke={dark ? C.dark : '#fff'} strokeWidth={1.5} />
            </g>
          )
        })}
      </svg>
    </div>
  )
}

/** A donut with each part's share on the ring, a total in the middle, and a legend beside it. */
export function Donut({ parts, centre, sub, size = 170 }: { parts: { label: string; value: number; colour: string; note?: string }[]; centre: string; sub: string; size?: number }) {
  const total = parts.reduce((t, p) => t + p.value, 0) || 1
  const r = 52, sw = 22
  let a = -Math.PI / 2
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
      <svg viewBox="0 0 140 140" width={size} height={size} style={{ flexShrink: 0 }}>
        {parts.map(p => {
          const frac = p.value / total, b = a + frac * Math.PI * 2, mid = (a + b) / 2
          const big = b - a > Math.PI ? 1 : 0
          const d = `M ${70 + r * Math.cos(a)} ${70 + r * Math.sin(a)} A ${r} ${r} 0 ${big} 1 ${70 + r * Math.cos(b)} ${70 + r * Math.sin(b)}`
          a = b
          return (
            <g key={p.label}>
              <path d={d} stroke={p.colour} strokeWidth={sw} fill="none" />
              {frac > 0.07 && <text x={70 + r * Math.cos(mid)} y={70 + r * Math.sin(mid) + 3} fontSize={8} fontWeight={800} fill="#fff" textAnchor="middle">{Math.round(frac * 100)}%</text>}
            </g>
          )
        })}
        <text x={70} y={68} textAnchor="middle" fontSize={14} fontWeight={900} fill={C.navy} fontFamily={HEAD}>{centre}</text>
        <text x={70} y={82} textAnchor="middle" fontSize={8} fill={C.mute}>{sub}</text>
      </svg>
      <div style={{ flex: 1, fontSize: 10.5 }}>
        {parts.map(p => (
          <div key={p.label} style={{ display: 'flex', alignItems: 'flex-start', gap: 7, margin: '5px 0' }}>
            <span style={{ width: 10, height: 10, borderRadius: 10, background: p.colour, marginTop: 3, flexShrink: 0 }} />
            <div><div style={{ fontWeight: 700 }}>{p.label}</div>{p.note && <div style={{ color: C.mute, fontSize: 9.5 }}>{p.note}</div>}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

/** A progress ring with the percentage in the middle. */
export function Ring({ value, label, colour = C.green2, size = 92, dark }: { value: number; label?: string; colour?: string; size?: number; dark?: boolean }) {
  const r = 38, c = 2 * Math.PI * r, v = Math.max(0, Math.min(1, value))
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} style={{ display: 'block' }}>
      <circle cx={50} cy={50} r={r} stroke={dark ? 'rgba(255,255,255,.12)' : '#E6ECF3'} strokeWidth={10} fill="none" />
      <circle cx={50} cy={50} r={r} stroke={colour} strokeWidth={10} fill="none" strokeLinecap="round"
              strokeDasharray={`${c * v} ${c}`} transform="rotate(-90 50 50)" />
      <text x={50} y={label ? 52 : 56} textAnchor="middle" fontSize={20} fontWeight={900} fontFamily={HEAD} fill={dark ? '#fff' : C.navy}>{Math.round(v * 100)}%</text>
      {label && <text x={50} y={66} textAnchor="middle" fontSize={8} fill={dark ? C.darkMute : C.mute}>{label}</text>}
    </svg>
  )
}

/** A labelled progress bar, its value at the end and an optional pill (as in "Sector performance overview"). */
export function Meter({ label, value, frac, colour = C.navy, pill, dark }: { label: ReactNode; value?: string; frac: number; colour?: string; pill?: ReactNode; dark?: boolean }) {
  return (
    <div style={{ margin: '0 0 10px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 10.5, marginBottom: 4 }}>
        <div style={{ flex: 1, fontWeight: 700, color: dark ? '#E9EFF8' : C.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</div>
        {value && <div style={{ fontWeight: 800, color: dark ? '#fff' : C.navy }}>{value}</div>}
        {pill}
      </div>
      <div style={{ height: 9, borderRadius: 9, background: dark ? 'rgba(255,255,255,.08)' : '#E9EEF5' }}>
        <div style={{ width: `${Math.max(2, Math.min(100, frac * 100))}%`, height: '100%', borderRadius: 9, background: colour }} />
      </div>
    </div>
  )
}

/** A horizontal bar with a label inside it and the value after it (as in "Sector performance vs target"). */
export function InBar({ label, frac, colour, inner, value, dark }: { label: string; frac: number; colour: string; inner?: string; value: string; dark?: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '7px 0' }}>
      <div style={{ width: 112, textAlign: 'right', fontSize: 10.5, color: dark ? '#C9D6E8' : C.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</div>
      <div style={{ flex: 1, height: 26, position: 'relative' }}>
        <div style={{ position: 'absolute', inset: 0, borderRadius: 6, background: dark ? 'rgba(255,255,255,.04)' : '#F0F4F9' }} />
        {inner && frac < 0.45 && <span style={{ position: 'absolute', left: `calc(${Math.max(6, frac * 100)}% + 6px)`, top: 6, fontSize: 8.5, fontWeight: 800,
                                                 color: dark ? C.darkMute : C.mute, whiteSpace: 'nowrap' }}>{inner}</span>}
        <div style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: `${Math.max(6, Math.min(100, frac * 100))}%`, borderRadius: 6,
                      background: `linear-gradient(90deg, ${colour}cc, ${colour})`, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', paddingRight: 6 }}>
          {inner && frac >= 0.45 && <span style={{ fontSize: 8.5, fontWeight: 800, color: '#fff', background: 'rgba(0,0,0,.22)', padding: '2px 6px', borderRadius: 5, whiteSpace: 'nowrap' }}>{inner}</span>}
        </div>
      </div>
      <div style={{ width: 52, fontSize: 12, fontWeight: 900, fontFamily: HEAD, color: dark ? '#fff' : C.navy }}>{value}</div>
    </div>
  )
}

/** A fund house's initials in a coloured circle — the stand-in for the portraits in the references. */
export function Monogram({ name, size = 34, ring }: { name: string; size?: number; ring?: string }) {
  const words = name.replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean)
  const second = words.slice(1).find(w => !/^(India|Fund|Mutual|of|the|and)$/i.test(w))
  const init = second ? (words[0]?.[0] ?? '?') + second[0] : (words[0] ?? '?').slice(0, 2)
  const hues = [210, 155, 28, 265, 190, 340, 45, 120]
  const h = hues[Math.abs(hash(words[0] ?? '')) % hues.length]
  return (
    <div style={{ width: size, height: size, borderRadius: size, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: `linear-gradient(135deg, hsl(${h} 62% 48%), hsl(${h} 70% 34%))`, color: '#fff', fontFamily: HEAD, fontWeight: 800,
                  fontSize: size * 0.36, letterSpacing: .5, border: ring ? `3px solid ${ring}` : '2px solid #fff', boxShadow: '0 2px 6px rgba(15,39,71,.18)' }}>
      {init.toUpperCase()}
    </div>
  )
}

/** A medal with a ribbon, for the podium cards. */
export function Medal({ rank, size = 34 }: { rank: number; size?: number }) {
  const col = rank === 1 ? C.gold : rank === 2 ? C.silver : C.bronze
  return (
    <svg viewBox="0 0 40 48" width={size} height={size * 1.2} style={{ display: 'block' }}>
      <path d="M12 0 L20 14 L28 0 L34 0 L24 20 L16 20 L6 0z" fill={rank === 1 ? C.green : rank === 2 ? C.blue : C.red} opacity={0.9} />
      <circle cx={20} cy={31} r={14} fill={col} stroke="#fff" strokeWidth={2} />
      <circle cx={20} cy={31} r={10} fill="none" stroke="rgba(255,255,255,.55)" strokeWidth={1.2} />
      <text x={20} y={36} textAnchor="middle" fontSize={13} fontWeight={900} fill="#fff" fontFamily={HEAD}>{rank}</text>
    </svg>
  )
}

/** A rank number in a rounded square. */
export function Rank({ n, dark }: { n: number; dark?: boolean }) {
  const col = n === 1 ? C.gold : n === 2 ? C.silver : n === 3 ? C.bronze : dark ? 'rgba(255,255,255,.12)' : '#E9EEF5'
  return <span style={{ display: 'inline-flex', width: 24, height: 24, borderRadius: 7, alignItems: 'center', justifyContent: 'center', fontSize: 10.5, fontWeight: 900,
                        fontFamily: HEAD, background: col, color: n <= 3 ? '#fff' : dark ? '#fff' : C.navy }}>{String(n).padStart(2, '0')}</span>
}

/** Table cell styles, light and dark. */
export const th = (dark?: boolean, right?: boolean): CSSProperties => ({ textAlign: right ? 'right' : 'left', fontSize: 9, fontWeight: 800, letterSpacing: .5, textTransform: 'uppercase',
  color: dark ? C.darkMute : C.mute, padding: '8px 8px', background: dark ? 'rgba(255,255,255,.04)' : '#F5F8FC', borderBottom: `1px solid ${dark ? C.darkLine : C.line}` })
export const td = (dark?: boolean, right?: boolean, strong?: boolean): CSSProperties => ({ textAlign: right ? 'right' : 'left', fontSize: 10.5, padding: '8px 8px',
  borderBottom: `1px solid ${dark ? C.darkLine : '#EEF2F7'}`, fontWeight: strong ? 800 : 400, color: dark ? '#E9EFF8' : C.ink, verticalAlign: 'middle' })

/** A coloured dot and a short point, as in "Key strategic takeaways". */
export function Point({ title, text, colour, dark }: { title: string; text: string; colour: string; dark?: boolean }) {
  return (
    <div style={{ display: 'flex', gap: 9, padding: '10px 12px', borderRadius: 10, background: dark ? 'rgba(255,255,255,.04)' : '#fff',
                  border: `1px solid ${dark ? C.darkLine : C.line}` }}>
      <span style={{ width: 11, height: 11, borderRadius: 11, background: colour, marginTop: 2, flexShrink: 0 }} />
      <div>
        <div style={{ fontWeight: 800, fontSize: 11, color: dark ? '#fff' : C.navy }}>{title}</div>
        <div style={{ fontSize: 10, lineHeight: 1.45, color: dark ? C.darkMute : C.mute, marginTop: 2 }}>{text}</div>
      </div>
    </div>
  )
}

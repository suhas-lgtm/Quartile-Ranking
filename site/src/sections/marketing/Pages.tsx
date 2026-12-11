// src/sections/marketing/Pages.tsx — the Marketing Materials one-pagers.
//
// Six looks, after the team's reference designs: a light leaderboard, a dark
// overview, a scorecard with a big headline card, a spotlight with a sidebar, a
// podium, and a matrix of cards. Each page uses one of them. Colours are fixed
// (not the dashboard theme) so a page looks and prints the same for everyone.
//
// Every page is an A3 sheet (portrait, 297 × 420 mm): an 842 × 1191 box, the A3
// shape at 72 points to the inch. Its content is scaled to fill the sheet, so a
// page with less on it is set larger rather than left half empty.

import { useLayoutEffect, useRef, type ReactNode } from 'react'
import type { Edition, Fund } from './build'
import { Chart, Coins, Dial, Flows, Hero, IndiaMap, Plant, Rocket, Scale, SectorGrid, Shield, Stars, Trophy, WorldMap, type Pin } from './Art'

const NAVY = '#0B2545', GREEN = '#1E9E6A', BLUE = '#1F6FB2', SKY = '#5AA9E6', GREY = '#8DA0B5', INK = '#13243A', MUTE = '#5B6B7F'
const pct = (v: number | null | undefined, d = 1) => (v == null ? '—' : `${(v * 100).toFixed(d)}%`)
const spct = (v: number | null | undefined, d = 1) => (v == null ? '—' : `${v >= 0 ? '+' : ''}${(v * 100).toFixed(d)}%`)
const cr = (v: number | null | undefined) => (v == null ? '—' : v >= 1e5 ? `₹${(v / 1e5).toFixed(2)} L Cr` : `₹${Math.round(v).toLocaleString('en-IN')} Cr`)
const short = (n: string) => n.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+Fund\b.*$/i, ' Fund').replace(/\s+/g, ' ').trim()
const date = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

export const DISCLAIMER = 'Mutual Fund investments are subject to market risks, read all scheme related documents carefully. Past performance may or may not be sustained in future and is not a guarantee of future returns. Returns are of regular growth plans; up to 1 year absolute, above 1 year compounded annual (CAGR). SIP returns are XIRR of monthly instalments.'

export interface PageProps { e: Edition }

/* ── shared pieces ─────────────────────────────────────────────────────── */

export const A3 = { w: 842, h: 1191 }

function Shell({ id, dark, children }: { id: string; dark?: boolean; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  // Scale the content to fill the A3 sheet: narrower and larger, measured until it fits.
  useLayoutEffect(() => {
    const fit = () => {
      const el = inner.current, b = box.current
      if (!el || !b) return
      let z = 1
      el.style.minHeight = ''
      for (let i = 0; i < 8; i++) {
        el.style.zoom = String(z)
        el.style.width = `${A3.w / z}px`
        const h = b.getBoundingClientRect().height
        const next = Math.max(0.75, Math.min(1.6, z * Math.pow(A3.h / h, 0.7)))
        if (Math.abs(next - z) < 0.004 && h <= A3.h) break
        z = h > A3.h && next >= z ? z * 0.98 : next
      }
      // Never spill past the sheet.
      for (let i = 0; i < 20 && b.getBoundingClientRect().height > A3.h; i++) {
        z *= 0.985; el.style.zoom = String(z); el.style.width = `${A3.w / z}px`
      }
      // Then stretch to the full sheet: the body takes what is left, so the footer sits at the bottom.
      el.style.minHeight = `${A3.h / z}px`
    }
    fit()
    document.fonts?.ready.then(fit).catch(() => undefined)
  })
  return (
    <div id={id} className="mm-page" style={{
      width: A3.w, height: A3.h, margin: '0 auto 28px', overflow: 'hidden', fontFamily: "Inter, 'Segoe UI', Arial, sans-serif",
      background: dark ? 'linear-gradient(180deg,#0E1F3D,#0A1730)' : '#F4F7FB', color: dark ? '#E8EEF7' : INK,
      boxShadow: '0 6px 30px rgba(0,0,0,.25)', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact',
      display: 'flex', flexDirection: 'column',
    } as React.CSSProperties}>
      <div ref={box}><div ref={inner} style={{ display: 'flex', flexDirection: 'column' }}>{children}</div></div>
    </div>
  )
}
function Header({ title, sub, e, dark, badge }: { title: string; sub: string; e: Edition; dark?: boolean; badge?: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '18px 24px', background: dark ? 'transparent' : '#fff',
                  borderBottom: dark ? '1px solid rgba(255,255,255,.08)' : '1px solid #E3E9F1' }}>
      <div style={{ background: '#fff', borderRadius: 8, padding: '6px 10px' }}><img src="/logo-full.png" alt="Armstrong" style={{ height: 34, display: 'block' }} /></div>
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 800, fontSize: 20, letterSpacing: .3, color: dark ? '#fff' : NAVY }}>{title}</div>
        <div style={{ fontSize: 11, color: dark ? '#9FB2CC' : MUTE }}>{sub}</div>
      </div>
      <div style={{ textAlign: 'right', fontSize: 10, color: dark ? '#9FB2CC' : MUTE }}>
        {badge && <div style={{ display: 'inline-block', padding: '3px 8px', borderRadius: 999, background: GREEN, color: '#fff', fontWeight: 700, marginBottom: 4 }}>{badge}</div>}
        <div>Data as of {date(e.as_of)}</div>
      </div>
    </div>
  )
}
function Footer({ dark, extra }: { dark?: boolean; extra?: string }) {
  return (
    <div style={{ padding: '10px 24px 14px', fontSize: 8.5, lineHeight: 1.45, color: dark ? '#8EA2BE' : MUTE,
                  borderTop: dark ? '1px solid rgba(255,255,255,.08)' : '1px solid #E3E9F1', background: dark ? 'transparent' : '#fff' }}>
      {extra && <div style={{ marginBottom: 3 }}>{extra}</div>}
      <b>Armstrong Capital · Strong Values</b> · {DISCLAIMER}
    </div>
  )
}
function Kpi({ label, value, sub, dark, accent }: { label: string; value: string; sub?: string; dark?: boolean; accent?: string }) {
  return (
    <div style={{ flex: 1, minWidth: 0, borderRadius: 10, padding: '10px 12px', background: dark ? 'rgba(255,255,255,.05)' : '#fff',
                  border: dark ? '1px solid rgba(255,255,255,.08)' : '1px solid #E3E9F1' }}>
      <div style={{ fontSize: 9.5, textTransform: 'uppercase', letterSpacing: .4, color: dark ? '#9FB2CC' : MUTE }}>{label}</div>
      <div style={{ fontSize: value.length > 14 ? 14 : 19, lineHeight: 1.2, fontWeight: 800, color: accent ?? (dark ? '#fff' : NAVY) }}>{value}</div>
      {sub && <div style={{ fontSize: 9.5, color: dark ? '#9FB2CC' : MUTE, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sub}</div>}
    </div>
  )
}
function H({ children, dark }: { children: ReactNode; dark?: boolean }) {
  return <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: .4, textTransform: 'uppercase', margin: '14px 0 8px', color: dark ? '#fff' : NAVY }}>{children}</div>
}
function Card({ children, dark, style }: { children: ReactNode; dark?: boolean; style?: React.CSSProperties }) {
  return <div style={{ borderRadius: 12, padding: 14, background: dark ? 'rgba(255,255,255,.04)' : '#fff',
                       border: dark ? '1px solid rgba(255,255,255,.08)' : '1px solid #E3E9F1', ...style }}>{children}</div>
}
function Bar({ label, value, max, colour, right, dark }: { label: string; value: number; max: number; colour: string; right: string; dark?: boolean }) {
  const w = Math.max(2, Math.min(100, (Math.abs(value) / (max || 1)) * 100))
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '5px 0', fontSize: 10.5 }}>
      <div style={{ width: 150, flexShrink: 0, color: dark ? '#C9D6E8' : INK, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</div>
      <div style={{ flex: 1, height: 14, borderRadius: 4, background: dark ? 'rgba(255,255,255,.06)' : '#EDF2F8' }}>
        <div style={{ width: `${w}%`, height: '100%', borderRadius: 4, background: colour }} />
      </div>
      <div style={{ width: 62, textAlign: 'right', fontWeight: 700 }}>{right}</div>
    </div>
  )
}
function Pill({ text, colour }: { text: string; colour: string }) {
  return <span style={{ fontSize: 9, fontWeight: 700, padding: '2px 7px', borderRadius: 999, color: '#fff', background: colour, whiteSpace: 'nowrap' }}>{text}</span>
}
const th: React.CSSProperties = { textAlign: 'left', fontSize: 9.5, fontWeight: 700, color: MUTE, padding: '6px 6px', borderBottom: '1px solid #E3E9F1', textTransform: 'uppercase' }
const td: React.CSSProperties = { fontSize: 10.5, padding: '6px 6px', borderBottom: '1px solid #EEF2F7' }
const thD: React.CSSProperties = { ...th, color: '#9FB2CC', borderBottom: '1px solid rgba(255,255,255,.1)' }
const tdD: React.CSSProperties = { ...td, borderBottom: '1px solid rgba(255,255,255,.06)' }
const right = (s: React.CSSProperties): React.CSSProperties => ({ ...s, textAlign: 'right' })

function Donut({ parts, centre, sub }: { parts: { label: string; value: number; colour: string }[]; centre: string; sub: string }) {
  const total = parts.reduce((t, p) => t + p.value, 0) || 1
  let a = -Math.PI / 2
  const arcs = parts.map(p => {
    const b = a + (p.value / total) * Math.PI * 2
    const large = b - a > Math.PI ? 1 : 0
    const [x1, y1, x2, y2] = [60 + 50 * Math.cos(a), 60 + 50 * Math.sin(a), 60 + 50 * Math.cos(b), 60 + 50 * Math.sin(b)]
    const d = `M ${x1} ${y1} A 50 50 0 ${large} 1 ${x2} ${y2}`
    a = b
    return <path key={p.label} d={d} stroke={p.colour} strokeWidth={18} fill="none" />
  })
  return (
    <svg viewBox="0 0 120 120" width={150} height={150}>
      {arcs}
      <text x="60" y="58" textAnchor="middle" fontSize="12" fontWeight="800" fill={NAVY}>{centre}</text>
      <text x="60" y="72" textAnchor="middle" fontSize="7" fill={MUTE}>{sub}</text>
    </svg>
  )
}

/* ── 1 · Market snapshot — dark overview ───────────────────────────────── */

export function MarketPage({ e }: PageProps) {
  const rows = e.pages.market.rows
  const pick = (n: string) => rows.find(r => r.name === n)
  const n50 = pick('NIFTY 50'), mid = rows.find(r => /MIDCAP 150/i.test(r.name)), sml = rows.find(r => /SMALLCAP 250/i.test(r.name))
  const broad = rows.filter(r => r.broad)
  const others = rows.filter(r => !r.broad).slice(0, 8)
  const lead = others[0]
  const max = Math.max(...broad.map(r => Math.abs(r.r1y ?? 0)), 0.01)
  return (
    <Shell id="mm-market" dark>
      <Header dark e={e} title="MARKET SNAPSHOT" sub="How India's markets have moved · Armstrong market update" />
      <Hero dark kicker="Markets at a glance" line={`Nifty 50 ${spct(n50?.r1y)} over the past year — here's where India's markets stand`} art={<IndiaMap value={n50?.r1y ?? null} label="Nifty 50" size={150} />} />
      <div style={{ padding: '16px 24px', flex: 1 }}>
        <div style={{ display: 'flex', gap: 10 }}>
          <Kpi dark label="Nifty 50 · 1 year" value={spct(n50?.r1y)} sub={`1 month ${spct(n50?.r1m)} · 5Y ${pct(n50?.r5y)} a year`} accent={(n50?.r1y ?? 0) >= 0 ? '#4ADE80' : '#F87171'} />
          <Kpi dark label="Midcap 150 · 1 year" value={spct(mid?.r1y)} sub={`3 years ${pct(mid?.r3y)} a year`} />
          <Kpi dark label="Smallcap 250 · 1 year" value={spct(sml?.r1y)} sub={`3 years ${pct(sml?.r3y)} a year`} />
          <Kpi dark label="Best sector / market · 1Y" value={lead ? spct(lead.r1y) : '—'} sub={lead?.name} accent="#4ADE80" />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 12 }}>
          <Card dark>
            <H dark>Indian market · last 1 year</H>
            {broad.map(r => <Bar dark key={r.name} label={r.name} value={r.r1y ?? 0} max={max} colour={(r.r1y ?? 0) >= 0 ? GREEN : '#E45858'} right={spct(r.r1y)} />)}
            <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 8 }}>
              <thead><tr><th style={thD}>Index</th><th style={right(thD)}>1M</th><th style={right(thD)}>3Y</th><th style={right(thD)}>5Y</th></tr></thead>
              <tbody>{broad.map(r => (
                <tr key={r.name}><td style={tdD}>{r.name}</td><td style={right(tdD)}>{spct(r.r1m)}</td>
                  <td style={right(tdD)}>{pct(r.r3y)}</td><td style={right(tdD)}>{pct(r.r5y)}</td></tr>
              ))}</tbody>
            </table>
          </Card>
          <Card dark>
            <H dark>Sectors &amp; global markets · best over 1 year</H>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr><th style={thD}>Index</th><th style={right(thD)}>1M</th><th style={right(thD)}>1Y</th><th style={right(thD)}>3Y</th></tr></thead>
              <tbody>{others.map(r => (
                <tr key={r.name}><td style={tdD}>{r.name}</td><td style={right(tdD)}>{spct(r.r1m)}</td>
                  <td style={{ ...right(tdD), fontWeight: 800, color: (r.r1y ?? 0) >= 0 ? '#4ADE80' : '#F87171' }}>{spct(r.r1y)}</td><td style={right(tdD)}>{pct(r.r3y)}</td></tr>
              ))}</tbody>
            </table>
            <div style={{ fontSize: 9, color: '#8EA2BE', marginTop: 6 }}>3Y and 5Y are compounded a year.</div>
          </Card>
        </div>
        <H dark>Key takeaways</H>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {[
            n50 && `Nifty 50 is ${spct(n50.r1y)} over the last year and has compounded ${pct(n50.r5y)} a year over 5 years.`,
            mid && sml && `Mid and small caps: Midcap 150 ${spct(mid.r1y)}, Smallcap 250 ${spct(sml.r1y)} over one year — bigger swings both ways.`,
            lead && `${lead.name} led sectors and global markets over the year at ${spct(lead.r1y)}.`,
            'Markets move in cycles: staying invested through a full cycle, with SIPs, smooths the ride.',
          ].filter(Boolean).map((t, i) => (
            <Card dark key={i} style={{ padding: 10, fontSize: 10.5 }}><span style={{ color: [GREEN, SKY, '#C9D6E8', BLUE][i] }}>● </span>{t}</Card>
          ))}
        </div>
      </div>
      <Footer dark extra="Index returns from daily closes; 1 month and 1 year absolute, 3 and 5 years compounded a year." />
    </Shell>
  )
}

/* ── 2 · Top performers — light leaderboard ────────────────────────────── */

export function TopPage({ e }: PageProps) {
  const rows = e.pages.top.rows
  const lead = best3(rows)
  const beat = rows.filter(r => r.r3 != null && r.bench3 != null && r.r3 > r.bench3).length
  const max = Math.max(...rows.map(r => r.r3 ?? 0), 0.01)
  return (
    <Shell id="mm-top">
      <Header e={e} title="TOP PERFORMERS ONE-PAGER" sub="The best 3-year performer in each fund category" />
      <Hero kicker="Category champions" line="The funds that led their category over the last three years" art={<Trophy />} tint="#FFF4E0" />
      <div style={{ padding: '16px 24px', flex: 1 }}>
        <div style={{ display: 'flex', gap: 10 }}>
          <Kpi label="Top performer" value={lead ? short(lead.name).replace(/ Fund$/, '') : '—'} sub={lead?.cat} />
          <Kpi label="Its 3-year return" value={lead ? pct(lead.r3) : '—'} sub="a year, compounded" accent={GREEN} />
          <Kpi label="Category leaders" value={String(rows.length)} sub="one per category" />
          <Kpi label="Beat their index" value={`${beat} of ${rows.length}`} sub="over 3 years" accent={GREEN} />
        </div>
        <H>Leaderboard · best in each category</H>
        <Card style={{ padding: 6 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th style={th}>Category</th><th style={th}>Fund</th><th style={right(th)}>1Y</th><th style={right(th)}>3Y</th>
              <th style={right(th)}>5Y</th><th style={right(th)}>vs index (3Y)</th></tr></thead>
            <tbody>{rows.map(r => {
              const d = r.r3 != null && r.bench3 != null ? r.r3 - r.bench3 : null
              return (
                <tr key={r.code}>
                  <td style={{ ...td, color: MUTE }}>{r.cat}</td>
                  <td style={{ ...td, fontWeight: 700 }}>{short(r.name)}</td>
                  <td style={right(td)}>{spct(r.r1)}</td>
                  <td style={{ ...right(td), fontWeight: 800, color: GREEN }}>{pct(r.r3)}</td>
                  <td style={right(td)}>{pct(r.r5)}</td>
                  <td style={right(td)}>{d == null ? '—' : <Pill text={`${d >= 0 ? '+' : ''}${(d * 100).toFixed(1)}%`} colour={d >= 0 ? GREEN : '#C0504D'} />}</td>
                </tr>
              )
            })}</tbody>
          </table>
        </Card>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: 12, marginTop: 12 }}>
          {lead && (
            <Card>
              <H>Star performer</H>
              <div style={{ fontWeight: 800, fontSize: 14, color: NAVY }}>{short(lead.name)}</div>
              <div style={{ fontSize: 10, color: MUTE, marginBottom: 6 }}>{lead.cat}</div>
              <ul style={{ fontSize: 10.5, margin: 0, paddingLeft: 16, lineHeight: 1.6 }}>
                <li>{pct(lead.r3)} a year over 3 years</li>
                {lead.bench3 != null && <li>{spct((lead.r3 ?? 0) - lead.bench3)} a year ahead of {lead.bench}</li>}
                {lead.sip3 != null && <li>3-year SIP return {pct(lead.sip3)}</li>}
              </ul>
            </Card>
          )}
          <Card>
            <H>3-year return of each leader</H>
            {rows.slice(0, 8).map(r => <Bar key={r.code} label={r.cat} value={r.r3 ?? 0} max={max} colour={NAVY} right={pct(r.r3)} />)}
          </Card>
        </div>
      </div>
      <Footer extra="Leaders are the highest 3-year return in each category among funds of ₹1,000 Cr AUM or more." />
    </Shell>
  )
}
const best3 = <T extends { r3: number | null }>(xs: T[]) => [...xs].sort((a, b) => (b.r3 ?? -9) - (a.r3 ?? -9))[0]

/* ── 3 · Category scorecard — headline card + donut ────────────────────── */

export function ScorecardPage({ e }: PageProps) {
  const cats = e.pages.scorecard.cats
  const eq = cats.filter(c => !/Hybrid|Balanced|Multi Asset/.test(c.name))
  const avg = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null }
  const eq3 = avg(eq.map(c => c.avg3)), eq1 = avg(eq.map(c => c.avg1))
  const lead = [...cats].sort((a, b) => (b.avg3 ?? -9) - (a.avg3 ?? -9))[0]
  const byAum = [...cats].sort((a, b) => b.aum - a.aum).slice(0, 5)
  const cols = [NAVY, BLUE, GREEN, GREY, SKY]
  const beatAll = cats.reduce((t, c) => t + c.beat3, 0), withAll = cats.reduce((t, c) => t + c.with3, 0)
  return (
    <Shell id="mm-scorecard">
      <Header e={e} title="CATEGORY SCORECARD" sub="Which kinds of funds have done best" badge="FUND CATEGORIES" />
      <Hero kicker="Category report card" line="How each kind of fund has done against its own index" art={<Dial />} />
      <div style={{ padding: '16px 24px', flex: 1 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: 12 }}>
          <div style={{ borderRadius: 12, padding: 16, background: NAVY, color: '#fff' }}>
            <div style={{ fontSize: 10, letterSpacing: .4, opacity: .8 }}>EQUITY FUNDS · AVERAGE 3-YEAR RETURN</div>
            <div style={{ fontSize: 38, fontWeight: 900 }}>{pct(eq3)}</div>
            <div style={{ fontSize: 10.5, opacity: .85 }}>a year, compounded · 1 year {spct(eq1)}</div>
            <div style={{ display: 'flex', gap: 16, marginTop: 12, fontSize: 10.5 }}>
              {eq.slice(0, 4).map(c => <div key={c.name}><div style={{ opacity: .75 }}>{c.name}</div><div style={{ fontWeight: 800, fontSize: 14 }}>{pct(c.avg3)}</div></div>)}
            </div>
          </div>
          <div style={{ borderRadius: 12, padding: 16, background: GREEN, color: '#fff' }}>
            <div style={{ fontSize: 10, letterSpacing: .4, opacity: .85 }}>FUNDS BEATING THEIR INDEX · 3 YEARS</div>
            <div style={{ fontSize: 34, fontWeight: 900 }}>{withAll ? `${Math.round((beatAll / withAll) * 100)}%` : '—'}</div>
            <div style={{ fontSize: 10.5 }}>{beatAll} of {withAll} funds</div>
            {lead && <div style={{ marginTop: 10, display: 'inline-block', padding: '3px 9px', borderRadius: 999, background: 'rgba(255,255,255,.2)', fontSize: 10 }}>Top category: {lead.name}</div>}
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 12, marginTop: 12 }}>
          <Card>
            <H>Category average vs its index · 3 years</H>
            {cats.slice(0, 9).map(c => {
              const d = c.avg3 != null && c.bench3 != null ? c.avg3 - c.bench3 : null
              return (
                <div key={c.name} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 10.5, margin: '5px 0' }}>
                  <div style={{ width: 150 }}>{c.name}</div>
                  <div style={{ flex: 1, height: 10, borderRadius: 5, background: '#EDF2F8' }}>
                    <div style={{ width: `${Math.max(3, Math.min(100, ((c.avg3 ?? 0) / 0.3) * 100))}%`, height: '100%', borderRadius: 5, background: BLUE }} />
                  </div>
                  <div style={{ width: 48, textAlign: 'right', fontWeight: 700 }}>{pct(c.avg3)}</div>
                  <div style={{ width: 54, textAlign: 'right' }}>{d == null ? '' : <Pill text={`${d >= 0 ? '+' : ''}${(d * 100).toFixed(1)}%`} colour={d >= 0 ? GREEN : '#C0504D'} />}</div>
                </div>
              )
            })}
          </Card>
          <Card style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <H>Where the money is · top 5 by AUM</H>
            <Donut parts={byAum.map((c, i) => ({ label: c.name, value: c.aum, colour: cols[i] }))}
                   centre={cr(byAum.reduce((t, c) => t + c.aum, 0))} sub="in these 5" />
            <div style={{ width: '100%', fontSize: 10, marginTop: 6 }}>
              {byAum.map((c, i) => <div key={c.name} style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span><span style={{ color: cols[i] }}>● </span>{c.name}</span><b>{cr(c.aum)}</b></div>)}
            </div>
          </Card>
        </div>
        <H>Funds beating their index, by category (3 years)</H>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
          {cats.slice(0, 9).map(c => (
            <Card key={c.name} style={{ padding: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 10.5, fontWeight: 700 }}>{c.name}</span>
                <Pill text={c.with3 ? `${Math.round((c.beat3 / c.with3) * 100)}%` : '—'} colour={c.with3 && c.beat3 / c.with3 >= 0.5 ? GREEN : BLUE} />
              </div>
              <div style={{ fontSize: 9.5, color: MUTE }}>{c.beat3} of {c.with3} beat {c.bench ?? 'the index'}</div>
            </Card>
          ))}
        </div>
      </div>
      <Footer />
    </Shell>
  )
}

/* ── 4 · Armstrong star picks — spotlight with sidebar ─────────────────── */

export function PicksPage({ e }: PageProps) {
  const { rows, badges } = e.pages.picks
  const podium = [...rows].sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, 3)
  const order = [podium[1], podium[0], podium[2]].filter(Boolean) as (Fund & { score: number | null })[]
  const avg3 = rows.length ? rows.reduce((t, r) => t + (r.r3 ?? 0), 0) / rows.length : null
  return (
    <Shell id="mm-picks">
      <div style={{ display: 'grid', gridTemplateColumns: '210px 1fr', flex: 1 }}>
        <div style={{ background: NAVY, color: '#fff', padding: '20px 16px' }}>
          <div style={{ background: '#fff', borderRadius: 8, padding: 8, textAlign: 'center' }}><img src="/logo-full.png" alt="Armstrong" style={{ height: 40 }} /></div>
          {[
            ['Star picks', `${rows.length} funds`, 'one per core equity category'],
            ['Average 3-year return', pct(avg3), 'a year, of the picks'],
            ['How we pick', 'Quality score', 'return for risk, alpha, falls, capture'],
          ].map(([l, v, s]) => (
            <div key={l} style={{ marginTop: 22, borderTop: '1px solid rgba(255,255,255,.15)', paddingTop: 12 }}>
              <div style={{ fontSize: 9.5, opacity: .7, textTransform: 'uppercase', letterSpacing: .4 }}>{l}</div>
              <div style={{ fontSize: 18, fontWeight: 800 }}>{v}</div>
              <div style={{ fontSize: 9.5, opacity: .7 }}>{s}</div>
            </div>
          ))}
          <div style={{ marginTop: 26, fontSize: 9, opacity: .6 }}>Data as of {date(e.as_of)}</div>
        </div>
        <div style={{ padding: '20px 22px' }}>
          <div style={{ fontSize: 10, color: MUTE, letterSpacing: .4 }}>ARMSTRONG RESEARCH · STAR PICKS</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 26, fontWeight: 900, color: NAVY, lineHeight: 1.1 }}>ARMSTRONG STAR PICKS</div>
              <div style={{ fontSize: 11, color: MUTE }}>Funds that balance returns, risk and how they hold up in falls — ranked by our research quality score</div>
            </div>
            <Stars />
          </div>
          <H>Top 3 by quality score</H>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.1fr 1fr', gap: 10, alignItems: 'end' }}>
            {order.map(f => {
              const rank = podium.indexOf(f) + 1
              const c = rank === 1 ? GREEN : rank === 2 ? GREY : BLUE
              return (
                <div key={f.code} style={{ borderRadius: 12, border: `2px solid ${c}`, background: '#fff', padding: rank === 1 ? '16px 10px' : '10px', textAlign: 'center' }}>
                  <div style={{ fontSize: 22 }}>{rank === 1 ? '🏆' : rank === 2 ? '🥈' : '🥉'}</div>
                  <div style={{ fontSize: 10, color: c, fontWeight: 800 }}>0{rank} · {f.cat}</div>
                  <div style={{ fontSize: 12, fontWeight: 800, color: NAVY, margin: '4px 0' }}>{short(f.name)}</div>
                  <div style={{ fontSize: 10, color: MUTE }}>Score {f.score?.toFixed(0)} · 3Y {pct(f.r3)}</div>
                </div>
              )
            })}
          </div>
          <H>Best in each category</H>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th style={th}>Category</th><th style={th}>Fund</th><th style={right(th)}>Score</th><th style={right(th)}>3Y</th><th style={th}>Strength</th></tr></thead>
            <tbody>{rows.map(r => (
              <tr key={r.code}>
                <td style={{ ...td, color: MUTE }}>{r.cat}</td><td style={{ ...td, fontWeight: 700 }}>{short(r.name)}</td>
                <td style={{ ...right(td), fontWeight: 800, color: GREEN }}>{r.score?.toFixed(0)}</td><td style={right(td)}>{pct(r.r3)}</td>
                <td style={td}><div style={{ height: 8, borderRadius: 4, background: '#EDF2F8', width: 110 }}>
                  <div style={{ height: '100%', borderRadius: 4, width: `${Math.min(100, r.score ?? 0)}%`, background: (r.score ?? 0) >= 60 ? GREEN : BLUE }} /></div></td>
              </tr>
            ))}</tbody>
          </table>
          <H>Stand-out funds</H>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {badges.map(b => (
              <Card key={b.title} style={{ padding: 10 }}>
                <div style={{ fontSize: 9.5, color: GREEN, fontWeight: 800, textTransform: 'uppercase' }}>{b.title}</div>
                <div style={{ fontSize: 11, fontWeight: 800, color: NAVY }}>{short(b.fund.name)}</div>
                <div style={{ fontSize: 9.5, color: MUTE }}>{b.note}</div>
              </Card>
            ))}
          </div>
        </div>
      </div>
      <Footer extra="Quality score: 0–100 against its own category — Sharpe 30%, Sortino 20%, Alpha 20%, maximum fall 15%, up-minus-down capture 15% (3 years); funds of ₹1,000 Cr AUM or more with 3 years of history." />
    </Shell>
  )
}

/* ── 5 · SIP champions — podium ────────────────────────────────────────── */

export function SipPage({ e }: PageProps) {
  const { top, byCat, catAvg } = e.pages.sip
  const [a, b, c] = top
  const order = [b, a, c].filter(Boolean)
  const max = Math.max(...catAvg.map(x => x.sip3 ?? 0), 0.01)
  return (
    <Shell id="mm-sip">
      <Header e={e} title="SIP CHAMPIONS" sub="Funds that have rewarded steady monthly investing the most" badge="SIP" />
      <Hero kicker="The power of SIP" line="Small monthly amounts, built steadily into real wealth" art={<Coins />} tint="#E8F6EF" />
      <div style={{ padding: '16px 24px', flex: 1 }}>
        <div style={{ display: 'flex', gap: 10 }}>
          <Kpi label="Best 5-year SIP return" value={pct(a?.sip5)} sub={a ? short(a.name) : ''} accent={GREEN} />
          <Kpi label="Best 3-year SIP return" value={pct(best(top, f => f.sip3)?.sip3)} sub="among these funds" />
          <Kpi label="₹10,000 a month for 5 years" value={a?.sip5 != null ? `₹${(fv(10000, 60, a.sip5) / 1e5).toFixed(1)} L` : '—'} sub={`invested ₹6.0 L, in the top fund`} accent={GREEN} />
          <Kpi label="Funds compared" value="Core equity" sub="₹1,000 Cr+ AUM" />
        </div>
        <H>The podium · 5-year SIP return (XIRR)</H>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.15fr 1fr', gap: 10, alignItems: 'end' }}>
          {order.map(f => {
            const rank = top.indexOf(f) + 1
            const col = rank === 1 ? GREEN : rank === 2 ? GREY : '#B87333'
            return (
              <div key={f.code} style={{ borderRadius: 12, overflow: 'hidden', border: `2px solid ${col}`, background: '#fff' }}>
                <div style={{ background: col, color: '#fff', fontSize: 10, fontWeight: 800, padding: '4px 10px' }}>0{rank} · {f.cat}</div>
                <div style={{ padding: rank === 1 ? 14 : 10, textAlign: 'center' }}>
                  <div style={{ fontSize: 12, fontWeight: 800, color: NAVY }}>{short(f.name)}</div>
                  <div style={{ display: 'flex', justifyContent: 'space-around', marginTop: 8 }}>
                    <div><div style={{ fontSize: 16, fontWeight: 900, color: col }}>{pct(f.sip5)}</div><div style={{ fontSize: 9, color: MUTE }}>5Y SIP</div></div>
                    <div><div style={{ fontSize: 16, fontWeight: 900, color: NAVY }}>{pct(f.sip3)}</div><div style={{ fontSize: 9, color: MUTE }}>3Y SIP</div></div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 12, marginTop: 12 }}>
          <Card style={{ padding: 6 }}>
            <H>Ranks 4 – 8</H>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr><th style={th}>#</th><th style={th}>Fund</th><th style={right(th)}>5Y SIP</th><th style={right(th)}>3Y SIP</th></tr></thead>
              <tbody>{top.slice(3, 8).map((f, i) => (
                <tr key={f.code}><td style={td}>{i + 4}</td><td style={{ ...td, fontWeight: 700 }}>{short(f.name)}<div style={{ fontSize: 9, color: MUTE, fontWeight: 400 }}>{f.cat}</div></td>
                  <td style={right(td)}><Pill text={pct(f.sip5)} colour={BLUE} /></td><td style={right(td)}>{pct(f.sip3)}</td></tr>
              ))}</tbody>
            </table>
          </Card>
          <div>
            <H>Best SIP in each category · 3 years</H>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {byCat.map(x => (
                <Card key={x.cat} style={{ padding: 10 }}>
                  <div style={{ fontSize: 9.5, color: MUTE }}>{x.cat}</div>
                  <div style={{ fontSize: 18, fontWeight: 900, color: GREEN }}>{pct(x.fund!.sip3)}</div>
                  <div style={{ fontSize: 10, fontWeight: 700, color: NAVY }}>{short(x.fund!.name)}</div>
                </Card>
              ))}
            </div>
          </div>
        </div>
        <H>Average 3-year SIP return by category</H>
        <Card>{catAvg.filter(x => x.sip3 != null).slice(0, 8).map(x => <Bar key={x.cat} label={x.cat} value={x.sip3 ?? 0} max={max} colour={GREEN} right={pct(x.sip3)} />)}</Card>
      </div>
      <Footer extra="₹10,000 a month example: what the instalments would be worth at the fund's 5-year SIP return; illustrative only." />
    </Shell>
  )
}
const best = <T,>(xs: T[], by: (x: T) => number | null) => [...xs].filter(x => by(x) != null).sort((a, b) => by(b)! - by(a)!)[0]
/** Value of a monthly SIP of `amt` for `n` months at an annual XIRR `r`. */
const fv = (amt: number, n: number, r: number) => { const m = Math.pow(1 + r, 1 / 12) - 1; return amt * ((Math.pow(1 + m, n) - 1) / m) * (1 + m) }

/* ── 6 · Where investors are investing — matrix ────────────────────────── */

export function FlowsPage({ e }: PageProps) {
  const f = e.pages.flows
  if (!f) return null
  const eqNet = f.groups.find(g => g.name === 'Equity')?.net ?? null
  const inflow = f.equity.filter(x => x.net > 0)
  const max = Math.max(...f.equity.map(x => Math.abs(x.net)), 1)
  const cardCol = [NAVY, GREEN, BLUE, SKY]
  return (
    <Shell id="mm-flows">
      <Header e={e} title="WHERE INVESTORS ARE INVESTING" sub={`Mutual fund industry flows · ${f.month} · source: AMFI`} badge={f.month.toUpperCase()} />
      <Hero kicker="Follow the money" line={`Investors put ${cr(eqNet)} into equity funds in ${f.month}`} art={<Flows />} />
      <div style={{ padding: '16px 24px', flex: 1 }}>
        <div style={{ display: 'flex', gap: 10 }}>
          <Kpi label="Industry assets (AUM)" value={cr(f.aum)} sub="all mutual funds" />
          <Kpi label="Net into equity funds" value={cr(eqNet)} sub="in the month" accent={(eqNet ?? 0) >= 0 ? GREEN : '#C0504D'} />
          <Kpi label="Most-bought category" value={inflow[0]?.name ?? '—'} sub={inflow[0] ? cr(inflow[0].net) : ''} />
          <Kpi label="Investor accounts" value={f.folios ? `${(f.folios / 1e7).toFixed(2)} Cr` : '—'} sub="folios" />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 12, marginTop: 12 }}>
          <Card>
            <H>Equity categories · net money in (+) or out (−)</H>
            {f.equity.map(x => <Bar key={x.name} label={x.name} value={x.net} max={max} colour={x.net >= 0 ? GREEN : '#D9534F'} right={`${x.net >= 0 ? '+' : '−'}${cr(Math.abs(x.net)).replace('₹', '₹')}`} />)}
          </Card>
          <Card style={{ padding: 6 }}>
            <H>Top 5 categories bought</H>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr><th style={th}>#</th><th style={th}>Category</th><th style={right(th)}>Net inflow</th></tr></thead>
              <tbody>{inflow.slice(0, 5).map((x, i) => (
                <tr key={x.name}><td style={td}>#{i + 1}</td><td style={{ ...td, fontWeight: 700 }}>{x.name}</td><td style={{ ...right(td), color: GREEN, fontWeight: 700 }}>{cr(x.net)}</td></tr>
              ))}</tbody>
            </table>
          </Card>
        </div>
        <H>By type of fund</H>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 8 }}>
          {f.groups.map((g, i) => (
            <Card key={g.name} style={{ padding: 10, borderTop: `4px solid ${cardCol[i]}` }}>
              <div style={{ fontSize: 9.5, color: MUTE, textTransform: 'uppercase' }}>{g.name}</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
                <div><div style={{ fontSize: 13, fontWeight: 800, color: g.net >= 0 ? GREEN : '#C0504D' }}>{g.net >= 0 ? '+' : '−'}{cr(Math.abs(g.net))}</div><div style={{ fontSize: 9, color: MUTE }}>net flow</div></div>
                <div style={{ textAlign: 'right' }}><div style={{ fontSize: 13, fontWeight: 800, color: NAVY }}>{cr(g.aum)}</div><div style={{ fontSize: 9, color: MUTE }}>assets</div></div>
              </div>
            </Card>
          ))}
        </div>
        <H>Largest equity funds</H>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8 }}>
          {f.largest.map((x, i) => (
            <Card key={x.name} style={{ padding: 10 }}>
              <div style={{ fontSize: 9.5, color: GREEN, fontWeight: 800 }}>#{i + 1} · {x.cat}</div>
              <div style={{ fontSize: 11, fontWeight: 800, color: NAVY }}>{short(x.name)}</div>
              <div style={{ fontSize: 10, color: MUTE }}>{cr(x.aum)} managed</div>
            </Card>
          ))}
        </div>
      </div>
      <Footer extra="Flows and assets in ₹ crore, from AMFI's monthly industry data. Fund AUM is AMFI's quarterly average." />
    </Shell>
  )
}

/* ── 7 · Consistency champions — light leaderboard ─────────────────────── */

export function ConsistencyPage({ e }: PageProps) {
  const { rows, protectors } = e.pages.consistency
  const lead = rows[0]
  return (
    <Shell id="mm-consistency">
      <Header e={e} title="CONSISTENCY CHAMPIONS" sub="Funds that beat their index most often — and fall the least" />
      <Hero kicker="Steady wins" line="Funds that beat their index again and again — and fall less" art={<Shield />} tint="#E8F6EF" />
      <div style={{ padding: '16px 24px', flex: 1 }}>
        <div style={{ display: 'flex', gap: 10 }}>
          <Kpi label="Most consistent fund" value={lead ? short(lead.name).replace(/ Fund$/, '') : '—'} sub={lead?.cat} />
          <Kpi label="Beat its index" value={lead?.beat3 != null ? `${Math.round(lead.beat3 * 100)}%` : '—'} sub="of rolling 3-year periods" accent={GREEN} />
          <Kpi label="Average 3-year return" value={pct(lead?.roll3)} sub="across those periods" />
          <Kpi label="Best downside protection" value={protectors[0]?.down != null ? `${protectors[0].down.toFixed(0)}%` : '—'} sub="of market falls taken" accent={GREEN} />
        </div>
        <H>Leaderboard · beat the index most often (rolling 3 years)</H>
        <Card style={{ padding: 6 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th style={th}>Rank</th><th style={th}>Fund</th><th style={th}>Category</th><th style={right(th)}>Beat index</th>
              <th style={right(th)}>Avg 3Y</th><th style={right(th)}>Falls taken</th></tr></thead>
            <tbody>{rows.map((f, i) => (
              <tr key={f.code}>
                <td style={td}>{i + 1}</td><td style={{ ...td, fontWeight: 700 }}>{short(f.name)}</td><td style={{ ...td, color: MUTE }}>{f.cat}</td>
                <td style={right(td)}><Pill text={f.beat3 != null ? `${Math.round(f.beat3 * 100)}%` : '—'} colour={(f.beat3 ?? 0) >= 0.9 ? GREEN : BLUE} /></td>
                <td style={right(td)}>{pct(f.roll3)}</td><td style={right(td)}>{f.down != null ? `${f.down.toFixed(0)}%` : '—'}</td>
              </tr>
            ))}</tbody>
          </table>
        </Card>
        <H>Downside protectors · above-average returns, smallest falls</H>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 8 }}>
          {protectors.map(f => (
            <Card key={f.code} style={{ padding: 10 }}>
              <div style={{ fontSize: 9.5, color: MUTE }}>{f.cat}</div>
              <div style={{ fontSize: 11, fontWeight: 800, color: NAVY, minHeight: 28 }}>{short(f.name)}</div>
              <div style={{ fontSize: 16, fontWeight: 900, color: GREEN }}>{f.down != null ? `${f.down.toFixed(0)}%` : '—'}</div>
              <div style={{ fontSize: 9, color: MUTE }}>of market falls · 3Y {pct(f.r3)}</div>
            </Card>
          ))}
        </div>
        <Card style={{ marginTop: 12, fontSize: 10.5, color: MUTE }}>
          <b style={{ color: NAVY }}>Why consistency matters:</b> a fund that beats its index in most 3-year stretches does not depend on one lucky
          year. Taking less of the market&apos;s falls means less to recover — and an easier ride for investors to stay invested.
        </Card>
      </div>
      <Footer extra="Beat index: share of all rolling 3-year periods in which the fund's return was above its benchmark's. Falls taken: down-capture ratio (3 years); 80% = fell 80% as much as the market." />
    </Shell>
  )
}

/* ── 8 · Global markets — matrix ───────────────────────────────────────── */

const REGIONS: { name: string; members: string[] }[] = [
  { name: 'United States', members: ['S&P 500', 'DOW JONES', 'NASDAQ COMPOSITE', 'NASDAQ 100'] },
  { name: 'Europe', members: ['FTSE 100', 'DAX', 'CAC 40', 'EURO STOXX 50'] },
  { name: 'Asia', members: ['NIKKEI 225', 'HANG SENG', 'SHANGHAI COMPOSITE', 'KOSPI'] },
]

export function GlobalPage({ e }: PageProps) {
  const { rows, india } = e.pages.global
  const all = india ? [...rows, { ...india, name: 'NIFTY 50 (India)' }] : rows
  const lead = rows[0]
  const by5 = [...all].filter(r => r.r5y != null).sort((a, b) => (b.r5y ?? 0) - (a.r5y ?? 0))
  const max1 = Math.max(...all.map(r => Math.abs(r.r1y ?? 0)), 0.01)
  const rank5 = india ? by5.findIndex(r => r.name.startsWith('NIFTY 50')) + 1 : 0
  const cols = [NAVY, GREEN, BLUE]
  // Where each market trades, and where its label sits so the crowded regions stay readable.
  const at: Record<string, [number, number, string, number, number]> = {
    'S&P 500': [-74, 40.7, 'USA · S&P 500', -60, 26], 'FTSE 100': [-0.1, 51.5, 'UK · FTSE 100', -118, -46],
    'DAX': [8.7, 50.1, 'Germany · DAX', 22, -52], 'CAC 40': [2.3, 46.5, 'France · CAC 40', -105, -12],
    'NIKKEI 225': [139.7, 35.7, 'Japan · Nikkei', 20, -14], 'KOSPI': [127, 37.5, 'Korea · KOSPI', -20, -56],
    'SHANGHAI COMPOSITE': [121.5, 31.2, 'China · Shanghai', 26, 16], 'HANG SENG': [114.2, 22.3, 'Hong Kong · Hang Seng', -30, 34],
  }
  const pins: Pin[] = [
    ...rows.filter(r => at[r.name]).map(r => ({ lon: at[r.name][0], lat: at[r.name][1], label: at[r.name][2], value: r.r1y, dx: at[r.name][3], dy: at[r.name][4] })),
    ...(india ? [{ lon: 72.9, lat: 19.1, label: 'India · Nifty 50', value: india.r1y, highlight: true, dx: -128, dy: 12 }] : []),
  ]
  return (
    <Shell id="mm-global">
      <Header e={e} title="GLOBAL MARKETS" sub="How the world's major stock markets have moved — and where India stands" badge="WORLD" />
      <Hero kicker="The world in one year" line="Every major market, pinned where it trades — India in gold" art={<Chart />} />
      <div style={{ padding: '16px 24px', flex: 1 }}>
        <div style={{ display: 'flex', gap: 10 }}>
          <Kpi label="Best market · 1 year" value={lead ? spct(lead.r1y) : '—'} sub={lead?.name} accent={GREEN} />
          <Kpi label="India (Nifty 50) · 1 year" value={spct(india?.r1y)} sub={`5 years ${pct(india?.r5y)} a year`} />
          <Kpi label="India's 5-year rank" value={rank5 ? `#${rank5} of ${by5.length}` : '—'} sub="among these markets" accent={GREEN} />
          <Kpi label="Markets tracked" value={String(all.length)} sub="US · Europe · Asia · India" />
        </div>
        <Card style={{ marginTop: 12, padding: 8 }}>
          <H>World map · one-year return of each market</H>
          <WorldMap pins={pins} />
        </Card>
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 12, marginTop: 12 }}>
          <Card>
            <H>One year · every market</H>
            {[...all].sort((a, b) => (b.r1y ?? -9) - (a.r1y ?? -9)).map(r => (
              <Bar key={r.name} label={r.name} value={r.r1y ?? 0} max={max1} colour={r.name.startsWith('NIFTY') ? '#E8A33D' : (r.r1y ?? 0) >= 0 ? GREEN : '#D9534F'} right={spct(r.r1y)} />
            ))}
          </Card>
          <Card style={{ padding: 6 }}>
            <H>Five years · compounded a year</H>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr><th style={th}>#</th><th style={th}>Market</th><th style={right(th)}>3Y</th><th style={right(th)}>5Y</th></tr></thead>
              <tbody>{by5.map((r, i) => (
                <tr key={r.name} style={{ background: r.name.startsWith('NIFTY') ? '#FFF6E6' : undefined }}>
                  <td style={td}>{i + 1}</td><td style={{ ...td, fontWeight: 700 }}>{r.name}</td>
                  <td style={right(td)}>{pct(r.r3y)}</td><td style={{ ...right(td), fontWeight: 800, color: GREEN }}>{pct(r.r5y)}</td></tr>
              ))}</tbody>
            </table>
          </Card>
        </div>
        <H>By region</H>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8 }}>
          {REGIONS.map((g, i) => {
            const m = rows.filter(r => g.members.includes(r.name))
            const avg1 = m.length ? m.reduce((t, r) => t + (r.r1y ?? 0), 0) / m.length : null
            return (
              <Card key={g.name} style={{ padding: 10, borderTop: `4px solid ${cols[i]}` }}>
                <div style={{ fontSize: 10, color: MUTE, textTransform: 'uppercase', fontWeight: 700 }}>{g.name}</div>
                <div style={{ fontSize: 18, fontWeight: 900, color: (avg1 ?? 0) >= 0 ? GREEN : '#C0504D' }}>{spct(avg1)}</div>
                <div style={{ fontSize: 9, color: MUTE, marginBottom: 4 }}>average of its markets · 1 year</div>
                {m.map(r => <div key={r.name} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10 }}><span>{r.name}</span><b>{spct(r.r1y)}</b></div>)}
              </Card>
            )
          })}
        </div>
        <Card style={{ marginTop: 12, fontSize: 10.5, color: MUTE }}>
          <b style={{ color: NAVY }}>Why look abroad:</b> markets rarely lead together. Holding some global funds alongside Indian equity spreads
          risk across economies and currencies — ask your Armstrong advisor about international fund options.
        </Card>
      </div>
      <Footer extra="Index returns in each market's own currency, from daily closes; 1 year absolute, 3 and 5 years compounded a year. Not adjusted for the rupee." />
    </Shell>
  )
}

/* ── 9 · Sector watch — scorecard ──────────────────────────────────────── */

export function SectorsPage({ e }: PageProps) {
  const rows = e.pages.sectors.rows
  const lead = rows[0], last = rows[rows.length - 1]
  const up = rows.filter(r => (r.r1y ?? 0) > 0).length
  const max = Math.max(...rows.map(r => Math.abs(r.r1y ?? 0)), 0.01)
  const best5 = [...rows].filter(r => r.r5y != null).sort((a, b) => (b.r5y ?? 0) - (a.r5y ?? 0))
  return (
    <Shell id="mm-sectors">
      <Header e={e} title="SECTOR WATCH" sub="Which parts of the Indian market are leading — and lagging" badge="NIFTY SECTORS" />
      <Hero kicker="Sector rotation" line="Market leadership keeps changing — see which sectors are ahead now" art={<SectorGrid />} />
      <div style={{ padding: '16px 24px', flex: 1 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 12 }}>
          <div style={{ borderRadius: 12, padding: 16, background: NAVY, color: '#fff' }}>
            <div style={{ fontSize: 10, letterSpacing: .4, opacity: .8 }}>LEADING SECTOR · LAST 1 YEAR</div>
            <div style={{ fontSize: 30, fontWeight: 900 }}>{lead?.name ?? '—'}</div>
            <div style={{ fontSize: 26, fontWeight: 900, color: '#4ADE80' }}>{spct(lead?.r1y)}</div>
            <div style={{ display: 'flex', gap: 16, marginTop: 10, fontSize: 10.5 }}>
              {rows.slice(1, 4).map(r => <div key={r.name}><div style={{ opacity: .75 }}>{r.name.replace('NIFTY ', '')}</div><div style={{ fontWeight: 800, fontSize: 14 }}>{spct(r.r1y)}</div></div>)}
            </div>
          </div>
          <div style={{ borderRadius: 12, padding: 16, background: GREEN, color: '#fff' }}>
            <div style={{ fontSize: 10, letterSpacing: .4, opacity: .85 }}>SECTORS UP OVER 1 YEAR</div>
            <div style={{ fontSize: 34, fontWeight: 900 }}>{up} of {rows.length}</div>
            {last && <div style={{ marginTop: 8, display: 'inline-block', padding: '3px 9px', borderRadius: 999, background: 'rgba(255,255,255,.2)', fontSize: 10 }}>Weakest: {last.name.replace('NIFTY ', '')} {spct(last.r1y)}</div>}
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 12, marginTop: 12 }}>
          <Card>
            <H>Every sector · 1 year</H>
            {rows.map(r => <Bar key={r.name} label={r.name.replace('NIFTY ', '')} value={r.r1y ?? 0} max={max} colour={(r.r1y ?? 0) >= 0 ? BLUE : '#D9534F'} right={spct(r.r1y)} />)}
          </Card>
          <Card style={{ padding: 6 }}>
            <H>Long-run leaders · 5 years</H>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr><th style={th}>Sector</th><th style={right(th)}>1M</th><th style={right(th)}>3Y</th><th style={right(th)}>5Y</th></tr></thead>
              <tbody>{best5.slice(0, 12).map(r => (
                <tr key={r.name}><td style={{ ...td, fontWeight: 700 }}>{r.name.replace('NIFTY ', '')}</td><td style={right(td)}>{spct(r.r1m)}</td>
                  <td style={right(td)}>{pct(r.r3y)}</td><td style={{ ...right(td), fontWeight: 800, color: GREEN }}>{pct(r.r5y)}</td></tr>
              ))}</tbody>
            </table>
          </Card>
        </div>
        <Card style={{ marginTop: 12, fontSize: 10.5, color: MUTE }}>
          <b style={{ color: NAVY }}>Sector leadership rotates:</b> this year&apos;s leader is often not next year&apos;s. Diversified funds spread across
          sectors so no single one decides your returns; sector funds suit only a small, deliberate part of a portfolio.
        </Card>
      </div>
      <Footer extra="NSE sector indices, from daily closes; 1 month and 1 year absolute, 3 and 5 years compounded a year." />
    </Shell>
  )
}

/* ── 10 · Where ₹1 lakh grew — podium ──────────────────────────────────── */

export function GrowthPage({ e }: PageProps) {
  const rows = e.pages.growth.rows
  const val = (r: number | null, years: number) => (r == null ? null : 100000 * Math.pow(1 + r, years))
  const lakh = (v: number | null) => (v == null ? '—' : `₹${(v / 1e5).toFixed(2)} L`)
  const [a, b, c] = rows
  const order = [b, a, c].filter(Boolean)
  const max = Math.max(...rows.map(r => val(r.r5, 5) ?? 0), 1)
  return (
    <Shell id="mm-growth">
      <Header e={e} title="WHERE ₹1 LAKH GREW" sub="₹1 lakh invested 5 years ago — in Indian equity, gold, global markets and funds" badge="5 YEARS" />
      <Hero kicker="Grow your wealth" line="₹1 lakh, 5 years, many paths — see where it grew the most" art={<Plant />} tint="#E8F6EF" />
      <div style={{ padding: '16px 24px', flex: 1 }}>
        <div style={{ display: 'flex', gap: 10 }}>
          <Kpi label="Best over 5 years" value={lakh(val(a?.r5 ?? null, 5))} sub={a?.name} accent={GREEN} />
          <Kpi label="Its yearly return" value={pct(a?.r5)} sub="compounded" />
          <Kpi label="Choices compared" value={String(rows.length)} sub="indices and fund averages" />
          <Kpi label="Invested" value="₹1.00 L" sub="once, 5 years ago" />
        </div>
        <H>The podium · value today of ₹1 lakh</H>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.15fr 1fr', gap: 10, alignItems: 'end' }}>
          {order.map(r => {
            const rank = rows.indexOf(r) + 1
            const col = rank === 1 ? GREEN : rank === 2 ? GREY : '#B87333'
            return (
              <div key={r.name} style={{ borderRadius: 12, overflow: 'hidden', border: `2px solid ${col}`, background: '#fff' }}>
                <div style={{ background: col, color: '#fff', fontSize: 10, fontWeight: 800, padding: '4px 10px' }}>0{rank} · {r.kind}</div>
                <div style={{ padding: rank === 1 ? 14 : 10, textAlign: 'center' }}>
                  <div style={{ fontSize: 12, fontWeight: 800, color: NAVY }}>{r.name}</div>
                  <div style={{ fontSize: 22, fontWeight: 900, color: col, marginTop: 6 }}>{lakh(val(r.r5, 5))}</div>
                  <div style={{ fontSize: 9.5, color: MUTE }}>{pct(r.r5)} a year</div>
                </div>
              </div>
            )
          })}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 12, marginTop: 12 }}>
          <Card>
            <H>Value today of ₹1 lakh invested 5 years ago</H>
            {rows.map(r => <Bar key={r.name} label={r.name} value={val(r.r5, 5) ?? 0} max={max} colour={/funds/.test(r.name) ? BLUE : /GOLD/.test(r.name) ? '#E8A33D' : NAVY} right={lakh(val(r.r5, 5))} />)}
          </Card>
          <Card style={{ padding: 6 }}>
            <H>Year by year</H>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr><th style={th}>Choice</th><th style={right(th)}>1Y</th><th style={right(th)}>3Y</th><th style={right(th)}>5Y</th></tr></thead>
              <tbody>{rows.map(r => (
                <tr key={r.name}><td style={{ ...td, fontWeight: 700 }}>{r.name}<div style={{ fontSize: 9, color: MUTE, fontWeight: 400 }}>{r.kind}</div></td>
                  <td style={right(td)}>{spct(r.r1)}</td><td style={right(td)}>{pct(r.r3)}</td><td style={{ ...right(td), fontWeight: 800, color: GREEN }}>{pct(r.r5)}</td></tr>
              ))}</tbody>
            </table>
          </Card>
        </div>
        <Card style={{ marginTop: 12, fontSize: 10.5, color: MUTE }}>
          <b style={{ color: NAVY }}>No single winner every time:</b> equity, gold and global markets take turns at the top. A mix suited to your
          goals — built with your Armstrong advisor — captures more of the growth with a smoother ride.
        </Card>
      </div>
      <Footer extra="Indices from daily closes (S&P 500 and Nasdaq 100 in US dollars, not adjusted for the rupee); fund rows are category averages of regular growth plans. Illustrative; excludes taxes and costs of investing directly in an index." />
    </Shell>
  )
}

/* ── 11 · Hybrid funds spotlight — light leaderboard ───────────────────── */

export function HybridPage({ e }: PageProps) {
  const rows = e.pages.hybrid.rows
  const lead = rows[0]
  const max = Math.max(...rows.map(r => r.r3 ?? 0), 0.01)
  return (
    <Shell id="mm-hybrid">
      <Header e={e} title="HYBRID FUNDS SPOTLIGHT" sub="Equity growth with a cushion — the best fund in each hybrid category" />
      <Hero kicker="Balance is a strategy" line="Equity growth, cushioned by debt — the best of both" art={<Scale />} />
      <div style={{ padding: '16px 24px', flex: 1 }}>
        <div style={{ display: 'flex', gap: 10 }}>
          <Kpi label="Top hybrid fund · 3 years" value={lead ? short(lead.name).replace(/ Fund$/, '') : '—'} sub={lead?.cat} />
          <Kpi label="Its 3-year return" value={pct(lead?.r3)} sub="a year, compounded" accent={GREEN} />
          <Kpi label="Its biggest fall" value={pct(lead?.dd)} sub="worst drop over 3 years" />
          <Kpi label="Hybrid categories" value={String(rows.length)} sub="one leader each" />
        </div>
        <H>Leaderboard · best in each hybrid category</H>
        <Card style={{ padding: 6 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th style={th}>Category</th><th style={th}>Fund</th><th style={right(th)}>1Y</th><th style={right(th)}>3Y</th><th style={right(th)}>5Y</th>
              <th style={right(th)}>Biggest fall</th><th style={right(th)}>vs category (3Y)</th></tr></thead>
            <tbody>{rows.map(r => {
              const d = r.r3 != null && r.avg3 != null ? r.r3 - r.avg3 : null
              return (
                <tr key={r.code}><td style={{ ...td, color: MUTE }}>{r.cat}</td><td style={{ ...td, fontWeight: 700 }}>{short(r.name)}</td>
                  <td style={right(td)}>{spct(r.r1)}</td><td style={{ ...right(td), fontWeight: 800, color: GREEN }}>{pct(r.r3)}</td><td style={right(td)}>{pct(r.r5)}</td>
                  <td style={right(td)}>{pct(r.dd)}</td>
                  <td style={right(td)}>{d == null ? '—' : <Pill text={`${d >= 0 ? '+' : ''}${(d * 100).toFixed(1)}%`} colour={d >= 0 ? GREEN : '#C0504D'} />}</td></tr>
              )
            })}</tbody>
          </table>
        </Card>
        <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 12, marginTop: 12 }}>
          <Card>
            <H>3-year return of each leader</H>
            {rows.map(r => <Bar key={r.code} label={r.cat} value={r.r3 ?? 0} max={max} colour={NAVY} right={pct(r.r3)} />)}
          </Card>
          <Card style={{ fontSize: 10.5, color: MUTE, lineHeight: 1.55 }}>
            <H>Which hybrid suits whom</H>
            <div><b style={{ color: NAVY }}>Aggressive hybrid</b> — mostly equity with some debt: growth with a small cushion.</div>
            <div><b style={{ color: NAVY }}>Balanced advantage</b> — shifts between equity and debt with market levels.</div>
            <div><b style={{ color: NAVY }}>Multi asset</b> — equity, debt and gold together.</div>
            <div><b style={{ color: NAVY }}>Equity savings &amp; arbitrage</b> — low-volatility options for cautious money.</div>
          </Card>
        </div>
      </div>
      <Footer extra="Leaders are the highest 3-year return in each hybrid category among funds of ₹1,000 Cr AUM or more. Biggest fall: maximum drawdown over 3 years." />
    </Shell>
  )
}

/* ── 12 · SIF spotlight — dark overview ────────────────────────────────── */

export function SifPage({ e }: PageProps) {
  const x = e.pages.sif
  if (!x) return null
  const lead = x.rows[0]
  const retText = (r: { ret: number | null; annual: boolean }) => (r.ret == null ? '—' : `${spct(r.ret)}${r.annual ? ' p.a.' : ''}`)
  const max = Math.max(...x.groups.map(g => g.count), 1)
  return (
    <Shell id="mm-sif" dark>
      <Header dark e={e} title="SIF SPOTLIGHT" sub="Specialised Investment Funds — India's newest investment category" badge="NEW CATEGORY" />
      <Hero dark kicker="A new way to invest" line="Specialised Investment Funds — long-short strategies from leading fund houses" art={<Rocket />} />
      <div style={{ padding: '16px 24px', flex: 1 }}>
        <div style={{ display: 'flex', gap: 10 }}>
          <Kpi dark label="SIF strategies live" value={String(x.count)} sub="regular growth plans" />
          <Kpi dark label="Fund houses" value={String(x.houses)} sub={`${x.strategies} distinct strategies`} />
          <Kpi dark label="Best since launch" value={lead ? retText(lead) : '—'} sub={lead?.house} accent="#4ADE80" />
          <Kpi dark label="Minimum investment" value={x.minAmount ? x.minAmount.replace(/^Rs\.?\s*/i, '₹').slice(0, 22) : '—'} sub="as stated by the SIF" />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 12, marginTop: 12 }}>
          <Card dark style={{ padding: 6 }}>
            <H dark>Top SIFs since launch</H>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr><th style={thD}>#</th><th style={thD}>SIF</th><th style={thD}>Strategy</th><th style={right(thD)}>Live</th><th style={right(thD)}>Return</th></tr></thead>
              <tbody>{x.rows.map((r, i) => (
                <tr key={r.name}><td style={tdD}>{String(i + 1).padStart(2, '0')}</td>
                  <td style={{ ...tdD, fontWeight: 700 }}>{r.name}<div style={{ fontSize: 9, color: '#8EA2BE', fontWeight: 400 }}>{r.house}</div></td>
                  <td style={{ ...tdD, fontSize: 9.5, color: '#C9D6E8' }}>{r.strategy}</td>
                  <td style={right(tdD)}>{r.days >= 365 ? `${(r.days / 365).toFixed(1)} yr` : `${Math.round(r.days / 30)} mo`}</td>
                  <td style={{ ...right(tdD), fontWeight: 800, whiteSpace: 'nowrap', color: (r.ret ?? 0) >= 0 ? '#4ADE80' : '#F87171' }}>{retText(r)}</td></tr>
              ))}</tbody>
            </table>
          </Card>
          <Card dark>
            <H dark>Strategies on offer</H>
            {x.groups.map(g => <Bar dark key={g.name} label={g.name} value={g.count} max={max} colour={SKY} right={String(g.count)} />)}
            <div style={{ fontSize: 9, color: '#8EA2BE', marginTop: 6 }}>Number of SIFs offering each strategy.</div>
          </Card>
        </div>
        <H dark>What is a SIF?</H>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {[
            'A new SEBI category between mutual funds and PMS, run by mutual fund houses with a separate SIF brand.',
            'Strategies can go long and short, so they aim to do well in more kinds of markets than a regular fund.',
            'Meant for investors with larger sums and a good understanding of market risk.',
            'Talk to your Armstrong advisor about whether a SIF fits your portfolio.',
          ].map((t, i) => (
            <Card dark key={i} style={{ padding: 10, fontSize: 10.5 }}><span style={{ color: [GREEN, SKY, '#C9D6E8', BLUE][i] }}>● </span>{t}</Card>
          ))}
        </div>
      </div>
      <Footer dark extra="SIF returns since launch: absolute for SIFs live under a year, compounded a year beyond. SIFs live under 3 months are left out. Investments in SIFs are subject to market risks; read all strategy related documents carefully." />
    </Shell>
  )
}

export const PAGES: { id: string; title: string; style: string; data: keyof Edition['pages']; C: (p: PageProps) => JSX.Element | null }[] = [
  { id: 'mm-market', title: 'Market Snapshot', style: 'Dark overview', data: 'market', C: MarketPage },
  { id: 'mm-top', title: 'Top Performers', style: 'Leaderboard', data: 'top', C: TopPage },
  { id: 'mm-scorecard', title: 'Category Scorecard', style: 'Scorecard', data: 'scorecard', C: ScorecardPage },
  { id: 'mm-picks', title: 'Armstrong Star Picks', style: 'Spotlight', data: 'picks', C: PicksPage },
  { id: 'mm-sip', title: 'SIP Champions', style: 'Podium', data: 'sip', C: SipPage },
  { id: 'mm-flows', title: 'Where Investors Are Investing', style: 'Matrix', data: 'flows', C: FlowsPage },
  { id: 'mm-consistency', title: 'Consistency Champions', style: 'Leaderboard', data: 'consistency', C: ConsistencyPage },
  { id: 'mm-global', title: 'Global Markets', style: 'Matrix', data: 'global', C: GlobalPage },
  { id: 'mm-sectors', title: 'Sector Watch', style: 'Scorecard', data: 'sectors', C: SectorsPage },
  { id: 'mm-growth', title: 'Where ₹1 Lakh Grew', style: 'Podium', data: 'growth', C: GrowthPage },
  { id: 'mm-hybrid', title: 'Hybrid Funds Spotlight', style: 'Leaderboard', data: 'hybrid', C: HybridPage },
  { id: 'mm-sif', title: 'SIF Spotlight', style: 'Dark overview', data: 'sif', C: SifPage },
]

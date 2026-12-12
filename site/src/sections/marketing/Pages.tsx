// src/sections/marketing/Pages.tsx — the Marketing Materials one-pagers.
//
// Twelve A3 pages, each laid out after one of the team's six reference designs
// (built from the pieces in ./ui): a light leaderboard one-pager, a dark
// executive overview, a quarterly scorecard, a spotlight page with a navy
// sidebar, a podium page, and a divisional matrix. Every figure comes from the
// saved edition (./build), so a page stays the same until the next edition.

import type { ReactNode } from 'react'
import type { Edition, Fund, IndexRow } from './build'
import { Art, Coins, Dial, Flows, Globe, IndiaMap, Plant, Rocket, Scale, SectorGrid, Shield, Trophy, WorldMap, type Pin } from './Art'
import {
  A3, Body, C, Card, Donut, Footer, H, HEAD, InBar, Kpi, LineChart, Medal, Meter, Monogram, Pill, Point, Rank, Ring, SERIES_COLOURS,
  Sheet, TitleBar, cr, pct, short, spct, td, th,
} from './ui'

export { A3 }
export interface PageProps { e: Edition }
type MarketRow = Edition['pages']['market']['rows'][number]

/** How a fund stands against its index, as a status pill (the references' "Top Performer / Exceeding / On Target / On Watch"). */
function vsIndex(d: number | null) {
  if (d == null) return <Pill tone="grey">—</Pill>
  if (d >= 0.05) return <Pill tone="green" solid>Top Performer</Pill>
  if (d >= 0.02) return <Pill tone="green">Exceeding +{(d * 100).toFixed(1)}%</Pill>
  if (d >= 0) return <Pill tone="blue">Beat Index +{(d * 100).toFixed(1)}%</Pill>
  return <Pill tone="amber">On Watch {(d * 100).toFixed(1)}%</Pill>
}
const yearSeries = (e: Edition, names: string[], label?: (n: string) => string) =>
  (e.charts?.year ?? []).filter(s => names.includes(s.name))
    .sort((a, b) => names.indexOf(a.name) - names.indexOf(b.name))
    .map((s, i) => ({ name: label ? label(s.name) : s.name, points: s.points, colour: SERIES_COLOURS[i] }))
const spark = (e: Edition, n: string) => e.charts?.spark?.[n]
/** Index names in title case, keeping the real acronyms: "NIFTY PSU BANK" → "Nifty PSU Bank", "FTSE 100" stays. */
const ACRONYMS = new Set(['PSU', 'PSE', 'CPSE', 'FMCG', 'IT', 'KOSPI', 'FTSE', 'DAX', 'CAC', 'S&P', 'ETF', 'US', 'UK'])
const tidy = (n: string) => n.replace(/\(GOLDBEES\)/, '').split(/\s+/).filter(Boolean)
  .map(w => (ACRONYMS.has(w) || !/[A-Z]{2,}/.test(w) ? w : w[0] + w.slice(1).toLowerCase())).join(' ')
const FundCell = ({ f, sub, dark }: { f: { name: string }; sub?: string; dark?: boolean }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
    <Monogram name={f.name} size={26} />
    <div style={{ minWidth: 0 }}>
      <div style={{ fontWeight: 800, color: dark ? '#fff' : C.navy, fontSize: 10.5 }}>{short(f.name)}</div>
      {sub && <div style={{ fontSize: 9, color: dark ? C.darkMute : C.mute }}>{sub}</div>}
    </div>
  </div>
)
const Grid = ({ cols, gap = 12, children, style }: { cols: string; gap?: number; children: ReactNode; style?: React.CSSProperties }) =>
  <div style={{ display: 'grid', gridTemplateColumns: cols, gap, ...style }}>{children}</div>

/* ── 1 · Market snapshot — dark executive overview ─────────────────────── */

export function MarketPage({ e }: PageProps) {
  const rows = e.pages.market.rows
  const get = (n: string) => rows.find(r => r.name === n)
  const n50 = get('NIFTY 50'), mid = get('NIFTY MIDCAP 150'), sml = get('NIFTY SMALLCAP 250'), gold = get('GOLD (GOLDBEES)')
  const broad = rows.filter(r => r.broad)
  const sectors = rows.filter(r => !r.broad && /^NIFTY/.test(r.name)).slice(0, 7)
  const smax = Math.max(...sectors.map(r => Math.abs(r.r1y ?? 0)), 0.01)
  const status = (r: MarketRow, i: number) => i === 0 ? <Pill tone="green" solid>Leader</Pill> : (r.r1y ?? 0) > 0.05 ? <Pill tone="green">Strong</Pill>
    : (r.r1y ?? 0) >= 0 ? <Pill tone="blue">Steady</Pill> : <Pill tone="amber">Lagging</Pill>
  const kpis: [MarketRow | undefined, string][] = [[n50, 'Nifty 50 · 1 year'], [mid, 'Midcap 150 · 1 year'], [sml, 'Smallcap 250 · 1 year'], [gold, 'Gold · 1 year']]
  return (
    <Sheet id="mm-market" dark>
      <TitleBar dark title="MARKET SNAPSHOT" sub="Executive overview · India's markets, sectors and gold" asOf={e.as_of} badge="MARKET UPDATE"
                art={<IndiaMap value={n50?.r1y ?? null} label="Nifty 50" size={92} />} />
      <Body>
        <div style={{ display: 'flex', gap: 10 }}>
          {kpis.map(([x, l]) => (
            <Kpi key={l} dark label={l} value={spct(x?.r1y)} sub={`5Y ${pct(x?.r5y)} p.a.`}
                 delta={x?.r1m} deltaText={`${spct(x?.r1m)} 1M`} spark={x ? spark(e, x.name) : undefined}
                 colour={(x?.r1y ?? 0) >= 0 ? '#5BE3A2' : '#FF8A80'} />
          ))}
        </div>
        <Grid cols="1.35fr 1fr">
          <Card dark>
            <H dark sub="Each index rebased to 100 a year ago">1-year trend</H>
            <LineChart dark width={450} height={290} labels={e.charts?.yearLabels ?? []}
                       series={yearSeries(e, ['NIFTY 50', 'NIFTY MIDCAP 150', 'NIFTY SMALLCAP 250', 'GOLD (GOLDBEES)'], tidy)} />
          </Card>
          <Card dark>
            <H dark sub="Best Nifty sectors over the year">Sector leaders · 1 year</H>
            {sectors.map((r, i) => <InBar dark key={r.name} label={tidy(r.name)} frac={Math.abs(r.r1y ?? 0) / smax}
                                          colour={[C.green, C.blue, C.teal, C.sky, C.grey, C.amber, C.navy2][i]} inner={`${spct(r.r1m)} 1M`} value={spct(r.r1y)} />)}
          </Card>
        </Grid>
        <Grid cols="1.35fr 1fr">
          <Card dark pad={0} style={{ overflow: 'hidden' }}>
            <div style={{ padding: '14px 14px 0' }}><H dark>Index rankings</H></div>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr><th style={th(true)}>Rank</th><th style={th(true)}>Index</th><th style={th(true, true)}>1M</th><th style={th(true, true)}>1Y</th>
                <th style={th(true, true)}>5Y</th><th style={th(true)}>Status</th></tr></thead>
              <tbody>{broad.map((r, i) => (
                <tr key={r.name}><td style={td(true)}><Rank dark n={i + 1} /></td><td style={td(true, false, true)}>{tidy(r.name)}</td>
                  <td style={td(true, true)}>{spct(r.r1m)}</td>
                  <td style={{ ...td(true, true, true), color: (r.r1y ?? 0) >= 0 ? '#5BE3A2' : '#FF8A80' }}>{spct(r.r1y)}</td>
                  <td style={td(true, true)}>{pct(r.r5y)}</td><td style={td(true)}>{status(r, i)}</td></tr>
              ))}</tbody>
            </table>
          </Card>
          <Card dark>
            <H dark>Key strategic takeaways</H>
            <div style={{ display: 'grid', gap: 8 }}>
              {n50 && <Point dark colour={C.green} title="Large caps" text={`Nifty 50 is ${spct(n50.r1y)} over the year and has compounded ${pct(n50.r5y)} a year over 5 years.`} />}
              {mid && sml && <Point dark colour={C.blue} title="Mid & small caps" text={`Midcap 150 ${spct(mid.r1y)}, Smallcap 250 ${spct(sml.r1y)} over one year — bigger swings, both ways.`} />}
              {sectors[0] && <Point dark colour={C.amber} title="Sector leadership" text={`${tidy(sectors[0].name)} led the sectors at ${spct(sectors[0].r1y)}; leadership rotates over time.`} />}
              <Point dark colour={C.grey} title="Stay the course" text="Markets move in cycles: staying invested through a full cycle, with SIPs, smooths the ride." />
            </div>
          </Card>
        </Grid>
      </Body>
      <Footer dark title="Market Snapshot" asOf={e.as_of} note="Index returns from daily closes; 1 month and 1 year absolute, 3 and 5 years compounded a year." />
    </Sheet>
  )
}

/* ── 2 · Top performers — light leaderboard one-pager ──────────────────── */

export function TopPage({ e }: PageProps) {
  const rows = e.pages.top.rows
  const by3 = [...rows].sort((a, b) => (b.r3 ?? -9) - (a.r3 ?? -9))
  const lead = by3[0]
  const diff = (r: typeof rows[number]) => (r.r3 != null && r.bench3 != null ? r.r3 - r.bench3 : null)
  const beat = rows.filter(r => (diff(r) ?? -1) >= 0).length
  const avg3 = rows.length ? rows.reduce((t, r) => t + (r.r3 ?? 0), 0) / rows.length : null
  const best1 = [...rows].sort((a, b) => (b.r1 ?? -9) - (a.r1 ?? -9))[0]
  const best5 = [...rows].sort((a, b) => (b.r5 ?? -9) - (a.r5 ?? -9))[0]
  const bestLead = [...rows].sort((a, b) => (diff(b) ?? -9) - (diff(a) ?? -9))[0]
  const max3 = Math.max(...rows.map(r => r.r3 ?? 0), 0.01)
  const highlights: [string, Fund | undefined, string][] = [
    ['Best 1-year return', best1, spct(best1?.r1)], ['Best 5-year return', best5, `${pct(best5?.r5)} a yr`],
    ['Biggest lead over index', bestLead, bestLead ? `${spct(diff(bestLead))} a yr` : '—']]
  return (
    <Sheet id="mm-top">
      <TitleBar title="TOP PERFORMERS ONE-PAGER" sub="The best 3-year performer in each fund category" asOf={e.as_of} badge="CATEGORY LEADERS" art={<Art><Trophy /></Art>} />
      <Body>
        <div style={{ display: 'flex', gap: 10 }}>
          <Kpi label="Top performer" value={lead ? short(lead.name).replace(/ Fund$/, '') : '—'} sub={lead?.cat} />
          <Kpi label="Its 3-year return" value={pct(lead?.r3)} sub="a year, compounded" colour={C.green} delta={lead ? diff(lead) : null}
               deltaText={lead && diff(lead) != null ? `${spct(diff(lead))} vs index` : undefined} />
          <Kpi label="Leaders beating index" value={`${beat} / ${rows.length}`} sub="over 3 years" colour={C.green} />
          <Kpi label="Average of the leaders" value={pct(avg3)} sub="3 years, a year" />
        </div>
        <Card pad={0} style={{ overflow: 'hidden' }}>
          <div style={{ padding: '14px 14px 0' }}><H sub="Highest 3-year return in each category, ₹1,000 Cr+ AUM">Leaderboard · top performer in each category</H></div>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th style={th()}>Rank</th><th style={th()}>Fund</th><th style={th(false, true)}>1Y</th><th style={th(false, true)}>3Y</th>
              <th style={th(false, true)}>5Y</th><th style={th()}>Achievement vs index (3Y)</th></tr></thead>
            <tbody>{by3.map((r, i) => (
              <tr key={r.code}><td style={td()}><Rank n={i + 1} /></td><td style={td()}><FundCell f={r} sub={r.cat} /></td>
                <td style={td(false, true)}>{spct(r.r1)}</td><td style={{ ...td(false, true, true), color: C.green }}>{pct(r.r3)}</td>
                <td style={td(false, true)}>{pct(r.r5)}</td><td style={td()}>{vsIndex(diff(r))}</td></tr>
            ))}</tbody>
          </table>
        </Card>
        <Grid cols="1fr 1.25fr">
          {lead && (
            <Card>
              <H>Star performer spotlight</H>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <Monogram name={lead.name} size={58} ring={C.gold} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: 15, color: C.navy }}>{short(lead.name)}</div>
                  <div style={{ fontSize: 10, color: C.mute }}>{lead.cat}</div>
                </div>
                <Medal rank={1} />
              </div>
              <div style={{ fontSize: 10.5, fontWeight: 800, marginTop: 10, color: C.navy }}>Key highlights:</div>
              <ul style={{ fontSize: 10.5, margin: '4px 0 0', paddingLeft: 16, lineHeight: 1.7, color: C.ink }}>
                <li>{pct(lead.r3)} a year over 3 years</li>
                {lead.bench3 != null && <li>{spct((lead.r3 ?? 0) - lead.bench3)} a year ahead of {lead.bench}</li>}
                {lead.r5 != null && <li>{pct(lead.r5)} a year over 5 years</li>}
                {lead.sip3 != null && <li>3-year SIP return {pct(lead.sip3)}</li>}
              </ul>
            </Card>
          )}
          <Card>
            <H>3-year return by category leader</H>
            {by3.slice(0, 6).map((r, i) => <Meter key={r.code} label={r.cat} value={pct(r.r3)} frac={(r.r3 ?? 0) / max3} colour={i < 3 ? C.green : C.navy} />)}
          </Card>
        </Grid>
        <div>
          <H>Highlights</H>
          <Grid cols="1fr 1fr 1fr" gap={10}>
            {highlights.map(([t, x, v]) => x && (
              <Card key={t} pad={10} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Monogram name={x.name} size={34} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 9, fontWeight: 800, color: C.green, textTransform: 'uppercase' }}>{t}</div>
                  <div style={{ fontSize: 10.5, fontWeight: 800, color: C.navy }}>{short(x.name)}</div>
                </div>
                <div style={{ fontFamily: HEAD, fontWeight: 900, color: C.green, whiteSpace: 'nowrap' }}>{v}</div>
              </Card>
            ))}
          </Grid>
        </div>
      </Body>
      <Footer title="Top Performers One-Pager" asOf={e.as_of} />
    </Sheet>
  )
}

/* ── 3 · Category scorecard — quarterly scorecard ──────────────────────── */

export function ScorecardPage({ e }: PageProps) {
  const cats = e.pages.scorecard.cats
  const eq = cats.filter(c => !/Hybrid|Balanced|Multi Asset/.test(c.name))
  const avg = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null }
  const eq3 = avg(eq.map(c => c.avg3)), eq1 = avg(eq.map(c => c.avg1)), eq5 = avg(eq.map(c => c.avg5))
  const beatAll = cats.reduce((t, c) => t + c.beat3, 0), withAll = cats.reduce((t, c) => t + c.with3, 0)
  const by3 = [...cats].sort((a, b) => (b.avg3 ?? -9) - (a.avg3 ?? -9))
  const byBeat = [...cats].sort((a, b) => (b.beat3 / (b.with3 || 1)) - (a.beat3 / (a.with3 || 1)))
  const byAum = [...cats].sort((a, b) => b.aum - a.aum)
  const by1 = [...cats].sort((a, b) => (b.avg1 ?? -9) - (a.avg1 ?? -9))
  const max3 = Math.max(...cats.map(c => c.avg3 ?? 0), 0.01)
  const cols = [C.navy, C.blue, C.green, C.grey, C.teal]
  const highlights: [string, string | undefined, string, string, string][] = [
    ['Best 3-year category', by3[0]?.name, `${pct(by3[0]?.avg3)} a year`, 'TOP RETURNS', 'green'],
    ['Most funds beating index', byBeat[0]?.name, byBeat[0] ? `${byBeat[0].beat3} of ${byBeat[0].with3} funds` : '', 'CONSISTENT', 'blue'],
    ['Largest category', byAum[0]?.name, cr(byAum[0]?.aum), 'MOST ASSETS', 'navy'],
    ['Best 1-year category', by1[0]?.name, spct(by1[0]?.avg1), 'MOMENTUM', 'amber']]
  return (
    <Sheet id="mm-scorecard">
      <TitleBar title="QUARTERLY PERFORMANCE SCORECARD" sub="Fund categories · returns, index comparison and where the money is" asOf={e.as_of} badge="SCORECARD" art={<Art><Dial /></Art>} />
      <Body>
        <Grid cols="1.6fr 1fr">
          <div style={{ borderRadius: 14, padding: 18, background: `linear-gradient(135deg, ${C.navy}, ${C.navy2})`, color: '#fff' }}>
            <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: .6, opacity: .85 }}>EQUITY FUNDS · AVERAGE 3-YEAR RETURN</div>
            <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: 46, lineHeight: 1.05 }}>{pct(eq3)}</div>
            <div style={{ fontSize: 11, opacity: .85 }}>a year, compounded · 1 year {spct(eq1)} · 5 years {pct(eq5)} a year</div>
            <div style={{ display: 'flex', gap: 18, marginTop: 14, paddingTop: 12, borderTop: '1px solid rgba(255,255,255,.15)' }}>
              {eq.slice(0, 4).map(c => <div key={c.name}><div style={{ fontSize: 9.5, opacity: .75 }}>{c.name}:</div>
                <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: 17 }}>{pct(c.avg3)}</div></div>)}
            </div>
          </div>
          <div style={{ borderRadius: 14, padding: 18, background: `linear-gradient(135deg, ${C.green}, ${C.green2})`, color: '#fff' }}>
            <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: .6 }}>FUNDS BEATING THEIR INDEX</div>
            <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: 42, lineHeight: 1.05 }}>{withAll ? `${Math.round((beatAll / withAll) * 100)}%` : '—'}</div>
            <div style={{ fontSize: 11 }}>{beatAll} of {withAll} funds, over 3 years</div>
            {by3[0] && <div style={{ marginTop: 14, display: 'inline-block', padding: '4px 10px', borderRadius: 999, border: '1px solid rgba(255,255,255,.7)', fontSize: 10, fontWeight: 800 }}>Top category: {by3[0].name}</div>}
          </div>
        </Grid>
        <Grid cols="1.3fr 1fr">
          <Card>
            <H sub="Category average against its benchmark index">3-year return vs index</H>
            {by3.slice(0, 7).map(c => {
              const d = c.avg3 != null && c.bench3 != null ? c.avg3 - c.bench3 : null
              return <Meter key={c.name} label={`${c.name}: ${pct(c.avg3)}`} frac={(c.avg3 ?? 0) / max3} colour={(d ?? 0) >= 0 ? C.navy : C.amber}
                            pill={d == null ? undefined : <Pill tone={d >= 0 ? 'green' : 'amber'} solid={d >= 0.02}>{`${d >= 0 ? '+' : ''}${(d * 100).toFixed(1)}% vs index`}</Pill>} />
            })}
          </Card>
          <Card>
            <H sub="Top 5 categories by assets">Where the money is</H>
            <Donut size={150} centre={cr(byAum.slice(0, 5).reduce((t, c) => t + c.aum, 0)).replace(' Cr', '')} sub="Cr in these 5"
                   parts={byAum.slice(0, 5).map((c, i) => ({ label: c.name, value: c.aum, colour: cols[i], note: cr(c.aum) }))} />
          </Card>
        </Grid>
        <Card pad={0} style={{ overflow: 'hidden' }}>
          <div style={{ padding: '14px 14px 0' }}><H>Category leaderboard</H></div>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th style={th()}>Rank</th><th style={th()}>Category</th><th style={th(false, true)}>1Y</th><th style={th(false, true)}>3Y</th><th style={th(false, true)}>5Y</th>
              <th style={th(false, true)}>Beat index</th><th style={th()}>Status</th></tr></thead>
            <tbody>{by3.slice(0, 6).map((c, i) => {
              const share = c.with3 ? c.beat3 / c.with3 : 0
              return (
                <tr key={c.name}><td style={td()}><Rank n={i + 1} /></td><td style={td(false, false, true)}>{c.name}<div style={{ fontSize: 9, color: C.mute, fontWeight: 400 }}>vs {c.bench}</div></td>
                  <td style={td(false, true)}>{spct(c.avg1)}</td><td style={{ ...td(false, true, true), color: C.green }}>{pct(c.avg3)}</td><td style={td(false, true)}>{pct(c.avg5)}</td>
                  <td style={td(false, true)}>{c.beat3}/{c.with3}</td>
                  <td style={td()}>{share >= 0.8 ? <Pill tone="green" solid>Excellent</Pill> : share >= 0.65 ? <Pill tone="green">Strong</Pill> : share >= 0.5 ? <Pill tone="blue">On Target</Pill> : <Pill tone="amber">On Watch</Pill>}</td></tr>
              )
            })}</tbody>
          </table>
        </Card>
        <div>
          <H>Category highlights</H>
          <Grid cols="1fr 1fr" gap={10}>
            {highlights.map(([t, n, v, tag, tone]) => (
              <Card key={t} pad={11} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 9, color: C.mute }}>{t}:</div>
                  <div style={{ fontWeight: 800, color: C.navy, fontSize: 12 }}>{n}</div>
                  <div style={{ fontSize: 10, color: C.mute }}>{v}</div>
                </div>
                <Pill tone={tone} solid>{tag}</Pill>
              </Card>
            ))}
          </Grid>
        </div>
      </Body>
      <Footer title="Quarterly Performance Scorecard" asOf={e.as_of} />
    </Sheet>
  )
}

/* ── 4 · Armstrong star picks — spotlight with navy sidebar ────────────── */

export function PicksPage({ e }: PageProps) {
  const { rows, badges } = e.pages.picks
  const sorted = [...rows].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
  const podium = sorted.slice(0, 3)
  const order = [podium[1], podium[0], podium[2]].filter(Boolean) as (Fund & { score: number | null })[]
  const avg3 = rows.length ? rows.reduce((t, r) => t + (r.r3 ?? 0), 0) / rows.length : null
  const beat = rows.length ? rows.reduce((t, r) => t + (r.beat3 ?? 0), 0) / rows.length : 0
  const icons = ['🛡️', '🎯', '💰', '⚖️']
  const side: [string, string, string][] = [['Average 3-year return', pct(avg3), 'of the star picks, a year'],
    ['Top pick', podium[0] ? short(podium[0].name) : '—', podium[0]?.cat ?? ''], ['Star picks', `${rows.length} funds`, 'one per core equity category']]
  return (
    <Sheet id="mm-picks">
      <div style={{ display: 'grid', gridTemplateColumns: '228px 1fr', flex: 1, minHeight: 0 }}>
        <div style={{ background: `linear-gradient(180deg, ${C.navy}, ${C.dark})`, color: '#fff', padding: '24px 18px', display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ background: '#fff', borderRadius: 10, padding: 10, textAlign: 'center' }}><img src="/logo-full.png" alt="Armstrong" style={{ height: 44 }} /></div>
          <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: .6, borderBottom: '1px solid rgba(255,255,255,.15)', paddingBottom: 8 }}>PICKS OVERVIEW</div>
          {side.map(([l, v, s]) => (
            <div key={l}><div style={{ fontSize: 9.5, opacity: .7, textTransform: 'uppercase', letterSpacing: .5 }}>{l}</div>
              <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: v.length > 12 ? 14 : 24, lineHeight: 1.15 }}>{v}</div>
              <div style={{ fontSize: 9.5, opacity: .7 }}>{s}</div></div>
          ))}
          <div>
            <div style={{ fontSize: 9.5, opacity: .7, textTransform: 'uppercase', letterSpacing: .5, marginBottom: 6 }}>Beat their index</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Ring dark value={beat} size={86} />
              <div style={{ fontSize: 9.5, opacity: .8, lineHeight: 1.4 }}>of rolling 3-year periods, on average across the picks</div>
            </div>
          </div>
          <div style={{ marginTop: 'auto', fontSize: 9, opacity: .6, lineHeight: 1.5 }}>How we pick: a quality score from return for risk, alpha, falls and capture, within each category.</div>
        </div>
        <div style={{ padding: '24px 24px 12px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
          <div>
            <div style={{ fontSize: 10, color: C.mute, letterSpacing: .6 }}>ARMSTRONG RESEARCH · {new Date(e.as_of).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }).toUpperCase()}</div>
            <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: 34, color: C.navy, lineHeight: 1.05, marginTop: 4 }}>ARMSTRONG<br />STAR PICKS</div>
            <div style={{ fontSize: 11.5, color: C.mute, marginTop: 6 }}>Funds that balance returns, risk and how they hold up in falls</div>
          </div>
          <div>
            <H>Star picks spotlight</H>
            <Grid cols="1fr 1.12fr 1fr" gap={10} style={{ alignItems: 'end' }}>
              {order.map(f => {
                const rank = podium.indexOf(f) + 1, col = rank === 1 ? C.green : rank === 2 ? C.silver : C.blue
                return (
                  <div key={f.code} style={{ borderRadius: 14, background: '#fff', border: `2px solid ${col}`, boxShadow: '0 4px 14px rgba(15,39,71,.1)',
                                             padding: rank === 1 ? '16px 10px' : '12px 10px', textAlign: 'center', position: 'relative' }}>
                    <div style={{ position: 'absolute', top: -2, left: 10 }}><Medal rank={rank} size={26} /></div>
                    <div style={{ display: 'flex', justifyContent: 'center' }}><Monogram name={f.name} size={rank === 1 ? 64 : 52} ring={col} /></div>
                    {rank === 1 && <div style={{ marginTop: 6 }}><Pill tone="green" solid>TOP PICK</Pill></div>}
                    <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: 11, color: C.navy, marginTop: 6 }}>0{rank} | {short(f.name).toUpperCase()}</div>
                    <div style={{ fontSize: 9.5, color: C.mute }}>{f.cat}</div>
                    <div style={{ fontSize: 10, color: C.ink, marginTop: 4 }}>Score {f.score?.toFixed(0)} • 3Y {pct(f.r3)}</div>
                  </div>
                )
              })}
            </Grid>
          </div>
          <Card pad={0} style={{ overflow: 'hidden' }}>
            <div style={{ padding: '14px 14px 0' }}><H>Leaderboard · best in each category</H></div>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr><th style={th()}>#</th><th style={th()}>Fund</th><th style={th(false, true)}>Score</th><th style={th(false, true)}>3Y</th><th style={th()}>Quality trend</th></tr></thead>
              <tbody>{sorted.map((r, i) => (
                <tr key={r.code}><td style={td()}>#{i + 1}</td><td style={td()}><FundCell f={r} sub={r.cat} /></td>
                  <td style={{ ...td(false, true, true), color: C.green }}>{r.score?.toFixed(0)}</td><td style={td(false, true)}>{pct(r.r3)}</td>
                  <td style={td()}><div style={{ height: 9, borderRadius: 9, background: '#E9EEF5', width: 120 }}>
                    <div style={{ height: '100%', borderRadius: 9, width: `${Math.min(100, r.score ?? 0)}%`, background: i < 2 ? C.green : C.blue }} /></div></td></tr>
              ))}</tbody>
            </table>
          </Card>
          <div>
            <H>Stand-out funds</H>
            <Grid cols="1fr 1fr" gap={8}>
              {badges.map((b, i) => (
                <Card key={b.title} pad={10} style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <div style={{ fontSize: 22 }}>{icons[i]}</div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 9, fontWeight: 800, color: C.green, textTransform: 'uppercase' }}>{b.title}</div>
                    <div style={{ fontSize: 10.5, fontWeight: 800, color: C.navy }}>{short(b.fund.name)}</div>
                    <div style={{ fontSize: 9.5, color: C.mute }}>{b.note}</div>
                  </div>
                </Card>
              ))}
            </Grid>
          </div>
        </div>
      </div>
      <Footer title="Armstrong Star Picks" asOf={e.as_of} note="Quality score: 0–100 within its category — Sharpe 30%, Sortino 20%, Alpha 20%, maximum fall 15%, capture spread 15% (3 years); funds of ₹1,000 Cr AUM or more with 3 years of history." />
    </Sheet>
  )
}

/* ── 5 · SIP champions — podium ────────────────────────────────────────── */

const fv = (amt: number, n: number, r: number) => { const m = Math.pow(1 + r, 1 / 12) - 1; return amt * ((Math.pow(1 + m, n) - 1) / m) * (1 + m) }

function Podium({ items }: { items: { key: string; rank: number; name: string; sub: string; stats: [string, string][]; banner?: string }[] }) {
  const byRank = (r: number) => items.find(x => x.rank === r)
  const order = [byRank(2), byRank(1), byRank(3)].filter(Boolean) as typeof items
  return (
    <Grid cols="1fr 1.15fr 1fr" gap={12} style={{ alignItems: 'end' }}>
      {order.map(x => {
        const col = x.rank === 1 ? C.green : x.rank === 2 ? C.silver : C.bronze
        const tint = x.rank === 1 ? '#E4F6EE' : x.rank === 2 ? '#EEF1F5' : '#F6EBDF'
        return (
          <div key={x.key} style={{ borderRadius: 14, overflow: 'hidden', background: '#fff', border: `2px solid ${col}`, boxShadow: '0 4px 14px rgba(15,39,71,.1)' }}>
            <div style={{ background: `linear-gradient(180deg, ${tint}, #fff)`, padding: x.rank === 1 ? '16px 10px 8px' : '12px 10px 6px', textAlign: 'center', position: 'relative' }}>
              <div style={{ position: 'absolute', top: 6, right: 10 }}><Medal rank={x.rank} size={24} /></div>
              <div style={{ display: 'flex', justifyContent: 'center' }}><Monogram name={x.name} size={x.rank === 1 ? 62 : 50} ring={col} /></div>
              <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: 11, color: C.navy, marginTop: 8 }}><span style={{ color: col }}>0{x.rank}</span> | {short(x.name).toUpperCase()}</div>
              <div style={{ fontSize: 9.5, color: C.mute }}>{x.sub}</div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-around', padding: '10px 6px 12px', borderTop: `1px solid ${C.line}` }}>
              {x.stats.map(([v, l]) => <div key={l} style={{ textAlign: 'center' }}><div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: 14, color: C.navy }}>{v}</div><div style={{ fontSize: 8.5, color: C.mute }}>{l}</div></div>)}
            </div>
            {x.banner && <div style={{ background: C.green, color: '#fff', fontSize: 9, fontWeight: 800, letterSpacing: .6, textAlign: 'center', padding: '6px 0' }}>{x.banner}</div>}
          </div>
        )
      })}
    </Grid>
  )
}

export function SipPage({ e }: PageProps) {
  const { top, byCat, catAvg } = e.pages.sip
  const a = top[0]
  const best3 = [...top].sort((x, y) => (y.sip3 ?? -9) - (x.sip3 ?? -9))[0]
  const avg5 = top.length ? top.reduce((t, f) => t + (f.sip5 ?? 0), 0) / top.length : null
  const cats = catAvg.filter(x => x.sip3 != null).slice(0, 4)
  const cmax = Math.max(...cats.map(x => x.sip3 ?? 0), 0.01)
  return (
    <Sheet id="mm-sip">
      <TitleBar title="SIP CHAMPIONS" sub="Funds that rewarded steady monthly investing the most · 5-year SIP returns" asOf={e.as_of} badge="SIP LEADERBOARD" art={<Art><Coins /></Art>} />
      <Body>
        <div>
          <H>High-level SIP metrics</H>
          <div style={{ display: 'flex', gap: 10 }}>
            <Kpi label="Best 5-year SIP return" value={pct(a?.sip5)} sub={a ? short(a.name) : ''} colour={C.green} chip={<Pill tone="green">XIRR</Pill>} />
            <Kpi label="Best 3-year SIP return" value={pct(best3?.sip3)} sub={best3 ? short(best3.name) : ''} />
            <Kpi label="₹10,000 / month · 5 years" value={a?.sip5 != null ? `₹${(fv(10000, 60, a.sip5) / 1e5).toFixed(2)} L` : '—'} sub="invested ₹6.00 L, in the top fund" colour={C.green} />
            <Kpi label="Average of the top 8" value={pct(avg5)} sub="5-year SIP return, a year" />
          </div>
        </div>
        <div>
          <H>Top SIP performers</H>
          <Podium items={top.slice(0, 3).map((f, i) => ({ key: f.code, rank: i + 1, name: f.name, sub: f.cat,
            stats: [[pct(f.sip5), '5Y SIP'], [pct(f.sip3), '3Y SIP'], [f.aum ? `₹${(f.aum / 1000).toFixed(1)}K Cr` : '—', 'AUM']] as [string, string][],
            banner: i === 0 ? 'ARMSTRONG TOP SIP PERFORMER' : undefined }))} />
        </div>
        <Grid cols="1.2fr 1fr">
          <Card pad={0} style={{ overflow: 'hidden' }}>
            <div style={{ padding: '14px 14px 0' }}><H>SIP leaderboard (rank 4–8)</H></div>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr><th style={th()}>Rank</th><th style={th()}>Fund</th><th style={th(false, true)}>3Y SIP</th><th style={th(false, true)}>5Y SIP</th></tr></thead>
              <tbody>{top.slice(3, 8).map((f, i) => (
                <tr key={f.code}><td style={td()}>{i + 4}</td><td style={td()}><FundCell f={f} sub={f.cat} /></td><td style={td(false, true)}>{pct(f.sip3)}</td>
                  <td style={td(false, true)}><Pill tone={i < 2 ? 'green' : 'blue'} solid>{pct(f.sip5)}</Pill></td></tr>
              ))}</tbody>
            </table>
          </Card>
          <div>
            <H>What ₹10,000 a month became</H>
            <Grid cols="1fr 1fr" gap={8}>
              {top.slice(0, 4).map(f => {
                const v = f.sip5 != null ? fv(10000, 60, f.sip5) : null
                return (
                  <Card key={f.code} pad={10}>
                    <div style={{ fontSize: 10, fontWeight: 800, color: C.navy, minHeight: 26 }}>{short(f.name)}</div>
                    <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: 20, color: C.navy }}>{v ? `₹${(v / 1e5).toFixed(2)} L` : '—'}</div>
                    <div style={{ fontSize: 9, color: C.mute }}>from ₹6.00 L over 5 years</div>
                    {v && <div style={{ marginTop: 4 }}><Pill tone="green">+{Math.round((v / 6e5 - 1) * 100)}% gain</Pill></div>}
                  </Card>
                )
              })}
            </Grid>
          </div>
        </Grid>
        <Card>
          <H sub="Average 3-year SIP return of each category, and its best SIP fund">SIP returns by category</H>
          <Grid cols={`repeat(${Math.max(cats.length, 1)}, 1fr)`} gap={14}>
            {cats.map(x => {
              const b = byCat.find(y => y.cat === x.cat)?.fund
              return (
                <div key={x.cat}>
                  <div style={{ fontWeight: 800, fontSize: 11, color: C.navy }}>{x.cat}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, margin: '5px 0' }}>
                    <div style={{ flex: 1, height: 9, borderRadius: 9, background: '#E9EEF5' }}><div style={{ height: '100%', width: `${((x.sip3 ?? 0) / cmax) * 100}%`, borderRadius: 9, background: C.blue }} /></div>
                    <b style={{ fontSize: 11, color: C.navy }}>{pct(x.sip3)}</b>
                  </div>
                  <div style={{ fontSize: 9, color: C.mute }}>category average</div>
                  {b && <div style={{ fontSize: 9.5, color: C.green, fontWeight: 700, marginTop: 2 }}>Best: {short(b.name)} {pct(b.sip3)}</div>}
                </div>
              )
            })}
          </Grid>
        </Card>
      </Body>
      <Footer title="SIP Champions" asOf={e.as_of} note="₹10,000 a month: what the instalments would be worth at the fund's 5-year SIP return; illustrative only. Funds of ₹1,000 Cr AUM or more." />
    </Sheet>
  )
}

/* ── 6 · Where investors are investing — divisional matrix ─────────────── */

export function FlowsPage({ e }: PageProps) {
  const f = e.pages.flows
  if (!f) return null
  const eqNet = f.groups.find(g => g.name === 'Equity')?.net ?? null
  const inflow = f.equity.filter(x => x.net > 0)
  const max = Math.max(...f.equity.map(x => Math.abs(x.net)), 1)
  const totalAum = f.aum ?? f.groups.reduce((t, g) => t + g.aum, 0)
  const tones = [C.navy, C.green, C.blue, C.teal]
  return (
    <Sheet id="mm-flows">
      <TitleBar title="WHERE INVESTORS ARE INVESTING" sub={`Mutual fund industry flows · ${f.month} · source: AMFI`} asOf={e.as_of} badge={f.month.toUpperCase()} art={<Art><Flows /></Art>} />
      <Body>
        <div>
          <H>Industry KPIs</H>
          <div style={{ display: 'flex', gap: 10 }}>
            <Kpi label="Industry assets (AUM)" value={cr(f.aum)} sub="all mutual funds" />
            <Kpi label="Net into equity funds" value={cr(eqNet)} sub="in the month" colour={(eqNet ?? 0) >= 0 ? C.green : C.red}
                 chip={<Pill tone={(eqNet ?? 0) >= 0 ? 'green' : 'red'}>{(eqNet ?? 0) >= 0 ? 'NET INFLOW' : 'NET OUTFLOW'}</Pill>} />
            <Kpi label="Most-bought category" value={inflow[0]?.name ?? '—'} sub={inflow[0] ? `${cr(inflow[0].net)} net in` : ''} />
            <Kpi label="Investor accounts" value={f.folios ? `${(f.folios / 1e7).toFixed(2)} Cr` : '—'} sub="folios" />
          </div>
        </div>
        <Grid cols="1.3fr 1fr">
          <Card>
            <H sub="Money in (green) and out (red) of each equity category">Net flows by category</H>
            {f.equity.map(x => (
              <div key={x.name} style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '5px 0', fontSize: 10.5 }}>
                <div style={{ width: 112, textAlign: 'right' }}>{x.name}</div>
                <div style={{ flex: 1, display: 'flex', height: 15 }}>
                  <div style={{ flex: 1, display: 'flex', justifyContent: 'flex-end' }}>{x.net < 0 && <div style={{ width: `${(-x.net / max) * 100}%`, background: C.red, borderRadius: '4px 0 0 4px' }} />}</div>
                  <div style={{ width: 1, background: C.grey }} />
                  <div style={{ flex: 1 }}>{x.net > 0 && <div style={{ width: `${(x.net / max) * 100}%`, height: '100%', background: C.green, borderRadius: '0 4px 4px 0' }} />}</div>
                </div>
                <div style={{ width: 66, fontWeight: 800, color: x.net >= 0 ? C.green : C.red }}>{x.net >= 0 ? '+' : '−'}{cr(Math.abs(x.net)).replace(' Cr', '')}</div>
              </div>
            ))}
          </Card>
          <Card pad={0} style={{ overflow: 'hidden' }}>
            <div style={{ padding: '14px 14px 0' }}><H>Top 5 categories bought</H></div>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr><th style={th()}>Rank</th><th style={th()}>Category</th><th style={th(false, true)}>Net inflow</th></tr></thead>
              <tbody>{inflow.slice(0, 5).map((x, i) => (
                <tr key={x.name}><td style={td()}><Rank n={i + 1} /></td>
                  <td style={td(false, false, true)}>{x.name}<div style={{ marginTop: 3 }}>{i === 0 ? <Pill tone="green" solid>MOST BOUGHT</Pill> : <Pill tone="green">Strong inflow</Pill>}</div></td>
                  <td style={{ ...td(false, true, true), color: C.green }}>{cr(x.net)}</td></tr>
              ))}</tbody>
            </table>
          </Card>
        </Grid>
        <div>
          <H>Fund type matrix</H>
          <Grid cols="repeat(4, 1fr)" gap={10}>
            {f.groups.map((g, i) => {
              const share = totalAum ? g.aum / totalAum : 0
              return (
                <Card key={g.name} pad={11} style={{ borderTop: `4px solid ${tones[i]}` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ fontSize: 9, color: C.mute, fontWeight: 800 }}>TYPE 0{i + 1}</div>
                    <Pill tone={g.net >= 0 ? 'green' : 'red'} solid>{g.net >= 0 ? 'INFLOW' : 'OUTFLOW'}</Pill>
                  </div>
                  <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: 13, color: C.navy, margin: '6px 0' }}>{g.name.toUpperCase()}</div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <div><div style={{ fontWeight: 900, fontSize: 13, color: g.net >= 0 ? C.green : C.red }}>{g.net >= 0 ? '+' : '−'}{cr(Math.abs(g.net)).replace(' Cr', '')}</div><div style={{ fontSize: 8.5, color: C.mute }}>Net flow (Cr)</div></div>
                    <div style={{ textAlign: 'right' }}><div style={{ fontWeight: 900, fontSize: 13, color: C.navy }}>{cr(g.aum).replace(' Cr', '')}</div><div style={{ fontSize: 8.5, color: C.mute }}>Assets (Cr)</div></div>
                  </div>
                  <div style={{ display: 'flex', gap: 2, marginTop: 8 }}>
                    {Array.from({ length: 20 }, (_, k) => <div key={k} style={{ flex: 1, height: 9, borderRadius: 2, background: k < Math.round(share * 20) ? tones[i] : '#E6ECF3' }} />)}
                  </div>
                  <div style={{ fontSize: 9, color: C.mute, marginTop: 4 }}>{Math.round(share * 100)}% of industry assets</div>
                </Card>
              )
            })}
          </Grid>
        </div>
        <div>
          <H>Largest equity funds</H>
          <Grid cols="repeat(3, 1fr)" gap={10}>
            {f.largest.map((x, i) => (
              <Card key={x.name} pad={10} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Monogram name={x.name} size={40} ring={[C.gold, C.silver, C.bronze][i]} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 9, fontWeight: 800, color: C.green }}>#{i + 1} · {x.cat.toUpperCase()}</div>
                  <div style={{ fontSize: 10.5, fontWeight: 800, color: C.navy }}>{short(x.name)}</div>
                  <div style={{ fontSize: 9.5, color: C.mute }}>{cr(x.aum)} managed</div>
                </div>
              </Card>
            ))}
          </Grid>
        </div>
      </Body>
      <Footer title="Where Investors Are Investing" asOf={e.as_of} note="Flows and assets in ₹ crore, from AMFI's monthly industry data; fund AUM is AMFI's quarterly average." />
    </Sheet>
  )
}

/* ── 7 · Consistency champions — leaderboard ───────────────────────────── */

export function ConsistencyPage({ e }: PageProps) {
  const { rows, protectors } = e.pages.consistency
  const lead = rows[0]
  return (
    <Sheet id="mm-consistency">
      <TitleBar title="CONSISTENCY CHAMPIONS" sub="Funds that beat their index most often — and fall the least" asOf={e.as_of} badge="CONSISTENCY" art={<Art><Shield /></Art>} />
      <Body>
        <div style={{ display: 'flex', gap: 10 }}>
          <Kpi label="Most consistent fund" value={lead ? short(lead.name).replace(/ Fund$/, '') : '—'} sub={lead?.cat} />
          <Kpi label="Beat its index" value={lead?.beat3 != null ? `${Math.round(lead.beat3 * 100)}%` : '—'} sub="of rolling 3-year periods" colour={C.green} />
          <Kpi label="Its average 3-year return" value={pct(lead?.roll3)} sub="across those periods" />
          <Kpi label="Best downside protection" value={protectors[0]?.down != null ? `${protectors[0].down.toFixed(0)}%` : '—'} sub={protectors[0] ? `of falls · ${short(protectors[0].name)}` : ''} colour={C.green} />
        </div>
        <Card pad={0} style={{ overflow: 'hidden' }}>
          <div style={{ padding: '14px 14px 0' }}><H sub="Share of all rolling 3-year periods in which the fund beat its benchmark">Leaderboard · beat the index most often</H></div>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th style={th()}>Rank</th><th style={th()}>Fund</th><th style={th()}>Beat index</th><th style={th(false, true)}>Avg 3Y</th><th style={th(false, true)}>Falls taken</th></tr></thead>
            <tbody>{rows.map((f, i) => (
              <tr key={f.code}><td style={td()}><Rank n={i + 1} /></td><td style={td()}><FundCell f={f} sub={f.cat} /></td>
                <td style={td()}><div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ width: 110, height: 9, borderRadius: 9, background: '#E9EEF5' }}><div style={{ height: '100%', borderRadius: 9, width: `${(f.beat3 ?? 0) * 100}%`, background: (f.beat3 ?? 0) >= 0.95 ? C.green : C.blue }} /></div>
                  <b style={{ fontSize: 10.5, color: C.navy }}>{f.beat3 != null ? `${Math.round(f.beat3 * 100)}%` : '—'}</b></div></td>
                <td style={{ ...td(false, true, true), color: C.green }}>{pct(f.roll3)}</td>
                <td style={td(false, true)}>{f.down != null ? <Pill tone={f.down < 85 ? 'green' : 'blue'}>{f.down.toFixed(0)}%</Pill> : '—'}</td></tr>
            ))}</tbody>
          </table>
        </Card>
        <div>
          <H sub="Above-average 3-year returns with the smallest share of market falls">Downside protectors</H>
          <Grid cols="repeat(4, 1fr)" gap={10}>
            {protectors.map(f => (
              <Card key={f.code} pad={11} style={{ textAlign: 'center' }}>
                <div style={{ display: 'flex', justifyContent: 'center' }}><Ring value={(f.down ?? 0) / 100} label="of falls" colour={C.green} size={82} /></div>
                <div style={{ fontSize: 10.5, fontWeight: 800, color: C.navy, marginTop: 6 }}>{short(f.name)}</div>
                <div style={{ fontSize: 9.5, color: C.mute }}>{f.cat} · 3Y {pct(f.r3)}</div>
              </Card>
            ))}
          </Grid>
        </div>
        <Grid cols="1fr 1fr 1fr" gap={10}>
          <Point colour={C.green} title="Not one lucky year" text="Beating the index in most 3-year stretches shows a repeatable process, not a single good run." />
          <Point colour={C.blue} title="Less to recover" text="Taking less of the market's falls means less ground to make up afterwards." />
          <Point colour={C.amber} title="Easier to stay invested" text="A smoother ride helps investors stay the course — where long-term returns are made." />
        </Grid>
      </Body>
      <Footer title="Consistency Champions" asOf={e.as_of} note="Falls taken: down-capture ratio over 3 years; 80% = fell 80% as much as the market. Funds of ₹1,000 Cr AUM or more." />
    </Sheet>
  )
}

/* ── 8 · Global markets — matrix with the world map ────────────────────── */

const REGIONS: { name: string; members: string[] }[] = [
  { name: 'United States', members: ['S&P 500', 'DOW JONES', 'NASDAQ COMPOSITE', 'NASDAQ 100'] },
  { name: 'Europe', members: ['FTSE 100', 'DAX', 'CAC 40', 'EURO STOXX 50'] },
  { name: 'Asia', members: ['NIKKEI 225', 'HANG SENG', 'SHANGHAI COMPOSITE', 'KOSPI'] },
]

export function GlobalPage({ e }: PageProps) {
  const { rows, india } = e.pages.global
  const all = india ? [...rows, { ...india, name: 'NIFTY 50 (India)' }] : rows
  const by5 = [...all].filter(r => r.r5y != null).sort((a, b) => (b.r5y ?? 0) - (a.r5y ?? 0))
  const rank5 = by5.findIndex(r => r.name.startsWith('NIFTY 50')) + 1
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
  const regions = [...REGIONS.map(g => ({ name: g.name, list: rows.filter(r => g.members.includes(r.name)) })), { name: 'India', list: india ? [india] : [] }]
  const tones = [C.navy, C.green, C.blue, C.amber]
  return (
    <Sheet id="mm-global">
      <TitleBar title="GLOBAL MARKETS MATRIX" sub="How the world's major stock markets have moved — and where India stands" asOf={e.as_of} badge="WORLD" art={<Art w={84}><Globe /></Art>} />
      <Body>
        <div style={{ display: 'flex', gap: 10 }}>
          <Kpi label="Best market · 1 year" value={spct(rows[0]?.r1y)} sub={rows[0]?.name} colour={C.green} spark={rows[0] ? spark(e, rows[0].name) : undefined} />
          <Kpi label="India · Nifty 50 · 1 year" value={spct(india?.r1y)} sub={`5 years ${pct(india?.r5y)} a year`} spark={spark(e, 'NIFTY 50')} />
          <Kpi label="India's 5-year rank" value={rank5 ? `#${rank5} of ${by5.length}` : '—'} sub="among these markets" colour={C.green} />
          <Kpi label="Markets tracked" value={String(all.length)} sub="US · Europe · Asia · India" />
        </div>
        <Grid cols="1.6fr 1fr">
          <Card pad={10}>
            <H sub="1-year return of each market, pinned where it trades">Global performance map</H>
            <WorldMap pins={pins} width={780} height={360} />
          </Card>
          <Card pad={0} style={{ overflow: 'hidden' }}>
            <div style={{ padding: '14px 14px 0' }}><H>Top markets · 5 years</H></div>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr><th style={th()}>#</th><th style={th()}>Market</th><th style={th(false, true)}>5Y</th></tr></thead>
              <tbody>{by5.slice(0, 8).map((r, i) => (
                <tr key={r.name} style={{ background: r.name.startsWith('NIFTY') ? '#FFF6E6' : undefined }}><td style={td()}><Rank n={i + 1} /></td>
                  <td style={td(false, false, true)}>{tidy(r.name)}</td><td style={{ ...td(false, true, true), color: C.green }}>{pct(r.r5y)}</td></tr>
              ))}</tbody>
            </table>
          </Card>
        </Grid>
        <Card>
          <H sub="Rebased to 100 a year ago, each in its own currency">1-year trend · world vs India</H>
          <LineChart height={160} labels={e.charts?.yearLabels ?? []} series={yearSeries(e, ['NIFTY 50', 'S&P 500', 'NIKKEI 225', 'FTSE 100', 'NASDAQ 100'], tidy)} />
        </Card>
        <div>
          <H>Regional matrix</H>
          <Grid cols="repeat(4, 1fr)" gap={10}>
            {regions.map((g, i) => {
              const avg1 = g.list.length ? g.list.reduce((t, r) => t + (r.r1y ?? 0), 0) / g.list.length : null
              return (
                <Card key={g.name} pad={11} style={{ borderTop: `4px solid ${tones[i]}` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ fontSize: 9, fontWeight: 800, color: C.mute }}>REGION 0{i + 1}</div>
                    <Pill tone={(avg1 ?? 0) >= 0.08 ? 'green' : (avg1 ?? 0) >= 0 ? 'blue' : 'amber'} solid>{(avg1 ?? 0) >= 0.08 ? 'STRONG' : (avg1 ?? 0) >= 0 ? 'POSITIVE' : 'WEAK'}</Pill>
                  </div>
                  <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: 12.5, color: C.navy, margin: '6px 0 2px' }}>{g.name.toUpperCase()}</div>
                  <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: 20, color: (avg1 ?? 0) >= 0 ? C.green : C.red }}>{spct(avg1)}</div>
                  <div style={{ fontSize: 8.5, color: C.mute, marginBottom: 4 }}>average · 1 year</div>
                  {g.list.map(r => <div key={r.name} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9.5 }}><span>{tidy(r.name)}</span><b>{spct(r.r1y)}</b></div>)}
                </Card>
              )
            })}
          </Grid>
        </div>
      </Body>
      <Footer title="Global Markets Matrix" asOf={e.as_of} note="Index returns in each market's own currency, from daily closes; not adjusted for the rupee. Holding some global funds alongside Indian equity spreads risk across economies and currencies." />
    </Sheet>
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
    <Sheet id="mm-sectors">
      <TitleBar title="SECTOR PERFORMANCE OVERVIEW" sub="Which parts of the Indian market are leading — and lagging" asOf={e.as_of} badge="NIFTY SECTORS" art={<Art><SectorGrid /></Art>} />
      <Body>
        <Grid cols="1.6fr 1fr">
          <div style={{ borderRadius: 14, padding: 18, background: `linear-gradient(135deg, ${C.navy}, ${C.navy2})`, color: '#fff' }}>
            <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: .6, opacity: .85 }}>LEADING SECTOR · LAST 1 YEAR</div>
            <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: 28, lineHeight: 1.1 }}>{lead ? tidy(lead.name) : '—'}</div>
            <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: 36, color: '#5BE3A2' }}>{spct(lead?.r1y)}</div>
            <div style={{ display: 'flex', gap: 16, marginTop: 6 }}>
              {rows.slice(1, 4).map(r => <div key={r.name}><div style={{ fontSize: 9.5, opacity: .75 }}>{tidy(r.name)}:</div><div style={{ fontWeight: 900, fontSize: 14 }}>{spct(r.r1y)}</div></div>)}
            </div>
          </div>
          <div style={{ borderRadius: 14, padding: 18, background: `linear-gradient(135deg, ${C.green}, ${C.green2})`, color: '#fff' }}>
            <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: .6 }}>SECTORS UP OVER 1 YEAR</div>
            <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: 44, lineHeight: 1.05 }}>{up} / {rows.length}</div>
            {last && <div style={{ marginTop: 10, display: 'inline-block', padding: '4px 10px', borderRadius: 999, border: '1px solid rgba(255,255,255,.7)', fontSize: 10, fontWeight: 800 }}>Weakest: {tidy(last.name)} {spct(last.r1y)}</div>}
          </div>
        </Grid>
        <Grid cols="1fr 1.15fr">
          <Card>
            <H>Every sector · 1 year</H>
            {rows.map(r => (
              <div key={r.name} style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '8px 0', fontSize: 10.5 }}>
                <div style={{ width: 118, textAlign: 'right' }}>{tidy(r.name).replace('Nifty ', '')}</div>
                <div style={{ flex: 1, height: 14, borderRadius: 7, background: '#EEF2F7' }}>
                  <div style={{ width: `${Math.max(2, (Math.abs(r.r1y ?? 0) / max) * 100)}%`, height: '100%', borderRadius: 6, background: (r.r1y ?? 0) >= 0 ? C.blue : C.red }} />
                </div>
                <div style={{ width: 50, fontWeight: 800, color: (r.r1y ?? 0) >= 0 ? C.navy : C.red }}>{spct(r.r1y)}</div>
              </div>
            ))}
          </Card>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Card>
              <H sub="The three leading sectors and Nifty 50, rebased to 100 a year ago">1-year trend</H>
              <LineChart width={400} height={260} labels={e.charts?.yearLabels ?? []} series={yearSeries(e, [...rows.slice(0, 3).map(r => r.name), 'NIFTY 50'], tidy)} />
            </Card>
            <Card pad={0} style={{ overflow: 'hidden' }}>
              <div style={{ padding: '14px 14px 0' }}><H>Long-run leaders · 5 years</H></div>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead><tr><th style={th()}>Rank</th><th style={th()}>Sector</th><th style={th(false, true)}>3Y</th><th style={th(false, true)}>5Y</th><th style={th()}>Status</th></tr></thead>
                <tbody>{best5.slice(0, 6).map((r, i) => (
                  <tr key={r.name}><td style={td()}><Rank n={i + 1} /></td><td style={td(false, false, true)}>{tidy(r.name).replace('Nifty ', '')}</td>
                    <td style={td(false, true)}>{pct(r.r3y)}</td><td style={{ ...td(false, true, true), color: C.green }}>{pct(r.r5y)}</td>
                    <td style={td()}>{i === 0 ? <Pill tone="green" solid>Top Performer</Pill> : (r.r1y ?? 0) >= 0 ? <Pill tone="green">On Track</Pill> : <Pill tone="amber">Cooling</Pill>}</td></tr>
                ))}</tbody>
              </table>
            </Card>
          </div>
        </Grid>
        <Grid cols="1fr 1fr" gap={10}>
          <Point colour={C.blue} title="Leadership rotates" text="This year's leading sector is often not next year's — no single sector leads every year." />
          <Point colour={C.green} title="Diversify across sectors" text="Diversified funds spread money across sectors; sector funds suit only a small, deliberate part of a portfolio." />
        </Grid>
      </Body>
      <Footer title="Sector Performance Overview" asOf={e.as_of} note="NSE sector indices, from daily closes; 1 year absolute, 3 and 5 years compounded a year." />
    </Sheet>
  )
}

/* ── 10 · Where ₹1 lakh grew — podium with a growth chart ──────────────── */

export function GrowthPage({ e }: PageProps) {
  const rows = e.pages.growth.rows
  const val = (r: number | null) => (r == null ? null : 100000 * Math.pow(1 + r, 5))
  const lakh = (v: number | null) => (v == null ? '—' : `₹${(v / 1e5).toFixed(2)} L`)
  const names = ['NIFTY 50', 'NIFTY MIDCAP 150', 'NIFTY SMALLCAP 250', 'GOLD (GOLDBEES)', 'S&P 500']
  const five = (e.charts?.fiveYear ?? []).filter(s => names.includes(s.name)).sort((a, b) => names.indexOf(a.name) - names.indexOf(b.name))
    .map((s, i) => ({ name: tidy(s.name), points: s.points.map(p => p * 1000), colour: SERIES_COLOURS[i] }))
  return (
    <Sheet id="mm-growth">
      <TitleBar title="WHERE ₹1 LAKH GREW" sub="₹1 lakh invested 5 years ago — Indian equity, gold, global markets and funds" asOf={e.as_of} badge="5-YEAR VIEW" art={<Art><Plant /></Art>} />
      <Body>
        <div style={{ display: 'flex', gap: 10 }}>
          <Kpi label="Best over 5 years" value={lakh(val(rows[0]?.r5 ?? null))} sub={rows[0] ? tidy(rows[0].name) : ''} colour={C.green} />
          <Kpi label="Its yearly return" value={pct(rows[0]?.r5)} sub="compounded" />
          <Kpi label="Choices compared" value={String(rows.length)} sub="indices and fund averages" />
          <Kpi label="Invested" value="₹1.00 L" sub="once, 5 years ago" />
        </div>
        <div>
          <H>The podium · value today of ₹1 lakh</H>
          <Podium items={rows.slice(0, 3).map((r, i) => ({ key: r.name, rank: i + 1, name: tidy(r.name), sub: r.kind,
            stats: [[lakh(val(r.r5)), 'Value today'], [pct(r.r5), 'A year'], [spct(r.r1), 'Last 1Y']] as [string, string][],
            banner: i === 0 ? 'BEST OVER 5 YEARS' : undefined }))} />
        </div>
        <Card>
          <H sub="Value of ₹1 lakh invested 5 years ago, month by month">Growth of ₹1 lakh · 5 years</H>
          <LineChart height={210} labels={e.charts?.fiveLabels ?? []} series={five} format={v => `₹${(v / 1000).toFixed(0)}K`} />
        </Card>
        <Card pad={0} style={{ overflow: 'hidden' }}>
          <div style={{ padding: '14px 14px 0' }}><H>Every choice, side by side</H></div>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th style={th()}>Rank</th><th style={th()}>Choice</th><th style={th(false, true)}>1Y</th><th style={th(false, true)}>3Y</th><th style={th(false, true)}>5Y</th><th style={th(false, true)}>₹1 L became</th></tr></thead>
            <tbody>{rows.slice(0, 6).map((r, i) => (
              <tr key={r.name}><td style={td()}><Rank n={i + 1} /></td><td style={td(false, false, true)}>{tidy(r.name)}<div style={{ fontSize: 9, color: C.mute, fontWeight: 400 }}>{r.kind}</div></td>
                <td style={td(false, true)}>{spct(r.r1)}</td><td style={td(false, true)}>{pct(r.r3)}</td><td style={{ ...td(false, true, true), color: C.green }}>{pct(r.r5)}</td>
                <td style={td(false, true)}><Pill tone={i < 3 ? 'green' : 'blue'} solid>{lakh(val(r.r5))}</Pill></td></tr>
            ))}</tbody>
          </table>
        </Card>
      </Body>
      <Footer title="Where ₹1 Lakh Grew" asOf={e.as_of} note="Indices from daily closes (S&P 500 in US dollars, not adjusted for the rupee); fund rows are category averages of regular growth plans. Illustrative; excludes taxes and costs of investing directly in an index." />
    </Sheet>
  )
}

/* ── 11 · Hybrid funds spotlight — leaderboard ─────────────────────────── */

export function HybridPage({ e }: PageProps) {
  const rows = e.pages.hybrid.rows
  const lead = rows[0]
  const max = Math.max(...rows.map(r => r.r3 ?? 0), 0.01)
  const d = (r: typeof rows[number]) => (r.r3 != null && r.avg3 != null ? r.r3 - r.avg3 : null)
  return (
    <Sheet id="mm-hybrid">
      <TitleBar title="HYBRID FUNDS SPOTLIGHT" sub="Equity growth with a cushion — the best fund in each hybrid category" asOf={e.as_of} badge="HYBRID" art={<Art><Scale /></Art>} />
      <Body>
        <div style={{ display: 'flex', gap: 10 }}>
          <Kpi label="Top hybrid fund · 3 years" value={lead ? short(lead.name).replace(/ Fund$/, '') : '—'} sub={lead?.cat} />
          <Kpi label="Its 3-year return" value={pct(lead?.r3)} sub="a year, compounded" colour={C.green} delta={lead ? d(lead) : null}
               deltaText={lead && d(lead) != null ? `${spct(d(lead))} vs category` : undefined} />
          <Kpi label="Its biggest fall" value={pct(lead?.dd)} sub="worst drop, 3 years" colour={C.amber} />
          <Kpi label="Hybrid categories" value={String(rows.length)} sub="one leader each" />
        </div>
        <Card pad={0} style={{ overflow: 'hidden' }}>
          <div style={{ padding: '14px 14px 0' }}><H sub="Highest 3-year return in each hybrid category, ₹1,000 Cr+ AUM">Leaderboard · best in each hybrid category</H></div>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th style={th()}>Rank</th><th style={th()}>Fund</th><th style={th(false, true)}>1Y</th><th style={th(false, true)}>3Y</th><th style={th(false, true)}>5Y</th>
              <th style={th(false, true)}>Biggest fall</th><th style={th()}>vs category</th></tr></thead>
            <tbody>{rows.map((r, i) => (
              <tr key={r.code}><td style={td()}><Rank n={i + 1} /></td><td style={td()}><FundCell f={r} sub={r.cat} /></td>
                <td style={td(false, true)}>{spct(r.r1)}</td><td style={{ ...td(false, true, true), color: C.green }}>{pct(r.r3)}</td><td style={td(false, true)}>{pct(r.r5)}</td>
                <td style={td(false, true)}>{pct(r.dd)}</td><td style={td()}>{vsIndex(d(r))}</td></tr>
            ))}</tbody>
          </table>
        </Card>
        <Grid cols="1.2fr 1fr">
          <Card>
            <H>3-year return by hybrid category</H>
            {rows.map((r, i) => <Meter key={r.code} label={r.cat} value={pct(r.r3)} frac={(r.r3 ?? 0) / max} colour={i < 2 ? C.green : C.navy} />)}
          </Card>
          <Card>
            <H>Which hybrid suits whom</H>
            <div style={{ display: 'grid', gap: 8 }}>
              <Point colour={C.green} title="Aggressive hybrid" text="Mostly equity with some debt: growth with a small cushion." />
              <Point colour={C.blue} title="Balanced advantage" text="Shifts between equity and debt as markets move." />
              <Point colour={C.amber} title="Multi asset" text="Equity, debt and gold together in one fund." />
              <Point colour={C.grey} title="Equity savings & arbitrage" text="Low-volatility choices for cautious money." />
            </div>
          </Card>
        </Grid>
      </Body>
      <Footer title="Hybrid Funds Spotlight" asOf={e.as_of} note="Biggest fall: maximum drawdown over 3 years. vs category: the fund's 3-year return against its category average." />
    </Sheet>
  )
}

/* ── 12 · SIF spotlight — dark executive overview ──────────────────────── */

export function SifPage({ e }: PageProps) {
  const x = e.pages.sif
  if (!x) return null
  const lead = x.rows[0]
  const retText = (r: { ret: number | null; annual: boolean }) => (r.ret == null ? '—' : `${spct(r.ret)}${r.annual ? ' p.a.' : ''}`)
  const max = Math.max(...x.groups.map(g => g.count), 1)
  return (
    <Sheet id="mm-sif" dark>
      <TitleBar dark title="SIF SPOTLIGHT" sub="Specialised Investment Funds — India's newest investment category" asOf={e.as_of} badge="NEW CATEGORY" art={<Art><Rocket /></Art>} />
      <Body>
        <div style={{ display: 'flex', gap: 10 }}>
          <Kpi dark label="SIF strategies live" value={String(x.count)} sub="regular growth plans" />
          <Kpi dark label="Fund houses" value={String(x.houses)} sub={`${x.strategies} distinct strategies`} />
          <Kpi dark label="Best since launch" value={lead ? retText(lead) : '—'} sub={lead?.house} colour="#5BE3A2" />
          <Kpi dark label="Minimum investment" value={x.minAmount ? x.minAmount.replace(/^Rs\.?\s*/i, '₹').slice(0, 18) : '—'} sub="as stated by the SIF" />
        </div>
        <Card dark pad={0} style={{ overflow: 'hidden' }}>
          <div style={{ padding: '14px 14px 0' }}><H dark sub="Absolute for SIFs live under a year, a year beyond">Top SIFs since launch</H></div>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th style={th(true)}>Rank</th><th style={th(true)}>SIF</th><th style={th(true)}>Strategy</th><th style={th(true, true)}>Live</th><th style={th(true, true)}>Return</th></tr></thead>
            <tbody>{x.rows.map((r, i) => (
              <tr key={r.name}><td style={td(true)}><Rank dark n={i + 1} /></td><td style={td(true)}><FundCell dark f={r} sub={r.house} /></td>
                <td style={{ ...td(true), fontSize: 9.5, color: '#C9D6E8' }}>{r.strategy}</td>
                <td style={td(true, true)}>{r.days >= 365 ? `${(r.days / 365).toFixed(1)} yr` : `${Math.round(r.days / 30)} mo`}</td>
                <td style={{ ...td(true, true, true), whiteSpace: 'nowrap', color: (r.ret ?? 0) >= 0 ? '#5BE3A2' : '#FF8A80' }}>{retText(r)}</td></tr>
            ))}</tbody>
          </table>
        </Card>
        <Grid cols="1fr 1fr">
          <Card dark>
            <H dark sub="Number of SIFs offering each strategy">Strategies on offer</H>
            {x.groups.slice(0, 6).map((g, i) => <InBar dark key={g.name} label={g.name.replace(/ Fund$/, '')} frac={g.count / max} colour={[C.green, C.blue, C.teal, C.sky, C.grey, C.amber][i]} value={String(g.count)} />)}
          </Card>
          <Card dark>
            <H dark>What is a SIF?</H>
            <div style={{ display: 'grid', gap: 8 }}>
              <Point dark colour={C.green} title="A new SEBI category" text="Between mutual funds and PMS, run by fund houses under a separate SIF brand." />
              <Point dark colour={C.blue} title="Long-short strategies" text="Can go long and short, aiming to do well in more kinds of markets." />
              <Point dark colour={C.amber} title="For larger investors" text="Meant for investors with larger sums and a good grasp of market risk." />
              <Point dark colour={C.grey} title="Talk to Armstrong" text="Ask your advisor whether a SIF fits your portfolio." />
            </div>
          </Card>
        </Grid>
      </Body>
      <Footer dark title="SIF Spotlight" asOf={e.as_of} note="SIFs live under 3 months are left out. Investments in SIFs are subject to market risks; read all strategy related documents carefully." />
    </Sheet>
  )
}

export const PAGES: { id: string; title: string; style: string; data: keyof Edition['pages']; C: (p: PageProps) => JSX.Element | null }[] = [
  { id: 'mm-market', title: 'Market Snapshot', style: 'Dark overview', data: 'market', C: MarketPage },
  { id: 'mm-top', title: 'Top Performers', style: 'Leaderboard one-pager', data: 'top', C: TopPage },
  { id: 'mm-scorecard', title: 'Category Scorecard', style: 'Quarterly scorecard', data: 'scorecard', C: ScorecardPage },
  { id: 'mm-picks', title: 'Armstrong Star Picks', style: 'Spotlight with sidebar', data: 'picks', C: PicksPage },
  { id: 'mm-sip', title: 'SIP Champions', style: 'Podium', data: 'sip', C: SipPage },
  { id: 'mm-flows', title: 'Where Investors Are Investing', style: 'Divisional matrix', data: 'flows', C: FlowsPage },
  { id: 'mm-consistency', title: 'Consistency Champions', style: 'Leaderboard', data: 'consistency', C: ConsistencyPage },
  { id: 'mm-global', title: 'Global Markets', style: 'Matrix with map', data: 'global', C: GlobalPage },
  { id: 'mm-sectors', title: 'Sector Watch', style: 'Scorecard', data: 'sectors', C: SectorsPage },
  { id: 'mm-growth', title: 'Where ₹1 Lakh Grew', style: 'Podium', data: 'growth', C: GrowthPage },
  { id: 'mm-hybrid', title: 'Hybrid Funds Spotlight', style: 'Leaderboard', data: 'hybrid', C: HybridPage },
  { id: 'mm-sif', title: 'SIF Spotlight', style: 'Dark overview', data: 'sif', C: SifPage },
]

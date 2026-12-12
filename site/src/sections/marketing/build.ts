// src/sections/marketing/build.ts — the figures behind each Marketing Materials page.
//
// Everything comes from files the dashboard already publishes: each category's
// risk file (returns, SIP returns, rolling returns, ratios, AUM, its benchmark),
// AMFI's monthly industry flows and the fund AUM list. Star picks use the
// quality score on Risk & Returns (composite_score: Sharpe, Sortino, Alpha, max
// drawdown and capture spread, as a percentile within the category), which the
// whole team can see — not the Whitelist Screener, which needs its own login. An edition is built once and
// saved (server/teamFiles.ts handleMarketing), so the pages stay the same until
// the next edition on the 1st or 16th.

import type { RiskData } from '../../types'

export interface Fund {
  code: string; name: string; cat: string; aum: number | null
  r1: number | null; r3: number | null; r5: number | null
  sip3: number | null; sip5: number | null
  /** Share of rolling 3-year periods in which it beat its benchmark. */
  beat3: number | null; roll3: number | null
  down: number | null; up: number | null; sharpe: number | null; dd: number | null
}
/** A line for a chart: values rebased to 100 at the start, one point a week (1 year) or a month (5 years). */
export interface Series { name: string; points: number[] }

export interface Edition {
  made: string; as_of: string
  /** Chart lines and the last month of each index (for sparklines). Older editions have none. */
  charts?: { year: Series[]; fiveYear: Series[]; spark: Record<string, number[]>; yearLabels: string[]; fiveLabels: string[] }
  pages: {
    market: { rows: { name: string; broad: boolean; close: number | null; r1m: number | null; r1y: number | null; r3y: number | null; r5y: number | null }[] }
    top: { rows: (Fund & { bench: string | null; bench3: number | null; avg3: number | null })[] }
    scorecard: {
      cats: { name: string; avg1: number | null; avg3: number | null; avg5: number | null; bench: string | null; bench3: number | null
              funds: number; with3: number; beat3: number; aum: number }[]
    }
    picks: { rows: (Fund & { score: number | null })[]; badges: { title: string; fund: Fund; note: string }[] }
    sip: { top: Fund[]; byCat: { cat: string; fund: Fund }[]; catAvg: { cat: string; sip3: number | null }[] }
    flows: {
      month: string; aum: number | null; folios: number | null
      groups: { name: string; net: number; aum: number }[]
      equity: { name: string; net: number }[]
      largest: { name: string; cat: string; aum: number }[]
    } | null
    consistency: { rows: Fund[]; protectors: Fund[] }
    /** World and sector indices, and India against them (all from index closes; local currencies). */
    global: { rows: IndexRow[]; india: IndexRow | null }
    sectors: { rows: IndexRow[] }
    /** What ₹1 lakh became over 5 years in each, indices and fund-category averages. */
    growth: { rows: { name: string; kind: string; r5: number | null; r3: number | null; r1: number | null }[] }
    hybrid: { rows: (Fund & { avg3: number | null; avg5: number | null })[] }
    sif: {
      count: number; houses: number; strategies: number; minAmount: string | null
      rows: { name: string; house: string; strategy: string; group: string; ret: number | null; annual: boolean; days: number; nav: number }[]
      groups: { name: string; count: number }[]
    } | null
  }
}
export interface IndexRow { name: string; group: string; close: number | null; r1m: number | null; r1y: number | null; r3y: number | null; r5y: number | null }

/** The categories the pages feature, in this order (those present). */
const FEATURED = ['Large Cap', 'Large & Mid Cap', 'Mid Cap', 'Small Cap', 'Flexi Cap', 'Multi Cap', 'Focused', 'Value',
  'ELSS', 'Contra', 'Aggressive Hybrid', 'Balanced Advantage', 'Multi Asset Allocation']
const EQUITY_CORE = ['Large Cap', 'Large & Mid Cap', 'Mid Cap', 'Small Cap', 'Flexi Cap', 'Multi Cap']
/** Funds smaller than this (₹ Cr) are left out of "best of" lists, so a tiny fund cannot headline a page. */
const MIN_AUM = 1000

const fundOf = (f: RiskData['funds'][number], cat: string): Fund => {
  const x = f as RiskData['funds'][number] & {
    sip?: Record<string, number | null>; rolling?: Record<string, { avg: number; pct_beat: number } | null>; aum_cr?: number | null
    downside_capture?: number | null; upside_capture?: number | null; sharpe?: number | null; max_drawdown?: number | null
  }
  return {
    code: f.scheme_code, name: f.scheme_name, cat, aum: x.aum_cr ?? null,
    r1: f.returns['12M'] ?? null, r3: f.returns['3Y'] ?? null, r5: f.returns['5Y'] ?? null,
    sip3: x.sip?.['3Y'] ?? null, sip5: x.sip?.['5Y'] ?? null,
    beat3: x.rolling?.['3Y']?.pct_beat ?? null, roll3: x.rolling?.['3Y']?.avg ?? null,
    down: x.downside_capture ?? null, up: x.upside_capture ?? null, sharpe: x.sharpe ?? null, dd: x.max_drawdown ?? null,
  }
}
const best = <T,>(xs: T[], by: (x: T) => number | null, low = false) =>
  [...xs].filter(x => by(x) != null).sort((a, b) => (low ? by(a)! - by(b)! : by(b)! - by(a)!))
const mean = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => x != null)
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null
}

interface IndustryCat { name: string; net_flow: number; aum: number }
interface Industry { months: { label: string; total: { aum: number; folios: number }; groups: { group: string; categories: IndustryCat[] }[] }[] }
interface SifFile { plans: { name: string; house: string; strategy: string; strategy_group: string; plan: string; option: string
  nav: number; since_launch: number | null; since_launch_ann: number | null; days_live: number; min_amount?: string | null }[] }
interface AumList { funds: { scheme_name: string; category_name: string; asset_class: string; aum: number }[] }
/** One Market Pulse index file: its name and daily closes, oldest first. */
export interface IndexSeries { index_name: string; latest_close: number; history: [string, number][]; group?: string }

/** Return from `back` days before the last close: absolute up to a year, compounded a year beyond. */
function indexReturn(h: [string, number][], days: number): number | null {
  if (h.length < 2) return null
  const [lastDate, last] = h[h.length - 1]
  const t = new Date(lastDate); t.setDate(t.getDate() - days)
  const want = t.toISOString().slice(0, 10)
  if (h[0][0] > want) return null
  let lo = 0, hi = h.length - 1
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (h[mid][0] <= want) lo = mid; else hi = mid - 1 }
  const r = last / h[lo][1]
  return days > 366 ? Math.pow(r, 365 / days) - 1 : r - 1
}

export function buildEdition(args: {
  made: string
  risk: { slug: string; d: RiskData }[]
  industry: Industry | null
  aum: AumList | null
  indices: IndexSeries[]
  sif: SifFile | null
}): Edition {
  const { risk } = args
  const named = (name: string) => risk.find(r => r.d.category_name === name)
  const featured = FEATURED.map(named).filter((x): x is NonNullable<typeof x> => !!x)
  const core = EQUITY_CORE.map(named).filter((x): x is NonNullable<typeof x> => !!x)
  const coreFunds = core.flatMap(({ d }) => d.funds.map(f => fundOf(f, d.category_name)))
  const sized = (xs: Fund[]) => xs.filter(f => (f.aum ?? 0) >= MIN_AUM)
  const as_of = risk.map(r => r.d.as_of).sort().reverse()[0] ?? ''

  // 1 · Market: the Market Pulse indices (broad and sectoral), from their own daily closes.
  const market = {
    rows: best(args.indices.filter(i => i.history?.length > 30).map(i => ({
      name: i.index_name, broad: i.group === 'broad', close: i.latest_close,
      r1m: indexReturn(i.history, 30), r1y: indexReturn(i.history, 365),
      r3y: indexReturn(i.history, 365 * 3), r5y: indexReturn(i.history, 365 * 5),
    })), r => r.r1y),
  }

  // 2 · Top performers: the best 3-year return in each featured category (₹1,000 Cr+ where there is one).
  const top = {
    rows: featured.map(({ d }) => {
      const funds = d.funds.map(f => fundOf(f, d.category_name))
      const f = best(sized(funds), x => x.r3)[0] ?? best(funds, x => x.r3)[0]
      return f && { ...f, bench: d.benchmark?.name ?? null, bench3: d.benchmark?.returns['3Y'] ?? null, avg3: d.category_average.returns['3Y'] ?? null }
    }).filter((x): x is NonNullable<typeof x> => !!x),
  }

  // 3 · Category scorecard: how each featured category did, and how many funds beat its index over 3 years.
  const scorecard = {
    cats: featured.map(({ d }) => {
      const bench3 = d.benchmark?.returns['3Y'] ?? null
      const with3 = d.funds.filter(f => f.returns['3Y'] != null)
      return {
        name: d.category_name, avg1: d.category_average.returns['12M'] ?? null, avg3: d.category_average.returns['3Y'] ?? null,
        avg5: d.category_average.returns['5Y'] ?? null, bench: d.benchmark?.name ?? null, bench3,
        funds: d.funds.length, with3: with3.length,
        beat3: bench3 == null ? 0 : with3.filter(f => f.returns['3Y']! > bench3).length,
        aum: d.funds.reduce((t, f) => t + ((f as { aum_cr?: number | null }).aum_cr ?? 0), 0),
      }
    }),
  }

  // 4 · Armstrong star picks: the best quality score in each core category (3+ years, ₹1,000 Cr+), plus four badges.
  const picks = {
    rows: core.map(({ d }) => {
      const f = best(d.funds.filter(x => x.returns['3Y'] != null && ((x as { aum_cr?: number | null }).aum_cr ?? 0) >= MIN_AUM),
                     x => (x as { composite_score?: number | null }).composite_score ?? null)[0]
      return f ? { ...fundOf(f, d.category_name), score: (f as { composite_score?: number | null }).composite_score ?? null } : null
    }).filter((x): x is NonNullable<typeof x> => !!x),
    badges: [] as Edition['pages']['picks']['badges'],
  }
  const pool = sized(coreFunds).filter(f => f.r3 != null)
  const badge = (title: string, f: Fund | undefined, note: (f: Fund) => string) => { if (f) picks.badges.push({ title, fund: f, note: note(f) }) }
  badge('Best downside protection', best(pool, f => f.down, true)[0], f => `Took ${f.down!.toFixed(0)}% of market falls`)
  badge('Most consistent', [...pool].filter(f => f.beat3 != null).sort((a, b) => (b.beat3! - a.beat3!) || ((b.roll3 ?? 0) - (a.roll3 ?? 0)))[0], f => `Beat its index in ${(f.beat3! * 100).toFixed(0)}% of 3-year periods`)
  badge('Best SIP returns', best(pool, f => f.sip3)[0], f => `${(f.sip3! * 100).toFixed(1)}% a year on a 3-year SIP`)
  badge('Best risk-adjusted', best(pool, f => f.sharpe)[0], f => `Sharpe ratio ${f.sharpe!.toFixed(2)}`)

  // 5 · SIP champions: best 5-year SIP returns among sizeable core equity funds.
  const sip = {
    top: best(sized(coreFunds), f => f.sip5).slice(0, 8),
    byCat: core.slice(0, 4).map(({ d }) => ({ cat: d.category_name,
      fund: best(sized(d.funds.map(f => fundOf(f, d.category_name))), f => f.sip3)[0] })).filter(x => !!x.fund),
    catAvg: featured.map(({ d }) => ({ cat: d.category_name, sip3: (d.category_average as { sip?: Record<string, number | null> }).sip?.['3Y'] ?? null })),
  }

  // 6 · Flows: AMFI's latest month, by scheme group and equity category, and the largest equity funds.
  const m = args.industry?.months[0]
  const group = (g: string) => m?.groups.find(x => x.group === g)?.categories ?? []
  const sum = (cs: IndustryCat[], k: 'net_flow' | 'aum') => cs.reduce((t, c) => t + (c[k] ?? 0), 0)
  const flows = m ? {
    month: m.label, aum: m.total?.aum ?? null, folios: m.total?.folios ?? null,
    groups: [
      ['Equity', group('Equity Schemes')], ['Hybrid', group('Hybrid Schemes')], ['Debt', group('Debt Schemes')],
      ['Index funds & ETFs', [...group('Index Funds'), ...group('Exchange Traded Funds (ETFs)')]],
    ].map(([name, cs]) => ({ name: name as string, net: sum(cs as IndustryCat[], 'net_flow'), aum: sum(cs as IndustryCat[], 'aum') })),
    equity: group('Equity Schemes').map(c => ({ name: c.name.replace(/ Fund$/, ''), net: c.net_flow })).sort((a, b) => b.net - a.net),
    largest: (args.aum?.funds ?? []).filter(f => f.asset_class === 'Equity').sort((a, b) => b.aum - a.aum).slice(0, 3)
      .map(f => ({ name: f.scheme_name, cat: f.category_name, aum: f.aum })),
  } : null

  // 7 · Consistency: beat the index most often over rolling 3 years; and who fell least.
  const consistency = {
    // Ties on how often (many funds beat their index every time) go to the higher average return.
    rows: [...pool].filter(f => f.beat3 != null).sort((a, b) => (b.beat3! - a.beat3!) || ((b.roll3 ?? 0) - (a.roll3 ?? 0))).slice(0, 8),
    protectors: best(pool.filter(f => f.r3 != null && f.r3 >= (mean(pool.map(x => x.r3)) ?? 0)), f => f.down, true).slice(0, 4),
  }

  // 8–9 · Global markets and sectors, from the same index closes.
  const idx = args.indices.filter(i => i.history?.length > 30).map((i): IndexRow => ({
    name: i.index_name, group: i.group ?? 'broad', close: i.latest_close,
    r1m: indexReturn(i.history, 30), r1y: indexReturn(i.history, 365), r3y: indexReturn(i.history, 365 * 3), r5y: indexReturn(i.history, 365 * 5),
  }))
  const global = { rows: best(idx.filter(i => i.group === 'global'), r => r.r1y), india: idx.find(i => i.name === 'NIFTY 50') ?? null }
  const sectors = { rows: best(idx.filter(i => i.group === 'sectoral'), r => r.r1y) }

  // 10 · Where ₹1 lakh grew: Indian and world indices, gold, and the average fund of a few categories.
  const ix = (n: string) => idx.find(i => i.name === n)
  const avgOf = (name: string) => named(name)?.d.category_average.returns
  const growth = {
    rows: best([
      ...[['NIFTY 50', 'Indian large companies'], ['NIFTY MIDCAP 150', 'Indian mid-sized companies'], ['NIFTY SMALLCAP 250', 'Indian small companies'],
          ['GOLD (GOLDBEES)', 'Gold'], ['S&P 500', 'US large companies'], ['NASDAQ 100', 'US technology']]
        .map(([n, kind]) => ({ name: n, kind, r5: ix(n)?.r5y ?? null, r3: ix(n)?.r3y ?? null, r1: ix(n)?.r1y ?? null })),
      ...[['Flexi Cap', 'Average flexi cap fund'], ['Aggressive Hybrid', 'Average aggressive hybrid fund'], ['Balanced Advantage', 'Average balanced advantage fund']]
        .map(([n, kind]) => ({ name: `${n} funds`, kind, r5: avgOf(n)?.['5Y'] ?? null, r3: avgOf(n)?.['3Y'] ?? null, r1: avgOf(n)?.['12M'] ?? null })),
    ].filter(r => r.r5 != null), r => r.r5),
  }

  // 11 · Hybrid funds: the best 3-year fund in each hybrid category.
  const hybrid = {
    rows: risk.filter(r => r.d.funds.length && /Hybrid|Balanced|Multi Asset|Equity Savings|Arbitrage|Dynamic Asset/i.test(r.d.category_name)).map(({ d }) => {
      const funds = d.funds.map(f => fundOf(f, d.category_name))
      const f = best(sized(funds), x => x.r3)[0] ?? best(funds, x => x.r3)[0]
      return f && { ...f, avg3: d.category_average.returns['3Y'] ?? null, avg5: d.category_average.returns['5Y'] ?? null }
    }).filter((x): x is NonNullable<typeof x> => !!x).sort((a, b) => (b.r3 ?? -9) - (a.r3 ?? -9)),
  }

  // 12 · SIFs: regular growth plans, by return since launch (yearly once past a year).
  const plans = (args.sif?.plans ?? []).filter(p => /regular/i.test(p.plan) && /growth/i.test(p.option))
  const sif = plans.length ? {
    count: plans.length, houses: new Set(plans.map(p => p.house)).size, strategies: new Set(plans.map(p => p.strategy)).size,
    minAmount: plans.find(p => p.min_amount)?.min_amount ?? null,
    rows: plans.map(p => ({
      name: p.name.replace(/\s*-\s*(Regular|Growth).*$/i, ''), house: p.house, strategy: p.strategy, group: p.strategy_group,
      annual: p.days_live >= 365 && p.since_launch_ann != null, ret: p.days_live >= 365 && p.since_launch_ann != null ? p.since_launch_ann : p.since_launch,
      days: p.days_live, nav: p.nav,
    })).filter(r => r.ret != null && r.days >= 90).sort((a, b) => (b.ret ?? -9) - (a.ret ?? -9)).slice(0, 10),
    // By strategy (Equity Long-Short, Hybrid Long-Short…), the most offered first.
    groups: [...plans.reduce((m, p) => m.set(p.strategy, (m.get(p.strategy) ?? 0) + 1), new Map<string, number>())]
      .map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
  } : null

  // Charts: indices rebased to 100 — weekly over the last year, monthly over five; and a 30-day sparkline each.
  const rebase = (h: [string, number][], days: number, step: number) => {
    if (h.length < 2) return { points: [] as number[], labels: [] as string[] }
    const end = new Date(h[h.length - 1][0])
    const out: number[] = [], labels: string[] = []
    for (let d = days; d >= 0; d -= step) {
      const t = new Date(end); t.setDate(t.getDate() - d)
      const want = t.toISOString().slice(0, 10)
      let lo = 0, hi = h.length - 1
      if (h[0][0] > want) continue
      while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (h[mid][0] <= want) lo = mid; else hi = mid - 1 }
      out.push(h[lo][1]); labels.push(h[lo][0])
    }
    return { points: out.map(v => +(100 * v / out[0]).toFixed(2)), labels }
  }
  const CHART = ['NIFTY 50', 'NIFTY MIDCAP 150', 'NIFTY SMALLCAP 250', 'GOLD (GOLDBEES)', 'S&P 500', 'NASDAQ 100', 'NIKKEI 225', 'FTSE 100',
    ...sectors.rows.slice(0, 3).map(r => r.name)]
  const series = (days: number, step: number) => CHART.flatMap(n => {
    const i = args.indices.find(x => x.index_name === n)
    const r = i ? rebase(i.history, days, step) : null
    return r && r.points.length > 3 ? [{ name: n, points: r.points, labels: r.labels }] : []
  })
  const yr = series(364, 7), five = series(365 * 5, 30)
  const charts = {
    year: yr.map(({ name, points }) => ({ name, points })), fiveYear: five.map(({ name, points }) => ({ name, points })),
    yearLabels: yr[0]?.labels ?? [], fiveLabels: five[0]?.labels ?? [],
    spark: Object.fromEntries(args.indices.filter(i => i.history?.length > 30).map(i => [i.index_name, i.history.slice(-30).map(x => x[1])])),
  }

  return { made: args.made, as_of, charts, pages: { market, top, scorecard, picks, sip, flows, consistency, global, sectors, growth, hybrid, sif } }
}

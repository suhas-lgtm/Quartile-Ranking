// src/sections/WhitelistFunds.tsx — the top funds of every equity and hybrid
// category on the Whitelist Screener, in two lists: funds of ₹10,000 Cr AUM and
// above, and funds below that. Each fund shows why it is there (the parameters
// it scores best and worst on), every screener ratio, and the brokerage rate.
//
// Each category's five are chosen by style. Every ranked fund is labelled by its
// Risk score within the whole category: the riskiest third Aggressive, the middle
// third Steady, the safest third Defensive. Then, in each AUM list, a Top 3, 5
// or 10 mixed by style (MIXES: 1/1/1, 2/2/1, 4/4/2): Aggressive funds with the
// best Performance score (and an overall Score of at least AGG_FLOOR), Steady
// and Defensive funds with the best Score. A style short of funds in a list
// simply shows fewer: no other fund takes its place.
//
// The lists are FROZEN between quarterly refreshes. Ranking is done once, on the
// screener's default weights, and saved on the server (server/teamFiles.ts);
// everyone then sees that same list. A new list is made on the 15th of January,
// April, July and October (the first time the tab is opened on or after that
// day), never before HOLD_UNTIL, or at once with "Refresh now". Every list is
// kept, so the team can open earlier ones by year. Nothing is scored here: each
// category's screener file already carries every fund's 0–100 parameter scores.
// Behind the same team login as the screener.

import { useCallback, useEffect, useMemo, useState } from 'react'
import DownloadButton from '../components/DownloadButton'
import FundLink from '../components/FundLink'
import { categoryColor } from '../config/categoryColors'
import { currentDesk } from '../config/products'
import { useBrokerage, useJson, useMeta, useScreeners } from '../hooks/useData'
import { categoryPath, dataBase } from '../config/dataPaths'
import FundPicker from '../components/FundPicker'
import { fmtDate, fmtPct } from '../utils/format'
import type { SheetSpec } from '../utils/xlsx'
import type { FundsIndex, ScreenerData, ScreenerFund } from '../types'
import { nextRefresh, todayIst } from '../config/wlSchedule'
import { OTHER_THEMES, SECTORAL_GROUPS, SECTORAL_SLUG, sectoralGroupOf } from '../config/sectoralGroups'
import { EQUITY_HYBRID_CLASSES, GROUPS, LoginGate, MAIN_TAB_NAMES, PARAMS, weighted, type Group } from './WhitelistScreener'

const BAND_KEY = 'wl_funds_band_v1'
const TOP_KEY = 'wl_funds_top_v2'
export type Style = 'Aggressive' | 'Steady' | 'Defensive'
/** How many of each style make up a category's Top 3, 5 and 10. */
const MIXES = {
  3:  [['Aggressive', 1], ['Steady', 1], ['Defensive', 1]],
  5:  [['Aggressive', 2], ['Steady', 2], ['Defensive', 1]],
  10: [['Aggressive', 4], ['Steady', 4], ['Defensive', 2]],
} as const satisfies Record<number, readonly (readonly [Style, number])[]>
type Top = keyof typeof MIXES
const TOPS: Top[] = [3, 5, 10]
const mixText = (t: Top) => MIXES[t].map(([s, n]) => `${n} ${s}`).join(', ')
/** An Aggressive pick, chosen on Performance, still needs this overall Score. */
const AGG_FLOOR = 45
export const STYLE_COLOUR: Record<Style, string> = { Aggressive: '#F87171', Steady: '#22D3EE', Defensive: '#34D399' }
const STYLE_HELP: Record<Style, string> = {
  Aggressive: 'Among the riskiest third of its category (Risk score); picked for the best Performance score, with an overall Score of at least 45.',
  Steady: 'In the middle third of its category on risk; picked for the best overall Score.',
  Defensive: 'Among the safest third of its category on risk; picked for the best overall Score.',
}
/** The AUM line between the two lists, ₹ crore. */
const SPLIT_CR = 10000
const BANDS = [
  { id: 'large', label: 'AUM ₹10,000 Cr and above', test: (a: number) => a >= SPLIT_CR },
  { id: 'small', label: 'AUM below ₹10,000 Cr', test: (a: number) => a < SPLIT_CR },
] as const
type BandId = typeof BANDS[number]['id']


interface SavedRow {
  code: string; name: string; aum: number; score: number | null; groups: Record<Group, number | null>
  r1: number | null; r3: number | null
  /** Every parameter as shown (3Y), and its hover text (each horizon / bear period). */
  raw: Record<string, string>; detail: Record<string, string>
  reason: string
  style: Style
}
interface SavedCat {
  slug: string; name: string; ranked: number; sets: Record<Top, SavedRow[]>
  /** Funds of this group and AUM list left out for having less than min_history of NAVs. */
  young?: string[]
}
/** What a list was ranked on, kept with it so an old list explains itself even after the settings change. */
interface Method {
  weights: Record<string, number>; horizons: string[]; periods: string[]
  bears: { label: string; start: string; end: string }[]; min_history: string
}
interface Saved { made: string; as_of: string; weights: string; method?: Method; bands: Record<BandId, SavedCat[]> }
interface ListIndex { lists: { id: string; made: string; as_of: string | null }[] }

const FUND_W = 420
const RANK_W = 92

/** Each parameter in plain words, no figures, as it reads after "it": [when the fund scores well, when it scores badly]. */
const WORDS: Partial<Record<string, [string, string]>> = {
  beta:            ['moves less than the market', 'swings more than the market'],
  relative_risk:   ['is less volatile than its benchmark', 'is more volatile than its benchmark'],
  down_capture:    ['falls less when markets fall', 'takes more of the market\'s falls'],
  std_dev:         ['gives steadier returns', 'gives bumpier returns'],
  returns:         ['has given high returns', 'has given lower returns than the leaders'],
  relative_return: ['beats its benchmark', 'trails its benchmark'],
  alpha:           ['shows strong stock picking', 'shows weak stock picking'],
  up_capture:      ['catches market rallies', 'misses part of market rallies'],
  sharpe:          ['earns well for the risk it takes', 'earns little for the risk it takes'],
  sortino:         ['earns well for its downside risk', 'earns little for its downside risk'],
  max_drawdown:    ['fell less in past bear markets', 'fell more in past bear markets'],
  recovery_time:   ['recovered quickly after past falls', 'was slow to recover after past falls'],
  active_share:    ['holds a portfolio distinct from the index', 'holds a portfolio close to the index'],
}

/** Where a value stands among `all` (higher is better), in words: "the best in its category", "in the top quarter"… */
function standing(v: number | null | undefined, all: (number | null | undefined)[]): { words: string; good: boolean; bad: boolean } | null {
  if (v == null) return null
  const vals = all.filter((x): x is number => x != null)
  if (vals.length < 3) return null
  const rank = 1 + vals.filter(x => x > v).length
  const beats = (vals.length - rank) / (vals.length - 1)
  const words = rank === 1 ? 'the best in its category'
    : beats >= 0.9 ? 'among the very best in its category'
    : beats >= 0.75 ? 'in the top quarter of its category'
    : beats >= 0.5 ? 'in the top half of its category'
    : beats >= 0.25 ? 'in the lower half of its category'
    : 'in the bottom quarter of its category'
  return { words, good: beats >= 0.75, bad: beats < 0.25 }
}
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`

type Ranked = { f: ScreenerFund; score: number | null; groups: Record<Group, number | null>; style: Style }

/**
 * Why a fund is on the list: its role, then the proof in plain words — where it
 * stands in its whole category overall and on risk, returns and past market
 * falls, which measures it leads on, its trade-off, and who it suits. No ratio
 * or return values; those are on the Whitelist Screener and in the download.
 */
function reasonOf(x: Ranked, all: Ranked[], w: Record<string, number>) {
  const { f, style } = x
  const say = (k: string, good: boolean) => WORDS[k]?.[good ? 0 : 1] ?? k
  const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)
  const used = PARAMS.filter(p => (w[p.key] ?? 0) > 0 && f.scores?.[p.key] != null)
  const out: string[] = []

  out.push({
    Aggressive: 'An aggressive pick, here for growth.',
    Steady: 'A steady core holding.',
    Defensive: 'A defensive pick, here to protect capital.',
  }[style])

  // Overall place on the house score.
  const scored = all.filter(y => y.score != null)
  if (x.score != null && scored.length) {
    const rank = 1 + scored.filter(y => (y.score ?? -1) > x.score!).length
    out.push(`It ranks ${ordinal(rank)} of ${scored.length} funds in its category on our overall score.`)
  }

  // Risk, returns and market falls: where it stands, and the measures behind it. Active Share is
  // about the portfolio, not falls, so it is left out of "past market falls" and said on its own.
  const area: Record<Group, string> = { risk: 'On risk', performance: 'On returns', drawdown: 'In past market falls' }
  const inArea = (g: Group) => used.filter(p => p.group === g && p.key !== 'active_share')
  const areaScore = (y: Ranked, g: Group) => {
    const v = inArea(g).map(p => y.f.scores?.[p.key]).filter((n): n is number => n != null)
    return v.length ? v.reduce((t, n) => t + n, 0) / v.length : null
  }
  for (const g of ['performance', 'risk', 'drawdown'] as Group[]) {
    const st = standing(areaScore(x, g), all.map(y => areaScore(y, g)))
    if (!st || !st.good) continue
    const leads = inArea(g)
      .map(p => ({ p, st: standing(f.scores?.[p.key], all.map(y => y.f.scores?.[p.key])) }))
      .filter(y => y.st?.good).map(y => say(y.p.key, true)).slice(0, 3)
    out.push(`${area[g]} it is ${st.words}${leads.length ? `: it ${list(leads)}` : ''}.`)
  }

  const as = standing(f.scores?.active_share, all.map(y => y.f.scores?.active_share))
  if (used.some(p => p.key === 'active_share') && as?.good) out.push(`Its portfolio is distinct from the index, ${as.words} on this.`)

  // A measure where it is the best (or near) that the areas above did not already name.
  if (out.length <= 2) {
    const tops = used.map(p => ({ p, st: standing(f.scores?.[p.key], all.map(y => y.f.scores?.[p.key])) }))
      .filter(y => y.st?.good).slice(0, 2)
    out.push(tops.length
      ? `It stands out because it ${list(tops.map(y => `${say(y.p.key, true)} (${y.st!.words.replace(' of its category', '').replace(' in its category', '')})`))}.`
      : 'It has no single standout but does reasonably well on every measure.')
  }

  // The trade-off: its weakest measure, if it is in the bottom quarter.
  const weak = used.map(p => ({ p, s: f.scores![p.key]!, st: standing(f.scores?.[p.key], all.map(y => y.f.scores?.[p.key])) }))
    .filter(y => y.st?.bad).sort((a2, b2) => a2.s - b2.s)[0]
  if (weak) out.push(`The trade-off: it ${say(weak.p.key, false)}, ${weak.st!.words.replace(' of its category', '')} on this.`)

  out.push({
    Aggressive: 'Suits investors with a long horizon who can sit through bigger swings for higher growth.',
    Steady: 'Suits most investors as a main long-term holding.',
    Defensive: 'Suits cautious investors, or those close to their goal who want fewer shocks.',
  }[style])
  return out.join(' ')
}

// Sectoral/Thematic is split into sector groups (config/sectoralGroups.ts), each ranked,
// styled and picked on its own. (The 0–100 scores are still from the whole category.)

/** One ranked group of a category (Sectoral/Thematic is split into sectors), each fund with its Score and style. */
function groupsOf(slug: string, d: ScreenerData) {
  const keys = PARAMS.map(p => p.key)
  const keysOf = (g: Group) => PARAMS.filter(p => p.group === g).map(p => p.key)
  const w = d.default_weights ?? {}
  const ranked: Ranked[] = d.funds.filter(f => f.eligible && f.scores).map(f => ({
    f, score: weighted(f.scores, w, keys),
    groups: Object.fromEntries(GROUPS.map(g => [g.id, weighted(f.scores, w, keysOf(g.id))])) as Record<Group, number | null>,
    style: 'Steady' as Style,
  }))
  // Too new to rank (under min_history): named on the page so nobody wonders where they went.
  const young = d.funds.filter(f => !f.eligible)
  const parts = slug !== SECTORAL_SLUG ? [{ slug, name: d.category_name, all: ranked, young }]
    : [...SECTORAL_GROUPS, OTHER_THEMES].map(sg => ({ slug: `${slug}:${sg.id}`, name: `Sectoral — ${sg.label}`,
        all: ranked.filter(x => sectoralGroupOf(x.f.scheme_name) === sg.id),
        young: young.filter(f => sectoralGroupOf(f.scheme_name) === sg.id) }))
  return parts.map(({ slug: s2, name, all, young: yg }) => {
    // Style from the Risk score within the group: lowest third Aggressive, highest third Defensive.
    const byRisk = [...all].sort((a, b) => (a.groups.risk ?? 0) - (b.groups.risk ?? 0))
    byRisk.forEach((x, i) => { x.style = i < byRisk.length / 3 ? 'Aggressive' : i < (2 * byRisk.length) / 3 ? 'Steady' : 'Defensive' })
    return { slug: s2, name, d, w, all, young: yg }
  })
}

/** A fund's saved row: its figures as shown, and why it is here. */
function makeRow(x: Ranked, all: Ranked[], w: Record<string, number>, d: ScreenerData): SavedRow {
  const { f, score, groups, style } = x
  return {
    code: f.scheme_code, name: f.scheme_name, aum: f.aum_cr ?? 0, score, groups,
    r1: f.returns['12M'] ?? f.returns['1Y'] ?? null, r3: f.returns['3Y'] ?? null,
    raw: Object.fromEntries(PARAMS.map(p => [p.key, p.raw(f, d)])),
    detail: Object.fromEntries(PARAMS.map(p => [p.key, p.detail?.(f, d) ?? ''])),
    reason: reasonOf(x, all, w), style,
  }
}

/** A fund the team added by hand to a category (group slug), with the reason given. */
interface AddedFund {
  slug: string; code: string; name: string; aum: number | null; note: string; added: string
  /** Its figures, worked out when added and again at each refresh; null for a fund too new to rank. */
  row: SavedRow | null
}

/** Work out an added fund's figures from its category's screener file. */
function addedFigures(groupSlug: string, code: string, d: ScreenerData): Pick<AddedFund, 'name' | 'aum' | 'row'> | null {
  const g = groupsOf(groupSlug.split(':')[0], d).find(x => x.slug === groupSlug)
  const f = d.funds.find(x => x.scheme_code === code)
  if (!g || !f) return null
  const x = g.all.find(y => y.f.scheme_code === code)
  return { name: f.scheme_name, aum: f.aum_cr ?? null, row: x ? makeRow(x, g.all, g.w, d) : null }
}

/** Rank every category on the screener's default weights and pick each AUM list's five by style. */
function buildSaved(files: { slug: string; d: ScreenerData }[], order: string[]): Saved {
  const sorted = [...files].sort((a, b) => order.indexOf(a.slug) - order.indexOf(b.slug))
  const per = sorted.flatMap(({ slug, d }) => groupsOf(slug, d))
  const bands = Object.fromEntries(BANDS.map(b => [b.id, per.map(({ slug, name, d, w, all, young }) => {
    const pool = all.filter(x => x.f.aum_cr != null && b.test(x.f.aum_cr))
    const byScore = [...pool].sort((x, y) => (y.score ?? -1) - (x.score ?? -1))
    const row = (x: typeof pool[number]) => makeRow(x, all, w, d)
    const pick = (t: Top): SavedRow[] => {
      const taken = new Set<string>()
      const out: SavedRow[] = []
      for (const [style, n] of MIXES[t]) {
        const cands = style === 'Aggressive'
          ? pool.filter(x => x.style === style && (x.score ?? 0) >= AGG_FLOOR).sort((x, y) => (y.groups.performance ?? -1) - (x.groups.performance ?? -1))
          : byScore.filter(x => x.style === style)
        const got = cands.filter(x => !taken.has(x.f.scheme_code)).slice(0, n)
        got.forEach(x => { taken.add(x.f.scheme_code); out.push(row(x)) })
      }
      return out
    }
    return {
      slug, name, ranked: pool.length,
      // A young fund with no AUM figure yet is listed under both AUM lists.
      young: young.filter(f => f.aum_cr == null || b.test(f.aum_cr)).map(f => f.scheme_name).sort(),
      sets: Object.fromEntries(TOPS.map(t => [t, pick(t)])) as Record<Top, SavedRow[]>,
    }
  }).filter(c => c.sets[10].length || c.young.length)])) as Record<BandId, SavedCat[]>
  const d0 = sorted[0]?.d
  const method: Method | undefined = d0 && {
    weights: d0.default_weights ?? {}, horizons: d0.horizons, periods: d0.periods.map(p => (p === '12M' ? '1Y' : p)),
    bears: d0.bear_periods, min_history: d0.min_history,
  }
  return { made: todayIst(), as_of: files.map(x => x.d.as_of).sort().reverse()[0] ?? '', weights: 'default', method, bands }
}

export default function WhitelistFunds() {
  const [auth, setAuth] = useState<'checking' | 'in' | 'out'>('checking')
  useEffect(() => {
    fetch('/api/session', { cache: 'no-store' })
      .then(r => setAuth(r.ok ? 'in' : 'out'))
      .catch(() => setAuth('out'))
  }, [])

  const { data: meta } = useMeta()
  const brokerage = useBrokerage(auth === 'in')
  const [top, setTop] = useState<Top>(() => { try { const v = Number(localStorage.getItem(TOP_KEY)); return v === 3 || v === 10 ? v : 5 } catch { return 5 } })
  const [band, setBand] = useState<BandId>(() => { try { return localStorage.getItem(BAND_KEY) === 'small' ? 'small' : 'large' } catch { return 'large' } })
  useEffect(() => { try { localStorage.setItem(BAND_KEY, band); localStorage.setItem(TOP_KEY, String(top)) } catch { /* optional */ } }, [band, top])

  // The main categories first, in the screener's order, then the rest.
  const cats = useMemo(() => {
    const all = (meta?.categories ?? []).filter(c => EQUITY_HYBRID_CLASSES.includes(c.asset_class))
    const main = MAIN_TAB_NAMES.map(n => all.find(c => c.category_name === n)).filter((c): c is typeof all[number] => !!c)
    return [...main, ...all.filter(c => !MAIN_TAB_NAMES.includes(c.category_name))]
  }, [meta])

  // The saved lists, and the one on screen.
  const [index, setIndex] = useState<ListIndex | null>(null)
  const [sel, setSel] = useState<string | null>(null)
  const [saved, setSaved] = useState<Saved | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const loadIndex = useCallback(() => fetch('/team/whitelist_funds/index.json', { cache: 'no-store' })
    .then(r => (r.ok ? r.json() as Promise<ListIndex> : r.status === 404 ? { lists: [] } : Promise.reject(new Error(`HTTP ${r.status}`))))
    .then(ix => { setIndex(ix); return ix })
    .catch(() => { setErr('The saved lists could not be read.'); return null }), [])
  useEffect(() => { if (auth === 'in') loadIndex() }, [auth, loadIndex])
  const latest = index?.lists[index.lists.length - 1] ?? null
  useEffect(() => { if (latest && !sel) setSel(latest.id) }, [latest, sel])
  useEffect(() => {
    if (!sel) return
    let off = false
    fetch(`/team/whitelist_funds/${sel}.json`, { cache: 'no-store' })
      .then(r => (r.ok ? r.json() as Promise<Saved> : null))
      .then(d => { if (!off) setSaved(d) })
      .catch(() => undefined)
    return () => { off = true }
  }, [sel])

  // Funds the team added by hand, by category; kept across refreshes.
  const { data: index0 } = useJson<FundsIndex>('funds_index.json')
  const [added, setAdded] = useState<AddedFund[]>([])
  const [adding, setAdding] = useState<{ slug: string; text: string } | null>(null)
  useEffect(() => {
    if (auth !== 'in') return
    fetch('/team/whitelist_funds/added.json', { cache: 'no-store' })
      .then(r => (r.ok ? r.json() as Promise<{ added: AddedFund[] }> : { added: [] }))
      .then(d => setAdded(d.added ?? [])).catch(() => undefined)
  }, [auth])
  const saveAdded = (next: AddedFund[]) => fetch('/api/whitelist-added', {
    method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ added: next }),
  }).then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); setAdded(next) })
    .catch(e => setErr(`The added fund was not saved (${e instanceof Error ? e.message : 'error'}).`))
  const addFund = async (slug: string, code: string, name: string) => {
    setAdding(null)
    const note = window.prompt(`Why is the team adding ${name}?\n(This is shown as the reason on the list.)`)
    if (note == null) return
    try {
      const base = slug.split(':')[0]
      const d = await categoryPath(base, 'screener.json').then(p => fetch(`${dataBase()}/${p}`)).then(r => r.json() as Promise<ScreenerData>)
      const fig = addedFigures(slug, code, d)
      await saveAdded([...added, { slug, code, note: note.trim(), added: todayIst(), name: fig?.name ?? name, aum: fig?.aum ?? null, row: fig?.row ?? null }])
    } catch { setErr('The fund could not be added — its data could not be read.') }
  }
  const removeFund = (a: AddedFund) => {
    if (window.confirm(`Remove ${a.name} from the list? It was added by the team on ${fmtDate(a.added)}.`)) saveAdded(added.filter(x => x !== a))
  }

  // A new list: when there is none yet, when the next 15th has come, or on "Refresh now".
  const [building, setBuilding] = useState(false)
  // Refresh now (before the list is due) needs the refresh password; the server checks it.
  const [refreshPw, setRefreshPw] = useState<string | null>(null)
  const due = !!index && (!latest || todayIst() >= nextRefresh(latest.made))
  useEffect(() => { if (due && cats.length) setBuilding(true) }, [due, cats.length])
  const { data: files } = useScreeners(building ? cats.map(c => c.slug) : [])
  useEffect(() => {
    if (!building || !files) return
    if (!files.length) { setErr('The screener data could not be read, so no new list was made.'); setBuilding(false); return }
    const s = buildSaved(files, cats.map(c => c.slug))
    fetch('/api/whitelist-funds', { method: 'PUT', headers: { 'content-type': 'application/json' },
                                    body: JSON.stringify(refreshPw == null ? s : { ...s, refresh_password: refreshPw }) })
      .then(async r => {
        if (r.status === 403) throw new Error('wrong refresh password — the current list is unchanged')
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
      })
      .then(() => loadIndex())
      .then(() => { setSel(s.made); setSaved(s); setErr(null) })
      // Added funds keep their place; their figures are brought up to date with the new list.
      .then(() => added.length ? saveAdded(added.map(a => {
        const d = files.find(x => x.slug === a.slug.split(':')[0])?.d
        const fig = d && addedFigures(a.slug, a.code, d)
        return fig ? { ...a, ...fig } : a
      })) : undefined)
      .catch(e => setErr(`The new list was not saved: ${e instanceof Error ? e.message : 'error'}.`))
      .finally(() => { setBuilding(false); setRefreshPw(null) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [building, files, cats, loadIndex, refreshPw])

  const years = [...new Set((index?.lists ?? []).map(l => l.made.slice(0, 4)))].reverse()
  const selYear = sel?.slice(0, 4) ?? years[0]
  const isLatest = !!sel && sel === latest?.id
  const nextAfter = (made: string) => index?.lists.find(l => l.made > made)?.made

  const bandOf = (a: AddedFund) => (a.aum == null ? null : BANDS.find(b => b.test(a.aum!))?.id ?? null)
  const addedIn = (slug: string) => added.filter(a => a.slug === slug && (bandOf(a) == null || bandOf(a) === band))
  const groups = (saved?.bands[band] ?? []).map(g => ({ ...g, rows: g.sets?.[top] ?? [], extra: addedIn(g.slug) }))
    .filter(g => g.rows.length || g.young?.length || g.extra.length)
  /** The funds of a group the team can add: its category (and sector), not already on the list. */
  const candidates = (slug: string, taken: string[]) => {
    const [base, sector] = slug.split(':')
    return (index0?.funds ?? []).filter(f => f.s === base && (!sector || sectoralGroupOf(f.n) === sector) && !taken.includes(f.c))
  }
  const brok = (code: string) => brokerage?.rates[code]?.rate ?? null

  const buildExport = (): SheetSpec | null => {
    if (!saved) return null
    const desk = currentDesk()
    return {
      sheet: 'Whitelist Funds',
      title: `Whitelist Funds - list of ${fmtDate(saved.made)} - top ${top} per category (${mixText(top)})`,
      meta: [['Desk', desk.name], ['List made', saved.made], ['Data as of close', saved.as_of],
             ['Ranking', "Whitelist Screener score on the screener's default weights; split at AUM ₹10,000 Cr"],
             ['Styles', 'By Risk score within the category: riskiest third Aggressive, middle Steady, safest Defensive. Aggressive picked on Performance (Score 45+), Steady and Defensive on Score']],
      columns: [
        { key: 'band', label: 'AUM list', type: 'text', width: 22 },
        { key: 'cat', label: 'Category', type: 'text', width: 24 },
        { key: 'rank', label: '#', type: 'int', width: 5 },
        { key: 'style', label: 'Style', type: 'text', width: 16 },
        { key: 'fund', label: 'Fund Name', type: 'text', width: 46 },
        { key: 'reason', label: 'Why it is here', type: 'text', width: 70 },
        { key: 'aum', label: 'AUM ₹ Cr (quarterly avg)', type: 'number' },
        { key: 'brokerage', label: 'Brokerage % (trail, a year, today)', type: 'number' },
        { key: 'score', label: 'Score', type: 'number' },
        ...GROUPS.map(g => ({ key: g.id, label: g.label, type: 'number' as const })),
        { key: 'r1', label: '1Y return', type: 'percent' as const },
        { key: 'r3', label: '3Y return (CAGR)', type: 'percent' as const },
        ...PARAMS.map(p => ({ key: `r_${p.key}`, label: p.label, type: 'text' as const, width: 14 })),
      ],
      rows: BANDS.flatMap(b => (saved.bands[b.id] ?? []).flatMap(g => [...(g.sets?.[top] ?? []),
        ...added.filter(a => a.slug === g.slug && a.row && (bandOf(a) == null || bandOf(a) === b.id))
          .map(a => ({ ...a.row!, style: 'Added' as unknown as Style, reason: `Added by the team (${a.added}): ${a.note}` }))].map((r, i) => ({
        band: b.label, cat: g.name, rank: i + 1, style: r.style, fund: r.name, reason: r.reason, aum: r.aum, brokerage: brok(r.code),
        score: r.score, ...Object.fromEntries(GROUPS.map(x => [x.id, r.groups[x.id]])), r1: r.r1, r3: r.r3,
        ...Object.fromEntries(PARAMS.map(p => [`r_${p.key}`, r.raw[p.key] ?? ''])),
      })))),
      fileName: `${desk.code} Whitelist Funds - ${saved.made} - top ${top}`,
    }
  }

  if (auth === 'checking') {
    return <section className="px-4 sm:px-6 py-16 max-w-screen-2xl mx-auto"><div className="skeleton h-40 max-w-sm mx-auto" /></section>
  }
  if (auth === 'out') return <LoginGate title="Whitelist Funds" onSuccess={() => setAuth('in')} />

  const sc = (v: number | null | undefined) => (v == null ? '—' : v.toFixed(1))
  const sticky = (left: number, width: number) => ({ left, width, minWidth: width, maxWidth: width })
  const cols = 7 + PARAMS.length
  return (
    <section id="whitelist-funds" className="px-4 sm:px-6 py-6 max-w-screen-2xl mx-auto">
      <div className="section-header">
        <span>Whitelist Funds</span>
        <span className="ml-auto flex items-center gap-2 text-xs">
          <span style={{ color: 'var(--text-mid)' }}>Top</span>
          <span className="tab-bar">
            {TOPS.map(n => <button key={n} className={`tab-btn${top === n ? ' active accent' : ''}`} title={mixText(n)} onClick={() => setTop(n)}>{n}</button>)}
          </span>
          <span style={{ color: 'var(--text-mid)' }}>per category</span>
          <button className="tab-btn" disabled={building || !cats.length}
                  title="Rank again now on today's data and save a new list dated today (earlier lists stay under their year)"
                  onClick={() => {
                    const pw = window.prompt('Refresh the Whitelist Funds list now, on today’s data?\nThe current list stays saved under its year.\n\nEnter the refresh password:')
                    if (pw) { setErr(null); setRefreshPw(pw); setBuilding(true) }
                  }}>
            {building ? 'Ranking…' : '↻ Refresh now'}
          </button>
          <DownloadButton build={buildExport} disabledHint="No list yet" />
        </span>
      </div>

      {/* ── which list: year, then the lists made that year ── */}
      {years.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap mb-2 text-xs">
          <span className="tab-bar">
            {years.map(y => (
              <button key={y} className={`tab-btn${selYear === y ? ' active' : ''}`}
                      onClick={() => { const l = (index?.lists ?? []).filter(x => x.made.startsWith(y)); setSel(l[l.length - 1]?.id ?? null) }}>{y}</button>
            ))}
          </span>
          <span className="tab-bar">
            {(index?.lists ?? []).filter(l => l.made.startsWith(selYear ?? '')).map(l => (
              <button key={l.id} className={`tab-btn${sel === l.id ? ' active accent' : ''}`} onClick={() => setSel(l.id)}>
                {fmtDate(l.made)}{l.id === latest?.id ? ' · current' : ''}
              </button>
            ))}
          </span>
        </div>
      )}
      {saved && (
        <div className="card px-4 py-2 mb-3 text-xs" style={{ borderColor: isLatest ? 'var(--accent-a)' : '#F59E0B', color: 'var(--text-hi)' }}>
          {isLatest ? (
            <>📌 <b>Current list</b>, made {fmtDate(saved.made)} on data as of close {fmtDate(saved.as_of)}. It stays as it is until the next refresh
              on <b>{fmtDate(nextRefresh(saved.made))}</b> (quarterly, on the 15th of January, April, July and October), or until someone presses Refresh now.</>
          ) : (
            <>🗂 <b>Earlier list</b>, made {fmtDate(saved.made)} on data as of close {fmtDate(saved.as_of)}
              {nextAfter(saved.made) && <>; replaced on {fmtDate(nextAfter(saved.made)!)}</>}. Figures are as they were then (brokerage is today&apos;s rate).</>
          )}
        </div>
      )}
      {err && <div className="text-xs mb-2" style={{ color: '#F87171' }}>{err}</div>}

      <div className="tab-bar mb-3">
        {BANDS.map(b => {
          const n = (saved?.bands[b.id] ?? []).reduce((t, g) => t + (g.sets?.[top]?.length ?? 0), 0)
          return (
            <button key={b.id} className={`tab-btn${band === b.id ? ' active accent' : ''}`} onClick={() => setBand(b.id)}>
              {b.label}{saved ? ` · ${n} funds` : ''}
            </button>
          )
        })}
      </div>
      <p className="text-[11px] mb-3" style={{ color: 'var(--text-low)' }}>
        The top {top} funds of every equity and hybrid category, split by AUM (quarterly average, all plans) at ₹10,000 Cr:
        {' '}<b style={{ color: STYLE_COLOUR.Aggressive }}>{MIXES[top][0][1]} Aggressive</b>, <b style={{ color: STYLE_COLOUR.Steady }}>{MIXES[top][1][1]} Steady</b> and
        {' '}<b style={{ color: STYLE_COLOUR.Defensive }}>{MIXES[top][2][1]} Defensive</b> (Top 3: 1/1/1, Top 5: 2/2/1, Top 10: 4/4/2). The style comes from the fund&apos;s Risk score within its whole
        category (riskiest third Aggressive, middle third Steady, safest third Defensive). Aggressive funds are picked for the best
        Performance score with an overall Score of {AGG_FLOOR}+; Steady and Defensive for the best overall Score (Whitelist Screener,
        default weights). Where a list has too few funds of a style, it simply shows fewer. <b>Why it is here</b> makes the case in plain words: the fund&apos;s role, its place in its
        category on our overall score, where it stands on returns, risk and past market falls, its trade-off and who it suits.
        Returns and every ratio follow in the columns to the right (hover a ratio for 1Y, 3Y and 5Y, or each bear period). Brokerage is the trail rate from the team&apos;s sheet{brokerage ? `, loaded ${fmtDate(brokerage.updated)}` : ''}; it is not part of the score.
      </p>

      <div className="card overflow-hidden mb-4">
        {building && !saved ? (
          <div className="p-6 text-center text-sm" style={{ color: 'var(--text-mid)' }}>Ranking every category and saving the list…</div>
        ) : !saved ? (
          <div className="p-6 space-y-2">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton h-8 w-full" />)}</div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr>
                <th className="sticky-col" style={{ ...sticky(0, RANK_W), textAlign: 'center', boxShadow: 'none' }}>Style</th>
                <th className="sticky-col text-left" style={sticky(RANK_W, FUND_W)}>Fund · why it is here</th>
                <th style={{ textAlign: 'right' }}>AUM ₹ Cr<div style={{ fontWeight: 400, opacity: 0.7, fontSize: 10 }}>qtr avg</div></th>
                <th style={{ textAlign: 'right' }}>Brokerage<div style={{ fontWeight: 400, opacity: 0.7, fontSize: 10 }}>% a year</div></th>
                <th style={{ textAlign: 'right' }}>Score</th>
                <th style={{ textAlign: 'right', borderLeft: '1px solid var(--line)' }}>1Y return</th>
                <th style={{ textAlign: 'right' }}>3Y return</th>
                {PARAMS.map(p => (
                  <th key={p.key} title={p.help}
                      style={{ textAlign: 'right', borderLeft: p.key === 'beta' ? '1px solid var(--line)' : undefined }}>{p.label}</th>
                ))}
              </tr></thead>
              <tbody key={`${sel}-${band}`}>
                {groups.map(g => {
                  const col = categoryColor(g.slug.split(':')[0])
                  return [
                    <tr key={`h-${g.slug}`}>
                      <td className="sticky-col" colSpan={2} style={{ left: 0, background: `color-mix(in srgb, ${col} 9%, var(--bg-card))`, boxShadow: 'none' }}>
                        <span className="text-xs font-semibold" style={{ color: col }}>{g.name}</span>
                        <span className="text-xs" style={{ color: 'var(--text-low)' }}> · {g.rows.length} of {g.ranked} ranked in this AUM list
                          {(() => {
                            const short = MIXES[top].filter(([st, n]) => g.rows.filter(r => r.style === st).length < n).map(([st]) => st)
                            return short.length ? ` (fewer ${short.join(' and ')} funds than ${top} asks for here)` : ''
                          })()}</span>
                        {(g.young?.length ?? 0) > 0 && (
                          <div className="text-[10px] mt-0.5" style={{ color: 'var(--text-low)', whiteSpace: 'normal' }} title={g.young!.join('\n')}>
                            Not considered — less than {saved?.method?.min_history ?? '5Y'} of history ({g.young!.length}):{' '}
                            {g.young!.slice(0, 8).join(', ')}{g.young!.length > 8 ? ` and ${g.young!.length - 8} more (hover for all)` : ''}
                          </div>
                        )}
                        {/* Add a fund of this category by hand, with the team's reason. */}
                        <div className="mt-1 print:hidden" style={{ whiteSpace: 'normal' }}>
                          {adding?.slug === g.slug ? (
                            <div className="flex items-center gap-2">
                              <div style={{ flex: 1 }}>
                                <FundPicker funds={candidates(g.slug, [...g.rows.map(r => r.code), ...g.extra.map(a => a.code)])} value={adding.text} autoFocus
                                            onChange={t => setAdding({ slug: g.slug, text: t })} onPick={f => addFund(g.slug, f.c, f.n)}
                                            placeholder={`Add a ${g.name} fund — type any part of its name…`}
                                            style={{ background: 'var(--bg-raised)', border: '1px solid var(--line)', color: 'var(--text-hi)' }} />
                              </div>
                              <button className="text-[11px]" onClick={() => setAdding(null)}
                                      style={{ background: 'none', border: 'none', color: 'var(--text-low)', cursor: 'pointer' }}>Cancel</button>
                            </div>
                          ) : isLatest && (
                            <button className="text-[11px] font-semibold" onClick={() => setAdding({ slug: g.slug, text: '' })}
                                    style={{ background: 'none', border: 'none', color: 'var(--accent-a)', cursor: 'pointer', padding: 0 }}>
                              + Add fund
                            </button>
                          )}
                        </div>
                      </td>
                      <td colSpan={cols - 2} style={{ background: `color-mix(in srgb, ${col} 9%, var(--bg-card))` }} />
                    </tr>,
                    ...g.rows.map((r, i) => (
                      <tr key={`${g.slug}-${r.code}`}>
                        <td className="sticky-col" style={{ ...sticky(0, RANK_W), textAlign: 'center', boxShadow: 'none' }}
                            title={STYLE_HELP[r.style]}>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded"
                                style={{ color: STYLE_COLOUR[r.style], background: `color-mix(in srgb, ${STYLE_COLOUR[r.style]} 14%, transparent)` }}>
                            {r.style}
                          </span>
                        </td>
                        <td className="sticky-col" style={{ ...sticky(RANK_W, FUND_W), whiteSpace: 'normal' }}>
                          <div className="text-xs font-semibold truncate" title={r.name}><FundLink code={r.code} name={r.name} /></div>
                          <div className="text-[10px] leading-snug mt-0.5" style={{ color: 'var(--text-mid)' }}>{r.reason}</div>
                        </td>
                        <td className="ret-cell" style={{ color: 'var(--text-mid)' }}>{Math.round(r.aum).toLocaleString('en-IN')}</td>
                        <td className="ret-cell font-semibold" title={brokerage?.rates[r.code]?.sheet_name ?? 'Not in the brokerage sheet'}>
                          {brok(r.code) == null ? '—' : `${brok(r.code)!.toFixed(2)}%`}
                        </td>
                        <td className="ret-cell font-semibold" style={{ color: 'var(--accent-a)' }}>{sc(r.score)}</td>
                        <td className="ret-cell" style={{ borderLeft: '1px solid var(--line)' }}>{fmtPct(r.r1)}</td>
                        <td className="ret-cell">{fmtPct(r.r3)}</td>
                        {PARAMS.map(p => (
                          <td key={p.key} className="ret-cell" title={r.detail[p.key] || undefined}
                              style={{ borderLeft: p.key === 'beta' ? '1px solid var(--line)' : undefined }}>
                            {r.raw[p.key] ?? '—'}
                          </td>
                        ))}
                      </tr>
                    )),
                    // Added by the team: after the picks, with the team's reason.
                    ...g.extra.map(a => {
                      const r = a.row
                      return (
                        <tr key={`${g.slug}-added-${a.code}`}>
                          <td className="sticky-col" style={{ ...sticky(0, RANK_W), textAlign: 'center', boxShadow: 'none' }}
                              title="Added to the list by the team">
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded" style={{ color: '#A78BFA', background: 'color-mix(in srgb, #A78BFA 14%, transparent)' }}>
                              Added
                            </span>
                            {r && <div className="text-[9px] mt-0.5" style={{ color: STYLE_COLOUR[r.style] }}>{r.style}</div>}
                          </td>
                          <td className="sticky-col" style={{ ...sticky(RANK_W, FUND_W), whiteSpace: 'normal' }}>
                            <div className="flex items-center gap-2">
                              <div className="text-xs font-semibold truncate" title={a.name}><FundLink code={a.code} name={a.name} /></div>
                              <button className="text-[10px] print:hidden" onClick={() => removeFund(a)} title="Remove from the list"
                                      style={{ background: 'none', border: 'none', color: 'var(--text-low)', cursor: 'pointer' }}>✕</button>
                            </div>
                            <div className="text-[10px] leading-snug mt-0.5" style={{ color: 'var(--text-mid)' }}>
                              <b style={{ color: '#A78BFA' }}>Added by the team on {fmtDate(a.added)}:</b> {a.note || '—'}
                              {r ? <> <span style={{ color: 'var(--text-low)' }}>· {r.reason}</span></> : ' · Too new to be scored (under 5 years of history).'}
                            </div>
                          </td>
                          <td className="ret-cell" style={{ color: 'var(--text-mid)' }}>{a.aum == null ? '—' : Math.round(a.aum).toLocaleString('en-IN')}</td>
                          <td className="ret-cell font-semibold" title={brokerage?.rates[a.code]?.sheet_name ?? 'Not in the brokerage sheet'}>
                            {brok(a.code) == null ? '—' : `${brok(a.code)!.toFixed(2)}%`}
                          </td>
                          <td className="ret-cell font-semibold" style={{ color: 'var(--accent-a)' }}>{sc(r?.score)}</td>
                          <td className="ret-cell" style={{ borderLeft: '1px solid var(--line)' }}>{fmtPct(r?.r1 ?? null)}</td>
                          <td className="ret-cell">{fmtPct(r?.r3 ?? null)}</td>
                          {PARAMS.map(p => (
                            <td key={p.key} className="ret-cell" title={r?.detail[p.key] || undefined}
                                style={{ borderLeft: p.key === 'beta' ? '1px solid var(--line)' : undefined }}>{r?.raw[p.key] ?? '—'}</td>
                          ))}
                        </tr>
                      )
                    }),
                  ]
                })}
              </tbody>
            </table>
            {!groups.length && (
              <div className="p-6 text-center text-sm" style={{ color: 'var(--text-mid)' }}>No ranked funds in this AUM list.</div>
            )}
          </div>
        )}
      </div>
      {saved && <HowShortlisted saved={saved} next={isLatest ? nextRefresh(saved.made) : nextAfter(saved.made) ?? null} current={isLatest} />}
    </section>
  )
}

/** Each measure in plain words, for the note under the table. */
const MEANING: Record<string, string> = {
  beta: 'How much the fund moves when the market moves. Below 1 = moves less than the market. Lower is better.',
  relative_risk: 'How volatile the fund is compared with its benchmark index. Below 1 = calmer than the index. Lower is better.',
  down_capture: 'How much of the market’s fall the fund takes in falling months. 80 = falls 80% as much. Lower is better.',
  std_dev: 'How much the fund’s returns swing up and down. Lower = smoother ride. Lower is better.',
  returns: 'The return the fund has given over each period. Higher is better.',
  relative_return: 'The fund’s return minus its benchmark index’s return. Positive = beat the index. Higher is better.',
  alpha: 'Extra return from the fund manager’s stock picks, beyond what the market explains. Higher is better.',
  up_capture: 'How much of the market’s rise the fund catches in rising months. 110 = rose 10% more. Higher is better.',
  sharpe: 'Return earned for each unit of risk taken. Higher is better.',
  sortino: 'Like Sharpe, but counts only the falls as risk. Higher is better.',
  max_drawdown: 'How much the fund fell during each past market crash. Smaller fall is better.',
  recovery_time: 'How many days the fund took to get back to its pre-crash value. Faster is better.',
  active_share: 'How different the portfolio is from the NIFTY 50 (stocks held outside it). More different is better.',
}

/** The note under the table: exactly how this list was shortlisted, from the settings saved with it. */
function HowShortlisted({ saved, next, current }: { saved: Saved; next: string | null; current: boolean }) {
  const m = saved.method
  const w = m?.weights ?? {}
  const pct = (k: string) => `${w[k] ?? 0}%`
  const total = (g: Group) => PARAMS.filter(p => p.group === g).reduce((t, p) => t + (w[p.key] ?? 0), 0)
  const horizons = m?.horizons.join(', ') ?? '1Y, 3Y, 5Y'
  const H = ({ children }: { children: React.ReactNode }) => <div className="font-semibold mt-3 mb-1" style={{ color: 'var(--text-hi)' }}>{children}</div>
  const period = (key: string) => key === 'returns' ? `${m?.periods.join(', ') ?? '1M–3Y'} trailing returns`
    : key === 'max_drawdown' ? 'the fall in each bear period below'
    : key === 'recovery_time' ? 'days to recover after each bear period'
    : key === 'active_share' ? 'latest month’s holdings: share of stocks outside the NIFTY 50'
    : horizons
  return (
    <div className="card p-4 mb-4 text-xs leading-relaxed" style={{ color: 'var(--text-mid)' }}>
      <div className="font-display font-bold text-sm" style={{ color: 'var(--text-hi)' }}>How these funds are shortlisted</div>
      <p className="mt-1">
        This list was made on <b style={{ color: 'var(--text-hi)' }}>{fmtDate(saved.made)}</b> from data as of close {fmtDate(saved.as_of)}, and is
        {current
          ? <> held as it is until <b style={{ color: 'var(--text-hi)' }}>{next ? fmtDate(next) : 'the next refresh'}</b>.</>
          : <> an earlier list{next ? <>, replaced on {fmtDate(next)}</> : null}.</>}
      </p>

      <H>1 · Which funds are considered</H>
      <ul className="list-disc pl-5 space-y-0.5">
        <li>Every equity and hybrid category on the Whitelist Screener. Each fund is compared only with funds of its own category.</li>
        <li>Only funds with at least <b>{m?.min_history ?? '5Y'}</b> of history are ranked; newer funds are left out.</li>
        <li><b>Sectoral/Thematic</b> is split into <b>IT &amp; Technology</b>, <b>Pharma &amp; Healthcare</b>, <b>Business Cycle</b> and{' '}
          <b>Banking &amp; Financial Services</b> (by fund name); all other themes stay as <b>Sectoral/Thematic — other themes</b>. Each
          group is ranked and picked on its own, so an IT fund is compared with IT funds only.</li>
        <li>Funds are split into two lists by AUM (AMFI quarterly average, all plans): <b>₹10,000 Cr and above</b> and <b>below ₹10,000 Cr</b>.
          Each list is picked on its own, so small funds do not compete with large ones.</li>
      </ul>

      <H>2 · How every fund is scored (0–100 within its category)</H>
      <p>Each measure is scored within the category: the best fund gets 100, the weakest 0, the rest in between (lower is better for risk
        measures, higher for return measures). Where a measure covers several periods, each period is scored and the scores averaged.
        The overall <b>Score</b> is the weighted average:</p>
      <table className="w-full mt-1" style={{ maxWidth: 1200 }}>
        <thead><tr style={{ color: 'var(--text-low)' }}>
          <th className="text-left font-normal py-0.5">Measure</th><th className="text-right font-normal py-0.5 pr-4">Weight</th>
          <th className="text-left font-normal py-0.5 pr-4">Measured over</th>
          <th className="text-left font-normal py-0.5">What it means</th>
        </tr></thead>
        <tbody>
          {GROUPS.map(g => [
            <tr key={g.id}><td colSpan={4} className="pt-1.5 font-semibold" style={{ color: 'var(--text-hi)' }}>{g.label} — {total(g.id)}%</td></tr>,
            ...PARAMS.filter(p => p.group === g.id).map(p => (
              <tr key={p.key} style={{ opacity: (w[p.key] ?? 0) > 0 ? 1 : 0.55 }}>
                <td className="py-0.5 pl-3">{p.label}</td>
                <td className="py-0.5 text-right pr-4">{pct(p.key)}</td>
                <td className="py-0.5 pr-4">{period(p.key)}{(w[p.key] ?? 0) > 0 ? '' : ' (not counted at present)'}</td>
                <td className="py-0.5">{MEANING[p.key] ?? ''}</td>
              </tr>
            )),
          ])}
        </tbody>
      </table>
      <p className="mt-2"><b>Example:</b> if a fund scores Risk 80, Performance 50 and Drawdown 60 (each out of 100), its Score is
        {' '}0.4 × 80 + 0.4 × 50 + 0.2 × 60 = <b>64</b>. A Score of 64 means it does better than most of its category on the blend of all
        measures; 100 would mean best on every one. If a fund has no data for a measure, that measure&apos;s weight is shared among its others.</p>
      {m?.bears && m.bears.length > 0 && (
        <p className="mt-1">Bear periods used: {m.bears.map(b => `${b.label} (${fmtDate(b.start)} – ${fmtDate(b.end)})`).join(' · ')}.</p>
      )}

      <H>3 · Aggressive, Steady or Defensive</H>
      <p>Every ranked fund is labelled by its <b>Risk</b> score within its whole category: the riskiest third is{' '}
        <b style={{ color: STYLE_COLOUR.Aggressive }}>Aggressive</b>, the middle third <b style={{ color: STYLE_COLOUR.Steady }}>Steady</b>,
        the safest third <b style={{ color: STYLE_COLOUR.Defensive }}>Defensive</b>. So in a category of 27 funds, the 9 with the
        highest risk are Aggressive, the next 9 Steady and the 9 with the lowest risk Defensive.</p>
      <ul className="list-disc pl-5 space-y-0.5 mt-1">
        <li><b style={{ color: STYLE_COLOUR.Aggressive }}>Aggressive</b>: swings more than its peers; here for higher growth. Suits long horizons and
          investors who can sit through bigger falls.</li>
        <li><b style={{ color: STYLE_COLOUR.Steady }}>Steady</b>: middle of the road on risk; the core of most portfolios.</li>
        <li><b style={{ color: STYLE_COLOUR.Defensive }}>Defensive</b>: falls least in its category; protects capital. Suits cautious investors or those near their goal.</li>
      </ul>

      <H>4 · Who makes the list</H>
      <ul className="list-disc pl-5 space-y-0.5">
        <li><b>Top 3</b> = 1 Aggressive, 1 Steady, 1 Defensive · <b>Top 5</b> = 2 / 2 / 1 · <b>Top 10</b> = 4 / 4 / 2, in each AUM list.</li>
        <li><b style={{ color: STYLE_COLOUR.Aggressive }}>Aggressive</b> funds: the best <b>Performance</b> score, and an overall Score of at least {AGG_FLOOR}
          so a fund is not picked on returns alone.</li>
        <li><b style={{ color: STYLE_COLOUR.Steady }}>Steady</b> and <b style={{ color: STYLE_COLOUR.Defensive }}>Defensive</b> funds: the best overall Score.</li>
        <li>If a list has too few funds of a style, it shows fewer; no other fund is put in their place.</li>
        <li><b>Brokerage</b> is shown for reference only. It plays no part in the selection.</li>
        <li><b style={{ color: '#A78BFA' }}>Added</b> funds are put on the list by the team with <b>+ Add fund</b>, with the team&apos;s reason. They
          stay on through every refresh until removed, and their figures are brought up to date each time.</li>
      </ul>

      <H>5 · What “Why it is here” says</H>
      <p>Each fund&apos;s note is written from its standing in its own category, in words, without figures: its role (Aggressive,
        Steady or Defensive); its rank on the overall Score (e.g. 2nd of 27); where it is in the top quarter of its category on
        returns, on risk or in past market falls, and which measures put it there; whether its portfolio is distinct from the index;
        its one trade-off, if it is in the bottom quarter on any measure; and who it suits. “Top quarter” means it does better than at
        least three-quarters of its category on that; “among the very best” the top 10%; “bottom quarter” the weakest quarter.</p>

      <H>6 · When the list changes</H>
      <ul className="list-disc pl-5 space-y-0.5">
        <li>The list is fixed when it is made, so everyone sees the same funds and the same reasons.</li>
        <li>It is refreshed every quarter on the <b>15th of January, April, July and October</b> (the first is 15 Apr 2027), or at once
          with <b>Refresh now</b>.</li>
        <li>Every earlier list is kept: open it from the year tabs above the table.</li>
      </ul>
    </div>
  )
}

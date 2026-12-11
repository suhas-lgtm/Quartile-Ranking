// src/hooks/useData.ts — Data fetching hooks for all JSON endpoints

import { useState, useEffect, useMemo } from 'react'
import { MARKET_PULSE_INDICES, LIVE_INDEX_BASE } from '../config/indices'
import type { LiveIndexFile } from '../config/indices'
import { dataBase, MARKET_BASE, categoryPath, navPath } from '../config/dataPaths'

/**
 * Fetch one JSON file from the published data (Neon, via /data/*).
 *
 * `path` is either a bucket-relative path, or a function returning a promise of
 * one. The function form exists because a category-scoped path has to wait for
 * manifest.json before it is even known; keeping that inside this hook means the
 * twenty-odd callers never deal with it.
 *
 * `key` identifies the request for the effect's dependency list, since a
 * function identity changes on every render and cannot be compared.
 */
export function useJson<T>(path: string | (() => Promise<string>), key?: string,
                          base?: string) {
  const [data, setData]   = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const dep = typeof path === 'string' ? path : (key ?? '')

  useEffect(() => {
    if (!dep) return
    let cancelled = false
    setLoading(true)
    setError(null)
    // DROP THE PREVIOUS FILE'S CONTENT. It belongs to the file we just stopped
    // asking for, and every caller renders `loading ? skeleton : data ? table`,
    // so anything left here is shown under the NEW heading.
    //
    // That is how clicking a SIF debt strategy listed another strategy's funds:
    // its category file does not exist, the fetch 400s, `error` is set — and the
    // stale `data` was still truthy, so the table branch won. The reader saw a
    // full table of equity funds titled "Debt Long-Short Fund", and the
    // "Coming Funds" state below it was unreachable.
    //
    // Clearing costs a skeleton flash on every category change, where before the
    // old numbers stayed on screen a moment longer. That trade is not close: one
    // is a redraw, the other is the wrong fund list under the right name.
    setData(null)

    const resolve = typeof path === 'string' ? Promise.resolve(path) : path()
    resolve
      // `base` overrides the desk root for files that are shared between desks.
      // Only the index series needs it; everything else is desk-scoped.
      .then(p => fetch(`${base ?? dataBase()}/${p}`))
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json()
      })
      .then(d => { if (!cancelled) { setData(d); setLoading(false) } })
      .catch(e => { if (!cancelled) { setError(e.message); setLoading(false) } })

    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dep])

  return { data, loading, error }
}

export function useMeta()              { return useJson<import('../types').Meta>('meta.json') }

/**
 * Market Pulse indices — WHICHEVER SOURCE IS FRESHER.
 *
 * Two sources publish the same 8 indices on different schedules:
 *
 *   live      /live/indices/{slug}.json  — served from Neon, refreshed by
 *             update_indices.py in the nightly run. No rebuild needed, and each
 *             file carries its full history so opening the chart costs nothing.
 *   committed data/indices.json          — written by the nightly NAV run and
 *             deployed with the site.
 *
 * BOTH are fetched and the newer `date` wins. An earlier version preferred live
 * unconditionally, which broke exactly as you would expect: the indices job was
 * not running (its Supabase secrets were unset), so Supabase sat at 2026-07-29
 * while the repo had 2026-07-31 — and because the stale fetch still returned
 * 200, nothing fell back. Market Pulse showed two-day-old closes next to
 * fund data from today.
 *
 * Comparing dates makes it self-healing in both directions: if the indices job
 * stops, the nightly build carries the strip; if the nightly build is delayed,
 * the live files carry it. The extra request is ~7 KB gzipped.
 */
export function useIndices() {
  type IndicesData = import('../types').IndicesData
  const [data, setData] = useState<IndicesData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)

    const live = async (): Promise<IndicesData> => {
      // Settled per file: one sector file missing or failing must not take the
      // whole strip down with it.
      const settled = await Promise.allSettled(
        MARKET_PULSE_INDICES.map(async ({ slug }) => {
          const r = await fetch(`${LIVE_INDEX_BASE}/${slug}.json`)
          if (!r.ok) throw new Error(`HTTP ${r.status} for ${slug}`)
          return (await r.json()) as LiveIndexFile
        }),
      )
      const files = settled
        .filter((s): s is PromiseFulfilledResult<LiveIndexFile> => s.status === 'fulfilled')
        .map(s => s.value)
      if (!files.length) throw new Error('no live index files')
      return {
        // The strip labels itself with the freshest close it holds.
        as_of: files.reduce((a, f) => (f.date > a ? f.date : a), files[0].date),
        generated: files.reduce((a, f) => (f.generated && f.generated > a ? f.generated : a), ''),
        indices: files.map(f => ({
          index_id: f.index_id,
          index_name: f.index_name,
          latest_close: f.latest_close,
          date: f.date,
          change_1d: f.change_1d,
          change_1d_abs: f.change_1d_abs,
          sparkline: f.sparkline,
          history: f.history,
        })),
      }
    }

    const committed = async (): Promise<IndicesData> => {
      const r = await fetch(`${MARKET_BASE}/indices.json`)
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      return (await r.json()) as IndicesData
    }

    // Settled, not all: one source failing must not sink the other. Local
    // `npm run dev` has no Netlify proxy, so `live` always rejects there.
    Promise.allSettled([live(), committed()])
      .then(([liveRes, commRes]) => {
        if (cancelled) return
        const ok = [liveRes, commRes]
          .filter((r): r is PromiseFulfilledResult<IndicesData> => r.status === 'fulfilled')
          .map(r => r.value)
          .filter(d => d?.indices?.length)

        if (!ok.length) {
          const why = [liveRes, commRes]
            .map(r => (r.status === 'rejected' ? String(r.reason?.message ?? r.reason) : ''))
            .filter(Boolean)
            .join('; ')
          setError(why || 'no index data available')
          setLoading(false)
          return
        }

        // Freshest wins. Compare the newest close each source actually holds
        // rather than its as_of label, which the committed file stamps with the
        // build date and would therefore always look newer.
        const newest = (d: IndicesData) =>
          d.indices.reduce((a, i) => (i.date > a ? i.date : a), '')
        ok.sort((a, b) => (newest(b) < newest(a) ? -1 : 1))
        setData(ok[0])
        setLoading(false)
      })

    return () => { cancelled = true }
  }, [])

  return { data, loading, error }
}

export function useQuartiles(slug: string, mode: 'monthly' | 'quarterly' | 'annual') {
  return useJson<import('../types').QuartilesData>(
    () => categoryPath(slug, `quartiles_${mode}.json`), `q:${slug}:${mode}`)
}

/** Trailing returns and risk ratios for one category (Risk & Returns tab). */
export function useRisk(slug: string) {
  return useJson<import('../types').RiskData>(
    () => categoryPath(slug, 'risk.json'), slug ? `risk:${slug}` : '')
}

/**
 * Every category's risk file at once, for Risk & Returns' "All Categories".
 * Funds are tagged with their category; a category whose file fails is skipped
 * rather than failing the whole view. Pass no slugs to fetch nothing.
 */
export function useRiskAll(slugs: string[]) {
  type Row = import('../types').RiskFundRow
  const [data, setData] = useState<{ as_of: string; funds: Row[]; facts: import('../types').RiskData['facts'];
                                     risk_free_rate: number; window: string } | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const key = slugs.join(',')

  useEffect(() => {
    if (!key) { setData(null); return }
    let cancelled = false
    setLoading(true)
    setError(null)
    Promise.all(slugs.map(slug => categoryPath(slug, 'risk.json')
      .then(p => fetch(`${dataBase()}/${p}`))
      .then(r => (r.ok ? r.json() as Promise<import('../types').RiskData> : null))
      .then(d => (d ? { slug, d } : null))
      .catch(() => null)))
      .then(files => {
        if (cancelled) return
        const got = files.filter((x): x is { slug: string; d: import('../types').RiskData } => !!x)
        if (!got.length) { setError('No category data'); setLoading(false); return }
        setData({
          as_of: got.map(x => x.d.as_of).sort().reverse()[0],
          risk_free_rate: got[0].d.risk_free_rate,
          window: got[0].d.window,
          facts: got.find(x => x.d.facts)?.d.facts ?? null,
          funds: got.flatMap(({ slug, d }) =>
            d.funds.map(f => ({ ...f, category_slug: slug, category_name: d.category_name }))),
        })
        setLoading(false)
      })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return { data, loading, error }
}

/** Whitelist Screener parameters and scores for one category. */
export function useScreener(slug: string) {
  return useJson<import('../types').ScreenerData>(
    () => categoryPath(slug, 'screener.json'), slug ? `screener:${slug}` : '')
}

/** Whitelist Screener files for several categories at once (Whitelist Funds tab). Nothing is
 *  fetched while `slugs` is empty, so the caller can wait for the login. */
export function useScreeners(slugs: string[]) {
  type D = import('../types').ScreenerData
  const [data, setData] = useState<{ slug: string; d: D }[] | null>(null)
  const [loading, setLoading] = useState(false)
  const key = slugs.join(',')
  useEffect(() => {
    if (!key) { setData(null); return }
    let cancelled = false
    setLoading(true)
    Promise.all(slugs.map(slug => categoryPath(slug, 'screener.json')
      .then(p => fetch(`${dataBase()}/${p}`))
      .then(r => (r.ok ? r.json() as Promise<D> : null))
      .then(d => (d ? { slug, d } : null))
      .catch(() => null)))
      .then(files => {
        if (cancelled) return
        setData(files.filter((x): x is { slug: string; d: D } => !!x))
        setLoading(false)
      })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return { data, loading }
}

/** The team's trail brokerage rate (% a year) per fund code, from the Team Data bucket
 *  (scripts/brokerage.py). Served only after the Whitelist login; null until then. */
export interface Brokerage { updated: string; rates: Record<string, { rate: number; sheet_name: string }> }
export function useBrokerage(enabled: boolean) {
  const [data, setData] = useState<Brokerage | null>(null)
  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    fetch('/team/brokerage.json', { cache: 'no-store' })
      .then(r => (r.ok ? r.json() as Promise<Brokerage> : null))
      .then(d => { if (!cancelled) setData(d) })
      .catch(() => undefined)
    return () => { cancelled = true }
  }, [enabled])
  return data
}

/** Risk & Returns files for several categories, each kept with its own benchmark and average
 *  (Marketing Materials). Nothing is fetched while `slugs` is empty. */
export function useRiskFiles(slugs: string[]) {
  type D = import('../types').RiskData
  const [data, setData] = useState<{ slug: string; d: D }[] | null>(null)
  const key = slugs.join(',')
  useEffect(() => {
    if (!key) { setData(null); return }
    let cancelled = false
    Promise.all(slugs.map(slug => categoryPath(slug, 'risk.json')
      .then(p => fetch(`${dataBase()}/${p}`))
      .then(r => (r.ok ? r.json() as Promise<D> : null))
      .then(d => (d ? { slug, d } : null))
      .catch(() => null)))
      .then(files => { if (!cancelled) setData(files.filter((x): x is { slug: string; d: D } => !!x)) })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return data
}

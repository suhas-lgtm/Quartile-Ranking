// src/sections/rahul/Reallocation.tsx — a client's existing mutual funds
// (uploaded from an MFBOX export) against the suggested portfolio after
// reallocation, mutual funds and SIFs.
//
// Upload → each line is matched to our fund list (weak matches flagged, every
// match can be changed) → the suggestion starts as a copy of the existing funds
// and is edited → the page lists the switches to make (exit / reduce / add /
// new), the gain being realised on what is sold, and the full analysis of
// existing vs suggested: allocation, holdings, returns, SIP returns and ratios,
// then the SIF part. Kept in this browser, one per client.
//
// Right under the suggested portfolio come the Switches and STPs. Everything
// after them uses the portfolio once those are done (ActionPlan.applyMoves):
// ₹10 L put in a debt fund and moved by STP into a large cap is ₹10 L of large
// cap in the analysis, listed with where it came from.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSavedClients } from '../../utils/savedClients'
import { nextMilestone } from '../../components/Milestone'
import { PdfButton, PdfProvider, PdfSection } from '../../components/PdfSections'
import { useJson } from '../../hooks/useData'
import FundPicker from '../../components/FundPicker'
import FundLink from '../../components/FundLink'
import PortfolioReview, { inr, inrShort, pct1 } from '../../components/PortfolioReview'
import { SifAnalysis, SifEditor, useSifPlans, type SifLine } from '../../components/SifPlan'
import PortfolioOrbit, { type OrbitItem } from '../../components/PortfolioOrbit'
import SipPulse from '../../components/SipPulse'
import { readHoldingsFiles, type UploadInfo, type UploadedRow } from '../../utils/holdingsUpload'
import { matchSif } from '../../utils/sifMatch'
import { fmtPct, retColor } from '../../utils/format'
import { ADVISOR, inputStyle, type MfLine } from './ClientPlan'
import SuggestedEditor from '../../components/SuggestedEditor'
import { SipChanges, SwitchPlan, applyMoves, type SwitchRow } from '../../components/ActionPlan'
import type { FundsIndex } from '../../types'

interface Realloc {
  client: string
  /** The advisor on the report's cover and footer (default Rahul). */
  advisorName?: string
  advisorPhone?: string
  file: string | null
  /** Which columns of the file the values came from. */
  info?: UploadInfo | null
  rows: UploadedRow[]
  proposed: MfLine[]
  sif: SifLine[]
  /** Suggested SIP per fund (only funds whose SIP was changed or started). */
  sipPlan?: Record<string, number | null>
  /** Switches and STPs that carry out the reallocation. */
  moves?: SwitchRow[]
  /** SIFs the client holds today (value in `lump`), from the upload or typed in. */
  sifExisting?: SifLine[]
  /** How many statement rows were recognised as SIFs. */
  sifFound?: number
}
const STORE = 'rahul_realloc_v1'
const EMPTY: Realloc = { client: '', file: null, rows: [], proposed: [], sif: [] }
const EX_COLOUR = '#94A3B8', PR_COLOUR = '#22D3EE', SIF_COLOUR = '#A78BFA'

function loadAll(): { current: string; items: Record<string, Realloc> } {
  try {
    const r = JSON.parse(localStorage.getItem(STORE) ?? 'null')
    if (r?.items) return r
  } catch { /* none saved */ }
  return { current: '', items: { '': EMPTY } }
}

export default function Reallocation() {
  const { data: index } = useJson<FundsIndex>('funds_index.json')
  const funds = index?.funds ?? []
  const fundByCode = useMemo(() => new Map(funds.map(f => [f.c, f])), [funds])
  const [store, setStore] = useState(loadAll)
  const cur = store.items[store.current] ?? EMPTY
  useEffect(() => { try { localStorage.setItem(STORE, JSON.stringify(store)) } catch { /* optional */ } }, [store])
  const update = (patch: Partial<Realloc>) => setStore(s => ({ ...s, items: { ...s.items, [s.current]: { ...cur, ...patch } } }))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [fix, setFix] = useState<Record<number, string>>({})
  /** The "add a fund by hand" search box. */
  const [addPick, setAddPick] = useState('')

  // The files of the last upload, kept for this visit so a picked SIP column can re-read them.
  const lastFiles = useRef<File[]>([])
  const onFiles = async (list: FileList | File[] | null | undefined, sipColumn?: string | null) => {
    const files = [...(list ?? [])]
    if (!files.length) return
    if (!funds.length) { setErr('Fund list still loading — try again in a moment.'); return }
    setBusy(true); setErr(null)
    try {
      const { rows, info } = await readHoldingsFiles(files, funds, sipColumn)
      lastFiles.current = files
      const name = files.length === 1 ? files[0].name : `${files.length} files`
      // SIF holdings in the statement are not mutual funds: they go to Existing SIF, value and SIP added up per strategy.
      const sifBy = new Map<string, SifLine>()
      const mfRows = rows.filter(r => {
        const p = matchSif(r.raw, sifPlans)
        if (!p) return true
        const x = sifBy.get(p.id) ?? { id: p.id, lump: 0, sip: null }
        x.lump = (x.lump ?? 0) + r.value
        if (r.sip) x.sip = (x.sip ?? 0) + r.sip
        sifBy.set(p.id, x)
        return false
      })
      const found = rows.length - mfRows.length
      // Funds added by hand stay when a file is uploaded.
      update({ file: name, rows: [...mfRows, ...cur.rows.filter(r => r.manual)], info, ...(found ? { sifExisting: [...sifBy.values()], sifFound: found } : { sifFound: 0 }) })
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    } finally { setBusy(false) }
  }

  // Existing portfolio: matched, kept lines added up by fund.
  const existing = useMemo(() => {
    const m = new Map<string, { value: number; invested: number | null }>()
    for (const r of cur.rows) {
      if (r.skip || !r.code) continue
      const x = m.get(r.code) ?? { value: 0, invested: 0 }
      x.value += r.value
      x.invested = x.invested == null || r.invested == null ? null : x.invested + r.invested
      m.set(r.code, x)
    }
    return m
  }, [cur.rows])
  const exTotal = [...existing.values()].reduce((s, x) => s + x.value, 0)
  const { byId: sifById, plans: sifPlans } = useSifPlans()
  // SIFs held today: their value counts in the existing portfolio.
  const sifEx = cur.sifExisting ?? []
  const exSif = sifEx.reduce((t, l) => t + (l.lump ?? 0), 0)
  const exAll = exTotal + exSif
  // What changes in SIF: bought where the suggestion is above today's, sold where below.
  const sifIds = [...new Set([...sifEx, ...cur.sif].map(l => l.id))]
  const sifAmt = (ls: SifLine[], id: string) => ls.filter(l => l.id === id).reduce((t, l) => t + (l.lump ?? 0), 0)
  const sifBought = sifIds.reduce((t, id) => t + Math.max(0, sifAmt(cur.sif, id) - sifAmt(sifEx, id)), 0)
  const sifSold = sifIds.reduce((t, id) => t + Math.max(0, sifAmt(sifEx, id) - sifAmt(cur.sif, id)), 0)
  const sifName = (id: string) => sifById.get(id)?.name.replace(/\s*-\s*Regular.*$/i, '') ?? id
  const exInvested = [...existing.values()].every(x => x.invested != null) ? [...existing.values()].reduce((s, x) => s + (x.invested ?? 0), 0) : null
  // The suggested portfolio as typed, then on day one (with switches) and once the STPs are done.
  const exValue = useMemo(() => new Map([...existing].map(([c, x]) => [c, x.value])), [existing])
  const prValue = useMemo(() => {
    const m = new Map<string, number>()
    for (const l of cur.proposed) m.set(l.code, (m.get(l.code) ?? 0) + (l.lump ?? 0))
    return m
  }, [cur.proposed])
  const moved = useMemo(() => applyMoves(exValue, prValue, cur.moves ?? []), [exValue, prValue, cur.moves])
  const finalLines = [...moved.final].filter(([, v]) => v > 0.5)
  const prMf = finalLines.reduce((s, [, v]) => s + v, 0)
  const prSif = cur.sif.reduce((s, l) => s + (l.lump ?? 0), 0)
  const unmatched = cur.rows.filter(r => !r.skip && !r.code).length
  const unsure = cur.rows.filter(r => !r.skip && r.code && !r.sure).length

  // Switches: every fund on either side, with what changes.
  const switches = useMemo(() => {
    const codes = [...new Set([...existing.keys(), ...finalLines.map(([c]) => c)])]
    return codes.map(code => {
      const ex = existing.get(code)?.value ?? 0
      const pr = moved.final.get(code) ?? 0
      const inv = existing.get(code)?.invested ?? null
      const action = ex === 0 ? 'New' : pr === 0 ? 'Exit' : pr < ex - 1 ? 'Reduce' : pr > ex + 1 ? 'Add' : 'Keep'
      // Selling part of a fund books profit in proportion to that fund's overall gain:
      // sell ₹4 L of a fund worth ₹10 L that cost ₹6 L → ₹2.4 L is cost coming back, ₹1.6 L is profit.
      const sold = Math.max(0, ex - pr)
      const bought = Math.max(0, pr - ex)
      const gain = inv != null && ex > 0 ? sold * (1 - inv / ex) : null
      const cost = gain != null ? sold - gain : null
      return { code, ex, pr, action, sold, bought, gain, cost, inv }
    }).sort((a, b) => ['Exit', 'Reduce', 'Keep', 'Add', 'New'].indexOf(a.action) - ['Exit', 'Reduce', 'Keep', 'Add', 'New'].indexOf(b.action) || b.ex - a.ex)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existing, moved])
  const soldTotal = switches.reduce((s, x) => s + x.sold, 0)
  // Existing SIPs by fund (from the upload, or typed in), and how much each fund moves in the suggestion.
  const existingSip = useMemo(() => {
    const m = new Map<string, number>()
    for (const r of cur.rows) if (!r.skip && r.code && r.sip) m.set(r.code, (m.get(r.code) ?? 0) + r.sip)
    // SIPs running in funds the client holds nothing of yet (from the SIP Summary).
    for (const x of cur.info?.extraSips ?? []) if (x.code) m.set(x.code, (m.get(x.code) ?? 0) + x.amount)
    return m
  }, [cur.rows, cur.info])
  // The SIPs for the heartbeat: after the SIP changes, or today's while nothing changes.
  const sipKeys = [...new Set([...existingSip.keys(), ...Object.keys(cur.sipPlan ?? {})])]
  const sipAfterOf = (c: string) => (cur.sipPlan && c in cur.sipPlan ? cur.sipPlan[c] ?? 0 : existingSip.get(c) ?? 0)
  const sipChanged = sipKeys.some(c => Math.round(sipAfterOf(c)) !== Math.round(existingSip.get(c) ?? 0))
  const sifSips = [...new Set([...(cur.sifExisting ?? []), ...cur.sif].map(l => l.id))].map(id => ({
    id,
    was: (cur.sifExisting ?? []).filter(l => l.id === id).reduce((t, l) => t + (l.sip ?? 0), 0),
    now: (cur.sif.length ? cur.sif : cur.sifExisting ?? []).filter(l => l.id === id).reduce((t, l) => t + (l.sip ?? 0), 0),
  })).filter(x => x.was || x.now)
  const sipItems = [
    ...sipKeys.map(c => {
      const was = existingSip.get(c) ?? 0, now = sipAfterOf(c)
      return { code: c, amount: now, was, status: !sipChanged || now === was ? undefined : !was ? 'new' as const : now > was ? 'up' as const : 'down' as const }
    }),
    // SIF SIPs: today's (existing SIF) against the suggested ones.
    ...sifSips.map(x => ({ name: sifName(x.id), amount: x.now, was: x.was,
                           status: x.now === x.was ? undefined : !x.was ? 'new' as const : x.now > x.was ? 'up' as const : 'down' as const })),
  ]
  // The portfolio the pictures show: the suggested one, or today's while nothing is suggested.
  const view: { label: string; colour: string; items: OrbitItem[]; note?: string; current: boolean } = (() => {
    const prBy = new Map(finalLines)
    if (!prBy.size && !cur.sif.some(l => (l.lump ?? 0) > 0)) {
      return { label: 'Current portfolio', colour: EX_COLOUR, current: true, items: [
        ...[...existing.entries()].map(([code, x]) => ({ code, amount: x.value })),
        ...(cur.sifExisting ?? []).filter(l => (l.lump ?? 0) > 0).map(l => ({ name: sifName(l.id), amount: l.lump ?? 0, sif: true })),
      ] }
    }
    const sold = [...existing.keys()].filter(c => !prBy.has(c)).length
    return {
      label: 'Suggested portfolio', colour: PR_COLOUR, current: false,
      note: sold ? `${sold} fund${sold === 1 ? '' : 's'} sold in full ${sold === 1 ? 'is' : 'are'} not shown.` : undefined,
      items: [
        ...[...prBy.entries()].map(([code, v]) => {
          const ex = existing.get(code)?.value ?? 0
          return { code, amount: v, was: ex || undefined,
                   status: !ex ? 'new' as const : v > ex * 1.01 ? 'up' as const : v < ex * 0.99 ? 'down' as const : undefined }
        }),
        ...cur.sif.filter(l => (l.lump ?? 0) > 0).map(l => {
          const was = (cur.sifExisting ?? []).filter(x => x.id === l.id).reduce((t, x) => t + (x.lump ?? 0), 0), v = l.lump ?? 0
          return { name: sifName(l.id), amount: v, sif: true, was: was || undefined,
                   status: !was ? 'new' as const : v > was * 1.01 ? 'up' as const : v < was * 0.99 ? 'down' as const : undefined }
        }),
      ],
    }
  })()
  // What the suggested portfolio (as typed) changes in each fund: what Auto-fill builds switches from.
  const fundChanges = useMemo(() => new Map([...new Set([...exValue.keys(), ...prValue.keys()])]
    .map(c => [c, (prValue.get(c) ?? 0) - (exValue.get(c) ?? 0)])), [exValue, prValue])
  // SIPs a month: running now, and after the SIP changes (a fund not changed keeps its SIP).
  const sipNow = [...existingSip.values()].reduce((t, v) => t + v, 0) + (cur.sifExisting ?? []).reduce((t, l) => t + (l.sip ?? 0), 0)
  const sipAfter = [...new Set([...existingSip.keys(), ...Object.keys(cur.sipPlan ?? {})])]
    .reduce((t, c) => t + (cur.sipPlan && c in cur.sipPlan ? cur.sipPlan[c] ?? 0 : existingSip.get(c) ?? 0), 0)
    + cur.sif.reduce((t, l) => t + (l.sip ?? 0), 0)
  const gainTotal = switches.every(x => x.gain != null || x.sold === 0) ? switches.reduce((s, x) => s + (x.gain ?? 0), 0) : null
  const boughtTotal = switches.reduce((s, x) => s + x.bought, 0)
  const sellCount = switches.filter(x => x.sold > 0).length
  const buyCount = switches.filter(x => x.bought > 0).length

  // Saved clients live on the server too, so they open on any computer (utils/savedClients).
  const putLocal = useCallback((name: string, data: typeof cur) =>
    setStore(s => ({ current: name, items: { ...s.items, [name]: data } })), [])
  const dropLocal = useCallback((name: string) => setStore(s => {
    const items = { ...s.items }; delete items[name]
    return { current: s.current === name ? '' : s.current, items: { '': EMPTY, ...items } }
  }), [])
  const cloud = useSavedClients({ kind: 'rahul-realloc', current: store.current, local: store.items, putLocal, dropLocal })
  const saved = cloud.names
  const saveAs = () => {
    const nm = cur.client.trim()
    if (!nm) { window.alert('Enter the client name first.'); return }
    setStore(s => {
      const items = { ...s.items, [nm]: { ...cur, client: nm } }
      if (s.current === '') items[''] = EMPTY
      return { current: nm, items }
    })
    cloud.save(nm, { ...cur, client: nm })
  }
  const setRow = (i: number, patch: Partial<UploadedRow>) => update({ rows: cur.rows.map((r, j) => (j === i ? { ...r, ...patch } : r)) })

  return (
    <PdfProvider pageKey="rahul-realloc" resetAfterDownload doc={{
      kicker: 'Portfolio review', title: 'Portfolio Reallocation Proposal', client: cur.client || undefined,
      advisor: { name: cur.advisorName?.trim() || ADVISOR.name, mobile: cur.advisorPhone?.trim() || ADVISOR.mobile },
      stats: [
        { label: 'Existing portfolio', value: inrShort(exAll) },
        { label: 'Suggested portfolio', value: inrShort(prMf + prSif) },
        { label: 'Funds', value: `${existing.size} → ${finalLines.length + cur.sif.filter(l => (l.lump ?? 0) > 0).length}` },
        prMf + prSif - exAll >= 0
          ? { label: 'Fresh money', value: inrShort(prMf + prSif - exAll) }
          : { label: 'Money left over', value: inrShort(exAll - prMf - prSif) },
      ],
    }}>
    <section id="reallocation" className="px-4 sm:px-6 py-6 max-w-screen-2xl mx-auto">
      <div className="section-header">
        <span>Portfolio Reallocation</span>
        <span className="ml-auto flex items-center gap-2 text-xs print:hidden">
          <select value={store.current} onChange={e => { const v = e.target.value; setStore(s => ({ ...s, current: v })); cloud.open(v) }}
                  className="px-2 py-1 rounded text-xs" style={inputStyle}>
            <option value="">New client</option>
            {saved.map(k => <option key={k} value={k}>{k}</option>)}
          </select>
          <button className="tab-btn" onClick={saveAs}>Save for this client</button>
          {store.current ? (
            <button className="tab-btn" onClick={() => {
              if (!window.confirm(`Delete ${store.current}? It is removed for the whole team.`)) return
              cloud.remove(store.current)
            }}>Delete</button>
          ) : (
            // A new client not saved yet: start again from a blank page.
            <button className="tab-btn" title="Clear this unsaved page and start again" onClick={() => {
              if (!window.confirm('Clear this unsaved page and start again? Everything entered here is removed.')) return
              setStore(s => ({ ...s, items: { ...s.items, '': EMPTY } }))
            }}>Clear</button>
          )}
          <PdfButton title={cur.client || 'Portfolio Reallocation'} />
        </span>
      </div>
      <div className="text-[11px] -mt-2 mb-3 print:hidden" style={{ color: cloud.status === 'offline' ? '#F59E0B' : 'var(--text-low)' }}>
        {cloud.status === 'offline'
          ? 'Saved clients server not reachable — saving in this browser only for now.'
          : cloud.note ?? `Saved clients are shared by the team and open on any computer${saved.length ? ` · ${saved.length} saved` : ''}.`}
        {store.current && cloud.status === 'online' && ' · changes save automatically'}
      </div>

      {/* ── upload ── */}
      <div className="card p-4 mb-4 print:hidden">
        <div className="flex flex-wrap items-end gap-4">
          <label className="text-xs" style={{ color: 'var(--text-mid)' }}>Client
            <input value={cur.client} onChange={e => update({ client: e.target.value })} placeholder="Client name"
                   className="block mt-1 px-2 py-1.5 rounded text-sm" style={{ ...inputStyle, width: 220 }} />
          </label>
          <label className="text-xs" style={{ color: 'var(--text-mid)' }} title="Printed on the PDF and the web link">Advisor
            <input value={cur.advisorName ?? ''} onChange={e => update({ advisorName: e.target.value })} placeholder={ADVISOR.name}
                   className="block mt-1 px-2 py-1.5 rounded text-sm" style={{ ...inputStyle, width: 150 }} />
          </label>
          <label className="text-xs" style={{ color: 'var(--text-mid)' }} title="Printed on the PDF and the web link">Advisor phone
            <input value={cur.advisorPhone ?? ''} onChange={e => update({ advisorPhone: e.target.value })} placeholder={ADVISOR.mobile}
                   className="block mt-1 px-2 py-1.5 rounded text-sm" style={{ ...inputStyle, width: 160 }} />
          </label>
          <label className="tab-btn active cursor-pointer text-xs" style={{ padding: '8px 14px' }} title="One statement, or several files at once (e.g. holdings and SIPs)">
            {busy ? 'Reading…' : '⬆ Upload files (MFBOX Excel / CSV)'}
            <input type="file" accept=".xlsx,.xls,.xlsm,.csv" multiple className="hidden" onChange={e => { onFiles(e.target.files); e.target.value = '' }} />
          </label>
          <label className="tab-btn cursor-pointer text-xs" style={{ padding: '8px 14px' }} title="Every Excel / CSV file in a folder">
            📁 Upload folder
            <input type="file" className="hidden" onChange={e => { onFiles(e.target.files); e.target.value = '' }}
                   {...({ webkitdirectory: '', directory: '' } as Record<string, string>)} />
          </label>
          {cur.file && <span className="text-xs pb-2" style={{ color: 'var(--text-mid)' }}>{cur.file} · {cur.rows.length} lines</span>}
        </div>
        {err && <div className="text-xs mt-2" style={{ color: '#F87171' }}>{err}</div>}
        {cur.info && (
          <div className="text-[11px] mt-2 flex flex-wrap gap-x-4 gap-y-1" style={{ color: 'var(--text-mid)' }}>
            <span>Read from sheet <b>{cur.info.sheet}</b>:</span>
            {([['Fund', cur.info.columns.name], ['Current value', cur.info.columns.value], ['Invested', cur.info.columns.invested],
               ['Units', cur.info.columns.units], ['Folio', cur.info.columns.folio], ['SIP', cur.info.columns.sip]] as const).map(([k, v]) => (
              <span key={k}>{k} ← {v ? <b>&ldquo;{v}&rdquo;</b> : <b style={{ color: '#F59E0B' }}>not in the file</b>}</span>
            ))}
            {!cur.info.columns.sip && (
              <span style={{ color: '#F59E0B' }}>
                No SIP column found automatically.
              </span>
            )}
            {cur.info.headers?.length > 0 && (
              <span className="flex items-center gap-1.5">
                SIP column:
                <select value={cur.info.columns.sip && cur.info.headers.includes(cur.info.columns.sip) ? cur.info.columns.sip : ''}
                        onChange={e => {
                          if (!lastFiles.current.length) { setErr('Upload the file(s) again to change the SIP column.'); return }
                          onFiles(lastFiles.current, e.target.value || null)
                        }}
                        className="px-2 py-0.5 rounded text-[11px]" style={inputStyle}>
                  <option value="">{cur.info.columns.sip ? '— as found —' : '— pick the column with the SIP amount —'}</option>
                  {cur.info.headers.map(h => <option key={h} value={h}>{h}</option>)}
                </select>
              </span>
            )}
          </div>
        )}
        <p className="text-[10px] mt-2" style={{ color: 'var(--text-low)' }}>
          The file is read in this browser only, nothing is uploaded to a server. It needs a header row with the scheme name and
          the current / market value; invested amount, units and folio are used when present. Direct and IDCW plans are matched to
          the same fund&apos;s regular growth plan (the one the dashboard tracks).
        </p>
      </div>

      {/* Existing holdings: from the upload, and/or added by hand (no file needed). */}
      {(
        <PdfSection id="existing" page label="Existing holdings" kicker="Where you stand today" title="Existing Holdings" empty={!cur.rows.length}>
        <div className="card overflow-hidden mb-4">
          <div className="px-4 pt-3 flex items-center gap-3">
            <span className="font-display font-bold text-sm" style={{ color: EX_COLOUR }}>Existing holdings</span>
            <span className="text-[11px]" style={{ color: 'var(--text-mid)' }}>
              {inrShort(exTotal)} in {existing.size} funds
              {exInvested != null && exInvested > 0 && <> · invested {inrShort(exInvested)} · gain <b className={retColor(exTotal - exInvested)}>{inrShort(exTotal - exInvested)} ({fmtPct(exTotal / exInvested - 1)})</b></>}
            </span>
            {(unmatched > 0 || unsure > 0) && (
              <span className="text-[11px] print:hidden" style={{ color: '#F59E0B' }}>
                {unmatched > 0 && `${unmatched} not matched`}{unmatched > 0 && unsure > 0 && ' · '}{unsure > 0 && `${unsure} to check`} — fix in the Matched fund column
              </span>
            )}
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr>
                {/* Screen: the full working table. Print: Fund, Folio, Units, Invested, Current, Abs return, SIP. */}
                <th className="text-left print:hidden">In the file</th>
                <th className="text-left"><span className="print:hidden">Matched fund</span><span className="hidden print:inline">Fund</span></th>
                <th className="text-left">Folio</th>
                <th style={{ textAlign: 'right' }}>Units</th><th style={{ textAlign: 'right' }}>Invested</th>
                <th style={{ textAlign: 'right' }}>Current value</th>
                <th style={{ textAlign: 'right' }}><span className="print:hidden">Gain</span><span className="hidden print:inline">Abs return</span></th>
                <th style={{ textAlign: 'right' }}>SIP ₹ / month</th>
                <th className="print:hidden" style={{ textAlign: 'right' }}>Weight</th><th className="print:hidden">Use</th>
              </tr></thead>
              <tbody>
                {cur.rows.map((r, i) => {
                  const f = r.code ? fundByCode.get(r.code) : null
                  return (
                    <tr key={i} className={r.skip ? 'print:hidden' : undefined} style={{ opacity: r.skip ? 0.45 : 1 }}>
                      <td className="text-[11px] print:hidden" style={{ maxWidth: 260, color: 'var(--text-mid)' }} title={r.raw}>
                        <div className="truncate">{r.manual ? <i>Added by hand</i> : r.raw}</div>
                      </td>
                      <td style={{ minWidth: 260 }}>
                        {f && fix[i] == null ? (
                          <div className="flex items-center gap-1.5">
                            {!r.sure && <span className="print:hidden" title="Check this match" style={{ color: '#F59E0B' }}>⚠</span>}
                            <span className="text-xs truncate" style={{ maxWidth: 300 }}><FundLink code={f.c} name={f.n} /></span>
                            <button className="text-[10px]" onClick={() => setFix(x => ({ ...x, [i]: '' }))}
                                    style={{ background: 'none', border: 'none', color: 'var(--accent-a)', cursor: 'pointer' }}>change</button>
                          </div>
                        ) : (
                          <>
                            <span className="hidden print:inline text-xs">{r.raw}</span>
                            <div className="print:hidden">
                              <FundPicker funds={funds} value={fix[i] ?? ''} onChange={v => setFix(x => ({ ...x, [i]: v }))} autoFocus={fix[i] != null}
                                          onPick={p => { setRow(i, { code: p.c, sure: true }); setFix(x => { const y = { ...x }; delete y[i]; return y }) }}
                                          placeholder={r.code ? 'Pick the right fund…' : 'Not matched — pick the fund…'} style={inputStyle} />
                            </div>
                          </>
                        )}
                      </td>
                      <td className="text-[11px]" style={{ color: 'var(--text-mid)' }}>{r.folio ?? '—'}</td>
                      <td className="ret-cell text-xs">{r.units == null ? '—' : r.units.toLocaleString('en-IN', { maximumFractionDigits: 3 })}</td>
                      {r.manual ? (
                        <>
                          {/* Typed in for a fund added by hand. */}
                          <td className="ret-cell text-xs" style={{ width: 120 }}>
                            <span className="hidden print:inline">{r.invested == null ? '—' : inr(r.invested)}</span>
                            <input type="number" min={0} step={1000} value={r.invested ?? ''} placeholder="Invested ₹"
                                   onChange={e => setRow(i, { invested: e.target.value === '' ? null : Math.max(0, +e.target.value) })}
                                   className="px-2 py-1 rounded text-xs w-full text-right print:hidden" style={inputStyle} />
                          </td>
                          <td className="ret-cell text-xs font-semibold" style={{ width: 130 }}>
                            <span className="hidden print:inline">{inr(r.value)}</span>
                            <input type="number" min={0} step={1000} value={r.value || ''} placeholder="Current value ₹"
                                   onChange={e => setRow(i, { value: e.target.value === '' ? 0 : Math.max(0, +e.target.value) })}
                                   className="px-2 py-1 rounded text-xs w-full text-right font-semibold print:hidden" style={inputStyle} />
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="ret-cell text-xs">{r.invested == null ? '—' : inr(r.invested)}</td>
                          <td className="ret-cell text-xs font-semibold">{inr(r.value)}</td>
                        </>
                      )}
                      <td className={`ret-cell text-xs ${retColor(r.invested ? r.value - r.invested : null)}`}>
                        {r.invested ? fmtPct(r.value / r.invested - 1) : '—'}
                      </td>
                      <td className="ret-cell text-xs" style={{ width: 120 }}>
                        {/* From the file's SIP column when it has one; type it in when it does not. */}
                        <span className="hidden print:inline">{r.sip ? inr(r.sip) : '—'}</span>
                        <input type="number" min={0} step={500} value={r.sip ?? ''} placeholder="—"
                               onChange={e => setRow(i, { sip: e.target.value === '' ? null : Math.max(0, +e.target.value) })}
                               className="px-2 py-1 rounded text-xs w-full text-right print:hidden" style={inputStyle} />
                      </td>
                      <td className="ret-cell text-[11px] print:hidden" style={{ color: 'var(--text-low)' }}>{!r.skip && exTotal ? pct1(r.value / exTotal) : ''}</td>
                      <td className="print:hidden" style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <input type="checkbox" checked={!r.skip} onChange={e => setRow(i, { skip: !e.target.checked })} title="Include in the existing portfolio" />
                        {r.manual && (
                          <button title="Remove this fund" onClick={() => { if (window.confirm(`Remove ${f?.n ?? r.raw} from the existing holdings?`)) update({ rows: cur.rows.filter((_, j) => j !== i) }) }}
                                  style={{ background: 'none', border: 'none', color: 'var(--text-low)', cursor: 'pointer', marginLeft: 6 }}>✕</button>
                        )}
                      </td>
                    </tr>
                  )
                })}
                {(() => {
                  const used = cur.rows.filter(r => !r.skip)
                  const inv = used.every(r => r.invested != null) ? used.reduce((t, r) => t + (r.invested ?? 0), 0) : null
                  const sip = used.reduce((t, r) => t + (r.sip ?? 0), 0)
                  return (
                    <tr className="benchmark-row">
                      <td className="print:hidden" />
                      <td className="text-xs font-semibold">Total · {used.length} holding{used.length === 1 ? '' : 's'}</td><td /><td />
                      <td className="ret-cell text-xs font-semibold">{inv == null ? '—' : inr(inv)}</td>
                      <td className="ret-cell text-xs font-semibold">{inr(exTotal)}</td>
                      <td className={`ret-cell text-xs font-semibold ${retColor(inv ? exTotal - inv : null)}`}>{inv ? fmtPct(exTotal / inv - 1) : '—'}</td>
                      <td className="ret-cell text-xs font-semibold">{sip ? inr(sip) : '—'}</td>
                      <td className="print:hidden" /><td className="print:hidden" />
                    </tr>
                  )
                })()}
              </tbody>
            </table>
          </div>
        </div>
        {/* Add a fund the client holds, by hand — when there is no file, or one is missing from it. In its own box,
            outside the table's (clipping) card, so the fund suggestions can open over the page. */}
        <div className="card mb-4 print:hidden" style={{ position: 'relative', zIndex: 30 }}>
          <div className="px-4 py-3 flex items-center gap-3 flex-wrap">
            <span className="text-xs font-semibold" style={{ color: 'var(--text-hi)' }}>+ Add a fund</span>
            <div style={{ flex: 1, minWidth: 280, maxWidth: 520 }}>
              <FundPicker funds={funds} value={addPick} onChange={setAddPick}
                          onPick={p => {
                            update({ rows: [...cur.rows, { raw: p.n, code: p.c, sure: true, value: 0, invested: null, units: null, folio: null, sip: null, manual: true }] })
                            setAddPick('')
                          }}
                          placeholder="Type any part of the fund's name, then enter its current value and invested amount…" style={inputStyle} />
            </div>
            <span className="text-[10px]" style={{ color: 'var(--text-low)' }}>
              {cur.rows.length ? 'Added funds stay when a file is uploaded.' : 'No file needed — add each fund the client holds.'}
            </span>
          </div>
        </div>
        </PdfSection>
      )}

      {/* ── SIFs held today (read from the upload, or added here) ── */}
      <PdfSection id="existing-sif" label="Existing SIF holdings" kicker="Where you stand today" title="Existing SIF Holdings" empty={!sifEx.length}>
      <div className="card p-4 mb-4">
        <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
          <div className="font-display font-bold text-sm" style={{ color: EX_COLOUR }}>Existing SIF</div>
          <span className="text-xs" style={{ color: 'var(--text-mid)' }}>
            {cur.sifFound ? <>{cur.sifFound} SIF holding{cur.sifFound === 1 ? '' : 's'} read from the upload · </> : null}
            Total <b style={{ color: 'var(--text-hi)' }}>{inr(exSif)}</b>
          </span>
        </div>
        <SifEditor lines={sifEx} onChange={l => update({ sifExisting: l })} inputStyle={inputStyle} weightOf={l => l.lump ?? 0} />
        <p className="text-[10px] mt-1 print:hidden" style={{ color: 'var(--text-low)' }}>
          Lump sum = today&apos;s value of the SIF. SIFs in an uploaded statement are put here automatically.
        </p>
      </div>
      </PdfSection>

      {/* ── suggested portfolio ── */}
      <PdfSection id="suggested" page label="Suggested portfolio — mutual funds (changes)" kicker="What we recommend" title="Suggested Portfolio — Mutual Funds"
                  empty={!cur.proposed.some(l => (l.lump ?? 0) > 0 || (l.sip ?? 0) > 0) && !Object.keys(cur.sipPlan ?? {}).length}>
      <div className="card p-4 mb-4">
        <SuggestedEditor existing={[...existing.entries()].map(([code, x]) => ({ code, amount: Math.round(x.value) }))}
                         lines={cur.proposed.map(l => ({ code: l.code, amount: l.lump }))}
                         onChange={ls => update({ proposed: ls.map(l => ({ code: l.code, lump: l.amount, sip: null })) })}
                         inputStyle={inputStyle} colour={PR_COLOUR} title="Suggested portfolio — mutual funds"
                         sip={{ now: c => existingSip.get(c) ?? 0, next: sipAfterOf,
                                set: (c, v) => update({ sipPlan: { ...(cur.sipPlan ?? {}), [c]: v ?? 0 } }) }} />
      </div>
      </PdfSection>
      <PdfSection id="suggested-sif" label="Suggested portfolio — SIF" kicker="What we recommend" title="Suggested Portfolio — SIF"
                  empty={!cur.sif.some(l => (l.lump ?? 0) > 0 || (l.sip ?? 0) > 0)}>
      <div className="card p-4 mb-4">
        <div className="flex items-center justify-between mb-2">
          <div className="font-display font-bold text-sm" style={{ color: SIF_COLOUR }}>Suggested portfolio — SIF</div>
          <span className="flex items-center gap-2 text-xs">
            {sifEx.length > 0 && (
              <button className="tab-btn print:hidden" onClick={() => { if (!cur.sif.length || window.confirm('Replace the suggested SIF with a copy of the existing SIF?')) update({ sif: sifEx.map(l => ({ ...l })) }) }}>
                {cur.sif.length ? '↺ Duplicate existing SIF again' : '⧉ Duplicate existing SIF'}
              </button>
            )}
            <span style={{ color: 'var(--text-mid)' }}>Total <b style={{ color: 'var(--text-hi)' }}>{inr(prSif)}</b></span>
          </span>
        </div>
        <SifEditor lines={cur.sif} onChange={sif => update({ sif })} inputStyle={inputStyle} weightOf={l => l.lump ?? 0} />
      </div>
      </PdfSection>

      {/* ── switches and STPs, then the portfolio once they are done ── */}
      {(existing.size > 0 || cur.proposed.length > 0) && (['switch', 'stp'] as const).map(kind => (
        <PdfSection key={kind} id={`moves-${kind}`} label={kind === 'switch' ? 'Action plan — switches' : 'Action plan — STPs'}
                    empty={!(cur.moves ?? []).some(m => m.type === kind)}
                    kicker="What to do" title={kind === 'switch' ? 'Switches' : 'STPs — Systematic Transfer Plans'}>
          <div className="card p-4 mb-4">
            <SwitchPlan kind={kind} rows={cur.moves ?? []} onChange={moves => update({ moves })} changes={fundChanges} inputStyle={inputStyle}
                        values={{ ex: exValue, pr: prValue, dayOne: moved.dayOne }}
                        fromFunds={[...new Set([...existing.keys(), ...cur.proposed.map(l => l.code)])]} />
          </div>
        </PdfSection>
      ))}
      {moved.via.size > 0 && (
        <PdfSection id="after-moves" label="Suggested portfolio after switches & STPs" kicker="What the client ends up with" title="Suggested Portfolio — After Switches & STPs">
          <div className="card overflow-hidden mb-4">
            <div className="px-4 pt-3 flex items-center gap-3 flex-wrap">
              <span className="font-display font-bold text-sm" style={{ color: PR_COLOUR }}>Suggested portfolio — after switches &amp; STPs</span>
              <span className="text-[11px]" style={{ color: 'var(--text-mid)' }}>
                {inrShort(prMf)} in {finalLines.length} funds · the analysis below uses this portfolio
              </span>
            </div>
            <div className="table-scroll">
              <table className="data-table">
                <thead><tr>
                  <th className="text-left">Fund</th><th className="text-left">Category</th>
                  <th style={{ textAlign: 'right' }}>Suggested</th><th style={{ textAlign: 'right' }}>Switch / STP</th>
                  <th style={{ textAlign: 'right' }}>After switches &amp; STPs</th><th style={{ textAlign: 'right' }}>Weight</th>
                </tr></thead>
                <tbody>
                  {[...new Set([...prValue.keys(), ...moved.final.keys()])]
                    .filter(c => (prValue.get(c) ?? 0) > 0.5 || (moved.final.get(c) ?? 0) > 0.5 || moved.via.has(c))
                    .sort((a, b) => (moved.final.get(b) ?? 0) - (moved.final.get(a) ?? 0))
                    .map(c => {
                      const pr = prValue.get(c) ?? 0, fin = moved.final.get(c) ?? 0, d = fin - pr
                      // Where the money went, for a fund emptied by its moves.
                      const outTo = [...moved.via].flatMap(([to, vs]) => vs.filter(v => v.from === c).map(v => ({ to, ...v })))
                      return (
                        <tr key={c} style={{ opacity: fin > 0.5 ? 1 : 0.55 }}>
                          <td className="text-xs" style={{ maxWidth: 360 }}>
                            <div className="truncate font-semibold"><FundLink code={c} name={fundByCode.get(c)?.n ?? c} /></div>
                            {(moved.via.get(c) ?? []).map((v, i) => (
                              <div key={i} className="text-[10px]" style={{ color: v.type === 'stp' ? '#F59E0B' : '#A78BFA' }}>
                                ↳ {inr(v.amount)} by {v.type === 'stp' ? 'STP' : 'switch'} from {fundByCode.get(v.from)?.n ?? v.from}
                                {v.type === 'stp' && v.weeks ? ` · ${v.perWeek ? `${inr(v.perWeek)} a week × ` : ''}${v.weeks} weeks` : ''}
                              </div>
                            ))}
                            {outTo.some(v => v.type === 'stp') && (
                              <div className="text-[10px]" style={{ color: 'var(--text-low)' }}>
                                ↦ {inr(outTo.filter(v => v.type === 'stp').reduce((t, v) => t + v.amount, 0))} moved out by STP to {outTo.filter(v => v.type === 'stp').map(v => fundByCode.get(v.to)?.n ?? v.to).join(', ')}
                              </div>
                            )}
                          </td>
                          <td className="text-[11px]" style={{ color: 'var(--text-mid)' }}>{fundByCode.get(c)?.k ?? '—'}</td>
                          <td className="ret-cell text-xs">{pr > 0.5 ? inr(pr) : '—'}</td>
                          <td className="ret-cell text-xs font-semibold" style={{ color: Math.abs(d) < 0.5 ? 'var(--text-low)' : d > 0 ? '#34D399' : '#F87171' }}>
                            {Math.abs(d) < 0.5 ? '—' : `${d > 0 ? '+' : '−'}${inr(Math.abs(d))}`}
                          </td>
                          <td className="ret-cell text-xs font-semibold">{fin > 0.5 ? inr(fin) : '—'}</td>
                          <td className="ret-cell text-[11px]" style={{ color: 'var(--text-mid)' }}>{fin > 0.5 && prMf ? pct1(fin / prMf) : ''}</td>
                        </tr>
                      )
                    })}
                  <tr className="benchmark-row">
                    <td className="text-xs font-semibold">Total</td><td />
                    <td className="ret-cell text-xs font-semibold">{inr([...prValue.values()].reduce((t, v) => t + v, 0))}</td><td />
                    <td className="ret-cell text-xs font-semibold">{inr(prMf)}</td><td />
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </PdfSection>
      )}

      {(exAll > 0 || prMf + prSif > 0) && (
        <PdfSection id="totals" page label="Totals (existing, suggested, amount to sell and buy, profit booked)" kicker="The switch in numbers" title="What Changes">
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-7 mb-3">
          <Card label="Existing portfolio value" value={inrShort(exAll)} colour={EX_COLOUR} sub={exSif ? `incl. SIF ${inrShort(exSif)}` : undefined} />
          <Card label="Suggested — mutual funds" value={inrShort(prMf)} colour={PR_COLOUR} />
          <Card label="Suggested — SIF" value={inrShort(prSif)} colour={SIF_COLOUR} />
          {prMf + prSif - exAll >= 0
            ? <Card label="Fresh money needed" value={inrShort(prMf + prSif - exAll)} colour={prMf + prSif - exAll > 1 ? '#F59E0B' : undefined}
                    sub="suggested total − existing value" />
            : <Card label="Money left over (not reinvested)" value={inrShort(exAll - prMf - prSif)} colour="#F59E0B"
                    sub="existing value − suggested total" />}
          {(sipNow > 0 || sipAfter > 0) && (
            <Card label="SIPs a month" value={inr(sipAfter)} colour={PR_COLOUR}
                  sub={sipAfter === sipNow ? 'unchanged' : `now ${inr(sipNow)} (${sipAfter > sipNow ? '+' : '−'}${inr(Math.abs(sipAfter - sipNow))})`} />
          )}
          {([['Existing', exAll, EX_COLOUR], ['Suggested', prMf + prSif, PR_COLOUR]] as const).map(([l, v, c]) => {
            const m = v > 0 ? nextMilestone(v) : null
            return m && (
              <Card key={l} label={`${l} — next milestone`} value={`${inrShort(m.more)} more`} colour={c}
                    sub={`to reach ${inrShort(m.at)} (now ${inrShort(v)})`} />
            )
          })}
        </div>
        {prMf > 0 && prSif > 0 && (
          <div className="card p-4 mb-4">
            <div className="text-xs font-semibold mb-2" style={{ color: 'var(--text-mid)' }}>Suggested — mutual funds vs SIF</div>
            <div className="flex h-4 rounded overflow-hidden">
              <div style={{ width: `${(prMf / (prMf + prSif)) * 100}%`, background: PR_COLOUR }} />
              <div style={{ width: `${(prSif / (prMf + prSif)) * 100}%`, background: SIF_COLOUR }} />
            </div>
            <div className="flex justify-between text-[11px] mt-1">
              <span style={{ color: PR_COLOUR }}>Mutual funds {pct1(prMf / (prMf + prSif))} · {inrShort(prMf)}</span>
              <span style={{ color: SIF_COLOUR }}>SIF {pct1(prSif / (prMf + prSif))} · {inrShort(prSif)}</span>
            </div>
          </div>
        )}
        {soldTotal > 0 && (
          <div className="card p-4 mb-4">
            <div className="text-xs font-semibold mb-2" style={{ color: 'var(--text-hi)' }}>What the switch involves</div>
            <div className="grid gap-3 grid-cols-2 lg:grid-cols-4 mb-2">
              <Card label="① Amount to sell (redeem)" value={inrShort(soldTotal)} colour="#F87171"
                    sub={`from ${sellCount} fund${sellCount === 1 ? '' : 's'} (exits and reductions)`} />
              <Card label="② of which: your original investment" value={gainTotal == null ? '—' : inrShort(soldTotal - gainTotal)}
                    sub="the money put in, coming back" />
              <Card label="③ of which: profit booked" value={gainTotal == null ? '—' : inrShort(gainTotal)}
                    colour={gainTotal != null && gainTotal < 0 ? '#F87171' : '#34D399'} sub="capital gain — taxable on sale" />
              <Card label="④ Amount to buy" value={inrShort(boughtTotal + sifBought)} colour={PR_COLOUR}
                    sub={`into ${buyCount} fund${buyCount === 1 ? '' : 's'}${sifBought ? ' + SIF' : ''} (new and increased)`} />
            </div>
            <p className="text-[11px]" style={{ color: 'var(--text-mid)' }}>
              ① = ② + ③. Selling {inrShort(soldTotal)} gives back {gainTotal == null ? 'the money put in' : `${inrShort(soldTotal - gainTotal)} of the client's own money`} plus
              {gainTotal == null ? ' the profit on it' : ` ${inrShort(gainTotal)} of profit`}; that profit is what capital-gains tax applies to
              (short or long term depends on how long each purchase was held — check before switching, along with exit loads).
              {gainTotal == null && ' Profit needs the invested amount in the uploaded file.'}
            </p>
          </div>
        )}
        </PdfSection>
      )}

      {/* ── switches ── */}
      {existing.size > 0 && cur.proposed.length > 0 && (
        <PdfSection id="switches" label="Switches to make (sell, buy, profit booked per fund)" kicker="Fund by fund" title="Switches to Make">
        <div className="card overflow-hidden mb-4">
          <div className="px-4 pt-3 font-display font-bold text-sm" style={{ color: 'var(--text-hi)' }}>Switches to make — fund by fund</div>
          <div className="px-4 text-[10px]" style={{ color: 'var(--text-low)' }}>
            Sell = existing − suggested. Of what is sold, &ldquo;your cost&rdquo; is the original investment coming back and &ldquo;profit booked&rdquo; the gain on it
            (in the same proportion as the fund&apos;s overall gain in the uploaded file). Check exit loads and tax before switching.
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr>
                <th className="text-left">Fund</th><th className="text-left">Action</th>
                <th style={{ textAlign: 'right' }}>Existing value</th><th style={{ textAlign: 'right' }}>Suggested value</th>
                <th style={{ textAlign: 'right' }}>Sell ₹</th><th style={{ textAlign: 'right' }}>Buy ₹</th>
                <th style={{ textAlign: 'right' }}>of sale: your cost</th><th style={{ textAlign: 'right' }}>of sale: profit booked</th>
              </tr></thead>
              <tbody>
                {switches.map(s => {
                  const colour = { Exit: '#F87171', Reduce: '#F59E0B', Keep: 'var(--text-mid)', Add: '#34D399', New: '#22D3EE' }[s.action]
                  return (
                    <tr key={s.code}>
                      <td className="text-xs" style={{ maxWidth: 300 }}>
                        <div className="truncate"><FundLink code={s.code} name={fundByCode.get(s.code)?.n ?? s.code} /></div>
                        <div className="text-[10px]" style={{ color: 'var(--text-low)' }}>{fundByCode.get(s.code)?.k}</div>
                      </td>
                      <td className="text-xs font-semibold" style={{ color: colour }}>{s.action}</td>
                      <td className="ret-cell text-xs">{s.ex ? inr(s.ex) : '—'}</td>
                      <td className="ret-cell text-xs">{s.pr ? inr(s.pr) : '—'}</td>
                      <td className="ret-cell text-xs font-semibold" style={{ color: s.sold ? '#F87171' : 'var(--text-low)' }}>{s.sold ? inr(s.sold) : '—'}</td>
                      <td className="ret-cell text-xs font-semibold" style={{ color: s.bought ? '#34D399' : 'var(--text-low)' }}>{s.bought ? inr(s.bought) : '—'}</td>
                      <td className="ret-cell text-xs">{s.sold ? (s.cost == null ? '—' : inr(s.cost)) : ''}</td>
                      <td className={`ret-cell text-xs ${retColor(s.gain)}`}>{s.sold ? (s.gain == null ? '—' : inr(s.gain)) : ''}</td>
                    </tr>
                  )
                })}
                <tr className="benchmark-row">
                  <td className="text-xs font-semibold">Total</td><td />
                  <td className="ret-cell text-xs font-semibold">{inr(exTotal)}</td>
                  <td className="ret-cell text-xs font-semibold">{inr(prMf)}</td>
                  <td className="ret-cell text-xs font-semibold" style={{ color: '#F87171' }}>{inr(soldTotal)}</td>
                  <td className="ret-cell text-xs font-semibold" style={{ color: '#34D399' }}>{inr(boughtTotal)}</td>
                  <td className="ret-cell text-xs font-semibold">{gainTotal == null ? '—' : inr(soldTotal - gainTotal)}</td>
                  <td className={`ret-cell text-xs font-semibold ${retColor(gainTotal)}`}>{gainTotal == null ? '—' : inr(gainTotal)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        </PdfSection>
      )}


      {/* ── picture: the suggested portfolio as a solar system (today's while nothing is suggested) ── */}
      {(exTotal > 0 || prMf + prSif > 0) && (
        <PdfSection id="orbit" page label="Portfolio picture (as a solar system)" kicker="At a glance" title="Your Portfolio at a Glance">
          <PortfolioOrbit label={view.label} colour={view.colour} items={view.items} note={view.note} />
        </PdfSection>
      )}

      {/* ── action plan: SIP changes ── */}
      {(existing.size > 0 || cur.proposed.length > 0) && (
        <>
          <PdfSection id="actions" page label="Action plan — SIP changes" kicker="What to do" title="SIP Changes">
            <div className="card p-4 mb-4">
              <SipChanges existing={existingSip} suggested={cur.sipPlan ?? {}} onChange={sipPlan => update({ sipPlan })} inputStyle={inputStyle} />
            </div>
          </PdfSection>
          {/* The SIPs as they will be after the changes above, as a heartbeat. */}
          {(sipNow > 0 || sipAfter > 0) && (
            <PdfSection id="pulse" label="SIP heartbeat (the new SIP allocation)" kicker="Every month" title="The New SIP Allocation">
              <SipPulse label={sipChanged || sifSips.some(x => x.now !== x.was) ? 'SIPs after the changes' : 'SIPs'} items={sipItems}
                        before={sipChanged || sifSips.some(x => x.now !== x.was) ? sipNow : undefined} />
            </PdfSection>
          )}
        </>
      )}

      <PortfolioReview title="Mutual funds — existing vs suggested" sides={[
        { label: 'Existing', colour: EX_COLOUR, lines: [...existing.entries()].map(([code, x]) => ({ code, amount: x.value })) },
        { label: 'Suggested', colour: PR_COLOUR, lines: finalLines.map(([code, amount]) => ({ code, amount })) },
      ].filter(s => s.lines.some(l => (l.amount ?? 0) > 0))} />

      {sifEx.some(l => (l.lump ?? 0) > 0) && (
        <>
          <div className="section-header" style={{ marginTop: 8 }}><span>Existing SIF — analysis</span></div>
          <SifAnalysis lines={sifEx.map(l => ({ id: l.id, amount: l.lump ?? 0 }))} colour={EX_COLOUR} />
        </>
      )}
      {cur.sif.length > 0 && (
        <>
          <div className="section-header" style={{ marginTop: 8 }}><span>Suggested SIF — analysis</span></div>
          <SifAnalysis lines={cur.sif.map(l => ({ id: l.id, amount: l.lump ?? 0 }))} colour={SIF_COLOUR} />
        </>
      )}
    </section>
    </PdfProvider>
  )
}

function Card({ label, value, sub, colour }: { label: string; value: string; sub?: string; colour?: string }) {
  return (
    <div className="card p-3">
      <div className="text-[11px]" style={{ color: 'var(--text-low)' }}>{label}</div>
      <div className="font-display font-bold text-lg" style={{ color: colour ?? 'var(--text-hi)' }}>{value}</div>
      {sub && <div className="text-[10px]" style={{ color: 'var(--text-mid)' }}>{sub}</div>}
    </div>
  )
}

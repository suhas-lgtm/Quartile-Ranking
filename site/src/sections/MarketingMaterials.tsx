// src/sections/MarketingMaterials.tsx — ready-made one-page marketing materials
// for Armstrong (sections/marketing): market snapshot, top performers, category
// scorecard, star picks, SIP champions, industry flows, consistency champions,
// global markets, sector watch, where ₹1 lakh grew, hybrid funds and SIFs.
// Every page is an A3 sheet, downloadable as a PDF or a PNG image.
//
// An edition is built from the live data and saved (server/teamFiles.ts), then
// kept as it is until the next one on the 1st or the 16th of the month — made
// the first time anyone opens the tab on or after that day. Earlier editions stay
// and can be opened. Each page downloads as a one-page PDF (the browser's print,
// Save as PDF), or all of them together.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useJson, useMeta, useRiskFiles } from '../hooks/useData'
import { LIVE_INDEX_BASE, MARKET_PULSE_INDICES } from '../config/indices'
import { nextEdition, todayIst } from '../config/wlSchedule'
import { fmtDate } from '../utils/format'
import { buildEdition, type Edition, type IndexSeries } from './marketing/build'
import { A3, PAGES } from './marketing/Pages'
import { EQUITY_HYBRID_CLASSES } from './WhitelistScreener'

interface EditionIndex { lists: { id: string; made: string; as_of: string | null }[] }

/** A3 is 297 × 420 mm = 1123 × 1587 CSS pixels; a page is 842 × 1191, so it prints at this zoom to fill the
 *  sheet — a touch under exact, or rounding pushes each page onto a second sheet. */
const A3_PRINT_ZOOM = (1580 / A3.h).toFixed(4)

/**
 * The page fonts as @font-face rules with the font files inlined, so the PNG is drawn in the
 * same fonts as the screen (an image cannot fetch web fonts itself). Latin glyphs only; made
 * once per visit. Empty if the fonts cannot be fetched — the PNG then uses Segoe UI.
 */
let fontCss: Promise<string> | null = null
function embeddedFonts(): Promise<string> {
  fontCss ??= (async () => {
    const url = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;700;800;900&family=Montserrat:wght@700;800;900&display=swap'
    const css = await (await fetch(url)).text()
    const blocks = css.split('/*').filter(b => /\b(latin|latin-ext) \*\//.test(b)).map(b => b.slice(b.indexOf('@font-face')))
    const toData = async (u: string) => {
      const blob = await (await fetch(u)).blob()
      return await new Promise<string>(res => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsDataURL(blob) })
    }
    const out = await Promise.all(blocks.map(async b => {
      const m = b.match(/url\((https:[^)]+)\)/)
      return m ? b.replace(m[1], await toData(m[1])) : b
    }))
    return out.join('\n')
  })().catch(() => '')
  return fontCss
}

/** Save one page as an A3 PNG: 842 × 1191 drawn 4× (3368 × 4764 px, about 290 dots an inch on A3). */
async function savePng(id: string, name: string) {
  const el = document.getElementById(id)
  if (!el) return
  const [{ toPng }, fontEmbedCSS] = await Promise.all([import('html-to-image'), embeddedFonts()])
  const shadow = el.style.boxShadow
  el.style.boxShadow = 'none'
  try {
    const url = await toPng(el, { pixelRatio: 4, cacheBust: true, width: A3.w, height: A3.h, style: { margin: '0' }, ...(fontEmbedCSS ? { fontEmbedCSS } : { skipFonts: true }) })
    const a = document.createElement('a')
    a.href = url; a.download = `${name}.png`; a.click()
  } finally { el.style.boxShadow = shadow }
}

/**
 * Print one page (or every page) as A3 portrait PDF pages. The page is copied into a
 * hidden frame of its own, so nothing else of the dashboard — its print layout, page
 * footers or hidden parts — gets into the PDF. The pages use inline styles only.
 */
function printOnly(target: HTMLElement | null, title: string) {
  if (!target) return
  const fonts = [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')]
    .filter(l => l.href.includes('fonts.googleapis.com')).map(l => `<link rel="stylesheet" href="${l.href}">`).join('')
  // Just the pages, side by side in the body, so each prints on its own sheet.
  const pages = (target.classList.contains('mm-page') ? [target] : [...target.querySelectorAll<HTMLElement>('.mm-page')])
    .map(el => el.outerHTML).join('')
  const frame = document.createElement('iframe')
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
  document.body.appendChild(frame)
  const doc = frame.contentDocument!
  doc.open()
  doc.write(`<!doctype html><html><head><meta charset="utf-8"><base href="${location.origin}/"><title>${title}</title>${fonts}<style>
    @page { size: A3 portrait; margin: 0; }
    html, body { margin: 0; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .mm-page { box-shadow: none !important; margin: 0 auto !important; border-radius: 0 !important; zoom: ${A3_PRINT_ZOOM}; break-inside: avoid; }
    /* A new sheet between pages only — never a blank one after the last. */
    .mm-page + .mm-page { break-before: page; }
    .mm-noprint { display: none !important; }
  </style></head><body>${pages}</body></html>`)
  doc.close()
  const go = () => {
    frame.contentWindow?.focus()
    frame.contentWindow?.print()
    setTimeout(() => frame.remove(), 60_000)
  }
  // Wait for the logo (and fonts) before printing.
  const imgs = [...doc.images]
  Promise.all(imgs.map(i => (i.complete ? null : new Promise(r => { i.onload = i.onerror = r }))))
    .then(() => setTimeout(go, 150))
}

export default function MarketingMaterials() {
  const { data: meta } = useMeta()
  const slugs = useMemo(() => (meta?.categories ?? []).filter(c => EQUITY_HYBRID_CLASSES.includes(c.asset_class)).map(c => c.slug), [meta])

  const [index, setIndex] = useState<EditionIndex | null>(null)
  const [sel, setSel] = useState<string | null>(null)
  const [ed, setEd] = useState<Edition | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [show, setShow] = useState<string>('all')

  const loadIndex = useCallback(() => fetch('/team/marketing/index.json', { cache: 'no-store' })
    .then(r => (r.ok ? r.json() as Promise<EditionIndex> : r.status === 404 ? { lists: [] } : Promise.reject(new Error(`HTTP ${r.status}`))))
    .then(ix => { setIndex(ix); return ix })
    .catch(() => { setErr('The saved editions could not be read.'); return null }), [])
  useEffect(() => { loadIndex() }, [loadIndex])
  const latest = index?.lists[index.lists.length - 1] ?? null
  useEffect(() => { if (latest && !sel) setSel(latest.id) }, [latest, sel])
  useEffect(() => {
    if (!sel) return
    let off = false
    fetch(`/team/marketing/${sel}.json`, { cache: 'no-store' })
      .then(r => (r.ok ? r.json() as Promise<Edition> : null))
      .then(d => { if (!off) setEd(d) })
      .catch(() => undefined)
    return () => { off = true }
  }, [sel])

  // A new edition: when there is none yet, or the 1st / 16th has come.
  const due = !!index && (!latest || todayIst() >= nextEdition(latest.made))
  const risk = useRiskFiles(due ? slugs : [])
  const { data: industry } = useJson<Parameters<typeof buildEdition>[0]['industry']>('industry.json')
  const { data: aum } = useJson<Parameters<typeof buildEdition>[0]['aum']>('aum.json')
  const { data: sif } = useJson<Parameters<typeof buildEdition>[0]['sif']>('sif.json')
  // The Market Pulse index files carry each index's daily closes.
  const [indices, setIndices] = useState<IndexSeries[] | null>(null)
  useEffect(() => {
    if (!due) return
    Promise.allSettled(MARKET_PULSE_INDICES.map(i => fetch(`${LIVE_INDEX_BASE}/${i.slug}.json`)
      .then(r => (r.ok ? r.json() as Promise<IndexSeries> : null)).then(d => d && { ...d, group: i.group })))
      .then(rs => setIndices(rs.flatMap(r => (r.status === 'fulfilled' && r.value ? [r.value] : []))))
  }, [due])
  const [building, setBuilding] = useState(false)
  useEffect(() => {
    if (!due || building || !risk || !risk.length || !industry || !aum || !indices) return
    setBuilding(true)
    const e = buildEdition({ made: todayIst(), risk, industry, aum, indices, sif: sif ?? null })
    fetch('/api/marketing', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(e) })
      .then(r => { if (!r.ok && r.status !== 409) throw new Error(`HTTP ${r.status}`) })
      .then(() => loadIndex())
      .then(() => { setSel(e.made); setEd(e); setErr(null) })
      .catch(x => setErr(`The new edition could not be saved (${x instanceof Error ? x.message : 'error'}).`))
      .finally(() => setBuilding(false))
  }, [due, building, risk, industry, aum, indices, sif, loadIndex])

  const isLatest = !!sel && sel === latest?.id
  const pages = PAGES.filter(p => (show === 'all' || p.id === show) && ed?.pages[p.data] != null)
  const [pngBusy, setPngBusy] = useState<string | null>(null)
  const png = (id: string, title: string) => {
    setPngBusy(id)
    savePng(id, `Armstrong - ${title} - ${ed?.made ?? ''}`).catch(() => setErr('The PNG could not be made.')).finally(() => setPngBusy(null))
  }

  return (
    <section id="marketing-materials" className="px-4 sm:px-6 py-6 max-w-screen-2xl mx-auto">
      <div className="section-header">
        <span>Marketing Materials</span>
        <span className="ml-auto flex items-center gap-2 text-xs print:hidden">
          {index && index.lists.length > 0 && (
            <select value={sel ?? ''} onChange={e => setSel(e.target.value)} className="px-2 py-1 rounded text-xs"
                    style={{ background: 'var(--bg-raised)', border: '1px solid var(--line)', color: 'var(--text-hi)' }}>
              {[...index.lists].reverse().map(l => <option key={l.id} value={l.id}>Edition of {fmtDate(l.made)}{l.id === latest?.id ? ' (current)' : ''}</option>)}
            </select>
          )}
          <button className="tab-btn active" disabled={!ed} onClick={() => printOnly(document.getElementById('mm-pages'), `Armstrong Marketing Materials ${ed?.made ?? ''}`)}>⬇ Download all (PDF)</button>
        </span>
      </div>

      <div className="card px-4 py-2 mb-3 text-xs print:hidden" style={{ color: 'var(--text-hi)', borderColor: isLatest ? 'var(--accent-a)' : '#F59E0B' }}>
        {building ? 'Making this fortnight’s edition from today’s data…'
          : ed ? (isLatest
            ? <>📣 <b>Current edition</b>, made {fmtDate(ed.made)} on data as of close {fmtDate(ed.as_of)}. The next edition is made on <b>{fmtDate(nextEdition(ed.made))}</b> (every 1st and 16th of the month).</>
            : <>🗂 Earlier edition, made {fmtDate(ed.made)} on data as of close {fmtDate(ed.as_of)}.</>)
          : 'Loading…'}
        {' '}Each page carries the mutual fund disclaimer. Pages are A3 (297 × 420 mm): <b>Download PNG</b> saves a high-resolution image; <b>Download PDF</b> opens the print window — choose <i>Save as PDF</i>.
      </div>
      {err && <div className="text-xs mb-2" style={{ color: '#F87171' }}>{err}</div>}

      <div className="flex flex-wrap gap-2 mb-4 print:hidden">
        <button className={`tab-btn${show === 'all' ? ' active accent' : ''}`} onClick={() => setShow('all')}>All pages</button>
        {PAGES.map(p => (
          <button key={p.id} className={`tab-btn${show === p.id ? ' active accent' : ''}`} onClick={() => setShow(p.id)} title={`Style: ${p.style}`}>{p.title}</button>
        ))}
      </div>

      {ed && (
        <div id="mm-pages">
          {pages.map(({ id, title, style, C }) => (
            <div key={id}>
              <div className="mm-noprint flex items-center justify-between mx-auto mb-2 text-xs" style={{ width: A3.w, maxWidth: '100%' }}>
                <span style={{ color: 'var(--text-mid)' }}><b style={{ color: 'var(--text-hi)' }}>{title}</b> · {style} style · A3</span>
                <span className="flex gap-2">
                  <button className="tab-btn" disabled={pngBusy === id} onClick={() => png(id, title)}>{pngBusy === id ? 'Making PNG…' : '🖼 Download PNG'}</button>
                  <button className="tab-btn" onClick={() => printOnly(document.getElementById(id), `Armstrong - ${title} - ${ed?.made ?? ''}`)}>⬇ Download PDF</button>
                </span>
              </div>
              <div style={{ overflowX: 'auto' }}><C e={ed} /></div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

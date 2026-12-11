// server/teamFiles.ts — saving the Whitelist Funds lists.
//
//   PUT /api/whitelist-funds   {made, as_of, bands, …}
//
// The Whitelist Funds lists are frozen between quarterly refreshes: the page
// ranks once, saves the result, and everyone sees that same list until the next
// refresh. Every list is kept, so the team can look back at earlier ones:
//
//   Team Data/whitelist_funds/<made>.json    one list (made = YYYY-MM-DD)
//   Team Data/whitelist_funds/index.json     {lists: [{id, made, as_of}]}, oldest first
//
// A save is accepted without more when a new list is due (none yet, or the next
// quarterly refresh date has come). Before that — "Refresh now" — it needs the
// refresh password (WL_REFRESH_PASSWORD, a server secret, never in code), sent
// as refresh_password and never stored. A second save on the same day replaces
// that day's list. Reading goes through
// /team/whitelist_funds/… (server/neonFiles.ts); saving and reading both need the
// Whitelist login. Shared by the Cloudflare function and the Vite dev server.
import { neon } from '@neondatabase/serverless'
import { passwordMatches, readCookie, sessionValid, SESSION_COOKIE } from './auth'
import { nextEdition, nextRefresh, todayIst } from '../src/config/wlSchedule'

const MAX_BYTES = 3_000_000
const DIR = 'whitelist_funds'
const MARKETING_DIR = 'marketing'
type Result = { status: number; body: string }
const json = (status: number, obj: unknown): Result => ({ status, body: JSON.stringify(obj) })
interface Entry { id: string; made: string; as_of: string | null }

export async function handleWhitelistFunds(method: string, cookie: string | null | undefined, readBody: () => Promise<string>,
                                           env: { password?: string; databaseUrl?: string; refreshPassword?: string }): Promise<Result> {
  if (!env.databaseUrl) return json(503, { error: 'database is not configured' })
  if (!env.password || !sessionValid(readCookie(cookie, SESSION_COOKIE), env.password, env.databaseUrl)) {
    return json(401, { error: 'login required' })
  }
  if (method !== 'PUT') return json(405, { error: 'method not allowed' })
  const raw = await readBody()
  if (raw.length > MAX_BYTES) return json(413, { error: 'too large to save' })
  let body: { made?: unknown; as_of?: unknown; bands?: unknown; refresh_password?: unknown }
  try { body = JSON.parse(raw || '{}') } catch { return json(400, { error: 'bad request' }) }
  const made = typeof body.made === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.made) ? body.made : null
  if (!made || !body.bands || typeof body.bands !== 'object') return json(400, { error: 'made (YYYY-MM-DD) and bands are needed' })

  const sql = neon(env.databaseUrl)
  const lists = await readIndex(sql, DIR)

  const latest = lists[lists.length - 1]
  const due = !latest || todayIst() >= nextRefresh(latest.made)
  const given = typeof body.refresh_password === 'string' ? body.refresh_password : ''
  delete body.refresh_password
  if (!due) {
    if (!env.refreshPassword) return json(403, { error: 'refresh is not set up' })
    if (!given || !passwordMatches(given, env.refreshPassword)) return json(403, { error: 'wrong refresh password' })
  }

  return json(200, { ok: true, id: await saveList(sql, DIR, made, body, lists) })
}

/**
 *   PUT /api/whitelist-added   {added: [...]}
 *
 * Funds the team adds by hand to Whitelist Funds, by category, with the reason
 * given. Kept apart from the ranked lists (Team Data/whitelist_funds/added.json)
 * so they carry over from one quarterly list to the next. Whitelist login.
 */
export async function handleWhitelistAdded(method: string, cookie: string | null | undefined, readBody: () => Promise<string>,
                                           env: { password?: string; databaseUrl?: string }): Promise<Result> {
  if (!env.databaseUrl) return json(503, { error: 'database is not configured' })
  if (!env.password || !sessionValid(readCookie(cookie, SESSION_COOKIE), env.password, env.databaseUrl)) {
    return json(401, { error: 'login required' })
  }
  if (method !== 'PUT') return json(405, { error: 'method not allowed' })
  const raw = await readBody()
  if (raw.length > MAX_BYTES) return json(413, { error: 'too large to save' })
  let body: { added?: unknown }
  try { body = JSON.parse(raw || '{}') } catch { return json(400, { error: 'bad request' }) }
  if (!Array.isArray(body.added)) return json(400, { error: 'added must be a list' })
  const sql = neon(env.databaseUrl)
  await sql`
    INSERT INTO files (bucket, path, body, content_type, cache_control, updated_at)
    VALUES ('Team Data', ${`${DIR}/added.json`}, decode(${Buffer.from(JSON.stringify({ added: body.added }), 'utf-8').toString('base64')}, 'base64'),
            'application/json', 'no-store', now())
    ON CONFLICT (bucket, path) DO UPDATE SET body = EXCLUDED.body, updated_at = now()`
  return json(200, { ok: true, count: body.added.length })
}

/** Read a list's index: the saved editions, oldest first. */
async function readIndex(sql: ReturnType<typeof neon>, dir: string): Promise<Entry[]> {
  // bytea arrives over the HTTP driver as hex; base64 keeps the decode one step (as in neonFiles.ts).
  const rows = await sql`SELECT encode(body, 'base64') AS b64 FROM files WHERE bucket = 'Team Data' AND path = ${`${dir}/index.json`}` as { b64: string }[]
  try { return rows.length ? JSON.parse(Buffer.from(String(rows[0].b64), 'base64').toString('utf-8')).lists ?? [] : [] } catch { return [] }
}

/** Save one edition and add it to the index (a second save the same day replaces that day's). */
async function saveList(sql: ReturnType<typeof neon>, dir: string, made: string, body: { as_of?: unknown }, lists: Entry[]) {
  const put = (path: string, obj: unknown) => sql`
    INSERT INTO files (bucket, path, body, content_type, cache_control, updated_at)
    VALUES ('Team Data', ${path}, decode(${Buffer.from(JSON.stringify(obj), 'utf-8').toString('base64')}, 'base64'),
            'application/json', 'no-store', now())
    ON CONFLICT (bucket, path) DO UPDATE SET body = EXCLUDED.body, content_type = EXCLUDED.content_type,
      cache_control = EXCLUDED.cache_control, updated_at = now()`
  await put(`${dir}/${made}.json`, body)
  const next = [...lists.filter(l => l.id !== made), { id: made, made, as_of: typeof body.as_of === 'string' ? body.as_of : null }]
    .sort((x, y) => x.made.localeCompare(y.made))
  await put(`${dir}/index.json`, { lists: next })
  return made
}

/**
 *   PUT /api/marketing   {made, as_of, pages}
 *
 * Marketing Materials: an edition is made on the 1st and the 16th of every month
 * (the first time the tab is opened on or after that day) and then kept as it is.
 * Saving is accepted only when an edition is due, so nobody can change the one
 * in use between those days. Behind the dashboard password (server/siteGate.ts),
 * not the Whitelist login: the pages are for the whole team.
 */
export async function handleMarketing(method: string, readBody: () => Promise<string>, env: { databaseUrl?: string }): Promise<Result> {
  if (!env.databaseUrl) return json(503, { error: 'database is not configured' })
  if (method !== 'PUT') return json(405, { error: 'method not allowed' })
  const raw = await readBody()
  if (raw.length > MAX_BYTES) return json(413, { error: 'too large to save' })
  let body: { made?: unknown; as_of?: unknown; pages?: unknown }
  try { body = JSON.parse(raw || '{}') } catch { return json(400, { error: 'bad request' }) }
  const made = typeof body.made === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.made) ? body.made : null
  if (!made || !body.pages || typeof body.pages !== 'object') return json(400, { error: 'made (YYYY-MM-DD) and pages are needed' })
  const sql = neon(env.databaseUrl)
  const lists = await readIndex(sql, MARKETING_DIR)
  const latest = lists[lists.length - 1]
  if (latest && todayIst() < nextEdition(latest.made)) return json(409, { error: `the current edition stays until ${nextEdition(latest.made)}` })
  return json(200, { ok: true, id: await saveList(sql, MARKETING_DIR, made, body, lists) })
}

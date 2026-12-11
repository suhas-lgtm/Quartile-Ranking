// /team/* — the team's own files (Team Data bucket, e.g. brokerage rates), from Neon.
// serveFile asks for the Whitelist login before reading anything here.
import { serveFile, type Env } from '../_lib/handlers'

export const onRequest = (ctx: { request: Request; env: Env }) => serveFile(ctx.request, ctx.env)

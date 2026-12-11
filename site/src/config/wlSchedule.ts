// src/config/wlSchedule.ts — when the Whitelist Funds list is refreshed. Shared by the
// page (src/sections/WhitelistFunds.tsx) and the server that saves the list
// (server/teamFiles.ts), so both agree on when a new list is due without a password.

/** The first list is kept until at least this day; the first refresh is the next 15th after it. */
export const HOLD_UNTIL = '2027-03-31'
export const REFRESH_MONTHS = [1, 4, 7, 10]
export const REFRESH_DAY = 15

/** The day the list made on `made` is replaced: the next 15 Jan / Apr / Jul / Oct after it (and after HOLD_UNTIL). */
export function nextRefresh(made: string): string {
  const after = made > HOLD_UNTIL ? made : HOLD_UNTIL
  for (let y = +after.slice(0, 4); ; y++) {
    for (const m of REFRESH_MONTHS) {
      const d = `${y}-${String(m).padStart(2, '0')}-${REFRESH_DAY}`
      if (d > after) return d
    }
  }
}

/** Today in India, YYYY-MM-DD. */
export const todayIst = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })

/** Marketing Materials: a new edition on the 1st and the 16th of every month. */
export const EDITION_DAYS = [1, 16]

/** The day the edition made on `made` is replaced: the next 1st or 16th after it. */
export function nextEdition(made: string): string {
  let [y, m] = [+made.slice(0, 4), +made.slice(5, 7)]
  for (;;) {
    for (const day of EDITION_DAYS) {
      const d = `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`
      if (d > made) return d
    }
    m += 1
    if (m > 12) { m = 1; y += 1 }
  }
}

// src/config/sectoralGroups.ts — Sectoral/Thematic split into the sectors the team
// tracks separately. An IT fund and a pharma fund are not alternatives, so Whitelist
// Funds ranks each group on its own and Risk & Returns can show one group at a time.
// Funds are grouped by name; whatever matches no group is "Other themes".

export const SECTORAL_SLUG = 'sectoral-thematic'

export const SECTORAL_GROUPS: { id: string; label: string; test: RegExp }[] = [
  { id: 'it', label: 'IT & Technology', test: /technolog|\btech\b|digital/i },
  { id: 'pharma', label: 'Pharma & Healthcare', test: /pharma|health/i },
  { id: 'business-cycle', label: 'Business Cycle', test: /business cycle/i },
  { id: 'banking', label: 'Banking & Financial Services', test: /banking|financial/i },
]
export const OTHER_THEMES = { id: 'other', label: 'Other themes' }

/** The group a Sectoral/Thematic fund belongs to, by its name. */
export function sectoralGroupOf(name: string): string {
  return SECTORAL_GROUPS.find(g => g.test.test(name))?.id ?? OTHER_THEMES.id
}

import { categories, validateExpense, validateMember, type AppState } from './domain'

export const storageKey = 'splitmate-upi:v1'
export const emptyState = (): AppState => ({
  version: 1, groupName: 'My flat', members: [], expenses: [], theme: 'light',
})
export function readBackup(value: unknown): AppState {
  if (!value || typeof value !== 'object') throw new Error('Invalid backup.')
  const s = value as AppState
  if (s.version !== 1 || typeof s.groupName !== 'string' || !s.groupName.trim() ||
      s.groupName.length > 80 || !['light', 'dark'].includes(s.theme) ||
      !Array.isArray(s.members) || !Array.isArray(s.expenses) ||
      s.members.length > 500 || s.expenses.length > 10000) throw new Error('Invalid backup format.')
  const seen = new Set<string>()
  for (const m of s.members) {
    if (!m || typeof m.id !== 'string' || !m.id || seen.has(m.id) ||
        typeof m.name !== 'string' || (m.upiId !== undefined && typeof m.upiId !== 'string'))
      throw new Error('Invalid member.')
    validateMember(m.name, m.upiId ?? '', s.members.filter(x => x && x.id !== m.id))
    seen.add(m.id)
  }
  const expenseIds = new Set<string>()
  for (const e of s.expenses) {
    if (!e || typeof e.id !== 'string' || !e.id || expenseIds.has(e.id) ||
        typeof e.description !== 'string' || typeof e.date !== 'string' ||
        !categories.includes(e.category) || !Array.isArray(e.shares) ||
        e.shares.some(x => !x || typeof x.memberId !== 'string')) throw new Error('Invalid expense.')
    validateExpense(e, s.members)
    expenseIds.add(e.id)
  }
  return s
}
export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(storageKey)
    return raw ? readBackup(JSON.parse(raw)) : emptyState()
  } catch {
    return emptyState()
  }
}
export function saveState(state: AppState): boolean {
  try { localStorage.setItem(storageKey, JSON.stringify(state)); return true }
  catch { return false }
}

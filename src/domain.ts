export const categories = ['Groceries', 'Rent', 'Utilities', 'Food', 'Other'] as const
export type Category = typeof categories[number]
export interface Member { id: string; name: string; upiId?: string }
export interface Share { memberId: string; amount: number }
export interface Expense {
  id: string
  description: string
  category: Category
  date: string
  payerId: string
  total: number
  shares: Share[]
}
export interface AppState { version: 1; groupName: string; members: Member[]; expenses: Expense[]; theme: 'light' | 'dark' }
export interface Balance { memberId: string; amount: number }
export interface Settlement { from: string; to: string; amount: number }

export function parseRupees(value: string): number {
  const match = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(value.trim())
  if (!match) throw new Error('Enter a valid amount with up to two decimal places.')
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
}
export const money = (paise: number) => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', minimumFractionDigits: 2,
}).format(paise / 100)
export function equalSplit(total: number, ids: string[]): Share[] {
  if (!Number.isSafeInteger(total) || total <= 0 || !ids.length || new Set(ids).size !== ids.length)
    throw new Error('Use a positive total and unique participants.')
  const base = Math.floor(total / ids.length)
  const remainder = total % ids.length
  return ids.map((memberId, i) => ({ memberId, amount: base + (i < remainder ? 1 : 0) }))
}
export function validateExpense(expense: Expense, members: Member[]): void {
  const ids = new Set(members.map(m => m.id))
  const date = new Date(expense.date + 'T00:00:00Z')
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(expense.date) &&
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === expense.date
  if (!expense.description.trim() || expense.description.length > 120 || !categories.includes(expense.category) || !validDate)
    throw new Error('Enter a description, category and date.')
  if (!ids.has(expense.payerId)) throw new Error('Select a valid payer.')
  if (!Number.isSafeInteger(expense.total) || expense.total <= 0 || expense.total > 99_999_999_999)
    throw new Error('Total must be positive and no more than ₹999999999.99.')
  if (!expense.shares.length || new Set(expense.shares.map(s => s.memberId)).size !== expense.shares.length)
    throw new Error('Select unique participants.')
  if (expense.shares.some(s => !ids.has(s.memberId) || !Number.isSafeInteger(s.amount) || s.amount < 0))
    throw new Error('Shares must be nonnegative amounts for group members.')
  if (expense.shares.reduce((sum, s) => sum + s.amount, 0) !== expense.total)
    throw new Error('Shares must add up to the total.')
}
export function balances(members: Member[], expenses: Expense[]): Balance[] {
  const amounts = new Map(members.map(m => [m.id, 0]))
  for (const e of expenses) {
    amounts.set(e.payerId, (amounts.get(e.payerId) ?? 0) + e.total)
    for (const s of e.shares) amounts.set(s.memberId, (amounts.get(s.memberId) ?? 0) - s.amount)
  }
  return members.map(m => ({ memberId: m.id, amount: amounts.get(m.id) ?? 0 }))
}
export function simplify(net: Balance[]): Settlement[] {
  if (net.reduce((sum, b) => sum + b.amount, 0) !== 0) throw new Error('Balances must sum to zero.')
  const creditors = net.filter(b => b.amount > 0).map(b => ({ ...b }))
  const debtors = net.filter(b => b.amount < 0).map(b => ({ ...b, amount: -b.amount }))
  const sort = (a: Balance, b: Balance) => b.amount - a.amount || a.memberId.localeCompare(b.memberId)
  const result: Settlement[] = []
  while (creditors.length && debtors.length) {
    creditors.sort(sort)
    debtors.sort(sort)
    const creditor = creditors[0]
    const debtor = debtors[0]
    const amount = Math.min(creditor.amount, debtor.amount)
    result.push({ from: debtor.memberId, to: creditor.memberId, amount })
    creditor.amount -= amount
    debtor.amount -= amount
    if (!creditor.amount) creditors.shift()
    if (!debtor.amount) debtors.shift()
  }
  return result
}
export function upiLink(member: Member, amount: number): string | undefined {
  if (!member.upiId || !Number.isSafeInteger(amount) || amount <= 0) return undefined
  const params = new URLSearchParams({ pa: member.upiId, pn: member.name, am: (amount / 100).toFixed(2), cu: 'INR' })
  return 'upi://pay?' + params.toString()
}
export function validateMember(name: string, upiId: string, members: Member[]): void {
  if (!name.trim() || name.trim().length > 60) throw new Error('Enter a name of up to 60 characters.')
  if (members.some(m => m.name.trim().toLocaleLowerCase() === name.trim().toLocaleLowerCase()))
    throw new Error('A member with this name already exists.')
  if (upiId && !/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,64}$/.test(upiId))
    throw new Error('Enter a valid UPI ID, such as name@bank.')
}

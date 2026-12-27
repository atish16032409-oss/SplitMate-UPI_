import { describe, expect, it } from 'vitest'
import { balances, equalSplit, parseRupees, simplify, upiLink, validateExpense, validateMember, type Expense } from './domain'

const members = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }]
const expense: Expense = { id: 'e', description: 'Rice', category: 'Groceries', date: '2026-12-27',
  payerId: 'a', total: 100, shares: equalSplit(100, ['a', 'b', 'c']) }
describe('money and splits', () => {
  it('parses decimal rupees exactly', () => {
    expect(parseRupees('12.05')).toBe(1205)
    expect(parseRupees(' 3.5 ')).toBe(350)
    for (const n of ['-1', '1.234', '', 'NaN', '1e4']) expect(() => parseRupees(n)).toThrow()
  })
  it('assigns remainder paise in order and conserves the total', () => {
    expect(equalSplit(100, ['a', 'b', 'c']).map(s => s.amount)).toEqual([34, 33, 33])
    expect(equalSplit(1, ['a', 'b']).map(s => s.amount)).toEqual([1, 0])
    for (const [n, ids] of [[0, ['a']], [-1, ['a']], [3, []], [3, ['a', 'a']]] as [number, string[]][])
      expect(() => equalSplit(n, ids)).toThrow()
  })
})
describe('settlements', () => {
  it('nets expenses and settles all balances', () => {
    const net = balances(members, [expense])
    expect(net.map(b => b.amount)).toEqual([66, -33, -33])
    expect(simplify(net)).toEqual([{ from: 'b', to: 'a', amount: 33 }, { from: 'c', to: 'a', amount: 33 }])
  })
  it('handles zero and rejects unbalanced inputs', () => {
    expect(simplify([{ memberId: 'a', amount: 0 }])).toEqual([])
    expect(() => simplify([{ memberId: 'a', amount: 5 }])).toThrow()
  })
  it('encodes payment parameters', () => {
    const link = upiLink({ id: 'a', name: 'A & B', upiId: 'a@bank' }, 123)
    expect(link).toBe('upi://pay?pa=a%40bank&pn=A+%26+B&am=1.23&cu=INR')
    expect(upiLink(members[0], 123)).toBeUndefined()
  })
})
describe('validation', () => {
  it('rejects duplicate names and invalid UPI IDs', () => {
    expect(() => validateMember(' a ', '', members)).toThrow()
    expect(() => validateMember('D', 'invalid', members)).toThrow()
  })
  it('checks totals, participants and payer', () => {
    expect(() => validateExpense(expense, members)).not.toThrow()
    for (const change of [{ total: 0 }, { payerId: 'missing' }, { shares: [] },
      { shares: [{ memberId: 'a', amount: 99 }] },
      { shares: [{ memberId: 'a', amount: -1 }] },
      { shares: [{ memberId: 'a', amount: 50 }, { memberId: 'a', amount: 50 }] }])
      expect(() => validateExpense({ ...expense, ...change }, members)).toThrow()
  })
  it('rejects impossible dates and totals outside the supported range', () => {
    expect(() => validateExpense({ ...expense, date: '2026-02-31' }, members)).toThrow()
    expect(() => validateExpense({ ...expense, date: '2028-02-29' }, members)).not.toThrow()
    expect(() => validateExpense({ ...expense, total: 100_000_000_000 }, members)).toThrow()
  })
})

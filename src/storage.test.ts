import { describe, expect, it } from 'vitest'
import { emptyState, readBackup, saveState, loadState } from './storage'

describe('backup', () => {
  it('round trips state through localStorage', () => {
    const state = { ...emptyState(), groupName: 'Test flat' }
    expect(saveState(state)).toBe(true)
    expect(loadState()).toEqual(state)
  })
  it('rejects malformed and duplicate members', () => {
    expect(() => readBackup(null)).toThrow()
    expect(() => readBackup({ ...emptyState(), version: 2 })).toThrow()
    expect(() => readBackup({ ...emptyState(), members: [{ id: 'a', name: 'A' }, { id: 'a', name: 'B' }] })).toThrow()
  })
})

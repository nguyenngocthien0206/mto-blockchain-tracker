import { afterEach, describe, expect, it, vi } from 'vitest'
import { readStorage, writeStorage } from './storage'

describe('storage helpers', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('reads back what it wrote and removes on null', () => {
    writeStorage('k', 'v')
    expect(readStorage('k')).toBe('v')
    writeStorage('k', null)
    expect(readStorage('k')).toBeNull()
  })

  it('never throws when localStorage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(readStorage('k')).toBeNull()
    expect(() => writeStorage('k', 'v')).not.toThrow()
  })
})

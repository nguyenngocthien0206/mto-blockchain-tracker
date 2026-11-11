import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => {
  cleanup()
  // Pure logic tests run with `@vitest-environment node`, where there is no window.
  if (typeof window !== 'undefined') {
    window.localStorage.clear()
  }
})

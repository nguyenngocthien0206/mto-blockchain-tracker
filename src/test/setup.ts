import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeAll } from 'vitest'

// Guard: tests run without Supabase (vite.config.ts empties the env vars).
beforeAll(() => {
  if (import.meta.env.VITE_SUPABASE_URL) {
    throw new Error('Tests must not see VITE_SUPABASE_URL; check test.env in vite.config.ts.')
  }
})

afterEach(() => {
  cleanup()
  // Pure logic tests run with `@vitest-environment node`, where there is no window.
  if (typeof window !== 'undefined') {
    window.localStorage.clear()
  }
})

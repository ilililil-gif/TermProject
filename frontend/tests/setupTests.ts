import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'
import { setToken } from '../src/api'

// Vitest runs without globals, so Testing Library does not unmount between tests by itself.
afterEach(cleanup)
// The token is a module variable, so it would otherwise survive from one test to the next.
afterEach(() => setToken(null))

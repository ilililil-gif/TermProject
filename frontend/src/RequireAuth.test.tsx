import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from './App'

describe('RequireAuth', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.unstubAllGlobals())

  it('requireAuth_redirectsToLoginWithReturnTo', async () => {
    render(
      <MemoryRouter initialEntries={['/outfits/5']}>
        <App />
      </MemoryRouter>,
    )
    expect(await screen.findByRole('button', { name: '로그인' })).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/login?returnTo=%2Foutfits%2F5')
  })
})

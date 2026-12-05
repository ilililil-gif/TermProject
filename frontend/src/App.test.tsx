import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('App', () => {
  it('renders the service title', () => {
    render(<App />)
    expect(screen.getByText('코디 피팅')).toBeInTheDocument()
  })
})

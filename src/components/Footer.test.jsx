import { render, screen, fireEvent } from '@testing-library/react'
import { EVENEMENT_OUVRIR } from '../lib/analytics'
import { MemoryRouter } from 'react-router-dom'
import Footer from './Footer'

test('rend la marque et les liens légaux', () => {
  render(<MemoryRouter><Footer /></MemoryRouter>)
  expect(screen.getAllByText(/OSTÉO/i).length).toBeGreaterThan(0)
  expect(screen.getAllByText(/Mentions légales/i).length).toBeGreaterThan(0)
})

test('le bouton Gestion des cookies rouvre le bandeau', () => {
  const ecoute = vi.fn()
  window.addEventListener(EVENEMENT_OUVRIR, ecoute)
  render(<MemoryRouter><Footer /></MemoryRouter>)
  fireEvent.click(screen.getByRole('button', { name: /Gestion des cookies/i }))
  expect(ecoute).toHaveBeenCalledTimes(1)
  window.removeEventListener(EVENEMENT_OUVRIR, ecoute)
})

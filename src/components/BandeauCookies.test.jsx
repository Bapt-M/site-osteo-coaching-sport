import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import BandeauCookies from './BandeauCookies'
import { ID_GA, CLE_STOCKAGE, EVENEMENT_OUVRIR, forcerModeDev } from '../lib/analytics'

// Node récent masque le localStorage de jsdom : stockage en mémoire.
const memoire = new Map()
const stockage = {
  getItem: (c) => (memoire.has(c) ? memoire.get(c) : null),
  setItem: (c, v) => memoire.set(c, String(v)),
  removeItem: (c) => memoire.delete(c),
  clear: () => memoire.clear(),
}
Object.defineProperty(window, 'localStorage', { value: stockage, configurable: true })

const scriptsGa = () => document.querySelectorAll(`script[src*="${ID_GA}"]`)
const choix = () => JSON.parse(window.localStorage.getItem(CLE_STOCKAGE))
const monter = (chemin = '/') =>
  render(<MemoryRouter initialEntries={[chemin]}><BandeauCookies /></MemoryRouter>)

beforeEach(() => {
  memoire.clear()
  scriptsGa().forEach((s) => s.remove())
  delete window.gtag
  delete window.dataLayer
  forcerModeDev(false)
})
afterEach(() => forcerModeDev(null))

describe('BandeauCookies', () => {
  it('est affiché sans choix', () => {
    monter()
    expect(screen.getByRole('dialog', { name: 'Gestion des cookies' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /En savoir plus/i })).toHaveAttribute('href', '/mentions-legales')
  })

  it('est masqué si un choix valide existe', () => {
    window.localStorage.setItem(CLE_STOCKAGE, JSON.stringify({ valeur: 'refuse', date: new Date().toISOString() }))
    monter()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('Accepter mémorise le choix et masque', () => {
    monter()
    fireEvent.click(screen.getByRole('button', { name: 'Accepter' }))
    expect(choix().valeur).toBe('accepte')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it("Refuser mémorise le choix, masque et n'injecte aucun script", () => {
    monter()
    fireEvent.click(screen.getByRole('button', { name: 'Refuser' }))
    expect(choix().valeur).toBe('refuse')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(scriptsGa()).toHaveLength(0)
  })

  it("réapparaît sur l'événement d'ouverture", () => {
    window.localStorage.setItem(CLE_STOCKAGE, JSON.stringify({ valeur: 'accepte', date: new Date().toISOString() }))
    monter()
    expect(screen.queryByRole('dialog')).toBeNull()
    act(() => { window.dispatchEvent(new Event(EVENEMENT_OUVRIR)) })
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it("ne s'affiche jamais sur /admin", () => {
    monter('/admin')
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  ID_GA,
  CLE_STOCKAGE,
  EVENEMENT_OUVRIR,
  forcerModeDev,
  suiviAutorise,
  lireChoix,
  choixValide,
  consentementDonne,
  accepter,
  refuser,
  envoyerPageVue,
  initialiser,
  reinitialiserChoix,
  rouvrirBandeau,
} from './analytics'

// Node récent expose un localStorage global vide qui masque celui de jsdom :
// on installe un stockage en mémoire pour ces tests.
const memoire = new Map()
const stockage = {
  getItem: (cle) => (memoire.has(cle) ? memoire.get(cle) : null),
  setItem: (cle, valeur) => memoire.set(cle, String(valeur)),
  removeItem: (cle) => memoire.delete(cle),
  clear: () => memoire.clear(),
}
Object.defineProperty(window, 'localStorage', { value: stockage, configurable: true })
const localStorage = window.localStorage

const URL_SCRIPT = `https://www.googletagmanager.com/gtag/js?id=${ID_GA}`
const scriptsGa = () => document.querySelectorAll(`script[src="${URL_SCRIPT}"]`)
const UN_JOUR = 24 * 60 * 60 * 1000

function nettoyer() {
  localStorage.clear()
  scriptsGa().forEach((s) => s.remove())
  delete window.gtag
  delete window.dataLayer
  delete window[`ga-disable-${ID_GA}`]
  window.history.replaceState({}, '', '/')
}

beforeEach(() => {
  nettoyer()
  forcerModeDev(false) // on simule la production
})

afterEach(() => {
  forcerModeDev(null)
  vi.useRealTimers()
})

describe('import du module', () => {
  it("n'ajoute aucun script ni gtag au chargement", async () => {
    vi.resetModules()
    nettoyer()
    await import('./analytics')
    expect(scriptsGa()).toHaveLength(0)
    expect(window.gtag).toBeUndefined()
    expect(window.dataLayer).toBeUndefined()
  })
})

describe('mémorisation du choix', () => {
  it("pas de choix au départ : le bandeau doit s'afficher", () => {
    expect(lireChoix()).toBeNull()
    expect(choixValide()).toBe(false)
  })

  it('accepter mémorise la valeur et la date', () => {
    accepter()
    const choix = JSON.parse(localStorage.getItem(CLE_STOCKAGE))
    expect(choix.valeur).toBe('accepte')
    expect(Number.isNaN(new Date(choix.date).getTime())).toBe(false)
    expect(choixValide()).toBe(true)
    expect(consentementDonne()).toBe(true)
  })

  it('refuser mémorise le refus', () => {
    refuser()
    expect(lireChoix().valeur).toBe('refuse')
    expect(choixValide()).toBe(true)
    expect(consentementDonne()).toBe(false)
  })

  it('un JSON cassé est considéré comme absent', () => {
    localStorage.setItem(CLE_STOCKAGE, '{pas du json')
    expect(lireChoix()).toBeNull()
    localStorage.setItem(CLE_STOCKAGE, JSON.stringify({ valeur: 'peut-etre', date: new Date().toISOString() }))
    expect(lireChoix()).toBeNull()
    localStorage.setItem(CLE_STOCKAGE, JSON.stringify({ valeur: 'accepte', date: 'nimporte' }))
    expect(lireChoix()).toBeNull()
  })
})

describe('expiration après 6 mois', () => {
  it('un choix de 181 jours est encore valide', () => {
    const date = new Date(Date.now() - 181 * UN_JOUR).toISOString()
    localStorage.setItem(CLE_STOCKAGE, JSON.stringify({ valeur: 'accepte', date }))
    expect(choixValide()).toBe(true)
  })

  it('un choix de plus de 182 jours est considéré comme absent', () => {
    const date = new Date(Date.now() - 183 * UN_JOUR).toISOString()
    localStorage.setItem(CLE_STOCKAGE, JSON.stringify({ valeur: 'accepte', date }))
    expect(choixValide()).toBe(false)
    expect(consentementDonne()).toBe(false)
  })

  it('le bandeau revient 6 mois après avoir accepté', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-01T10:00:00Z'))
    accepter()
    vi.setSystemTime(new Date('2026-07-15T10:00:00Z'))
    expect(choixValide()).toBe(false)
  })
})

describe('acceptation', () => {
  it('injecte le script une seule fois et configure gtag sans page vue automatique', () => {
    accepter()
    accepter()
    expect(scriptsGa()).toHaveLength(1)
    const appels = window.dataLayer.map((a) => Array.from(a))
    expect(appels[0][0]).toBe('js')
    expect(appels[1]).toEqual(['config', ID_GA, { send_page_view: false }])
  })

  it('envoie la page vue courante au moment de l’acceptation', () => {
    window.history.replaceState({}, '', '/contact')
    document.title = 'Contact'
    accepter()
    const evenement = window.dataLayer.map((a) => Array.from(a)).find((a) => a[0] === 'event')
    expect(evenement[1]).toBe('page_view')
    expect(evenement[2]).toEqual({
      page_path: '/contact',
      page_location: window.location.origin + '/contact',
      page_title: 'Contact',
    })
  })

  it('initialiser recharge gtag si le visiteur avait déjà accepté', () => {
    localStorage.setItem(CLE_STOCKAGE, JSON.stringify({ valeur: 'accepte', date: new Date().toISOString() }))
    initialiser()
    expect(scriptsGa()).toHaveLength(1)
  })
})

describe('refus', () => {
  it('ne charge aucun script', () => {
    refuser()
    initialiser()
    envoyerPageVue('/contact')
    expect(scriptsGa()).toHaveLength(0)
    expect(window.gtag).toBeUndefined()
    expect(window[`ga-disable-${ID_GA}`]).toBe(true)
  })

  it('sans aucun choix, envoyerPageVue ne fait rien', () => {
    envoyerPageVue('/contact')
    initialiser()
    expect(scriptsGa()).toHaveLength(0)
  })
})

describe('exclusions', () => {
  it('suiviAutorise selon le chemin, le domaine et le mode dev', () => {
    const prod = { pathname: '/', hostname: 'exemple.fr', dev: false }
    expect(suiviAutorise(prod)).toBe(true)
    expect(suiviAutorise({ ...prod, pathname: '/admin' })).toBe(false)
    expect(suiviAutorise({ ...prod, pathname: '/admin/photos' })).toBe(false)
    expect(suiviAutorise({ ...prod, hostname: 'demonstration.exemple.fr' })).toBe(false)
    expect(suiviAutorise({ ...prod, dev: true })).toBe(false)
  })

  it('en dev, accepter mémorise le choix sans rien charger', () => {
    forcerModeDev(true)
    accepter()
    expect(consentementDonne()).toBe(true)
    expect(scriptsGa()).toHaveLength(0)
  })

  it('sur /admin, accepter mémorise le choix sans rien charger', () => {
    window.history.replaceState({}, '', '/admin')
    accepter()
    expect(consentementDonne()).toBe(true)
    expect(scriptsGa()).toHaveLength(0)
  })

  it("pas de page vue pour une route /admin même après consentement", () => {
    accepter()
    const avant = window.dataLayer.length
    envoyerPageVue('/admin/fiches')
    expect(window.dataLayer.length).toBe(avant)
    envoyerPageVue('/tarifs')
    expect(window.dataLayer.length).toBe(avant + 1)
  })
})

describe('revenir sur son choix', () => {
  it('efface le stockage, les cookies _ga et coupe le suivi', () => {
    accepter()
    document.cookie = '_ga=GA1.1.123; path=/'
    document.cookie = '_ga_37T4F23LQ7=GS1.1.456; path=/'
    document.cookie = 'autre=garde; path=/'
    reinitialiserChoix()
    expect(localStorage.getItem(CLE_STOCKAGE)).toBeNull()
    expect(choixValide()).toBe(false)
    expect(document.cookie).not.toMatch(/_ga/)
    expect(document.cookie).toMatch(/autre=garde/)
    expect(window[`ga-disable-${ID_GA}`]).toBe(true)
  })

  it('accepter à nouveau réactive le suivi', () => {
    accepter()
    reinitialiserChoix()
    accepter()
    expect(window[`ga-disable-${ID_GA}`]).toBe(false)
  })

  it("rouvrirBandeau réinitialise et émet l'événement d'ouverture", () => {
    refuser()
    const ecouteur = vi.fn()
    window.addEventListener(EVENEMENT_OUVRIR, ecouteur)
    rouvrirBandeau()
    window.removeEventListener(EVENEMENT_OUVRIR, ecouteur)
    expect(ecouteur).toHaveBeenCalledTimes(1)
    expect(choixValide()).toBe(false)
  })
})

import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { accepter, refuser, choixValide, EVENEMENT_OUVRIR } from '../lib/analytics'

// Les deux boutons ont la même taille et le même poids visuel (CNIL).
const BOUTON =
  'rounded-full px-6 py-2.5 text-sm font-poppins font-semibold transition-colors ' +
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-green-deep'

/**
 * Bandeau de consentement aux cookies de mesure d'audience.
 * Discret et non bloquant. Masqué au prérendu : on ne lit le choix que dans un effet.
 */
export default function BandeauCookies() {
  const [visible, setVisible] = useState(false)
  const enAdmin = useLocation().pathname.startsWith('/admin')

  useEffect(() => {
    setVisible(!choixValide())
    const reouvrir = () => setVisible(true)
    window.addEventListener(EVENEMENT_OUVRIR, reouvrir)
    return () => window.removeEventListener(EVENEMENT_OUVRIR, reouvrir)
  }, [])

  if (!visible || enAdmin) return null

  function choisir(action) {
    action()
    setVisible(false)
  }

  return (
    <div
      role="dialog"
      aria-label="Gestion des cookies"
      className="fixed bottom-0 inset-x-0 z-50 bg-green-deep text-white shadow-[0_-4px_20px_rgba(0,0,0,0.25)] px-4 py-4 sm:px-6"
    >
      <div className="max-w-[1360px] mx-auto flex flex-col md:flex-row md:items-center gap-4 md:gap-8">
        <p className="font-inter text-sm leading-relaxed text-white/90 flex-1">
          Nous aimerions mesurer la fréquentation du site avec Google Analytics pour l’améliorer.
          Ces cookies ne sont déposés qu’avec votre accord.{' '}
          <Link to="/mentions-legales" className="underline hover:text-green-accent transition-colors">
            En savoir plus
          </Link>
        </p>
        <div className="flex gap-3 shrink-0">
          <button
            type="button"
            onClick={() => choisir(refuser)}
            className={`${BOUTON} flex-1 md:flex-none border border-white text-white hover:bg-teal-accent hover:border-teal-accent`}
          >
            Refuser
          </button>
          <button
            type="button"
            onClick={() => choisir(accepter)}
            className={`${BOUTON} flex-1 md:flex-none border border-green-accent bg-green-accent text-white hover:bg-teal-accent hover:border-teal-accent`}
          >
            Accepter
          </button>
        </div>
      </div>
    </div>
  )
}

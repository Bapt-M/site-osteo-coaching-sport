// Mesure d'audience Google Analytics 4, soumise au consentement.
//
// Principe :
// - Rien n'est chargé tant que le visiteur n'a pas cliqué sur « Accepter ».
// - Refuser est aussi simple qu'accepter, et ne charge rien.
// - Le choix est gardé 6 mois dans localStorage, puis le bandeau revient.
// - Pas de suivi sur /admin, sur le site de démonstration ni en développement.
//
// Ce module ne touche jamais à window, document ou localStorage au chargement :
// le prérendu (scripts/prerender.mjs) l'importe côté Node.
//
// Rouvrir le bandeau depuis n'importe où (ex. lien « Gérer les cookies » du pied de page) :
//   rouvrirBandeau()  -> efface le choix et émet l'événement window 'cookies:ouvrir'.
// Le composant bandeau écoute cet événement :
//   window.addEventListener(EVENEMENT_OUVRIR, () => setVisible(true))

export const ID_GA = 'G-37T4F23LQ7'
export const CLE_STOCKAGE = 'consentementCookies'
export const EVENEMENT_OUVRIR = 'cookies:ouvrir'
export const DUREE_VALIDITE_JOURS = 182

const UN_JOUR = 24 * 60 * 60 * 1000
const URL_SCRIPT = `https://www.googletagmanager.com/gtag/js?id=${ID_GA}`

// Permet aux tests de simuler la production (import.meta.env.DEV vaut true sous vitest).
// null = on suit import.meta.env.DEV.
let modeDevForce = null
export function forcerModeDev(valeur) {
  modeDevForce = valeur
}

function navigateurDisponible() {
  return typeof window !== 'undefined' && typeof document !== 'undefined'
}

function estEnDev() {
  if (modeDevForce !== null) return modeDevForce
  return Boolean(import.meta.env && import.meta.env.DEV)
}

// Le suivi est-il permis ici ? Chaque paramètre peut être fourni (tests) ;
// sinon on lit la page courante.
export function suiviAutorise({ pathname, hostname, dev } = {}) {
  if (!navigateurDisponible() && (pathname === undefined || hostname === undefined)) return false
  const chemin = pathname ?? window.location.pathname
  const hote = hostname ?? window.location.hostname
  const enDev = dev ?? estEnDev()
  if (enDev) return false
  if (chemin.startsWith('/admin')) return false
  if (hote.startsWith('demonstration.')) return false
  return true
}

// --- Mémorisation du choix ---

// Renvoie { valeur: 'accepte' | 'refuse', date: ISO } ou null si absent, illisible ou expiré.
export function lireChoix(maintenant = Date.now()) {
  if (!navigateurDisponible()) return null
  try {
    const brut = window.localStorage.getItem(CLE_STOCKAGE)
    if (!brut) return null
    const choix = JSON.parse(brut)
    if (!choix || (choix.valeur !== 'accepte' && choix.valeur !== 'refuse')) return null
    const date = new Date(choix.date).getTime()
    if (Number.isNaN(date)) return null
    if (maintenant - date > DUREE_VALIDITE_JOURS * UN_JOUR) return null
    return choix
  } catch {
    return null
  }
}

// true si un choix valide existe : le bandeau n'a pas à s'afficher.
export function choixValide() {
  return lireChoix() !== null
}

// true si le visiteur a accepté (et que ce choix n'a pas expiré).
export function consentementDonne() {
  const choix = lireChoix()
  return choix !== null && choix.valeur === 'accepte'
}

function enregistrerChoix(valeur) {
  try {
    window.localStorage.setItem(
      CLE_STOCKAGE,
      JSON.stringify({ valeur, date: new Date().toISOString() }),
    )
  } catch {
    // Stockage indisponible (navigation privée stricte) : le bandeau reviendra, tant pis.
  }
}

// --- Chargement de gtag ---

function chargerGtag() {
  // Réactive le suivi s'il avait été coupé (refus ou réinitialisation dans la même visite).
  window[`ga-disable-${ID_GA}`] = false
  if (document.querySelector(`script[src="${URL_SCRIPT}"]`)) return
  window.dataLayer = window.dataLayer || []
  window.gtag = function gtag() {
    window.dataLayer.push(arguments)
  }
  window.gtag('js', new Date())
  window.gtag('config', ID_GA, { send_page_view: false })

  const script = document.createElement('script')
  script.async = true
  script.src = URL_SCRIPT
  document.head.appendChild(script)
}

// À appeler au démarrage de l'appli : recharge gtag si le visiteur avait déjà accepté.
export function initialiser() {
  if (!navigateurDisponible()) return
  if (consentementDonne() && suiviAutorise()) chargerGtag()
}

// Envoie une page vue (à appeler à chaque changement de route).
// Ne fait rien sans consentement ou hors suivi autorisé.
export function envoyerPageVue(chemin) {
  if (!navigateurDisponible()) return
  const page = chemin ?? window.location.pathname + window.location.search
  if (!consentementDonne()) return
  if (!suiviAutorise({ pathname: page.split('?')[0] })) return
  chargerGtag()
  window.gtag('event', 'page_view', {
    page_path: page,
    page_location: window.location.origin + page,
    page_title: document.title,
  })
}

// --- Actions du bandeau ---

export function accepter() {
  if (!navigateurDisponible()) return
  enregistrerChoix('accepte')
  if (!suiviAutorise()) return
  chargerGtag()
  envoyerPageVue()
}

export function refuser() {
  if (!navigateurDisponible()) return
  enregistrerChoix('refuse')
  window[`ga-disable-${ID_GA}`] = true
}

// --- Revenir sur son choix ---

function supprimerCookiesGa() {
  const noms = document.cookie
    .split(';')
    .map((morceau) => morceau.split('=')[0].trim())
    .filter((nom) => nom === '_ga' || nom.startsWith('_ga_'))
  if (noms.length === 0) return

  const hote = window.location.hostname
  const parties = hote.split('.')
  const parent = parties.length > 2 ? parties.slice(-2).join('.') : hote
  const domaines = [...new Set([hote, `.${hote}`, parent, `.${parent}`])]
  const expire = 'expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'

  for (const nom of noms) {
    document.cookie = `${nom}=; ${expire}`
    for (const domaine of domaines) {
      document.cookie = `${nom}=; ${expire}; domain=${domaine}`
    }
  }
}

// Efface le choix, supprime les cookies _ga et coupe le suivi.
// Le bandeau doit ensuite réapparaître (choixValide() renvoie false).
export function reinitialiserChoix() {
  if (!navigateurDisponible()) return
  try {
    window.localStorage.removeItem(CLE_STOCKAGE)
  } catch {
    // rien à faire
  }
  supprimerCookiesGa()
  window[`ga-disable-${ID_GA}`] = true
}

// Pour le lien « Gérer les cookies » : réinitialise puis demande au bandeau de s'afficher.
export function rouvrirBandeau() {
  if (!navigateurDisponible()) return
  reinitialiserChoix()
  window.dispatchEvent(new Event(EVENEMENT_OUVRIR))
}

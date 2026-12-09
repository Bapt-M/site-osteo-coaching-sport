import { Suspense, lazy, useEffect } from 'react'
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import Home from './pages/Home'
import Histoire from './pages/Histoire'
import BilanOsteopathique from './pages/BilanOsteopathique'
import SuiviSportif from './pages/SuiviSportif'
import InterventionEntreprise from './pages/InterventionEntreprise'
import ProjetSportif from './pages/ProjetSportif'
import KinesportFurd from './pages/KinesportFurd'
import MentionsLegales from './pages/MentionsLegales'
import Navbar from './components/Navbar'
import ScrollManager from './components/ScrollManager'
import Footer from './components/Footer'
import BandeauCookies from './components/BandeauCookies'
import { initialiser, envoyerPageVue } from './lib/analytics'
import { ContenuProvider } from './content/ContenuProvider'
import useSeo from './hooks/useSeo'

// L'administration n'est chargée que si on s'y rend.
const Admin = lazy(() => import('./pages/Admin'))

/** L'administration a sa propre mise en page : ni barre de navigation, ni pied de page. */
function Site() {
  const location = useLocation()
  const admin = location.pathname.startsWith('/admin')
  useSeo()
  useEffect(() => initialiser(), [])
  useEffect(() => {
    envoyerPageVue(location.pathname + location.search)
  }, [location.pathname, location.search])
  return (
    <>
      {!admin && <Navbar />}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/histoire" element={<Histoire />} />
        <Route path="/bilan-osteopathique" element={<BilanOsteopathique />} />
        <Route path="/suivi-sportif" element={<SuiviSportif />} />
        <Route path="/intervention-entreprise" element={<InterventionEntreprise />} />
        <Route path="/projet-sportif" element={<ProjetSportif />} />
        <Route path="/kinesport-furd" element={<KinesportFurd />} />
        <Route path="/mentions-legales" element={<MentionsLegales />} />
        <Route path="/admin" element={
          <Suspense fallback={<div className="min-h-screen bg-green-deep" />}>
            <Admin />
          </Suspense>
        } />
      </Routes>
      {!admin && <Footer />}
      {!admin && <BandeauCookies />}
    </>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <ContenuProvider>
        <ScrollManager />
        <Site />
      </ContenuProvider>
    </BrowserRouter>
  )
}

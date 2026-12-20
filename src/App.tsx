import { useEffect } from 'react'
import { CartProvider } from './cart/cart'
import { loadLatestMenu, useMenuVersion } from './data/menu'
import { Hero } from './components/Hero'
import { Menu } from './components/Menu'
import { CartButton, CartDrawer, ContactButton, SideSuggestion } from './components/Cart'
import { Footer, Header, HowTo, Maison, Marquee, Visit } from './components/Sections'

export function App() {
  // La carte livrée s'affiche tout de suite ; la dernière version enregistrée en ligne la remplace dès qu'elle arrive.
  useMenuVersion()
  // Au retour sur l'onglet, la carte est relue : une modification faite entre-temps apparaît sans recharger.
  useEffect(() => {
    void loadLatestMenu()
    const onShow = () => document.visibilityState === 'visible' && void loadLatestMenu()
    document.addEventListener('visibilitychange', onShow)
    return () => document.removeEventListener('visibilitychange', onShow)
  }, [])
  return (
    <CartProvider>
      <a className="skip" href="#carte">
        Aller à la carte
      </a>
      <Header />
      <main>
        <Hero />
        <Marquee />
        <Menu />
        <Maison />
        <HowTo />
        <Visit />
      </main>
      <Footer />
      <SideSuggestion />
      <ContactButton />
      <CartButton />
      <CartDrawer />
    </CartProvider>
  )
}

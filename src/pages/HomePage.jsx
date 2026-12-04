import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ProductCard from '@/components/ui/ProductCard'
import { getPublicSession, subscribeToPublicSession } from '@/auth/publicSession'
import { categoryCardProps, fetchCategories, fetchProducts, fetchRecommendations, productCardProps } from '@/catalog/catalogApi'
import { categoryHref } from '@/catalog/categoryRoutes'
import { useDefaultProductImage } from '@/catalog/productImage'
import '@/scss/pages/HomePage.scss'

function SectionHeader({ title, actionLabel, href }) {
  return (
    <div className="ml-home__section-header">
      <h2>{title}</h2>
      <Link to={href}>{actionLabel}</Link>
    </div>
  )
}

function ProductSection({ title, products, href = '/productos' }) {
  return (
    <section className="ml-home__section">
      <SectionHeader title={title} actionLabel="Ver más" href={href} />
      <div className="ml-home__products-grid">
        {products.map((product) => <ProductCard key={product.id} {...productCardProps(product)} />)}
      </div>
    </section>
  )
}

export default function HomePage() {
  const [categories, setCategories] = useState([])
  const [recommended, setRecommended] = useState([])
  const [recent, setRecent] = useState([])
  const [personalized, setPersonalized] = useState(false)
  const [discoveryTitle, setDiscoveryTitle] = useState('Más populares')
  const [session, setSession] = useState(getPublicSession)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => subscribeToPublicSession(() => setSession(getPublicSession())), [])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    Promise.all([
      fetchCategories(controller.signal),
      fetchProducts({ page: 1, per_page: 8, sort: 'newest', available_only: 1 }, controller.signal),
      fetchProducts({ page: 1, per_page: 8, sort: 'popular', available_only: 1 }, controller.signal).catch(() => null),
      session ? fetchRecommendations(controller.signal).catch(() => null) : Promise.resolve(null),
    ]).then(([categoryPayload, recentPayload, popularPayload, recommendedPayload]) => {
      if (controller.signal.aborted) return
      const newest = recentPayload.data || []
      const recentProducts = newest.slice(0, 4)
      const recentIds = new Set(recentProducts.map((product) => product.id))
      const personalizedProducts = (recommendedPayload?.data || [])
        .filter((product) => !recentIds.has(product.id)).slice(0, 4)
      const popularProducts = (popularPayload?.data || [])
        .filter((product) => !recentIds.has(product.id))
      const recommendations = [...personalizedProducts]
      for (const product of popularProducts) {
        if (recommendations.length === 4) break
        if (!recommendations.some((candidate) => candidate.id === product.id)) recommendations.push(product)
      }
      setCategories((categoryPayload.data || []).slice(0, 6).map(categoryCardProps))
      setRecent(recentProducts)
      setPersonalized(personalizedProducts.length > 0)
      setDiscoveryTitle(popularProducts.length ? 'Más populares' : 'Más para explorar')
      setRecommended(recommendations.length ? recommendations : newest.slice(4, 8))
    }).catch((failure) => {
      if (!controller.signal.aborted) setError(failure.message)
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false)
    })
    return () => controller.abort()
  }, [retry, session])

  return (
    <main className="ml-home">
      <h1 className="ml-home__sr-only">Lixmar: encontrá todo lo que necesitás</h1>
      <div className="ml-home__content">
        <section className="ml-home__hero" aria-label="Encontrá todo lo que necesitás">
          <img src="/assets/home/banner-lix-hero.png" alt="Encontrá todo lo que necesitás en Lixmar" />
        </section>

        {loading && <p role="status">Cargando catálogo…</p>}
        {error && <div role="alert"><p>{error}</p><button type="button" onClick={() => setRetry((value) => value + 1)}>Reintentar</button></div>}
        {!loading && !error && <>
          <section className="ml-home__categories">
            <SectionHeader title="Explorá por categoría" actionLabel="Ver todas" href="/productos" />
            {categories.length ? <div className="ml-home__categories-grid">
              {categories.map((category) => (
                <Link key={category.id} className="ml-home__category-card" to={categoryHref(category)} aria-label={category.name}>
                  {category.image && <img src={category.image} alt="" loading="lazy" onError={useDefaultProductImage} />}
                  <span className="ml-home__category-name">{category.name}</span>
                </Link>
              ))}
            </div> : <p>Todavía no hay categorías disponibles.</p>}
          </section>
          {personalized && recommended.length > 0 && <ProductSection title="Recomendados para vos" products={recommended} />}
          {recent.length > 0 && <ProductSection title="Publicados recientemente" products={recent} href="/productos?sort=newest" />}
          {!personalized && recommended.length > 0 && <ProductSection title={discoveryTitle} products={recommended} href={discoveryTitle === 'Más populares' ? '/productos?sort=popular' : '/productos'} />}
          {recent.length === 0 && <p>Todavía no hay productos publicados.</p>}
        </>}

        <div className="ml-home__benefits" aria-label="Beneficios de Lixmar">
          <img src="/assets/home/benefits-lixmar.png" alt="Beneficios de comprar y vender con Lixmar" loading="lazy" />
        </div>
      </div>
    </main>
  )
}

import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { fetchCategories } from '@/catalog/catalogApi'
import { canonicalCategoryLocation, findCategoryById, findCategoryBySlug } from '@/catalog/categoryRoutes'
import NotFoundPage from '@/pages/NotFoundPage'
import SearchResultsPage from '@/pages/SearchResultsPage'

export default function ProductsPage() {
  const { categorySlug = '' } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const legacyCategoryId = searchParams.get('category_id') || ''
  const categoryKey = categorySlug
    ? `slug:${categorySlug}`
    : legacyCategoryId ? `id:${legacyCategoryId}` : ''
  const legacySearchKey = legacyCategoryId ? searchParams.toString() : ''
  const [retryCount, setRetryCount] = useState(0)
  const [resolution, setResolution] = useState({
    key: '',
    status: 'idle',
    category: null,
    error: '',
  })

  useEffect(() => {
    if (!categoryKey) return undefined

    const controller = new AbortController()
    setResolution({ key: categoryKey, status: 'loading', category: null, error: '' })

    fetchCategories(controller.signal).then((payload) => {
      if (controller.signal.aborted) return

      const category = categorySlug
        ? findCategoryBySlug(payload.data, categorySlug)
        : findCategoryById(payload.data, legacyCategoryId)

      if (!category) {
        setResolution({ key: categoryKey, status: 'not-found', category: null, error: '' })
        return
      }

      if (!categorySlug || legacyCategoryId) {
        const location = canonicalCategoryLocation(category, new URLSearchParams(legacySearchKey))
        navigate(location, { replace: true })
        return
      }

      setResolution({ key: categoryKey, status: 'ready', category, error: '' })
    }).catch((failure) => {
      if (!controller.signal.aborted) {
        setResolution({ key: categoryKey, status: 'error', category: null, error: failure.message })
      }
    })

    return () => controller.abort()
  }, [categoryKey, categorySlug, legacyCategoryId, legacySearchKey, navigate, retryCount])

  if (!categoryKey) return <SearchResultsPage catalogMode />

  const activeResolution = resolution.key === categoryKey
    ? resolution
    : { status: 'loading', category: null, error: '' }

  if (activeResolution.status === 'not-found') return <NotFoundPage />

  if (activeResolution.status !== 'ready') {
    return (
      <main className="lixmar-search">
        <div className="lixmar-search__shell">
          {activeResolution.status === 'error' ? (
            <div role="alert">
              <p>{activeResolution.error || 'No se pudo cargar la categoría.'}</p>
              <button type="button" onClick={() => setRetryCount((count) => count + 1)}>Reintentar</button>
            </div>
          ) : <p role="status">Cargando categoría…</p>}
        </div>
      </main>
    )
  }

  return <SearchResultsPage catalogMode categoryId={String(activeResolution.category.id)} />
}

import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { FaArrowDownWideShort, FaChevronRight, FaMagnifyingGlass, FaSliders } from 'react-icons/fa6'
import ProductCard from '@/components/ui/ProductCard'
import { fetchCategoryFilters, fetchProducts, hasCategoryConditionFilter, hasCategoryPriceFilter, productCardProps } from '@/catalog/catalogApi'
import { removeFilterChip, selectedFacetOptionIds, selectedFilterChips, selectedSingleFacetOptionId, selectSingleFacetOption, toggleFacetOption } from '@/catalog/filterParams'
import '@/scss/pages/SearchResultsPage.scss'

function CategoryFacetList({ filter, searchParams, setSearchParams }) {
  const key = `attr[${filter.code}]`
  const optionIds = filter.options.map((option) => option.id)
  const selectedIds = selectedFacetOptionIds(searchParams, key, optionIds)

  return (
    <ul className="lixmar-search__facet-options" aria-label={filter.name}>
      {filter.options.map((option) => {
        const optionValue = String(option.id)
        const selected = selectedIds.has(optionValue)

        return (
          <li key={option.id}>
            <button
              type="button"
              className={`lixmar-search__facet-option${selected ? ' is-selected' : ''}`}
              aria-pressed={selected}
              onClick={() => setSearchParams(toggleFacetOption(searchParams, key, optionValue, optionIds))}
            >
              {option.label || option.value}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

function SingleChoiceFacetList({ label, options, onSelect }) {
  return (
    <ul className="lixmar-search__facet-options" aria-label={label}>
      {options.map((option) => (
        <li key={option.value}>
          <button
            type="button"
            className="lixmar-search__facet-option"
            onClick={() => onSelect(option.value)}
          >
            {option.label}
          </button>
        </li>
      ))}
    </ul>
  )
}

export default function SearchResultsPage({ catalogMode = false, categoryId: resolvedCategoryId = '' }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const [categoryFilters, setCategoryFilters] = useState([])
  const [categoryFiltersFor, setCategoryFiltersFor] = useState('')
  const [categoryFiltersLoading, setCategoryFiltersLoading] = useState(false)
  const [categoryFiltersError, setCategoryFiltersError] = useState('')
  const [results, setResults] = useState([])
  const [total, setTotal] = useState(0)
  const [lastPage, setLastPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)
  const query = searchParams.get('q')?.trim() || ''
  const categoryId = String(resolvedCategoryId || searchParams.get('category_id') || '')
  const sort = searchParams.get('sort') || 'relevance'
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const searchKey = searchParams.toString()
  const title = query ? `Resultados para "${query}"` : catalogMode ? 'Todos los productos' : 'Resultados de búsqueda'
  const categoryProvidesConditionFilter = hasCategoryConditionFilter(categoryFilters)
  const categoryProvidesPriceFilter = hasCategoryPriceFilter(categoryFilters)
  const showFixedConditionFilter = !categoryProvidesConditionFilter
  const showFixedPriceFilter = !categoryProvidesPriceFilter
  const activeFilterChips = selectedFilterChips(searchParams, categoryFilters, {
    includeCondition: showFixedConditionFilter,
    includePrice: showFixedPriceFilter,
  })

  useEffect(() => {
    if (!categoryId) {
      setCategoryFilters([])
      setCategoryFiltersFor('')
      setCategoryFiltersError('')
      setCategoryFiltersLoading(false)
      return undefined
    }

    const controller = new AbortController()
    setCategoryFilters([])
    setCategoryFiltersFor('')
    setCategoryFiltersError('')
    setCategoryFiltersLoading(true)
    fetchCategoryFilters(categoryId, controller.signal).then((payload) => {
      if (!controller.signal.aborted) {
        setCategoryFilters(payload.data)
        setCategoryFiltersFor(categoryId)
      }
    }).catch((failure) => {
      if (!controller.signal.aborted) setCategoryFiltersError(failure.message)
    }).finally(() => {
      if (!controller.signal.aborted) setCategoryFiltersLoading(false)
    })
    return () => controller.abort()
  }, [categoryId])

  useEffect(() => {
    if (!categoryId || categoryFiltersFor !== categoryId) return

    const next = new URLSearchParams(searchKey)
    let changed = false

    if (categoryProvidesConditionFilter && next.has('condition')) {
      next.delete('condition')
      changed = true
    }

    if (categoryProvidesPriceFilter) {
      for (const key of ['min_price', 'max_price']) {
        if (next.has(key)) {
          next.delete(key)
          changed = true
        }
      }
    }

    if (changed) {
      next.delete('page')
      setSearchParams(next, { replace: true })
    }
  }, [categoryFiltersFor, categoryId, categoryProvidesConditionFilter, categoryProvidesPriceFilter, searchKey, setSearchParams])

  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams(searchKey)
    if (categoryId) params.set('category_id', categoryId)
    params.set('page', String(page))
    params.set('per_page', '20')
    setLoading(true)
    setError('')
    fetchProducts(params, controller.signal).then((payload) => {
      if (!controller.signal.aborted) {
        setResults(payload.data || [])
        setTotal(payload.total || 0)
        setLastPage(payload.last_page || 1)
      }
    }).catch((failure) => {
      if (!controller.signal.aborted) setError(failure.message)
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false)
    })
    return () => controller.abort()
  }, [categoryId, searchKey, page, retryCount])

  const updateFilter = (key, value) => {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value)
    else next.delete(key)
    next.delete('page')
    setSearchParams(next)
  }

  const updateCategoryAttribute = (code, value) => {
    const next = new URLSearchParams(searchParams)
    const key = `attr[${code}]`
    if (value) next.set(key, value)
    else next.delete(key)
    next.delete('page')
    setSearchParams(next)
  }

  const applyCategoryNumberFilter = (event, code) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const next = new URLSearchParams(searchParams)
    for (const bound of ['min', 'max']) {
      const key = `attr_${bound}[${code}]`
      const value = String(form.get(bound) || '').trim()
      if (value) next.set(key, value)
      else next.delete(key)
    }
    next.delete('page')
    setSearchParams(next)
  }

  const applyCategoryTextFilter = (event, code) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    updateCategoryAttribute(code, String(form.get('value') || '').trim())
  }

  const changePage = (nextPage) => {
    const next = new URLSearchParams(searchParams)
    next.set('page', String(nextPage))
    setSearchParams(next)
  }

  return (
    <main className="lixmar-search">
      <div className="lixmar-search__shell">
        <section className="lixmar-search__hero">
          <div className="lixmar-search__hero-copy">
            {!catalogMode && <p className="lixmar-search__eyebrow">Búsqueda</p>}
            {(!catalogMode || query) && <h1>{title}</h1>}
            <p className="lixmar-search__summary">{loading ? 'Buscando…' : `${total} productos encontrados`}</p>
            {activeFilterChips.length > 0 && (
              <section className="lixmar-search__selected-filters" aria-label="Filtros seleccionados">
                <ul>
                  {activeFilterChips.map((chip) => (
                    <li key={chip.id}>
                      <button
                        type="button"
                        className="lixmar-search__selected-filter"
                        aria-label={'Eliminar filtro ' + chip.description}
                        onClick={() => setSearchParams(removeFilterChip(searchParams, chip))}
                      >
                        <span>{chip.label}</span>
                        <span className="lixmar-search__selected-filter-remove" aria-hidden="true">×</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
          {!catalogMode && <Link to="/productos" className="lixmar-search__browse-link">Ver catálogo completo</Link>}
        </section>

        <section className="lixmar-search__layout">
          <aside className="lixmar-search__filters" aria-label="Filtros de búsqueda">
            {categoryId && categoryFiltersLoading && <p role="status">Cargando filtros de esta categoría…</p>}
            {categoryId && categoryFiltersError && <p role="alert">{categoryFiltersError}</p>}
            {categoryFilters.map((filter) => {
              const attributeKey = `attr[${filter.code}]`
              const selectedValue = searchParams.get(attributeKey)
              const optionIds = filter.options.map((option) => option.id)
              const selectedSingleOption = filter.type === 'select'
                && filter.selection_mode !== 'multiple'
                && Boolean(selectedSingleFacetOptionId(searchParams, attributeKey, optionIds))
              const selectedBooleanOption = filter.type === 'boolean'
                && (selectedValue === 'true' || selectedValue === 'false')

              if (selectedSingleOption || selectedBooleanOption) return null

              return (
                <div className="lixmar-search__filter-group" key={filter.id}>
                  <h2>{filter.name}</h2>
                  {filter.type === 'select' && filter.selection_mode === 'multiple' && (
                    <CategoryFacetList
                      filter={filter}
                      searchParams={searchParams}
                      setSearchParams={setSearchParams}
                    />
                  )}
                  {filter.type === 'select' && filter.selection_mode !== 'multiple' && (
                    <SingleChoiceFacetList
                      label={filter.name}
                      options={filter.options.map((option) => ({
                        value: String(option.id),
                        label: option.label || option.value,
                      }))}
                      onSelect={(value) => setSearchParams(selectSingleFacetOption(searchParams, attributeKey, value, optionIds))}
                    />
                  )}
                  {filter.type === 'boolean' && (
                    <SingleChoiceFacetList
                      label={filter.name}
                      options={[{ value: 'true', label: 'Sí' }, { value: 'false', label: 'No' }]}
                      onSelect={(value) => updateCategoryAttribute(filter.code, value)}
                    />
                  )}
                  {filter.type === 'text' && (
                    <form
                      key={`${filter.code}-${searchParams.get(`attr[${filter.code}]`)}`}
                      className="lixmar-search__attribute-range lixmar-search__attribute-range--text"
                      onSubmit={(event) => applyCategoryTextFilter(event, filter.code)}
                    >
                      <input
                        type="search"
                        name="value"
                        placeholder={filter.name}
                        aria-label={filter.name}
                        defaultValue={searchParams.get(`attr[${filter.code}]`) || ''}
                      />
                      <button type="submit" aria-label={`Aplicar filtro ${filter.name}`}>
                        <FaChevronRight aria-hidden="true" size={12} />
                      </button>
                    </form>
                  )}
                  {filter.type === 'number' && (
                    <form
                      key={`${filter.code}-${searchParams.get(`attr_min[${filter.code}]`)}-${searchParams.get(`attr_max[${filter.code}]`)}`}
                      className="lixmar-search__attribute-range lixmar-search__attribute-range--bounds"
                      onSubmit={(event) => applyCategoryNumberFilter(event, filter.code)}
                    >
                      <input type="number" name="min" step="any" placeholder="Desde" aria-label={`${filter.name}: desde`} defaultValue={searchParams.get(`attr_min[${filter.code}]`) || ''} />
                      <input type="number" name="max" step="any" placeholder="Hasta" aria-label={`${filter.name}: hasta`} defaultValue={searchParams.get(`attr_max[${filter.code}]`) || ''} />
                      <button type="submit">Aplicar</button>
                    </form>
                  )}
                </div>
              )
            })}
            {showFixedPriceFilter && (
              <div className="lixmar-search__filter-group">
                <h2>Precio</h2>
                <form className="lixmar-search__attribute-range lixmar-search__attribute-range--bounds lixmar-search__attribute-range--inline-action" key={`${searchParams.get('min_price')}-${searchParams.get('max_price')}`} onSubmit={(event) => {
                  event.preventDefault()
                  const form = new FormData(event.currentTarget)
                  const next = new URLSearchParams(searchParams)
                  for (const field of ['min_price', 'max_price']) {
                    const value = String(form.get(field) || '').trim()
                    if (value) next.set(field, value)
                    else next.delete(field)
                  }
                  next.delete('page')
                  setSearchParams(next)
                }}>
                  <input type="number" name="min_price" min="0" step="0.01" placeholder="Desde" aria-label="Precio desde" defaultValue={searchParams.get('min_price') || ''} />
                  <input type="number" name="max_price" min="0" step="0.01" placeholder="Hasta" aria-label="Precio hasta" defaultValue={searchParams.get('max_price') || ''} />
                  <button type="submit" aria-label="Aplicar filtro de precio">
                    <FaChevronRight aria-hidden="true" size={12} />
                  </button>
                </form>
              </div>
            )}
            {showFixedConditionFilter && !['new', 'used'].includes(searchParams.get('condition')) && (
              <div className="lixmar-search__filter-group">
                <h2>Estado</h2>
                <SingleChoiceFacetList
                  label="Estado del producto"
                  options={[{ value: 'new', label: 'Nuevo' }, { value: 'used', label: 'Usado' }]}
                  onSelect={(value) => updateFilter('condition', value)}
                />
              </div>
            )}
          </aside>

          <section className="lixmar-search__results" aria-label={title}>
            <div className="lixmar-search__toolbar">
              <div className="lixmar-search__toolbar-label"><FaMagnifyingGlass size={14} /><span>{query || 'Todos los productos'}</span></div>
              <label className="lixmar-search__sort">
                <FaArrowDownWideShort size={14} /><span>Ordenar</span>
                <select value={sort} onChange={(event) => updateFilter('sort', event.target.value)}>
                  <option value="relevance">Relevancia</option>
                  <option value="price_asc">Menor precio</option>
                  <option value="price_desc">Mayor precio</option>
                  <option value="newest">Más recientes</option>
                  <option value="popular">Más populares</option>
                </select>
              </label>
            </div>
            {loading && <p role="status">Cargando resultados…</p>}
            {error && <div role="alert"><p>{error}</p><button type="button" onClick={() => setRetryCount((count) => count + 1)}>Reintentar</button></div>}
            {!loading && !error && results.length > 0 && (
              <div className="lixmar-search__grid">
                {results.map((product) => (
                  <ProductCard key={product.id} {...productCardProps(product)} />
                ))}
              </div>
            )}
            {!loading && !error && results.length === 0 && (
              <div className="lixmar-search__empty"><FaSliders size={26} /><h2>No encontramos resultados</h2><p>Probá con otra búsqueda o revisá los filtros seleccionados.</p></div>
            )}
            {!loading && !error && lastPage > 1 && (
              <nav aria-label="Páginas de resultados">
                <button type="button" disabled={page <= 1} onClick={() => changePage(page - 1)}>Anterior</button>
                <span> Página {page} de {lastPage} </span>
                <button type="button" disabled={page >= lastPage} onClick={() => changePage(page + 1)}>Siguiente</button>
              </nav>
            )}
          </section>
        </section>
      </div>
    </main>
  )
}

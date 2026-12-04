async function catalogJson(path, signal, notFoundMessage = 'Producto no disponible.') {
  const response = await fetch(path, {
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
    signal,
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    const message = response.status === 404 ? notFoundMessage
      : response.status >= 500 ? 'El catálogo no está disponible. Intentá de nuevo más tarde.'
        : payload.message || 'No se pudo cargar el catálogo.'
    const error = new Error(message)
    error.status = response.status
    throw error
  }
  return payload
}

function validProduct(product) {
  return product && Number.isInteger(Number(product.id)) && Number(product.id) > 0
    && typeof product.title === 'string' && product.title.trim() !== ''
    && Number.isFinite(Number(product.price))
    && typeof product.currency === 'string' && product.currency.length === 3
}

export async function fetchProducts(params = {}, signal) {
  const query = new URLSearchParams(params)
  const payload = await catalogJson(`/api/v1/catalog/search?${query}`, signal)
  if (!Array.isArray(payload.data) || !payload.data.every(validProduct)
    || !Number.isInteger(Number(payload.total)) || !Number.isInteger(Number(payload.last_page))) {
    throw new Error('La respuesta del catálogo no tiene el formato esperado.')
  }
  return payload
}

export async function fetchRecommendations(signal) {
  const payload = await catalogJson('/api/v1/catalog/recommendations', signal)
  if (!Array.isArray(payload.data) || !payload.data.every(validProduct)) {
    throw new Error('La respuesta de recomendaciones no tiene el formato esperado.')
  }
  return payload
}

export async function fetchCategories(signal) {
  const payload = await catalogJson('/api/v1/public/catalog/categories', signal)
  if (!Array.isArray(payload.data)) throw new Error('La respuesta de categorías no tiene el formato esperado.')
  return payload
}

function validCategoryFilter(filter) {
  return filter && Number.isInteger(Number(filter.id)) && Number(filter.id) > 0
    && typeof filter.name === 'string' && filter.name.trim() !== ''
    && typeof filter.code === 'string' && filter.code.trim() !== ''
    && ['select', 'number', 'boolean', 'text'].includes(filter.type)
    && (filter.selection_mode === undefined
      || (filter.type === 'select' && ['single', 'multiple'].includes(filter.selection_mode)))
    && Array.isArray(filter.options)
    && filter.options.every((option) => Number.isInteger(Number(option.id))
      && Number(option.id) > 0 && typeof option.value === 'string')
}

const CATEGORY_CONDITION_CODES = new Set(['condition', 'estado', 'condicion'])
const CATEGORY_PRICE_CODES = new Set(['price', 'precio'])

function hasCategoryFilterCode(filters, codes) {
  return Array.isArray(filters) && filters.some((filter) => (
    typeof filter?.code === 'string'
    && codes.has(filter.code.trim().toLowerCase())
  ))
}

export function hasCategoryConditionFilter(filters) {
  return hasCategoryFilterCode(filters, CATEGORY_CONDITION_CODES)
}

export function hasCategoryPriceFilter(filters) {
  return hasCategoryFilterCode(filters, CATEGORY_PRICE_CODES)
}

export async function fetchCategoryFilters(categoryId, signal) {
  if (!Number.isInteger(Number(categoryId)) || Number(categoryId) < 1) {
    throw new Error('La categoría no es válida.')
  }

  const payload = await catalogJson(
    `/api/v1/public/catalog/categories/${encodeURIComponent(categoryId)}/filters`,
    signal,
    'No se encontraron filtros para esta categoría.',
  )
  if (!Array.isArray(payload.data) || !payload.data.every(validCategoryFilter)) {
    throw new Error('Los filtros de la categoría no tienen el formato esperado.')
  }
  return payload
}

export async function fetchProduct(id, signal) {
  const payload = await catalogJson(`/api/v1/catalog/products/${encodeURIComponent(id)}`, signal)
  if (!validProduct(payload.data)) throw new Error('La respuesta del producto no tiene el formato esperado.')
  return payload
}

export async function recordProductView(id, signal) {
  const response = await fetch(`/api/v1/catalog/products/${encodeURIComponent(id)}/view`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ source: 'browse' }),
    signal,
  })
  if (!response.ok) throw new Error('No se pudo registrar la visita.')
}

export function productCardProps(product) {
  return {
    id: product.id,
    title: product.title,
    price: Number(product.price),
    currency: product.currency || 'ARS',
    image: product.primary_image?.thumbnail_url || product.primary_image?.url,
  }
}

export function categoryCardProps(category) {
  return {
    id: category.id,
    name: category.name,
    slug: typeof category.slug === 'string' ? category.slug : '',
    image: category.assets?.banner?.url || category.assets?.logo?.url || null,
  }
}

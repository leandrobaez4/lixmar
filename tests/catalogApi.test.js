import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { categoryCardProps, fetchCategoryFilters, fetchProduct, fetchProducts, fetchRecommendations, hasCategoryConditionFilter, hasCategoryPriceFilter, recordProductView } from '../src/catalog/catalogApi.js'
import { accountRequest } from '../src/account/accountApi.js'

const originalFetch = globalThis.fetch
afterEach(() => { globalThis.fetch = originalFetch })

function jsonResponse(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body }
}

test('catalog search uses filters and accepts the product contract returned by the API', async () => {
  let requestedUrl
  globalThis.fetch = async (url) => {
    requestedUrl = url
    return jsonResponse({ data: [{ id: 31, title: 'Teléfono', price: '150.00', currency: 'ARS' }], total: 1, last_page: 1 })
  }
  const payload = await fetchProducts({ category_id: 7, page: 2 })
  assert.equal(payload.data[0].id, 31)
  assert.match(requestedUrl, /category_id=7/)
  assert.match(requestedUrl, /page=2/)
})

test('recommendations use the authenticated catalog endpoint and validate products', async () => {
  let requestedUrl
  let credentials
  globalThis.fetch = async (url, options) => {
    requestedUrl = url
    credentials = options.credentials
    return jsonResponse({ data: [{ id: 31, title: 'Teléfono', price: '150.00', currency: 'ARS' }] })
  }

  const payload = await fetchRecommendations()
  assert.equal(requestedUrl, '/api/v1/catalog/recommendations')
  assert.equal(credentials, 'same-origin')
  assert.equal(payload.data[0].id, 31)
})

test('product detail view records a public browse event', async () => {
  let request
  globalThis.fetch = async (url, options) => {
    request = { url, options }
    return jsonResponse({ success: true })
  }

  await recordProductView(31)
  assert.equal(request.url, '/api/v1/catalog/products/31/view')
  assert.equal(request.options.method, 'POST')
  assert.equal(request.options.credentials, 'same-origin')
  assert.deepEqual(JSON.parse(request.options.body), { source: 'browse' })
})

test('category cards preserve the canonical backend slug for friendly links', () => {
  const props = categoryCardProps({
    id: 116,
    name: 'Bebidas',
    slug: 'alimentos-y-bebidas-bebidas',
    assets: {},
  })

  assert.equal(props.slug, 'alimentos-y-bebidas-bebidas')
})

test('malformed catalog responses fail at the API boundary', async () => {
  globalThis.fetch = async () => jsonResponse({ data: [{ id: 31, title: 'Teléfono', currency: 'ARS' }], total: 1, last_page: 1 })
  await assert.rejects(fetchProducts({ page: 1 }), /formato esperado/)
})

test('category filters use the public storefront endpoint and accept its bounded contract', async () => {
  let requestedUrl
  let credentials
  globalThis.fetch = async (url, options) => {
    requestedUrl = url
    credentials = options.credentials
    return jsonResponse({ data: [
      { id: 3, name: 'Marca', code: 'brand', type: 'select', options: [{ id: 8, value: 'toyota', label: 'Toyota' }] },
      { id: 4, name: 'Año', code: 'year', type: 'number', options: [] },
      { id: 5, name: 'Aire acondicionado', code: 'air_conditioning', type: 'boolean', options: [] },
      { id: 6, name: 'Modelo', code: 'model', type: 'text', options: [] },
    ] })
  }

  const payload = await fetchCategoryFilters(7)

  assert.match(requestedUrl, /\/api\/v1\/public\/catalog\/categories\/7\/filters$/)
  assert.equal(credentials, 'same-origin')
  assert.deepEqual(payload.data.map((filter) => filter.code), ['brand', 'year', 'air_conditioning', 'model'])
  assert.equal(payload.data[0].code, 'brand')
  assert.equal(payload.data[0].options[0].id, 8)
  assert.equal(payload.data[2].type, 'boolean')
})

test('malformed public category filter response is rejected', async () => {
  globalThis.fetch = async () => jsonResponse({ data: null })
  await assert.rejects(fetchCategoryFilters(7), /formato esperado/)
})

test('category filters preserve multichoice selection metadata', async () => {
  globalThis.fetch = async () => jsonResponse({ data: [{
    id: 96,
    name: 'Modelo',
    code: 'modelo_auto',
    type: 'select',
    selection_mode: 'multiple',
    options: [{ id: 290, value: 'peugeot', label: 'Peugeot' }],
  }] })

  const payload = await fetchCategoryFilters(105)

  assert.equal(payload.data[0].selection_mode, 'multiple')
})

test('admin category form payload is not accepted as the public filter contract', async () => {
  globalThis.fetch = async () => jsonResponse({ data: [
    { id: 1, custom_field: { id: 3, name: 'Marca', code: 'brand', type: 'select', is_filterable: true, options: [] } },
  ] })
  await assert.rejects(fetchCategoryFilters(7), /formato esperado/)
})

test('category condition metadata replaces the fixed storefront condition filter', () => {
  assert.equal(hasCategoryConditionFilter([
    { id: 10, name: 'Estado', code: 'estado', type: 'select', options: [] },
  ]), true)
  assert.equal(hasCategoryConditionFilter([
    { id: 9, name: 'Color', code: 'color', type: 'select', options: [] },
  ]), false)
  assert.equal(hasCategoryConditionFilter(null), false)
})

test('category price metadata replaces the fixed storefront price filter', () => {
  assert.equal(hasCategoryPriceFilter([
    { id: 12, name: 'Precio', code: 'precio', type: 'number', options: [] },
  ]), true)
  assert.equal(hasCategoryPriceFilter([
    { id: 9, name: 'Color', code: 'color', type: 'select', options: [] },
  ]), false)
})

test('missing product returns an actionable 404 instead of fictitious data', async () => {
  globalThis.fetch = async () => jsonResponse({}, 404)
  await assert.rejects(fetchProduct(999), /Producto no disponible/)
})

test('catalog server errors do not expose database details', async () => {
  globalThis.fetch = async () => jsonResponse({ message: 'SQLSTATE[42703]: internal query' }, 500)
  await assert.rejects(fetchProducts(), (error) => error.status === 500
    && /catálogo no está disponible/.test(error.message)
    && !/SQLSTATE/.test(error.message))
})

test('expired account session is surfaced before rendering orders', async () => {
  globalThis.fetch = async () => jsonResponse({}, 401)
  await assert.rejects(accountRequest('/orders'), (error) => error.status === 401 && /sesión venció/.test(error.message))
})

test('concurrent account reads share one request without letting an aborted consumer cancel it', async () => {
  let resolveFetch
  let fetchCount = 0
  globalThis.fetch = () => {
    fetchCount += 1
    return new Promise((resolve) => { resolveFetch = resolve })
  }

  const controller = new AbortController()
  const abandoned = accountRequest('/catalog/products/mine?page=1', { signal: controller.signal })
  const active = accountRequest('/catalog/products/mine?page=1')
  controller.abort()
  resolveFetch(jsonResponse({ data: [] }))

  await assert.rejects(abandoned, (error) => error.name === 'AbortError')
  assert.deepEqual(await active, { data: [] })
  assert.equal(fetchCount, 1)
})

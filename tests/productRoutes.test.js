import assert from 'node:assert/strict'
import { test } from 'node:test'
import { productHref, productIdFromPath, productSlug } from '../src/catalog/productRoutes.js'

test('product slug normalizes accents, punctuation, spacing, and decimals', () => {
  assert.equal(
    productSlug('[DEMO] Audífonos Inalámbricos Hitunes3 Ugreen Bluetooth 5.3 Earbuds Color Negro'),
    'demo-audifonos-inalambricos-hitunes3-ugreen-bluetooth-5-3-earbuds-color-negro',
  )
})

test('product href keeps the title readable and the stable id out of query params', () => {
  const product = {
    id: 3,
    title: '[DEMO] Audífonos Inalámbricos Hitunes3 Ugreen Bluetooth 5.3 Earbuds Color Negro',
  }

  assert.equal(
    productHref(product),
    '/demo-audifonos-inalambricos-hitunes3-ugreen-bluetooth-5-3-earbuds-color-negro-3',
  )
  assert.equal(
    productHref(product, { purchase: true }),
    '/comprar/demo-audifonos-inalambricos-hitunes3-ugreen-bluetooth-5-3-earbuds-color-negro-3',
  )
  assert.equal(productIdFromPath(productHref(product).slice(1)), '3')
})

test('product href rejects invalid ids and keeps an accessible fallback slug', () => {
  assert.equal(productHref({ id: 'invalid', title: 'Auriculares' }), '/productos')
  assert.equal(productHref({ id: 8, title: '' }), '/item-8')
  assert.equal(productIdFromPath('ruta-sin-id'), '')
  assert.equal(productIdFromPath('item-0'), '')
  assert.equal(productIdFromPath('item-03'), '')
  assert.equal(productIdFromPath('item--3'), '')
  assert.equal(productIdFromPath('playstation-5-3'), '3')
})

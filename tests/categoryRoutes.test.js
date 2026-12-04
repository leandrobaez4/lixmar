import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  canonicalCategoryLocation,
  categoryHref,
  findCategoryById,
  findCategoryBySlug,
  flattenCategories,
} from '../src/catalog/categoryRoutes.js'

const categories = [{
  id: 114,
  name: 'Alimentos y Bebidas',
  slug: 'alimentos-y-bebidas',
  children: [{
    id: 116,
    name: 'Bebidas',
    slug: 'alimentos-y-bebidas-bebidas',
  }],
}]

test('category routes resolve root and nested categories by canonical slug or id', () => {
  assert.deepEqual(flattenCategories(categories).map(({ id }) => id), [114, 116])
  assert.equal(findCategoryBySlug(categories, 'alimentos-y-bebidas')?.id, 114)
  assert.equal(findCategoryBySlug(categories, 'alimentos-y-bebidas-bebidas')?.id, 116)
  assert.equal(findCategoryById(categories, '116')?.slug, 'alimentos-y-bebidas-bebidas')
})

test('category href uses the backend slug and rejects malformed route values', () => {
  assert.equal(categoryHref(categories[0].children[0]), '/productos/alimentos-y-bebidas-bebidas')
  assert.equal(categoryHref({ id: 116, slug: 'Bebidas con espacios' }), '/productos')
  assert.equal(findCategoryBySlug(categories, '../bebidas'), null)
  assert.equal(findCategoryById(categories, 'not-an-id'), null)
})

test('legacy category URL becomes canonical while preserving its other filters', () => {
  const location = canonicalCategoryLocation(
    categories[0].children[0],
    new URLSearchParams('category_id=116&condition=new&sort=newest&page=2'),
  )

  assert.deepEqual(location, {
    pathname: '/productos/alimentos-y-bebidas-bebidas',
    search: '?condition=new&sort=newest&page=2',
  })
})

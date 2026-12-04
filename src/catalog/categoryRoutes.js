const CATEGORY_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function categoryHref(category) {
  const slug = typeof category?.slug === 'string' ? category.slug.trim() : ''

  return CATEGORY_SLUG_PATTERN.test(slug)
    ? `/productos/${encodeURIComponent(slug)}`
    : '/productos'
}

export function flattenCategories(categories) {
  if (!Array.isArray(categories)) return []

  const flattened = []
  const pending = [...categories].reverse()
  const visited = new Set()

  while (pending.length > 0) {
    const category = pending.pop()
    if (!category || typeof category !== 'object' || visited.has(category)) continue

    visited.add(category)
    flattened.push(category)

    if (Array.isArray(category.children)) {
      for (let index = category.children.length - 1; index >= 0; index -= 1) {
        pending.push(category.children[index])
      }
    }
  }

  return flattened
}

export function findCategoryBySlug(categories, slug) {
  const normalizedSlug = typeof slug === 'string' ? slug.trim() : ''
  if (!CATEGORY_SLUG_PATTERN.test(normalizedSlug)) return null

  return flattenCategories(categories).find((category) => category.slug === normalizedSlug) || null
}

export function findCategoryById(categories, id) {
  const normalizedId = String(id || '')
  if (!/^[1-9]\d*$/.test(normalizedId)) return null

  return flattenCategories(categories).find((category) => String(category.id) === normalizedId) || null
}

export function canonicalCategoryLocation(category, searchParams = new URLSearchParams()) {
  const pathname = categoryHref(category)
  const next = new URLSearchParams(searchParams)
  next.delete('category_id')
  const query = next.toString()

  return { pathname, search: query ? `?${query}` : '' }
}

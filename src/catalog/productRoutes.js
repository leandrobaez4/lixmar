const MAX_PRODUCT_SLUG_LENGTH = 120

export function productSlug(title) {
  const slug = String(title || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_PRODUCT_SLUG_LENGTH)
    .replace(/-+$/g, '')

  return slug || 'item'
}

export function productHref(product, { purchase = false } = {}) {
  const id = String(product?.id || '')
  if (!/^[1-9]\d*$/.test(id)) return '/productos'

  const productPath = `${encodeURIComponent(productSlug(product?.title))}-${id}`
  return purchase ? `/comprar/${productPath}` : `/${productPath}`
}

export function productIdFromPath(path) {
  const match = String(path || '').match(/^([a-z0-9]+(?:-[a-z0-9]+)*)-([1-9]\d*)$/)

  return match?.[2] || ''
}

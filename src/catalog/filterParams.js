function canonicalOptionIds(optionIds) {
  const seen = new Set()

  return optionIds
    .map((optionId) => String(optionId))
    .filter((optionId) => /^[1-9]\d*$/.test(optionId))
    .filter((optionId) => {
      if (seen.has(optionId)) return false
      seen.add(optionId)
      return true
    })
}

export function selectedFacetOptionIds(searchParams, key, optionIds) {
  const allowed = new Set(canonicalOptionIds(optionIds))
  const selected = searchParams
    .getAll(key)
    .flatMap((value) => value.split(','))
    .map((optionId) => optionId.trim())
    .filter((optionId) => allowed.has(optionId))

  return new Set(selected)
}

export function selectedSingleFacetOptionId(searchParams, key, optionIds) {
  const selectedId = searchParams.get(key)

  return canonicalOptionIds(optionIds).includes(selectedId) ? selectedId : null
}

export function selectSingleFacetOption(searchParams, key, optionId, optionIds) {
  const next = new URLSearchParams(searchParams)
  const normalizedOptionId = String(optionId)

  if (!canonicalOptionIds(optionIds).includes(normalizedOptionId)) return next

  next.set(key, normalizedOptionId)
  next.delete('page')

  return next
}

export function toggleFacetOption(searchParams, key, optionId, optionIds) {
  const next = new URLSearchParams(searchParams)
  const orderedOptionIds = canonicalOptionIds(optionIds)
  const normalizedOptionId = String(optionId)

  if (!orderedOptionIds.includes(normalizedOptionId)) return next

  const selected = selectedFacetOptionIds(next, key, orderedOptionIds)
  if (selected.has(normalizedOptionId)) selected.delete(normalizedOptionId)
  else selected.add(normalizedOptionId)

  const values = orderedOptionIds.filter((id) => selected.has(id))
  if (values.length > 0) next.set(key, values.join(','))
  else next.delete(key)
  next.delete('page')

  return next
}

const priceNumberFormatter = new Intl.NumberFormat('es-AR', {
  maximumFractionDigits: 20,
})

function scalarChip(id, label, key, description = label, keys = [key]) {
  return { id, label, key, keys, description }
}

function rangeLabel(minValue, maxValue, formatValue = (value) => value) {
  if (minValue && maxValue) return formatValue(minValue) + ' a ' + formatValue(maxValue)
  if (minValue) return 'Desde ' + formatValue(minValue)

  return 'Hasta ' + formatValue(maxValue)
}

function formatPriceValue(value) {
  const numericValue = Number(value)

  return Number.isFinite(numericValue) ? priceNumberFormatter.format(numericValue) : value
}

export function selectedFilterChips(
  searchParams,
  filters,
  { includeCondition = true, includePrice = true } = {},
) {
  const chips = []

  for (const filter of Array.isArray(filters) ? filters : []) {
    const key = 'attr[' + filter.code + ']'

    if (filter.type === 'select') {
      const optionIds = canonicalOptionIds(filter.options.map((option) => option.id))

      if (filter.selection_mode === 'multiple') {
        const selectedIds = selectedFacetOptionIds(searchParams, key, optionIds)

        for (const option of filter.options) {
          const optionId = String(option.id)
          if (!selectedIds.has(optionId)) continue

          const label = option.label || option.value
          chips.push({
            id: key + ':' + optionId,
            label,
            key,
            description: filter.name + ': ' + label,
            value: optionId,
            optionIds,
          })
        }
      } else {
        const selectedId = selectedSingleFacetOptionId(searchParams, key, optionIds)
        const option = filter.options.find(({ id }) => String(id) === selectedId)
        if (option) {
          const label = option.label || option.value
          chips.push(scalarChip(key, label, key, filter.name + ': ' + label))
        }
      }

      continue
    }

    if (filter.type === 'boolean') {
      const value = searchParams.get(key)
      if (value === 'true' || value === 'false') {
        const label = value === 'true' ? 'Sí' : 'No'
        chips.push(scalarChip(key, filter.name + ': ' + label, key))
      }
      continue
    }

    if (filter.type === 'text') {
      const value = searchParams.get(key)?.trim()
      if (value) chips.push(scalarChip(key, value, key, filter.name + ': ' + value))
      continue
    }

    if (filter.type === 'number') {
      const minKey = 'attr_min[' + filter.code + ']'
      const maxKey = 'attr_max[' + filter.code + ']'
      const minValue = searchParams.get(minKey)?.trim()
      const maxValue = searchParams.get(maxKey)?.trim()

      if (minValue || maxValue) {
        const label = rangeLabel(minValue, maxValue)
        const keys = [minValue && minKey, maxValue && maxKey].filter(Boolean)
        chips.push(scalarChip(
          minKey + '|' + maxKey,
          label,
          keys[0],
          filter.name + ': ' + label,
          keys,
        ))
      }
    }
  }

  if (includeCondition) {
    const condition = searchParams.get('condition')
    const conditionLabel = { new: 'Nuevo', used: 'Usado' }[condition]
    if (conditionLabel) chips.push(scalarChip('condition', conditionLabel, 'condition', 'Estado: ' + conditionLabel))
  }

  if (includePrice) {
    const minValue = searchParams.get('min_price')?.trim()
    const maxValue = searchParams.get('max_price')?.trim()

    if (minValue || maxValue) {
      const label = rangeLabel(minValue, maxValue, formatPriceValue)
      const keys = [minValue && 'min_price', maxValue && 'max_price'].filter(Boolean)
      chips.push(scalarChip(
        'price-range',
        label,
        keys[0],
        'Precio: ' + label,
        keys,
      ))
    }
  }

  return chips
}

export function removeFilterChip(searchParams, chip) {
  const next = new URLSearchParams(searchParams)

  if (!chip || typeof chip.key !== 'string') return next

  if (chip.value && Array.isArray(chip.optionIds)) {
    if (!next.has(chip.key)) return next

    const selected = selectedFacetOptionIds(next, chip.key, chip.optionIds)
    if (!selected.has(String(chip.value))) return next

    return toggleFacetOption(next, chip.key, chip.value, chip.optionIds)
  }

  const keys = Array.isArray(chip.keys) && chip.keys.length > 0 ? chip.keys : [chip.key]
  if (!keys.some((key) => next.has(key))) return next

  for (const key of keys) next.delete(key)
  next.delete('page')

  return next
}

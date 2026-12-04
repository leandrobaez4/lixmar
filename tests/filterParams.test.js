import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  removeFilterChip,
  selectSingleFacetOption,
  selectedFacetOptionIds,
  selectedFilterChips,
  selectedSingleFacetOptionId,
  toggleFacetOption,
} from '../src/catalog/filterParams.js'

test('multichoice facet selections are parsed, bounded, and deduplicated', () => {
  const params = new URLSearchParams('attr%5Bmodelo_auto%5D=291%2Cinvalid%2C290%2C291%2C999&attr%5Bmodelo_auto%5D=290')
  const selected = selectedFacetOptionIds(params, 'attr[modelo_auto]', [290, 291])

  assert.deepEqual([...selected], ['291', '290'])
})

test('multichoice facet toggles preserve option order and unrelated filters', () => {
  const params = new URLSearchParams('category_id=105&page=3&attr%5Bmodelo_auto%5D=291')
  const next = toggleFacetOption(params, 'attr[modelo_auto]', 290, [290, 291])

  assert.equal(params.get('attr[modelo_auto]'), '291')
  assert.equal(params.get('page'), '3')
  assert.equal(next.get('attr[modelo_auto]'), '290,291')
  assert.equal(next.get('category_id'), '105')
  assert.equal(next.has('page'), false)
})

test('multichoice facet removes only the clicked option and clears the final value', () => {
  const params = new URLSearchParams('attr%5Bmodelo_auto%5D=290%2C291')
  const oneLeft = toggleFacetOption(params, 'attr[modelo_auto]', 290, [290, 291])
  const empty = toggleFacetOption(oneLeft, 'attr[modelo_auto]', 291, [290, 291])

  assert.equal(oneLeft.get('attr[modelo_auto]'), '291')
  assert.equal(empty.has('attr[modelo_auto]'), false)
})

test('single-choice facet replaces its value, preserves unrelated filters, and resets pagination', () => {
  const params = new URLSearchParams('category_id=116&page=3&attr%5Bmarca%5D=10')
  const next = selectSingleFacetOption(params, 'attr[marca]', 20, [10, 20])

  assert.equal(params.get('attr[marca]'), '10')
  assert.equal(next.get('attr[marca]'), '20')
  assert.equal(next.get('category_id'), '116')
  assert.equal(next.has('page'), false)
  assert.equal(selectedSingleFacetOptionId(next, 'attr[marca]', [10, 20]), '20')
})

test('an unknown single-choice option does not count as selected or change the URL', () => {
  const params = new URLSearchParams('category_id=116&page=3&attr%5Bmarca%5D=999')
  const next = selectSingleFacetOption(params, 'attr[marca]', 999, [10, 20])

  assert.equal(selectedSingleFacetOptionId(params, 'attr[marca]', [10, 20]), null)
  assert.equal(next.toString(), params.toString())
})

test('selected filter chips include one chip for each selected multichoice option', () => {
  const filters = [{
    id: 96,
    name: 'Modelo',
    code: 'modelo_auto',
    type: 'select',
    selection_mode: 'multiple',
    options: [
      { id: 290, value: 'peugeot', label: 'Peugeot' },
      { id: 291, value: 'tesla', label: 'Tesla' },
      { id: 292, value: 'ford', label: 'Ford' },
    ],
  }]
  const params = new URLSearchParams('attr%5Bmodelo_auto%5D=291%2C290%2C999')
  const chips = selectedFilterChips(params, filters, { includeCondition: false, includePrice: false })

  assert.deepEqual(chips.map(({ label }) => label), ['Peugeot', 'Tesla'])
  assert.deepEqual(chips.map(({ description }) => description), ['Modelo: Peugeot', 'Modelo: Tesla'])
})

test('selected filter chips cover scalar, boolean, text, ranges, condition, and price', () => {
  const filters = [
    {
      id: 1,
      name: 'Marca',
      code: 'marca',
      type: 'select',
      selection_mode: 'single',
      options: [{ id: 10, value: 'sony', label: 'Sony' }],
    },
    { id: 2, name: 'Con garantía', code: 'garantia', type: 'boolean', options: [] },
    { id: 3, name: 'Modelo', code: 'modelo', type: 'text', options: [] },
    { id: 4, name: 'Año', code: 'anio', type: 'number', options: [] },
  ]
  const params = new URLSearchParams([
    ['attr[marca]', '10'],
    ['attr[garantia]', 'true'],
    ['attr[modelo]', 'PlayStation 4'],
    ['attr_min[anio]', '2020'],
    ['attr_max[anio]', '2024'],
    ['condition', 'new'],
    ['min_price', '100'],
    ['max_price', '500'],
  ])
  const chips = selectedFilterChips(params, filters)

  assert.deepEqual(chips.map(({ label }) => label), [
    'Sony',
    'Con garantía: Sí',
    'PlayStation 4',
    '2020 a 2024',
    'Nuevo',
    '100 a 500',
  ])
})

test('removing a multichoice chip preserves other choices and unrelated search state', () => {
  const filters = [{
    id: 96,
    name: 'Modelo',
    code: 'modelo_auto',
    type: 'select',
    selection_mode: 'multiple',
    options: [
      { id: 290, value: 'peugeot', label: 'Peugeot' },
      { id: 291, value: 'tesla', label: 'Tesla' },
    ],
  }]
  const params = new URLSearchParams([
    ['category_id', '105'],
    ['q', 'tractor'],
    ['sort', 'newest'],
    ['page', '4'],
    ['attr[modelo_auto]', '290,291'],
  ])
  const [chip] = selectedFilterChips(params, filters, { includeCondition: false, includePrice: false })
  const next = removeFilterChip(params, chip)

  assert.equal(params.get('attr[modelo_auto]'), '290,291')
  assert.equal(next.get('attr[modelo_auto]'), '291')
  assert.equal(next.get('category_id'), '105')
  assert.equal(next.get('q'), 'tractor')
  assert.equal(next.get('sort'), 'newest')
  assert.equal(next.has('page'), false)
})

test('removing a single-choice chip clears its attribute and resets pagination', () => {
  const filters = [{
    id: 1,
    name: 'Marca',
    code: 'marca',
    type: 'select',
    selection_mode: 'single',
    options: [
      { id: 10, value: 'sony', label: 'Sony' },
      { id: 20, value: 'lg', label: 'LG' },
    ],
  }]
  const params = new URLSearchParams('category_id=116&page=3&attr%5Bmarca%5D=10')
  const [chip] = selectedFilterChips(params, filters, { includeCondition: false, includePrice: false })
  const next = removeFilterChip(params, chip)

  assert.equal(next.has('attr[marca]'), false)
  assert.equal(next.get('category_id'), '116')
  assert.equal(next.has('page'), false)
})

test('price bounds produce one locale-formatted chip', () => {
  const params = new URLSearchParams([
    ['min_price', '1000'],
    ['max_price', '9999'],
  ])
  const chips = selectedFilterChips(params, [], { includeCondition: false, includePrice: true })

  assert.deepEqual(chips.map(({ label }) => label), ['1.000 a 9.999'])
  assert.deepEqual(chips[0].keys, ['min_price', 'max_price'])
})

test('a single price bound keeps a clear directional label', () => {
  const minimum = selectedFilterChips(
    new URLSearchParams('min_price=1000'),
    [],
    { includeCondition: false, includePrice: true },
  )
  const maximum = selectedFilterChips(
    new URLSearchParams('max_price=9999'),
    [],
    { includeCondition: false, includePrice: true },
  )

  assert.equal(minimum[0].label, 'Desde 1.000')
  assert.equal(maximum[0].label, 'Hasta 9.999')
})

test('removing a range chip deletes both bounds and resets pagination', () => {
  const params = new URLSearchParams([
    ['category_id', '105'],
    ['page', '2'],
    ['condition', 'used'],
    ['min_price', '100'],
    ['max_price', '500'],
  ])
  const chips = selectedFilterChips(params, [], { includeCondition: true, includePrice: true })
  const priceChip = chips.find(({ id }) => id === 'price-range')
  const next = removeFilterChip(params, priceChip)

  assert.equal(next.has('min_price'), false)
  assert.equal(next.has('max_price'), false)
  assert.equal(next.get('condition'), 'used')
  assert.equal(next.get('category_id'), '105')
  assert.equal(next.has('page'), false)
})

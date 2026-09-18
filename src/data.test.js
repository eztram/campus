import { describe, expect, it } from 'vitest'
import {
  contributionSheet,
  contributionSheets,
  transparencyOptions,
} from './data.js'

describe('API data normalization', () => {
  it('normalizes wrapped transparency options', () => {
    expect(transparencyOptions({ services: [{ name: 'Aportes', slug: 'aportes' }] }))
      .toEqual([{ label: 'Aportes', slug: 'aportes' }])
  })

  it('maps the API contributions slug to the public Spanish route', () => {
    expect(transparencyOptions({
      services: [{ name: 'Aportes', slug: 'contributions' }],
    })).toEqual([{ label: 'Aportes', slug: 'aportes' }])
  })

  it('maps a future API expenses slug to the public Spanish route', () => {
    expect(transparencyOptions({
      services: [{ name: 'Gastos', slug: 'expenses' }],
    })).toEqual([{ label: 'Gastos', slug: 'gastos' }])
  })

  it('normalizes wrapped contribution sheets', () => {
    expect(contributionSheets({ sheets: [{ name: 'Septiembre', id: 'septiembre' }] }))
      .toEqual([{ name: 'Septiembre', id: 'septiembre', title: 'Septiembre', slug: 'septiembre' }])
  })

  it('normalizes a contribution sheet and its rows', () => {
    expect(contributionSheet({
      title: 'Aportes — Septiembre 2026',
      entries: [{ concept: 'Materiales', amount: 100 }],
    })).toEqual({
      title: 'Aportes — Septiembre 2026',
      description: undefined,
      rows: [{ concept: 'Materiales', amount: 100 }],
    })
  })
})

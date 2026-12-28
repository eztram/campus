import { describe, expect, it } from 'vitest'
import { isLegalPath, notificationDetails, safeAppUrl, shouldHandleFetch } from '../public/sw-logic.js'

describe('service worker notification routing', () => {
  const origin = 'https://campus.eztram.co'

  it('keeps assignment routes on Campus', () => {
    expect(safeAppUrl('/asignaciones/assignment-id', origin)).toBe('https://campus.eztram.co/asignaciones/assignment-id')
    expect(notificationDetails({
      title: 'Física',
      body: 'Taller de dinámica',
      url: '/asignaciones/assignment-id',
    }, origin)).toEqual({
      title: 'Física',
      body: 'Taller de dinámica',
      url: 'https://campus.eztram.co/asignaciones/assignment-id',
    })
  })

  it('does not open external notification URLs', () => {
    expect(safeAppUrl('https://example.com/phishing', origin)).toBe('https://campus.eztram.co/')
    expect(safeAppUrl('not a valid url%', origin)).toBe('https://campus.eztram.co/')
  })

  it('does not cache API, media, external or write requests', () => {
    expect(shouldHandleFetch({ method: 'GET', url: `${origin}/assets/app.js` }, origin)).toBe(true)
    expect(shouldHandleFetch({ method: 'GET', url: `${origin}/en/` }, origin)).toBe(false)
    expect(shouldHandleFetch({ method: 'GET', url: `${origin}/api/gallery` }, origin)).toBe(false)
    expect(shouldHandleFetch({ method: 'GET', url: `${origin}/auth/login?returnTo=%2Fcuenta` }, origin)).toBe(false)
    expect(shouldHandleFetch({ method: 'GET', url: `${origin}/media/001.jpeg` }, origin)).toBe(false)
    expect(shouldHandleFetch({ method: 'GET', url: 'https://api.eztram.co/campus/v1/public/assignments' }, origin)).toBe(false)
    expect(shouldHandleFetch({ method: 'POST', url: `${origin}/` }, origin)).toBe(false)
  })

  it('identifies every legal navigation for network-first handling', () => {
    expect(isLegalPath('/legal')).toBe(true)
    expect(isLegalPath('/legal/terminos')).toBe(true)
    expect(isLegalPath('/legal/privacidad')).toBe(true)
    expect(isLegalPath('/legal/cookies')).toBe(true)
    expect(isLegalPath('/cuenta')).toBe(false)
  })
})

import { describe, expect, it, vi } from 'vitest'
import {
  handleGalleryRequest,
  handleMediaRequest,
  isSafeImagePath,
} from './_lib/gallery.js'

function context({ method = 'GET', path, bucket, cursor = '' } = {}) {
  return {
    request: new Request(`https://elo.seud.tv/api/gallery${cursor}`, { method }),
    params: { path },
    env: { ELO_BUCKET: bucket },
  }
}

function imageObject(type) {
  return {
    body: 'image',
    size: 5,
    httpEtag: '"etag"',
    httpMetadata: type ? { contentType: type } : {},
    writeHttpMetadata: vi.fn(),
  }
}

describe('gallery listing', () => {
  it('lists only safe images under gallery and naturally sorts them', async () => {
    const list = vi.fn().mockResolvedValue({
      objects: [
        { key: 'other/1.jpg' },
        { key: 'gallery/10.jpg' },
        { key: 'gallery/2.jpg' },
        { key: 'gallery/.hidden.jpg' },
        { key: 'gallery/notes.txt' },
      ],
      truncated: true,
      cursor: 'next-page',
    })

    const response = await handleGalleryRequest(context({
      bucket: { list },
      cursor: '?cursor=current-page',
    }))
    const body = await response.json()

    expect(list).toHaveBeenCalledWith({ prefix: 'gallery/', cursor: 'current-page', limit: 1000 })
    expect(body).toEqual({
      items: [
        { key: '2.jpg', url: '/media/2.jpg' },
        { key: '10.jpg', url: '/media/10.jpg' },
      ],
      cursor: 'next-page',
      hasMore: true,
    })
  })
})

describe('media delivery', () => {
  it.each([
    ['photo.jpg', 'image/jpeg'],
    ['photo.png', 'image/png'],
    ['photo.webp', 'image/webp'],
    ['photo.avif', 'image/avif'],
  ])('serves %s with %s', async (path, expectedType) => {
    const get = vi.fn().mockResolvedValue(imageObject())
    const response = await handleMediaRequest(context({ path: [path], bucket: { get } }))

    expect(get).toHaveBeenCalledWith(`gallery/${path}`)
    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toBe(expectedType)
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=3600')
  })

  it('returns 404 when the object does not exist', async () => {
    const response = await handleMediaRequest(context({
      path: ['missing.jpg'],
      bucket: { get: vi.fn().mockResolvedValue(null) },
    }))

    expect(response.status).toBe(404)
  })

  it.each(['', '../secret.jpg', '.hidden.jpg', 'photo.txt', 'folder\\photo.jpg', '%2e%2e/secret.jpg'])(
    'rejects unsafe path %s',
    (path) => expect(isSafeImagePath(path)).toBe(false),
  )

  it('supports HEAD without retrieving the body', async () => {
    const head = vi.fn().mockResolvedValue(imageObject('image/jpeg'))
    const response = await handleMediaRequest({
      ...context({ path: ['photo.jpg'], bucket: { head } }),
      request: new Request('https://elo.seud.tv/media/photo.jpg', { method: 'HEAD' }),
    })

    expect(head).toHaveBeenCalledWith('gallery/photo.jpg')
    expect(response.status).toBe(200)
    expect(await response.text()).toBe('')
  })

  it('does not expose write methods', async () => {
    const get = vi.fn()
    const response = await handleMediaRequest({
      ...context({ path: ['photo.jpg'], bucket: { get } }),
      request: new Request('https://elo.seud.tv/media/photo.jpg', { method: 'POST' }),
    })

    expect(response.status).toBe(405)
    expect(get).not.toHaveBeenCalled()
  })
})

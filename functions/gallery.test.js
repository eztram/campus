import { describe, expect, it, vi } from 'vitest'
import {
  handleGalleryRequest,
  handleMediaRequest,
  isSafeImagePath,
} from './_lib/gallery.js'
import {
  assignmentContentType,
  handleAssignmentMediaRequest,
  isSafeAssignmentPath,
} from './_lib/assignment-media.js'
import { onRequest as handleMediaRoute } from './media/[[path]].js'

function context({ method = 'GET', path, bucket, cursor = '' } = {}) {
  return {
    request: new Request(`https://campus.eztram.co/api/gallery${cursor}`, { method }),
    params: { path },
    env: { CAMPUS_BUCKET: bucket },
  }
}

function contextWithBuckets({ method = 'GET', path, eloBucket, campusBucket } = {}) {
  return {
    request: new Request('https://campus.eztram.co/media/assignments/file.pdf', { method }),
    params: { path },
    env: { ELO_BUCKET: eloBucket, CAMPUS_BUCKET: campusBucket },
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
      request: new Request('https://campus.eztram.co/media/photo.jpg', { method: 'HEAD' }),
    })

    expect(head).toHaveBeenCalledWith('gallery/photo.jpg')
    expect(response.status).toBe(200)
    expect(await response.text()).toBe('')
  })

  it('does not expose write methods', async () => {
    const get = vi.fn()
    const response = await handleMediaRequest({
      ...context({ path: ['photo.jpg'], bucket: { get } }),
      request: new Request('https://campus.eztram.co/media/photo.jpg', { method: 'POST' }),
    })

    expect(response.status).toBe(405)
    expect(get).not.toHaveBeenCalled()
  })
})

describe('assignment media delivery', () => {
  it('routes assignment files through the generic Pages media catch-all', async () => {
    const get = vi.fn().mockResolvedValue(imageObject('image/jpeg'))
    const response = await handleMediaRoute({
      request: new Request('https://campus.eztram.co/media/assignments/staging/file.jpeg'),
      params: { path: ['assignments', 'staging', 'file.jpeg'] },
      env: { ELO_BUCKET: { get } },
    })

    expect(response.status).toBe(200)
    expect(get).toHaveBeenCalledWith('assignments/staging/file.jpeg')
  })

  it('prefers the production ELO bucket when both bindings exist', async () => {
    const eloGet = vi.fn().mockResolvedValue(imageObject('application/pdf'))
    const campusGet = vi.fn().mockResolvedValue(null)
    const response = await handleAssignmentMediaRequest(contextWithBuckets({
      path: ['file.pdf'],
      eloBucket: { get: eloGet },
      campusBucket: { get: campusGet },
    }))

    expect(response.status).toBe(200)
    expect(eloGet).toHaveBeenCalledWith('assignments/file.pdf')
    expect(campusGet).not.toHaveBeenCalled()
  })

  it.each([
    ['guide.pdf', 'application/pdf', 'inline'],
    ['photo.jpg', 'image/jpeg', 'inline'],
    ['diagram.png', 'image/png', 'inline'],
    ['work.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'attachment'],
    ['slides.pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'attachment'],
    ['unknown.bin', 'application/octet-stream', 'attachment'],
  ])('serves %s safely', async (path, expectedType, disposition) => {
    const get = vi.fn().mockResolvedValue(imageObject())
    const response = await handleAssignmentMediaRequest(context({ path: [path], bucket: { get } }))

    expect(get).toHaveBeenCalledWith(`assignments/${path}`)
    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toBe(expectedType)
    expect(response.headers.get('Content-Disposition')).toContain(disposition)
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=86400, immutable')
  })

  it.each(['', '../gallery/photo.jpg', '.hidden.pdf', 'folder\\file.pdf', '%2e%2e/secret.pdf'])(
    'rejects unsafe assignment path %s',
    (path) => expect(isSafeAssignmentPath(path)).toBe(false),
  )

  it('returns 404 for a missing assignment file', async () => {
    const response = await handleAssignmentMediaRequest(context({
      path: ['missing.pdf'],
      bucket: { get: vi.fn().mockResolvedValue(null) },
    }))
    expect(response.status).toBe(404)
  })

  it('uses a safe fallback for unknown file types', () => {
    expect(assignmentContentType('archive.unknown')).toBe('application/octet-stream')
  })
})

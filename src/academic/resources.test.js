import { describe, expect, it } from 'vitest'
import {
  assignmentResourceUrl,
  formatFileSize,
  isImageResource,
  resourceFormat,
  resourcesOf,
  safeAssignmentPath,
  safeExternalUrl,
  safeYoutubeUrl,
  validYoutubeId,
} from './resources.js'

describe('assignment resources', () => {
  it('supports assignments without resources', () => {
    expect(resourcesOf({ description: null })).toEqual([])
    expect(resourcesOf({ resources: [] })).toEqual([])
  })

  it.each([
    ['/media/assignments/task/guide.pdf', true],
    ['/media/assignments/task/photo%201.jpg', true],
    ['/media/gallery/photo.jpg', false],
    ['/media/assignments/../gallery/photo.jpg', false],
    ['/media/assignments/%2e%2e/gallery/photo.jpg', false],
    ['https://example.com/file.pdf', false],
  ])('validates assignment media path %s', (path, valid) => {
    expect(Boolean(safeAssignmentPath(path))).toBe(valid)
  })

  it('recognizes JPG and PNG previews', () => {
    expect(isImageResource({ filename: 'photo.JPG' })).toBe(true)
    expect(isImageResource({ mime_type: 'image/png' })).toBe(true)
    expect(isImageResource({ filename: 'guide.pdf' })).toBe(false)
  })

  it('versions assignment URLs to bypass stale negative CDN entries', () => {
    expect(assignmentResourceUrl({
      id: 'resource/id',
      public_path: '/media/assignments/staging/photo.jpeg',
    })).toBe('/media/assignments/staging/photo.jpeg?resource=resource%2Fid')
    expect(assignmentResourceUrl({
      id: 'resource-1',
      public_path: '/media/assignments/staging/photo.jpeg?download=1',
    })).toBe('/media/assignments/staging/photo.jpeg?download=1&resource=resource-1')
  })

  it('formats PDF, Word, PowerPoint and unknown files', () => {
    expect(resourceFormat({ filename: 'guide.pdf' })).toBe('PDF')
    expect(resourceFormat({ filename: 'work.docx' })).toBe('DOCX')
    expect(resourceFormat({ filename: 'slides.pptx' })).toBe('PPTX')
    expect(resourceFormat({ mime_type: 'application/octet-stream' })).toBe('ARCHIVO')
    expect(formatFileSize(2_381_820)).toBe('2.3 MB')
  })

  it('accepts only safe external and YouTube URLs', () => {
    expect(safeExternalUrl('https://example.com/tool')).toBe('https://example.com/tool')
    expect(safeExternalUrl('javascript:alert(1)')).toBeNull()
    expect(safeYoutubeUrl('https://youtu.be/abcdefghijk')).toBeTruthy()
    expect(safeYoutubeUrl('https://example.com/video')).toBeNull()
    expect(validYoutubeId('abcdefghijk')).toBe('abcdefghijk')
    expect(validYoutubeId('bad/id')).toBeNull()
  })
})

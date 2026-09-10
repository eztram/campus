import { describe, expect, it } from 'vitest'
import { sortGalleryItems } from './gallery.js'

describe('gallery frontend', () => {
  it('sorts filenames naturally', () => {
    const result = sortGalleryItems([
      { key: '10.jpg' },
      { key: '2.jpg' },
      { key: '1.jpg' },
    ])

    expect(result.map((item) => item.key)).toEqual(['1.jpg', '2.jpg', '10.jpg'])
  })
})

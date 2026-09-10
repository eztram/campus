const naturalCollator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: 'base',
})

export function sortGalleryItems(items) {
  return [...items].sort((left, right) => naturalCollator.compare(left.key, right.key))
}

export async function getAllGalleryItems(signal, onProgress) {
  const items = []
  const seenCursors = new Set()
  let cursor

  do {
    const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''
    const response = await fetch(`/api/gallery${query}`, {
      headers: { Accept: 'application/json' },
      signal,
    })

    if (!response.ok) throw new Error('Request failed')

    const body = await response.json()
    if (!Array.isArray(body.items)) throw new Error('Invalid response')

    items.push(...body.items)
    const sortedItems = sortGalleryItems(items)
    onProgress?.(sortedItems)

    if (!body.hasMore || !body.cursor || seenCursors.has(body.cursor)) break
    seenCursors.add(body.cursor)
    cursor = body.cursor
  } while (cursor)

  return sortGalleryItems(items)
}

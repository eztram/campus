import { adminFetch, coursePath, encode } from '../client.js'
import { normalizeSale } from './model.js'

export async function listSales(courseId, { status } = {}, signal) {
  const query = status ? `?status=${encode(status)}` : ''
  return (await adminFetch(`${coursePath(courseId)}/sales${query}`, { signal })).map(normalizeSale)
}

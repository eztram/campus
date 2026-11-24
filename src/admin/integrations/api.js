import { adminFetch, AdminApiError, coursePath, encode, isOffline } from '../client.js'

export function integrationsApi(courseId) {
  const base = `${coursePath(courseId)}/integrations`
  const path = (id) => `${base}/${encode(id)}`
  const post = (url, body, signal) => adminFetch(url, { method: 'POST', body, signal })
  return {
    list: (signal) => adminFetch(base, { signal }),
    detail: (id, signal) => adminFetch(path(id), { signal }),
    connect: (username, password, signal) => post(`${base}/moodle/connect`, {
      username, password, base_url: 'https://cvi.itesa.edu.do', display_name: 'CVI · ITESA',
    }, signal),
    discover: (id, signal) => {
      if (isOffline()) throw new AdminApiError({ offline: true })
      return adminFetch(`${path(id)}/external-courses?classification=all`, { signal })
    },
    createMapping: (id, body, signal) => post(`${path(id)}/mappings`, body, signal),
    updateMapping: (id, mappingId, body, signal) => adminFetch(`${path(id)}/mappings/${encode(mappingId)}`, {
      method: 'PATCH', body, signal,
    }),
    sync: (id, signal) => post(`${path(id)}/sync`, {}, signal),
    disconnect: (id, signal) => post(`${path(id)}/disconnect`, {}, signal),
  }
}

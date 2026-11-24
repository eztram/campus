function text(value) {
  return typeof value === 'string' ? value.trim() : ''
}

export function studentItems(value) {
  const source = Array.isArray(value) ? value : value?.items ?? value?.students ?? []
  if (!Array.isArray(source)) return []

  return source.map((student, index) => {
    const listNumber = Number(student?.list_number ?? student?.listNumber ?? student?.number) || 0
    const firstNames = text(student?.first_names ?? student?.first_name ?? student?.firstNames ?? student?.firstName ?? student?.names ?? student?.nombres ?? student?.name ?? student?.display_name)
    const lastNames = text(student?.last_names ?? student?.last_name ?? student?.lastNames ?? student?.lastName ?? student?.surnames ?? student?.apellidos)
    return { key: `${listNumber}-${firstNames}-${lastNames}-${index}`, listNumber, firstNames, lastNames }
  }).filter((student) => student.firstNames || student.lastNames)
    .sort((left, right) => left.listNumber - right.listNumber || left.lastNames.localeCompare(right.lastNames, 'es'))
}

export function formatListNumber(value) {
  return Number.isFinite(value) && value > 0 ? String(value).padStart(2, '0') : '—'
}

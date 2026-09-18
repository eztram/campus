export function asArray(value, keys = []) {
  if (Array.isArray(value)) return value

  for (const key of keys) {
    if (Array.isArray(value?.[key])) return value[key]
  }

  return []
}

export function transparencyOptions(value) {
  return asArray(value, ['services', 'options', 'items']).map((item) => ({
    label: item.label ?? item.title ?? item.name ?? item.slug,
    slug: transparencySlug(item),
  })).filter((item) => item.label && item.slug)
}

function transparencySlug(item) {
  const slug = item.slug ?? item.id
  const label = item.label ?? item.title ?? item.name

  if (slug === 'contributions' || slug === 'aportes' || label?.toLowerCase() === 'aportes') {
    return 'aportes'
  }

  if (slug === 'expenses' || slug === 'gastos' || label?.toLowerCase() === 'gastos') {
    return 'gastos'
  }

  return slug
}

export function contributionSheets(value) {
  return asArray(value, ['contributions', 'sheets', 'items']).map((item) => ({
    ...item,
    title: item.title ?? item.name ?? item.label ?? item.slug,
    slug: item.slug ?? item.id,
  })).filter((item) => item.title && item.slug)
}

export function contributionRows(value) {
  return asArray(value, ['rows', 'entries', 'items', 'contributions'])
}

export function contributionSheet(value) {
  const source = value?.sheet ?? value?.contribution ?? value

  return {
    title: source?.title ?? source?.name ?? source?.label ?? 'Aportes',
    description: source?.description,
    rows: contributionRows(source),
  }
}

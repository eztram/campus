import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useAcademicApi, useCapabilities, useCourseCacheKey } from '../account/CampusContext.jsx'
import { arrayData, subjectForFilter, subjectSlug, subjectVisualName } from '../academic/data.js'
import { formatDateTime } from '../academic/dates.js'
import { useCachedRequest } from '../hooks.js'
import { CVI_LABEL } from './content.js'
import { useExternal } from './useExternal.js'

const MATERIAL_TYPES = {
  resource: 'Recurso', url: 'Enlace', videotrack: 'Video', page: 'Página', book: 'Libro', folder: 'Carpeta',
}

export function CviLink({ url }) {
  return url && <a className="simple-button" href={url} target="_blank" rel="noopener noreferrer">Abrir en CVI</a>
}

export function CviAssignmentDetail({ assignment }) {
  return (
    <>
      {assignment.subject && <Link className="detail-subject label" to={`/materias/${encodeURIComponent(assignment.subject.id)}`}>{assignment.subject.name}</Link>}
      <h1>{assignment.title}</h1>
      <p><span className="text-tag">CVI · Moodle</span></p>
      {assignment.description && <p className="detail-description">{assignment.description}</p>}
      {assignment.due_at && (
        <section className="detail-field">
          <h2>Entrega</h2>
          <time dateTime={assignment.due_at}>{formatDateTime(assignment.due_at, { weekday: true, long: true, year: true })}</time>
        </section>
      )}
      <CviLink url={assignment.source_url} />
    </>
  )
}

export function CviAssignmentPage() {
  const { id } = useParams()
  const request = useExternal('assignments', { id })
  const assignment = request.data
  useEffect(() => {
    document.title = `${assignment?.title ?? 'Asignación del CVI'} — eztram Campus`
  }, [assignment?.title])

  return (
    <main className="page academic-page detail-page">
      <Link className="back-link" to="/asignaciones" aria-label="Volver"><ArrowLeft aria-hidden="true" /></Link>
      {request.status === 'loading' && <p role="status">Cargando tarea del CVI…</p>}
      {assignment && <CviAssignmentDetail assignment={assignment} />}
      {!assignment && request.status !== 'loading' && <p role="status">{
        request.status === 'idle' || request.error?.status === 404 || request.error?.code === 'feature_disabled'
          ? 'Esta tarea del CVI no está disponible en el curso.'
          : request.cached ? 'Esta tarea del CVI no está guardada en el dispositivo.' : 'No se pudo cargar la tarea del CVI.'
      }</p>}
    </main>
  )
}

export function CviMaterialList({ materials }) {
  if (!materials.length) return <p>No hay materiales del CVI para esta materia.</p>
  return (
    <ul className="cvi-materials">
      {materials.map((material) => (
        <li key={`external:material:${material.id}`}>
          <p className="label">{MATERIAL_TYPES[material.type] ?? 'Material'} · {CVI_LABEL}</p>
          <h3>{material.title}</h3>
          {material.description && <p>{material.description}</p>}
          <CviLink url={material.source_url || material.url} />
        </li>
      ))}
    </ul>
  )
}

export function SubjectPage() {
  const { subjectId } = useParams()
  const academic = useAcademicApi()
  const scope = useCourseCacheKey()
  const capabilities = useCapabilities()
  const subjects = useCachedRequest(`subjects:${scope}`, academic.subjects, [academic, scope])
  const subject = subjectForFilter(arrayData(subjects.data), subjectId)
  const materials = useExternal('materials', { subjectId: subject?.id, enabled: Boolean(subject) })
  const title = subject ? subjectVisualName(subject) : 'Materia'
  useEffect(() => { document.title = `${title} — eztram Campus` }, [title])

  return (
    <main className="page academic-page detail-page">
      <Link className="back-link" to="/asignaciones" aria-label="Volver"><ArrowLeft aria-hidden="true" /></Link>
      {subjects.status === 'loading' && <p role="status">Cargando materia…</p>}
      {subjects.status === 'error' && <p role="status">No se pudo cargar la materia.</p>}
      {subjects.status === 'success' && !subject && <p>La materia no está disponible en este curso.</p>}
      {subject && (
        <>
          <h1>{title}</h1>
          <Link className="simple-button" to={`/asignaciones?subject=${encodeURIComponent(subjectSlug(subject))}`}>Ver asignaciones</Link>
          {capabilities.featureEnabled('external_integrations') && (
            <section className="academic-section" aria-labelledby="cvi-materials-title">
              <h2 id="cvi-materials-title">Materiales del CVI</h2>
              {materials.status === 'loading' && <p role="status">Cargando materiales…</p>}
              {materials.status === 'error' && <p>No se pudieron cargar los materiales del CVI.</p>}
              {materials.status === 'success' && (materials.cached && !materials.data
                ? <p>No hay materiales del CVI guardados en este dispositivo.</p>
                : <CviMaterialList materials={(materials.data ?? []).filter((item) => item.subject_id === subject.id)} />)}
            </section>
          )}
        </>
      )}
    </main>
  )
}

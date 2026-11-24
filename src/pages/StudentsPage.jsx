import { useEffect } from 'react'
import { formatListNumber, studentItems } from '../account/students.js'
import { useRequest } from '../hooks.js'
import { useAcademicApi, useCampus } from '../account/CampusContext.jsx'

export default function StudentsPage() {
  const { active } = useCampus()
  const academic = useAcademicApi()
  const request = useRequest(academic.students, [academic])
  const students = request.status === 'success' ? studentItems(request.data) : []

  useEffect(() => { document.title = 'Estudiantes — eztram Campus' }, [])

  return (
    <main className="page students-page">
      <div className="students-heading">
        <h1>Estudiantes</h1>
        {request.status === 'success' && <span>{students.length}</span>}
      </div>
      {active && <p className="admin-subtitle">{active.course.name}</p>}
      {request.status === 'loading' && <p>Cargando...</p>}
      {request.status === 'error' && <p role="alert">No se pudo cargar el directorio.</p>}
      {request.status === 'success' && !students.length && <p>No hay estudiantes en este curso.</p>}
      {students.length > 0 && (
        <ol className="students-list">
          {students.map((student) => (
            <li key={student.key}>
              <span>{formatListNumber(student.listNumber)}</span>
              <div>
                {student.firstNames && <strong>{student.firstNames}</strong>}
                {student.lastNames && <span>{student.lastNames}</span>}
              </div>
            </li>
          ))}
        </ol>
      )}
    </main>
  )
}

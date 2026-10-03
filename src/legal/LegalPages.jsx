import { useEffect } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import PublicFooter from '../components/PublicFooter.jsx'

const SITE_URL = 'https://campus.eztram.co'
const UPDATED_AT = '22 de septiembre de 2026'

const DOCUMENTS = [
  { to: '/legal/terminos', short: 'Términos', label: 'Términos de servicio' },
  { to: '/legal/privacidad', short: 'Privacidad', label: 'Política de privacidad' },
  { to: '/legal/cookies', short: 'Cookies', label: 'Cookies y almacenamiento' },
]

export const PAGE_METADATA = {
  index: {
    title: 'eztram Campus — Legal',
    description: 'Documentos legales de eztram Campus.',
    path: '/legal',
  },
  terms: {
    title: 'eztram Campus — Términos de Servicio',
    description: 'Consulta los Términos de Servicio de eztram Campus.',
    path: '/legal/terminos',
  },
  privacy: {
    title: 'eztram Campus — Política de Privacidad',
    description: 'Consulta cómo eztram Campus trata y protege la información personal.',
    path: '/legal/privacidad',
  },
  cookies: {
    title: 'eztram Campus — Política de Cookies',
    description: 'Consulta cómo eztram Campus utiliza cookies, almacenamiento local, PWA y otras tecnologías.',
    path: '/legal/cookies',
  },
}

function setMeta(selector, attribute, value) {
  const element = document.querySelector(selector)
  if (element) element.setAttribute(attribute, value)
}

function LegalMetadata({ page }) {
  useEffect(() => {
    const metadata = PAGE_METADATA[page]
    const canonical = document.querySelector('link[rel="canonical"]')
    document.title = metadata.title
    canonical?.setAttribute('href', `${SITE_URL}${metadata.path}`)
    setMeta('meta[name="description"]', 'content', metadata.description)
    setMeta('meta[property="og:title"]', 'content', metadata.title)
    setMeta('meta[property="og:description"]', 'content', metadata.description)
    setMeta('meta[property="og:url"]', 'content', `${SITE_URL}${metadata.path}`)
    setMeta('meta[name="twitter:title"]', 'content', metadata.title)
    setMeta('meta[name="twitter:description"]', 'content', metadata.description)
    return () => {
      document.title = 'eztram Campus'
      canonical?.setAttribute('href', `${SITE_URL}/`)
      setMeta('meta[name="description"]', 'content', 'eztram Campus')
      setMeta('meta[property="og:title"]', 'content', 'eztram Campus')
      setMeta('meta[property="og:description"]', 'content', 'eztram Campus')
      setMeta('meta[property="og:url"]', 'content', `${SITE_URL}/`)
      setMeta('meta[name="twitter:title"]', 'content', 'eztram Campus')
      setMeta('meta[name="twitter:description"]', 'content', 'eztram Campus')
    }
  }, [page])

  return null
}

function LegalNavigation() {
  return (
    <nav className="legal-navigation" aria-label="Navegación legal">
      <Link className="legal-back" to="/" aria-label="Volver a eztram Campus"><ArrowLeft aria-hidden="true" /></Link>
      <div className="legal-tabs">
        {DOCUMENTS.map((document) => (
          <NavLink key={document.to} to={document.to} className={({ isActive }) => isActive ? 'active' : undefined}>
            {document.short}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

function LegalLayout({ page, children, index = false }) {
  return (
    <div className="legal-public-layout" key={page}>
      <main className={`legal-page${index ? ' legal-index' : ''}`}>
        <LegalMetadata page={page} />
        <LegalNavigation />
        <div className="legal-page-content">
          {children}
        </div>
      </main>
      <PublicFooter />
    </div>
  )
}

function UpdatedAt() {
  return <p className="legal-updated">Última actualización: {UPDATED_AT}</p>
}

function Email({ type }) {
  const address = `${type}@eztram.co`
  return <a href={`mailto:${address}`}>{address}</a>
}

function ContactSection() {
  return (
    <>
      <p>Privacidad:</p>
      <p><Email type="privacy" /></p>
      <p>Soporte:</p>
      <p><Email type="support" /></p>
      <p>Asuntos legales:</p>
      <p><Email type="legal" /></p>
    </>
  )
}

export function LegalIndexPage() {
  return (
    <LegalLayout page="index" index>
      <header className="legal-index-header">
        <h1>Legal</h1>
        <p>Documentos legales de eztram Campus.</p>
      </header>
      <nav className="legal-document-list" aria-label="Documentos legales">
        {DOCUMENTS.map((document) => <Link key={document.to} to={document.to}>{document.label}</Link>)}
      </nav>
    </LegalLayout>
  )
}

export function TermsPage() {
  return (
    <LegalLayout page="terms">
      <article className="legal-document">
        <header>
          <h1>Términos de Servicio de eztram Campus</h1>
          <UpdatedAt />
        </header>

        <section><h2>1. Introducción</h2>
          <p>Bienvenido a eztram Campus ("Campus"), un producto de eztram diseñado para facilitar la organización académica y escolar mediante funciones como horarios, asignaciones, calendarios, notificaciones, recursos, progreso académico, directorios de cursos y herramientas administrativas.</p>
          <p>Estos Términos de Servicio ("Términos") regulan el acceso y uso de eztram Campus.</p>
          <p>Campus es operado por eztram.</p>
          <p>Contacto de soporte:</p><p><Email type="support" /></p>
          <p>Contacto legal:</p><p><Email type="legal" /></p>
          <p>Cuando una institución educativa utiliza Campus, pueden aplicar además acuerdos específicos celebrados entre eztram y dicha institución.</p>
          <p>Estos Términos pueden complementar los Términos Generales de eztram. En caso de conflicto relacionado específicamente con Campus, estos Términos de Campus se aplicarán al uso de Campus en la medida permitida por la legislación aplicable.</p>
        </section>

        <section><h2>2. Uso de Campus</h2>
          <p>Campus está destinado a estudiantes, docentes, personal administrativo y otras personas autorizadas por una institución educativa u organización que utilice el servicio.</p>
          <p>El acceso puede estar limitado a miembros previamente autorizados de una organización o curso.</p>
          <p>Una cuenta autenticada con Google no garantiza por sí sola acceso a Campus.</p>
          <p>El usuario también puede necesitar figurar como miembro autorizado de una organización, curso o ámbito administrativo.</p>
        </section>

        <section><h2>3. Cuentas y autenticación</h2>
          <p>Campus puede utilizar Google Sign-In o Google OAuth para autenticar usuarios.</p>
          <p>Al iniciar sesión, Campus podrá recibir de Google información básica necesaria para identificar la cuenta, como:</p>
          <ul><li>nombre;</li><li>dirección de correo electrónico;</li><li>identificador de cuenta;</li><li>estado de verificación del correo;</li><li>fotografía de perfil, cuando esté disponible.</li></ul>
          <p>Campus no solicita la contraseña de Google del usuario ni la almacena.</p>
          <p>El usuario es responsable de mantener segura su cuenta Google y de informar de cualquier acceso no autorizado del que tenga conocimiento.</p>
          <p>Una institución o eztram podrá revocar el acceso de una cuenta cuando el usuario deje de pertenecer a la organización o curso correspondiente, exista una razón de seguridad o sea necesario para cumplir estos Términos.</p>
        </section>

        <section><h2>4. Usuarios menores de edad</h2>
          <p>Campus puede ser utilizado por estudiantes menores de edad.</p>
          <p>El tratamiento de información de menores debe realizarse de acuerdo con la legislación aplicable, las políticas de la institución educativa y, cuando sea requerido, la autorización de padres, tutores o representantes legales.</p>
          <p>Las instituciones que incorporen estudiantes a Campus son responsables de asegurarse de que cuentan con las autorizaciones y bases correspondientes para proporcionar a eztram la información necesaria.</p>
          <p>eztram procura aplicar medidas apropiadas para proteger la privacidad y seguridad de los estudiantes y evitar usos de sus datos incompatibles con la finalidad educativa de Campus.</p>
        </section>

        <section><h2>5. Organizaciones y cursos</h2>
          <p>Campus permite administrar múltiples organizaciones y cursos.</p>
          <p>Cada organización podrá crear o administrar, de acuerdo con sus permisos:</p>
          <ul><li>cursos;</li><li>estudiantes;</li><li>materias;</li><li>horarios;</li><li>tareas;</li><li>calendarios;</li><li>notificaciones;</li><li>recursos;</li><li>transparencia;</li><li>usuarios administrativos.</li></ul>
          <p>La información de cada organización o curso se gestiona mediante controles técnicos y de autorización.</p>
          <p>El hecho de administrar un curso no concede automáticamente acceso a otros cursos u organizaciones.</p>
        </section>

        <section><h2>6. Delegación administrativa</h2>
          <p>Las organizaciones pueden delegar determinadas funciones a docentes, coordinadores u otros usuarios.</p>
          <p>Los permisos pueden estar limitados a una organización o curso específico.</p>
          <p>La persona que concede acceso es responsable de asignar únicamente los permisos necesarios para las funciones de dicho usuario.</p>
          <p>eztram podrá registrar acciones administrativas con fines de seguridad, auditoría, diagnóstico y resolución de incidentes.</p>
        </section>

        <section><h2>7. Información académica</h2>
          <p>Campus puede mostrar información como:</p>
          <ul><li>horarios;</li><li>tareas;</li><li>exámenes;</li><li>proyectos;</li><li>eventos;</li><li>materias;</li><li>calendarios;</li><li>recursos;</li><li>fechas de entrega;</li><li>progreso personal.</li></ul>
          <p>Salvo que una institución indique expresamente lo contrario, Campus es una herramienta de organización y no constituye por sí misma un sistema oficial de calificaciones, expediente académico o certificación educativa.</p>
          <p>En caso de discrepancia entre Campus y una comunicación oficial de una institución, prevalecerá la información que la institución determine como oficial.</p>
        </section>

        <section><h2>8. Progreso personal</h2>
          <p>Campus puede permitir a los estudiantes marcar tareas como realizadas y mantener un historial personal.</p>
          <p>Este progreso es independiente del estado global de una tarea y no significa necesariamente que la institución haya recibido, revisado o aprobado el trabajo.</p>
          <p>Una tarea marcada como "realizada" significa únicamente que el usuario indicó en Campus que la completó.</p>
        </section>

        <section><h2>9. Inteligencia artificial</h2>
          <p>Campus puede incorporar herramientas basadas en inteligencia artificial para ayudar con funciones como creación, interpretación, clasificación o descripción de tareas y contenidos.</p>
          <p>Las respuestas generadas por IA pueden contener errores.</p>
          <p>Las funciones administrativas que produzcan cambios importantes pueden requerir revisión y confirmación antes de aplicar dichos cambios.</p>
          <p>Los usuarios no deben depender exclusivamente de una respuesta generada por IA para decisiones académicas, disciplinarias, médicas, legales o de seguridad.</p>
        </section>

        <section><h2>10. Archivos y recursos</h2>
          <p>Campus puede almacenar documentos, imágenes, videos enlazados, archivos académicos u otros recursos.</p>
          <p>Quien cargue contenido declara que cuenta con el derecho o autorización necesaria para utilizarlo y compartirlo con los destinatarios correspondientes.</p>
          <p>No está permitido cargar contenido que:</p>
          <ul><li>infrinja derechos de terceros;</li><li>contenga software malicioso;</li><li>sea ilegal;</li><li>busque comprometer la seguridad del servicio;</li><li>interfiera con Campus;</li><li>sea ajeno a los fines legítimos del servicio.</li></ul>
        </section>

        <section><h2>11. Notificaciones</h2>
          <p>Campus puede ofrecer notificaciones web o push relacionadas con:</p>
          <ul><li>nuevas tareas;</li><li>fechas de entrega;</li><li>exámenes;</li><li>presentaciones;</li><li>cambios de horario;</li><li>comunicaciones del curso;</li><li>otros acontecimientos académicos.</li></ul>
          <p>Las notificaciones son un mecanismo complementario.</p>
          <p>eztram no garantiza que cada notificación llegue de manera inmediata o que llegue en todos los dispositivos.</p>
          <p>El usuario sigue siendo responsable de consultar la información académica correspondiente.</p>
        </section>

        <section><h2>12. Uso aceptable</h2>
          <p>No se permite utilizar Campus para:</p>
          <ul><li>acceder a información de otro usuario sin autorización;</li><li>intentar evitar controles de permisos;</li><li>interferir con el funcionamiento del servicio;</li><li>realizar ataques;</li><li>realizar scraping abusivo;</li><li>ejecutar automatizaciones no autorizadas;</li><li>distribuir malware;</li><li>acosar a otros usuarios;</li><li>utilizar información de estudiantes para publicidad no autorizada;</li><li>realizar actividades contrarias a la ley.</li></ul>
          <p>eztram podrá limitar o suspender el acceso cuando sea razonablemente necesario para proteger a usuarios, instituciones o infraestructura.</p>
        </section>

        <section><h2>13. Propiedad intelectual</h2>
          <p>eztram conserva los derechos que le correspondan sobre Campus, incluyendo su software, interfaz, marcas, identidad visual y tecnología.</p>
          <p>Los usuarios y organizaciones conservan los derechos que les correspondan sobre el contenido que proporcionen.</p>
          <p>Al proporcionar contenido a Campus, conceden a eztram únicamente los derechos necesarios para alojarlo, procesarlo, transmitirlo y presentarlo con el propósito de operar el servicio.</p>
        </section>

        <section><h2>14. Servicios de terceros</h2>
          <p>Campus depende de determinados proveedores tecnológicos, que pueden incluir servicios de autenticación, infraestructura, almacenamiento, redes de distribución, notificaciones y procesamiento.</p>
          <p>El uso de determinados servicios externos puede estar también sujeto a sus propias condiciones.</p>
          <p>Google es responsable de sus propios servicios de autenticación y cuenta.</p>
        </section>

        <section><h2>15. Disponibilidad y cambios</h2>
          <p>eztram procura mantener Campus disponible y seguro, pero no garantiza disponibilidad ininterrumpida.</p>
          <p>Pueden realizarse mantenimientos, actualizaciones, correcciones de seguridad o cambios funcionales.</p>
          <p>Cuando un cambio afecte materialmente los derechos de los usuarios, eztram procurará proporcionar una notificación apropiada.</p>
        </section>

        <section><h2>16. Suspensión y terminación</h2>
          <p>El acceso puede terminar cuando:</p>
          <ul><li>el usuario deje de pertenecer al curso u organización;</li><li>la institución desactive su membresía;</li><li>el usuario solicite eliminar su cuenta cuando sea aplicable;</li><li>exista una violación de estos Términos;</li><li>sea necesario por razones legales o de seguridad.</li></ul>
          <p>La terminación de una cuenta no implica necesariamente la eliminación inmediata de toda información académica cuando una institución tenga una obligación o motivo legítimo para conservar determinados registros.</p>
        </section>

        <section><h2>17. Privacidad</h2>
          <p>El tratamiento de datos personales se explica en la <Link to="/legal/privacidad">Política de Privacidad de eztram Campus</Link>.</p>
          <p>El uso de cookies y tecnologías similares se explica en la <Link to="/legal/cookies">Política de Cookies y Almacenamiento Local de eztram Campus</Link>.</p>
        </section>

        <section><h2>18. Responsabilidad</h2>
          <p>Campus se proporciona como una herramienta tecnológica de apoyo académico.</p>
          <p>En la máxima medida permitida por la legislación aplicable, eztram no será responsable de decisiones tomadas exclusivamente sobre la base de información incorrecta introducida por usuarios o instituciones, interrupciones de proveedores externos o errores razonablemente fuera de su control.</p>
          <p>Nada en estos Términos limita derechos que no puedan ser excluidos conforme a la legislación aplicable.</p>
        </section>

        <section><h2>19. Modificaciones</h2>
          <p>eztram puede actualizar estos Términos.</p>
          <p>La fecha de actualización aparecerá al inicio del documento.</p>
          <p>Cuando una modificación sea material, Campus podrá proporcionar una notificación visible o solicitar una nueva aceptación cuando corresponda.</p>
        </section>

        <section><h2>20. Legislación aplicable</h2>
          <p>Estos Términos se interpretarán de acuerdo con las leyes aplicables de la República Dominicana, sin perjuicio de derechos obligatorios que puedan corresponder a usuarios de otras jurisdicciones.</p>
        </section>

        <section><h2>21. Contacto</h2><ContactSection /></section>
      </article>
    </LegalLayout>
  )
}

export function PrivacyPage() {
  return (
    <LegalLayout page="privacy">
      <article className="legal-document">
        <header><h1>Política de Privacidad de eztram Campus</h1><UpdatedAt /></header>

        <section><h2>1. Alcance</h2>
          <p>Esta Política explica cómo eztram Campus recopila, utiliza, almacena, comparte y protege información personal.</p>
          <p>Campus está diseñado para organizaciones educativas, cursos, estudiantes, docentes y administradores.</p>
          <p>Esta Política debe interpretarse junto con los Términos de Servicio y la Política de Cookies y Almacenamiento Local.</p>
        </section>

        <section><h2>2. eztram y las instituciones educativas</h2>
          <p>Según la función concreta, las responsabilidades sobre la información pueden variar.</p>
          <p>Cuando una institución educativa decide qué estudiantes incorporar, qué tareas publicar o qué información académica mantener, dicha institución determina aspectos importantes del uso de esa información.</p>
          <p>eztram proporciona la infraestructura tecnológica necesaria para operar Campus.</p>
          <p>Para determinados datos necesarios para operar y proteger Campus, como autenticación, seguridad, prevención de abuso y funcionamiento técnico, eztram puede determinar los medios necesarios para proporcionar el servicio.</p>
          <p>Los acuerdos específicos con instituciones pueden precisar estas responsabilidades.</p>
          <p>Contacto de privacidad:</p><p><Email type="privacy" /></p>
        </section>

        <section><h2>3. Información que podemos procesar</h2>
          <h3>3.1 Información de la cuenta Google</h3>
          <p>Al utilizar Google para iniciar sesión podremos recibir:</p>
          <ul><li>nombre;</li><li>dirección de correo electrónico;</li><li>identificador de la cuenta Google;</li><li>indicación de que el correo ha sido verificado;</li><li>fotografía de perfil, cuando esté disponible.</li></ul>
          <p>No recibimos ni almacenamos la contraseña de Google.</p>
          <h3>3.2 Información escolar</h3>
          <p>La institución puede proporcionar información como:</p>
          <ul><li>nombre del estudiante;</li><li>matrícula o identificador escolar;</li><li>número de lista;</li><li>organización;</li><li>curso;</li><li>sección;</li><li>materias;</li><li>membresías académicas.</li></ul>
          <p>Campus procura aplicar el principio de minimización y evitar recopilar datos que no sean necesarios para las funciones ofrecidas.</p>
          <h3>3.3 Actividad académica</h3>
          <p>Podemos procesar:</p>
          <ul><li>asignaciones;</li><li>fechas de entrega;</li><li>tareas marcadas como completadas;</li><li>fecha y hora de finalización;</li><li>historial personal;</li><li>materias;</li><li>horarios;</li><li>eventos;</li><li>recursos académicos.</li></ul>
          <h3>3.4 Archivos y contenido</h3>
          <p>Campus puede procesar documentos, imágenes, PDFs, enlaces, archivos de Office u otros recursos cargados por administradores o usuarios autorizados.</p>
          <h3>3.5 Notificaciones</h3>
          <p>Cuando el usuario habilita Web Push podemos procesar:</p>
          <ul><li>PushSubscription;</li><li>endpoint técnico;</li><li>claves técnicas asociadas;</li><li>preferencias de notificación;</li><li>historial técnico de entrega;</li><li>errores de entrega.</li></ul>
          <p>Web Push puede operar independientemente de otras funciones de la cuenta según la configuración del producto.</p>
          <h3>3.6 Información técnica y de seguridad</h3>
          <p>Podemos registrar información necesaria para operar y proteger Campus, como:</p>
          <ul><li>dirección IP;</li><li>navegador;</li><li>sistema operativo;</li><li>fecha y hora;</li><li>eventos de autenticación;</li><li>identificadores de sesión;</li><li>errores técnicos;</li><li>actividad administrativa;</li><li>registros relacionados con abuso o incidentes de seguridad.</li></ul>
        </section>

        <section><h2>4. Cómo utilizamos la información</h2>
          <p>Podemos utilizar la información para:</p>
          <ul><li>autenticar usuarios;</li><li>controlar acceso a organizaciones y cursos;</li><li>mostrar horarios;</li><li>mostrar y administrar tareas;</li><li>guardar progreso personal;</li><li>entregar notificaciones;</li><li>almacenar recursos académicos;</li><li>sincronizar calendarios;</li><li>operar herramientas administrativas;</li><li>proporcionar funciones de inteligencia artificial;</li><li>prevenir fraude y abuso;</li><li>mantener la seguridad;</li><li>diagnosticar problemas;</li><li>cumplir obligaciones legales.</li></ul>
          <p>Campus no utiliza información académica de estudiantes para publicidad personalizada.</p>
          <p>eztram no vende datos personales a anunciantes o corredores de datos.</p>
        </section>

        <section><h2>5. Google</h2>
          <p>Campus utiliza Google para autenticación.</p>
          <p>La información recibida mediante Google se utiliza para identificar al usuario y proporcionar las funciones descritas en esta Política.</p>
          <p>Campus no recibe la contraseña Google del usuario.</p>
          <p>Campus no vende información obtenida mediante Google ni la utiliza para publicidad dirigida.</p>
          <p>El uso por eztram Campus de información recibida mediante servicios o APIs de Google se realizará de acuerdo con las políticas aplicables de Google, incluidos los requisitos de uso limitado cuando resulten aplicables.</p>
        </section>

        <section><h2>6. Inteligencia artificial</h2>
          <p>Campus puede utilizar servicios de inteligencia artificial para funciones como:</p>
          <ul><li>interpretar instrucciones administrativas;</li><li>ayudar a redactar descripciones;</li><li>analizar archivos;</li><li>clasificar información;</li><li>proponer cambios académicos;</li><li>resolver instrucciones relacionadas con horarios o asignaciones.</li></ul>
          <p>Dependiendo de la función utilizada, puede procesarse texto proporcionado por un usuario, información de una asignación, contenido de archivos adjuntos u otra información necesaria para responder a la solicitud.</p>
          <p>eztram procura limitar la información enviada a la necesaria para proporcionar la función.</p>
          <p>Cuando una acción generada mediante inteligencia artificial pueda modificar información de Campus, el sistema puede requerir revisión o confirmación antes de aplicar el cambio.</p>
        </section>

        <section><h2>7. Organizaciones y control de acceso</h2>
          <p>Las instituciones pueden acceder a la información correspondiente a sus organizaciones y cursos de acuerdo con los permisos asignados.</p>
          <p>Campus utiliza ámbitos y permisos para separar información.</p>
          <p>Un administrador autorizado solamente para un curso no debe obtener automáticamente acceso a otros cursos.</p>
          <p>Un administrador de una organización no debe obtener automáticamente acceso a otra organización.</p>
        </section>

        <section><h2>8. Menores de edad</h2>
          <p>Campus puede ser utilizado por estudiantes menores de edad debido a su naturaleza escolar.</p>
          <p>eztram procura aplicar principios de minimización de datos y medidas adecuadas a la naturaleza de la información.</p>
          <p>Las instituciones son responsables de cumplir las obligaciones que les correspondan al proporcionar información de estudiantes, incluyendo la obtención de autorizaciones cuando sean necesarias.</p>
          <p>Campus no está diseñado para publicidad conductual dirigida a menores.</p>
        </section>

        <section><h2>9. Proveedores tecnológicos</h2>
          <p>Para operar Campus pueden participar proveedores tecnológicos, que pueden incluir:</p>
          <dl className="legal-providers"><dt>Google</dt><dd>autenticación</dd><dt>Cloudflare</dt><dd>infraestructura web, distribución, Workers, Pages, almacenamiento u otros servicios utilizados por Campus</dd><dt>Oracle Cloud Infrastructure</dt><dd>infraestructura backend cuando corresponda</dd><dt>Proveedores de Web Push</dt><dd>entrega de notificaciones a navegadores y dispositivos</dd><dt>Proveedores de inteligencia artificial</dt><dd>procesamiento necesario cuando se utilizan funciones de IA</dd></dl>
          <p>Estos proveedores pueden procesar la información necesaria para prestar sus respectivos servicios.</p>
        </section>

        <section><h2>10. Transferencias internacionales</h2>
          <p>Algunos proveedores pueden procesar información en otros países.</p>
          <p>Cuando esto ocurra, eztram procura utilizar medidas técnicas, organizativas y contractuales adecuadas a la naturaleza del servicio y a la legislación aplicable.</p>
        </section>

        <section><h2>11. Seguridad</h2>
          <p>Campus utiliza medidas diseñadas para proteger la información.</p>
          <p>Estas pueden incluir:</p>
          <ul><li>HTTPS;</li><li>sesiones seguras;</li><li>cookies HttpOnly cuando corresponde;</li><li>autenticación mediante Google;</li><li>controles de acceso por organización y curso;</li><li>permisos administrativos;</li><li>validaciones server-side;</li><li>separación de recursos;</li><li>registros de auditoría;</li><li>mecanismos para revocar accesos.</li></ul>
          <p>Ningún sistema conectado a Internet puede garantizar riesgo cero.</p>
        </section>

        <section><h2>12. Retención</h2>
          <p>La información se conserva durante el tiempo razonablemente necesario para:</p>
          <ul><li>proporcionar Campus;</li><li>mantener registros requeridos por una organización;</li><li>preservar historial académico cuando corresponda;</li><li>cumplir obligaciones legales;</li><li>resolver disputas;</li><li>mantener seguridad;</li><li>diagnosticar problemas técnicos.</li></ul>
          <p>Los cursos pueden archivarse conservando su historial.</p>
          <p>Cuando una organización deje de utilizar Campus, los acuerdos aplicables podrán establecer periodos de exportación, conservación o eliminación.</p>
        </section>

        <section><h2>13. Derechos de los usuarios</h2>
          <p>De acuerdo con la legislación aplicable, los usuarios pueden tener derecho a solicitar:</p>
          <ul><li>acceso a sus datos;</li><li>rectificación;</li><li>actualización;</li><li>cancelación;</li><li>eliminación cuando corresponda;</li><li>oposición a determinados tratamientos.</li></ul>
          <p>Las solicitudes pueden enviarse a:</p><p><Email type="privacy" /></p>
          <p>Cuando la información esté gestionada principalmente por una institución educativa, eztram puede coordinar la solicitud con dicha institución.</p>
          <p>La eliminación de una cuenta no implica necesariamente la eliminación de información que una institución deba conservar legítimamente.</p>
        </section>

        <section><h2>14. Solicitudes de datos y eliminación</h2>
          <p>Para solicitar acceso, rectificación o eliminación de información, contactar:</p><p><Email type="privacy" /></p>
          <p>Campus podrá incorporar posteriormente una interfaz específica de solicitud de datos.</p>
          <p>Antes de procesar determinadas solicitudes podemos necesitar verificar la identidad del solicitante.</p>
        </section>

        <section><h2>15. Web Push</h2>
          <p>Las notificaciones Push solamente se habilitan cuando el usuario concede el permiso correspondiente en su navegador o dispositivo.</p>
          <p>El usuario puede revocar ese permiso posteriormente.</p>
          <p>Desactivar Web Push no elimina su cuenta ni impide utilizar las demás funciones de Campus.</p>
        </section>

        <section><h2>16. Cookies y almacenamiento local</h2>
          <p>Campus utiliza cookies y tecnologías similares para funciones como:</p>
          <ul><li>mantener una sesión;</li><li>completar autenticación;</li><li>recordar preferencias;</li><li>ejecutar la PWA;</li><li>almacenar determinados recursos;</li><li>proporcionar notificaciones.</li></ul>
          <p>Los detalles aparecen en la <Link to="/legal/cookies">Política de Cookies y Almacenamiento Local de eztram Campus</Link>.</p>
        </section>

        <section><h2>17. Publicidad y venta de datos</h2>
          <p>eztram no vende datos personales.</p>
          <p>Campus no utiliza información académica de estudiantes para publicidad personalizada.</p>
          <p>Si en el futuro se incorporan tecnologías no esenciales de analítica, publicidad o seguimiento, esta Política y los mecanismos de consentimiento correspondientes deberán ser actualizados antes de utilizarlas cuando sea necesario.</p>
        </section>

        <section><h2>18. Incidentes de seguridad</h2>
          <p>Si eztram detecta un incidente de seguridad que afecte información personal, procurará:</p>
          <ul><li>investigar el incidente;</li><li>contenerlo;</li><li>corregir la vulnerabilidad cuando corresponda;</li><li>determinar el alcance;</li><li>realizar las comunicaciones requeridas por la legislación y acuerdos aplicables.</li></ul>
        </section>

        <section><h2>19. Cambios a esta Política</h2>
          <p>eztram puede actualizar esta Política cuando cambien Campus, sus proveedores, sus funciones o la legislación aplicable.</p>
          <p>La fecha de actualización aparecerá al comienzo.</p>
          <p>Los cambios materiales podrán notificarse dentro de Campus.</p>
        </section>

        <section><h2>20. Contacto</h2><ContactSection /></section>
      </article>
    </LegalLayout>
  )
}

const TECHNOLOGIES = [
  ['Sesión de Campus', 'Mantener al usuario autenticado', 'Necesaria'],
  ['Estado OAuth o handoff temporal', 'Completar de forma segura el inicio de sesión', 'Necesaria'],
  ['Local Storage de tema', 'Recordar tema claro u oscuro', 'Preferencia'],
  ['Contexto local permitido', 'Recordar el curso seleccionado cuando corresponda', 'Preferencia'],
  ['Service Worker', 'Funcionamiento de la PWA', 'Funcional'],
  ['Cache Storage', 'Recursos estáticos y rendimiento', 'Funcional'],
  ['PushSubscription', 'Notificaciones solicitadas', 'Opcional / opt-in'],
]

export function CookiesPage() {
  return (
    <LegalLayout page="cookies">
      <article className="legal-document">
        <header><h1>Política de Cookies y Almacenamiento Local de eztram Campus</h1><UpdatedAt /></header>

        <section><h2>1. Alcance</h2>
          <p>Esta Política explica cómo eztram Campus utiliza cookies y otras tecnologías que pueden almacenar o acceder a información en el dispositivo.</p>
          <p>Estas tecnologías pueden incluir:</p>
          <ul><li>cookies;</li><li>Local Storage;</li><li>Service Workers;</li><li>Cache Storage;</li><li>PushSubscriptions.</li></ul>
        </section>

        <section><h2>2. Cookies necesarias</h2>
          <p>Campus utiliza cookies o mecanismos equivalentes necesarios para iniciar sesión y mantener una sesión segura.</p>
          <p>Estas tecnologías pueden utilizarse para:</p>
          <ul><li>autenticar al usuario;</li><li>mantener una sesión activa;</li><li>completar el flujo OAuth;</li><li>prevenir ataques;</li><li>validar solicitudes;</li><li>proteger la cuenta;</li><li>aplicar controles de seguridad.</li></ul>
          <p>Determinadas funciones autenticadas de Campus no pueden operar correctamente sin estas tecnologías.</p>
        </section>

        <section><h2>3. Inicio de sesión con Google</h2>
          <p>Al seleccionar "Continuar con Google", el usuario puede ser redirigido a servicios de Google.</p>
          <p>Google puede utilizar sus propias cookies durante el proceso de autenticación.</p>
          <p>Las tecnologías utilizadas directamente por Google están sujetas a las políticas de Google y no son controladas directamente por eztram.</p>
          <p>Campus recibe el resultado necesario de autenticación para establecer la sesión correspondiente.</p>
        </section>

        <section><h2>4. Preferencias locales</h2>
          <p>Campus puede utilizar almacenamiento local del navegador para recordar preferencias que no necesitan almacenarse en el servidor.</p>
          <p>Esto puede incluir:</p>
          <ul><li>tema claro;</li><li>tema oscuro;</li><li>último contexto de Campus permitido;</li><li>determinadas preferencias puramente visuales.</li></ul>
          <p>Por ejemplo, la preferencia de tema puede mantenerse mediante Local Storage.</p>
          <p>El usuario puede borrar estas preferencias eliminando los datos del sitio desde su navegador.</p>
        </section>

        <section><h2>5. PWA y almacenamiento en caché</h2>
          <p>Campus puede funcionar como Progressive Web App (PWA).</p>
          <p>Para ello puede utilizar:</p>
          <ul><li>Service Workers;</li><li>Cache Storage.</li></ul>
          <p>Estas tecnologías permiten:</p>
          <ul><li>cargar recursos de la interfaz;</li><li>mejorar rendimiento;</li><li>ofrecer una experiencia de aplicación instalada;</li><li>mantener determinados recursos disponibles según la estrategia de caché.</li></ul>
          <p>La información privada no debe almacenarse indiscriminadamente en cachés públicas.</p>
        </section>

        <section><h2>6. Web Push</h2>
          <p>Si el usuario activa las notificaciones, el navegador crea una PushSubscription.</p>
          <p>Esta puede contener:</p>
          <ul><li>endpoint de Push;</li><li>claves técnicas;</li><li>información necesaria para entregar mensajes al dispositivo.</li></ul>
          <p>Push no se activa automáticamente.</p>
          <p>El usuario debe autorizar las notificaciones cuando su navegador o sistema operativo lo solicite.</p>
          <p>El permiso puede revocarse posteriormente.</p>
        </section>

        <section><h2>7. Tecnologías utilizadas</h2>
          <div className="legal-table-scroll" tabIndex="0" role="region" aria-label="Tecnologías utilizadas" aria-describedby="technology-table-note">
            <table>
              <thead><tr><th scope="col">Tecnología</th><th scope="col">Finalidad</th><th scope="col">Categoría</th></tr></thead>
              <tbody>{TECHNOLOGIES.map(([technology, purpose, category]) => <tr key={technology}><th scope="row">{technology}</th><td>{purpose}</td><td>{category}</td></tr>)}</tbody>
            </table>
          </div>
          <p id="technology-table-note">Los nombres técnicos exactos pueden cambiar durante actualizaciones sin modificar su finalidad esencial.</p>
        </section>

        <section><h2>8. Analítica y publicidad</h2>
          <p>Campus no necesita cookies publicitarias ni tecnologías de seguimiento conductual para proporcionar sus funciones académicas principales.</p>
          <p>Si en el futuro eztram incorpora herramientas no esenciales como:</p>
          <ul><li>analítica de terceros;</li><li>pixels publicitarios;</li><li>seguimiento entre sitios;</li><li>publicidad personalizada;</li></ul>
          <p>esta Política deberá actualizarse y se implementarán los controles de consentimiento que correspondan antes de utilizarlas cuando sea necesario.</p>
        </section>

        <section><h2>9. Por qué Campus no muestra actualmente un banner de "Aceptar todas"</h2>
          <p>Determinadas tecnologías utilizadas por Campus son necesarias para proporcionar funciones solicitadas por el usuario, como autenticación, seguridad y mantenimiento de sesión.</p>
          <p>Mostrar un botón de "Rechazar todas" para tecnologías sin las cuales el usuario no puede acceder a la aplicación podría dar una impresión incorrecta sobre las opciones disponibles.</p>
          <p>Por esa razón, Campus informa sobre dichas tecnologías mediante esta Política.</p>
          <p>Las funciones opcionales que requieren autorización específica, como Web Push, solicitan su propio permiso.</p>
          <p>Si Campus incorpora tecnologías no esenciales que requieran consentimiento, se añadirá el mecanismo correspondiente.</p>
        </section>

        <section><h2>10. Cómo controlar estas tecnologías</h2>
          <p>El usuario puede, según la tecnología:</p>
          <ul><li>cerrar sesión;</li><li>eliminar cookies del navegador;</li><li>borrar datos del sitio;</li><li>eliminar Local Storage;</li><li>borrar la caché de la aplicación;</li><li>desinstalar la PWA;</li><li>cambiar preferencias desde Cuenta;</li><li>revocar permisos de notificaciones desde el navegador o dispositivo.</li></ul>
          <p>Al borrar determinados datos puede ser necesario iniciar sesión de nuevo o volver a configurar algunas preferencias.</p>
        </section>

        <section><h2>11. Cambios a esta Política</h2>
          <p>eztram puede actualizar esta Política cuando cambien las tecnologías utilizadas por Campus.</p>
          <p>La fecha de actualización aparecerá al inicio del documento.</p>
        </section>

        <section><h2>12. Contacto</h2><ContactSection /></section>
      </article>
    </LegalLayout>
  )
}

import { useEffect, useRef } from 'react'
import { Navigate } from 'react-router-dom'
import { ArrowUpRight, Bell, Calendar, CalendarDays, CheckCircle2, CodeXml, Globe, ListTodo, Plus, Users } from 'lucide-react'
import LoginButton from '../account/LoginButton.jsx'
import { useAccount } from '../account/AccountContext.jsx'
import PublicFooter from '../components/PublicFooter.jsx'
import { SELF_HOSTED } from '../config.js'
import { TITLE, DESCRIPTION, INDEPENDENT_TITLE, INDEPENDENT_DESCRIPTION } from '../seo.js'

const REPOSITORY = 'https://github.com/eztram/campus'
const DEPLOYMENT = 'https://docs.eztram.co/campus/despliegue/'

const FEATURES = [
  [ListTodo, 'Asignaciones', 'Consulta tareas, proyectos, exámenes y fechas de entrega desde un mismo lugar.'],
  [CalendarDays, 'Horario', 'Ve qué clase tienes ahora, cuál sigue y consulta tu semana completa.',
    { href: 'https://docs.eztram.co/campus/estudiantes/', label: 'Guía para estudiantes' }],
  SELF_HOSTED
    ? [Users, 'Estudiantes', 'Consulta los nombres y números de lista de tus compañeros de curso.']
    : [Bell, 'Recordatorios', 'Recibe notificaciones de nuevas tareas, entregas próximas y cambios importantes.'],
  [Calendar, 'Calendario', 'Reúne entregas, actividades y eventos institucionales sin perder de vista lo importante.'],
  [CheckCircle2, 'Tu progreso', 'Marca tareas como realizadas y consulta tu historial personal.'],
  [CodeXml, 'Código abierto', SELF_HOSTED
    ? 'La interfaz y el servidor básico tienen licencia MIT. Puedes adaptarlos a tu curso e instalarlos en un VPS, en Cloudflare Pages o Workers, en Vercel o en Netlify.'
    : 'La licencia MIT te permite adaptar la interfaz y el servidor básico de Campus a tu curso.',
  { href: '#self-hosted', label: 'Opciones de instalación' }],
]

const PLATFORMS = [
  ['vps', 'VPS con Docker', 'SQLite'],
  ['workers', 'Cloudflare Workers', 'D1'],
  ['pages', 'Cloudflare Pages', 'D1'],
  ['vercel', 'Vercel', 'Turso'],
  ['netlify', 'Netlify', 'Turso'],
]

const QUESTIONS = [
  ['¿Qué incluye la versión self-hosted?',
    'Incluye la aplicación web y una API para un curso con horarios, tareas, calendario y progreso individual. Las integraciones con Google y Moodle, las notificaciones y la tesorería requieren servicios adicionales.'],
  ['¿Basta con subir los archivos de la web?',
    'Para guardar el progreso de cada estudiante también necesitas ejecutar la API y conectar una base de datos. Las guías de cada plataforma explican cómo configurar ambas.'],
  ['¿Cómo entran los estudiantes?',
    'En campus.eztram.co usan la cuenta de Google autorizada por su centro. Si alojas Campus, comparte la dirección de tu instalación y entrega a cada estudiante su código personal en privado.'],
]

function setMeta(selector, value) {
  document.querySelector(selector)?.setAttribute('content', value)
}

function LandingMetadata() {
  useEffect(() => {
    const siteUrl = SELF_HOSTED ? window.location.origin + '/' : 'https://campus.eztram.co/'
    const title = SELF_HOSTED ? INDEPENDENT_TITLE : TITLE
    const description = SELF_HOSTED ? INDEPENDENT_DESCRIPTION : DESCRIPTION
    document.title = title
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', siteUrl)
    setMeta('meta[name="description"]', description)
    setMeta('meta[property="og:title"]', title)
    setMeta('meta[property="og:description"]', description)
    setMeta('meta[property="og:url"]', siteUrl)
    setMeta('meta[name="twitter:title"]', title)
    setMeta('meta[name="twitter:description"]', description)
  }, [])

  return null
}

function useLandingAnimations(rootRef) {
  useEffect(() => {
    const root = rootRef.current
    if (!root || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined

    const targets = [...root.querySelectorAll('[data-reveal]')]
    root.classList.add('motion-ready')

    if (!('IntersectionObserver' in window)) {
      targets.forEach((target) => target.classList.add('is-visible'))
      return () => root.classList.remove('motion-ready')
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return
        entry.target.classList.add('is-visible')
        observer.unobserve(entry.target)
      })
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' })

    targets.forEach((target) => observer.observe(target))
    return () => {
      observer.disconnect()
      root.classList.remove('motion-ready')
    }
  }, [rootRef])
}

function InstallationGuide() {
  return (
    <section className="landing-install" id="self-hosted" aria-labelledby="install-title">
      <div className="landing-install-intro" data-reveal>
        <p className="landing-eyebrow">Campus <span lang="en">self-hosted</span></p>
        <h2 id="install-title">Instala Campus en tu centro</h2>
        <p>Elige dónde alojar el curso y dónde guardar el progreso de tus estudiantes.</p>
        <ol>
          <li><a href="https://docs.eztram.co/campus/instalacion/">Prueba la demo local</a> con datos ficticios.</li>
          <li><a href={`${DEPLOYMENT}#curso`}>Configura tu curso</a> con las materias, los horarios y las primeras tareas.</li>
          <li><a href={`${DEPLOYMENT}#accesos`}>Genera los códigos de acceso</a> y sigue la guía de tu plataforma.</li>
        </ol>
      </div>
      <nav className="landing-platforms" aria-label="Guías de instalación por plataforma" data-reveal>
        <div className="landing-eyebrow"><span>Plataforma</span><span>Base de datos</span></div>
        {PLATFORMS.map(([id, platform, database]) => (
          <a key={id} href={`${DEPLOYMENT}#${id}`}>
            <strong>{platform}</strong>
            <span>{database}</span>
            <ArrowUpRight aria-hidden="true" />
          </a>
        ))}
      </nav>
      <section className="landing-faq" id="preguntas-frecuentes" aria-labelledby="faq-title" data-reveal>
        <h3 id="faq-title">Preguntas frecuentes</h3>
        <div>
          {QUESTIONS.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}<Plus aria-hidden="true" /></summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>
    </section>
  )
}

export default function LandingPage() {
  const account = useAccount()
  const landingRef = useRef(null)
  useLandingAnimations(landingRef)

  if (account.status === 'authenticated') return <Navigate to="/inicio" replace />

  return (
    <div className="landing-page" ref={landingRef}>
      <LandingMetadata />
      <main>
        <section className="landing-hero" aria-labelledby="landing-title" data-reveal>
          {!SELF_HOSTED && <a className="landing-language" href="/en/" hrefLang="en" lang="en"><Globe aria-hidden="true" />English</a>}
          <div className="landing-hero-logo">
            <img src="/images/og-image.jpg" alt="eztram Campus" />
          </div>
          <h1 id="landing-title">Todo tu curso, en un solo lugar.</h1>
          <p>{SELF_HOSTED
            ? 'Consulta tu horario, organiza tus tareas y sigue tu progreso. Para entrar, usa el código personal que te dio tu centro.'
            : 'eztram Campus es una agenda escolar de código abierto para estudiantes. Consulta tu horario de clases, organiza tus tareas y recibe recordatorios de entrega.'}</p>
          <div className="landing-hero-actions">
            <LoginButton className="landing-button landing-button-primary" returnTo="/inicio" />
            {!SELF_HOSTED && <a className="landing-button landing-button-secondary" href="#contacto">¿Lo quieres para tu curso?</a>}
          </div>
          <nav className="landing-source" aria-label="Código abierto">
            <a href={REPOSITORY}><CodeXml aria-hidden="true" />Código abierto en GitHub</a>
            <a href={DEPLOYMENT}>Guía de instalación<ArrowUpRight aria-hidden="true" /></a>
          </nav>
        </section>

        <section className="landing-features" id="caracteristicas" aria-labelledby="features-title">
          <div className="landing-section-heading" data-reveal>
            <p>Todo lo que necesitas</p>
            <h2 id="features-title">Mantén tu curso organizado</h2>
          </div>
          <div className="landing-feature-grid">
            {FEATURES.map(([Icon, title, description, link]) => (
              <article className="landing-feature" key={title} data-reveal>
                <Icon aria-hidden="true" />
                <h3>{title}</h3>
                <p>{description}</p>
                {!SELF_HOSTED && link && <a href={link.href}>{link.label}</a>}
              </article>
            ))}
          </div>
        </section>

        {!SELF_HOSTED && <InstallationGuide />}

        {!SELF_HOSTED && <section className="landing-contact" id="contacto" aria-labelledby="contact-title" data-reveal>
          <p className="landing-eyebrow">Para tu curso</p>
          <h2 id="contact-title">¿Lo quieres para tu curso?</h2>
          <p>eztram Campus puede adaptarse a diferentes cursos y centros educativos.</p>
          <p>Cuéntanos sobre tu curso y te ayudamos a configurarlo.</p>
          <a className="landing-button landing-button-primary" href="mailto:support@eztram.co?subject=eztram%20Campus">Contactar</a>
          <a className="landing-email" href="mailto:support@eztram.co">support@eztram.co</a>
        </section>}
      </main>

      <PublicFooter />
    </div>
  )
}

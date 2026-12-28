import { useEffect, useRef } from 'react'
import { Navigate } from 'react-router-dom'
import { ArrowUpRight, Bell, Calendar, CalendarDays, CheckCircle2, CodeXml, ListTodo, Users } from 'lucide-react'
import LoginButton from '../account/LoginButton.jsx'
import { useAccount } from '../account/AccountContext.jsx'
import PublicFooter from '../components/PublicFooter.jsx'
import { SELF_HOSTED } from '../config.js'

const REPOSITORY = 'https://github.com/eztram/campus'
const TITLE = 'eztram Campus — Organiza tu curso'
const DESCRIPTION = SELF_HOSTED
  ? 'Organiza asignaciones, horarios y eventos de tu curso con eztram Campus.'
  : 'Organiza asignaciones, horarios, eventos y recordatorios de tu curso con eztram Campus.'

const FEATURES = [
  [ListTodo, 'Asignaciones', 'Consulta tareas, proyectos, exámenes y fechas de entrega desde un mismo lugar.'],
  [CalendarDays, 'Horario', 'Ve qué clase tienes ahora, cuál sigue y consulta tu semana completa.'],
  SELF_HOSTED
    ? [Users, 'Estudiantes', 'Consulta los nombres y números de lista de tus compañeros de curso.']
    : [Bell, 'Recordatorios', 'Recibe notificaciones de nuevas tareas, entregas próximas y cambios importantes.'],
  [Calendar, 'Calendario', 'Reúne entregas, actividades y eventos institucionales sin perder de vista lo importante.'],
  [CheckCircle2, 'Tu progreso', 'Marca tareas como realizadas y consulta tu historial personal.'],
  [CodeXml, 'Código abierto', 'La interfaz y el servidor básico tienen licencia MIT. Puedes adaptarlos a tu curso e instalarlos en un VPS, en Cloudflare Pages o Workers, en Vercel o en Netlify.'],
]

function setMeta(selector, value) {
  document.querySelector(selector)?.setAttribute('content', value)
}

function LandingMetadata() {
  useEffect(() => {
    const siteUrl = SELF_HOSTED ? window.location.origin + '/' : 'https://campus.eztram.co/'
    document.title = TITLE
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', siteUrl)
    setMeta('meta[name="description"]', DESCRIPTION)
    setMeta('meta[property="og:title"]', TITLE)
    setMeta('meta[property="og:description"]', DESCRIPTION)
    setMeta('meta[property="og:url"]', siteUrl)
    setMeta('meta[name="twitter:title"]', TITLE)
    setMeta('meta[name="twitter:description"]', DESCRIPTION)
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
          <div className="landing-hero-logo">
            <img src="/images/og-image.jpg" alt="eztram Campus" />
          </div>
          <h1 id="landing-title">Todo tu curso, en un solo lugar.</h1>
          <p>{SELF_HOSTED
            ? 'Consulta tu horario, organiza tus tareas y sigue tu progreso. Para entrar, usa el código personal que te dio tu centro.'
            : 'Organiza tus asignaciones, consulta tu horario, recibe recordatorios y mantente al día con tu curso.'}</p>
          <div className="landing-hero-actions">
            <LoginButton className="landing-button landing-button-primary" returnTo="/inicio" />
            {!SELF_HOSTED && <a className="landing-button landing-button-secondary" href="#contacto">¿Lo quieres para tu curso?</a>}
          </div>
          <nav className="landing-source" aria-label="Código abierto">
            <a href={REPOSITORY}><CodeXml aria-hidden="true" />Código abierto en GitHub</a>
            <a href="https://docs.eztram.co/campus/despliegue/">Guía de instalación<ArrowUpRight aria-hidden="true" /></a>
          </nav>
        </section>

        <section className="landing-features" id="caracteristicas" aria-labelledby="features-title">
          <div className="landing-section-heading" data-reveal>
            <p>Todo lo que necesitas</p>
            <h2 id="features-title">Mantén tu curso organizado</h2>
          </div>
          <div className="landing-feature-grid">
            {FEATURES.map(([Icon, title, description]) => (
              <article className="landing-feature" key={title} data-reveal>
                <Icon aria-hidden="true" />
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>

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

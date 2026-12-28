import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { ArrowUpRight, CalendarDays, ListTodo, CheckCircle2, Server, Cloud, CodeXml } from 'lucide-react'
import { AccountProvider } from '../src/account/AccountContext.jsx'
import LandingPage from '../src/pages/LandingPage.jsx'

const repo = 'https://github.com/eztram/campus'
const guide = 'https://docs.eztram.co/campus/despliegue/'

const features = [
  [CalendarDays, 'Class schedule', 'Check the next class, room and start time. Switch between a day, a week and the monthly calendar.'],
  [ListTodo, 'Assignments', 'Filter tasks by subject and see the instructions, due date and estimated time for each assignment.'],
  [CheckCircle2, 'Private progress', 'Everyone sees the same deadlines. Each student marks their own work as complete and can review their history.'],
]

function EnglishPage() {
  return (
    <div className="landing-page">
      <main>
        <section className="landing-hero">
          <a className="landing-language" href="/" lang="es" hrefLang="es">Español</a>
          <div className="landing-hero-logo"><img src="/images/og-image.jpg" alt="eztram Campus" /></div>
          <h1>A self-hosted student planner for your class.</h1>
          <p>Keep your timetable, assignments and exams in one place. Run the open-source app on your own server or deploy it to the cloud. The app and setup guides are in Spanish.</p>
          <div className="landing-hero-actions">
            <a className="landing-button landing-button-primary" href="#install">Self-host Campus</a>
            <a className="landing-button landing-button-secondary" href="#cloud-hosting">Cloud hosting by eztram</a>
          </div>
          <nav className="landing-source" aria-label="More options">
            <a href="/auth/login?returnTo=%2Finicio" hrefLang="es">Already on Campus? Sign in with Google</a>
            <a href={repo}>View on GitHub <ArrowUpRight aria-hidden="true" /></a>
          </nav>
        </section>
        <section className="landing-features">
          <div className="landing-section-heading"><p>For students</p><h2>Plan the week together.</h2></div>
          <div className="landing-feature-grid">
            {features.map(([Icon, title, text]) => (
              <article className="landing-feature" key={title}><Icon aria-hidden="true" /><h3>{title}</h3><p>{text}</p></article>
            ))}
          </div>
        </section>
        <section className="landing-contact" id="cloud-hosting">
          <p className="landing-eyebrow">Managed cloud hosting</p>
          <h2>Let eztram host your class.</h2>
          <p>Want to use Campus without running a server? Contact us about cloud hosting for your school. If your class is already on eztram Campus, sign in with the Google account your school authorized.</p>
          <a className="landing-button landing-button-primary" href="mailto:support@eztram.co?subject=Campus%20cloud%20hosting">support@eztram.co</a>
          <a className="landing-email" href="/auth/login?returnTo=%2Finicio">Continue with Google</a>
          <p>Have a personal code instead? Open your school’s own Campus address and enter your code there.</p>
        </section>
        <section className="landing-features" id="install">
          <div className="landing-section-heading"><p>For schools</p><h2>How to self-host Campus</h2></div>
          <div className="landing-feature-grid">
            <article className="landing-feature">
              <CodeXml aria-hidden="true" /><h3>1. Try a sample course</h3>
              <p>Clone the <a href={repo}>MIT-licensed repository</a>. With Node.js 24, run <code>npm ci</code> and <code>npm run demo</code>. The <a href="https://docs.eztram.co/campus/instalacion/">local demo</a> uses sample data and resets on restart.</p>
            </article>
            <article className="landing-feature">
              <Server aria-hidden="true" /><h3>2. Set up your class</h3>
              <p>Customize the <a href={guide+'#curso'}>course file</a> in a private copy. Set your domain, create a private roster and generate <a href={guide+'#accesos'}>individual access codes</a>. Each installation serves one class.</p>
            </article>
            <article className="landing-feature">
              <Cloud aria-hidden="true" /><h3>3. Choose a host</h3>
              <p>Run <a href={guide+'#vps'}>Docker on a VPS</a> with SQLite, use D1 with Cloudflare <a href={guide+'#pages'}>Pages</a> or <a href={guide+'#workers'}>Workers</a>, or use Turso with <a href={guide+'#vercel'}>Vercel</a> or <a href={guide+'#netlify'}>Netlify</a>.</p>
            </article>
          </div>
        </section>
        <section className="landing-contact">
          <p className="landing-eyebrow">Self-hosted edition</p>
          <h2>What’s included?</h2>
          <p>You get the React interface, a backend for one class and a database for student progress. You can run them without an eztram account. Google sign-in, Moodle, notifications and payments need additional services.</p>
          <a className="landing-button landing-button-primary" href={guide} hrefLang="es">Read the deployment guide</a>
          <a className="landing-email" href="https://docs.eztram.co/campus/api/" hrefLang="es">Explore the API</a>
        </section>
      </main>
      <footer className="landing-footer">
        <nav aria-label="Campus links">
          <a href="/" hrefLang="es">eztram Campus · Español</a>
          <a href={repo+'/blob/main/LICENSE'}>MIT license</a>
          <a href="https://eztram.co/proyectos/">More projects by eztram</a>
        </nav>
      </footer>
    </div>
  )
}

export function render(language) {
  return renderToStaticMarkup(language === 'en'
    ? <EnglishPage />
    : <MemoryRouter><AccountProvider><LandingPage /></AccountProvider></MemoryRouter>)
}

import { Link } from 'react-router-dom'

export default function PublicFooter() {
  return (
    <footer className="landing-footer" data-reveal>
      <div className="landing-footer-grid">
        <div className="landing-footer-intro">
          <Link className="landing-footer-logo" to="/" aria-label="Ir a la página principal de eztram Campus">
            <img src="/images/og-image.jpg" alt="eztram Campus" />
          </Link>
          <p>Organiza tu curso de una forma más simple.</p>
          <span>Un producto de <a className="landing-footer-eztram" href="https://eztram.co">eztram</a>.</span>
        </div>
        <nav aria-label="Legal">
          <strong>Legal</strong>
          <Link to="/legal/terminos">Términos</Link>
          <Link to="/legal/privacidad">Privacidad</Link>
          <Link to="/legal/cookies">Cookies</Link>
        </nav>
        <div className="landing-footer-column">
          <strong>Contacto</strong>
          <a href="mailto:support@eztram.co">support@eztram.co</a>
        </div>
      </div>
      <p className="landing-copyright">© 2026 <a className="landing-footer-eztram" href="https://eztram.co">eztram</a>. Todos los derechos reservados.</p>
    </footer>
  )
}

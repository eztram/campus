import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { getAllGalleryItems } from './gallery.js'

function Lightbox({ items, index, onChange, onClose }) {
  const touchStartX = useRef(null)

  const previous = () => onChange((index - 1 + items.length) % items.length)
  const next = () => onChange((index + 1) % items.length)

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        previous()
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        next()
      }
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKeyDown)
    }
  })

  const handleTouchEnd = (event) => {
    if (touchStartX.current === null) return

    const distance = event.changedTouches[0].clientX - touchStartX.current
    touchStartX.current = null

    if (distance > 50) previous()
    if (distance < -50) next()
  }

  return (
    <div
      className="lightbox"
      role="dialog"
      aria-modal="true"
      aria-label="Fotografía ampliada"
      onTouchStart={(event) => { touchStartX.current = event.touches[0].clientX }}
      onTouchEnd={handleTouchEnd}
    >
      <button className="lightbox-close" type="button" onClick={onClose} aria-label="Cerrar" autoFocus>×</button>
      <button className="lightbox-previous" type="button" onClick={previous} aria-label="Anterior">←</button>
      <img src={items[index].url} alt="" />
      <button className="lightbox-next" type="button" onClick={next} aria-label="Siguiente">→</button>
    </div>
  )
}

export default function GalleryPage() {
  const [state, setState] = useState({ status: 'loading', items: [] })
  const [selectedKey, setSelectedKey] = useState(null)
  const selectedIndex = state.items.findIndex((item) => item.key === selectedKey)

  useEffect(() => {
    document.title = 'Galería — ELO'
    const controller = new AbortController()

    getAllGalleryItems(controller.signal, (items) => {
      setState({ status: 'loading', items })
    })
      .then((items) => setState({ status: 'success', items }))
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setState((current) => ({ ...current, status: 'error' }))
        }
      })

    return () => controller.abort()
  }, [])

  return (
    <main className="page gallery-page">
      <Link className="back-link" to="/" aria-label="Volver">←</Link>
      <h1>Galería</h1>

      {state.status === 'loading' && !state.items.length && <p role="status">Cargando...</p>}
      {state.status === 'error' && <p role="alert">No se pudo cargar.</p>}
      {state.status === 'success' && !state.items.length && <p>No hay fotos.</p>}

      {state.items.length > 0 && (
        <div className="gallery-grid">
          {state.items.map((item, index) => (
            <button
              className="gallery-image"
              type="button"
              key={item.key}
              onClick={() => setSelectedKey(item.key)}
              aria-label={`Abrir fotografía ${index + 1}`}
            >
              <img src={item.url} alt="" loading="lazy" decoding="async" />
            </button>
          ))}
        </div>
      )}

      {selectedIndex >= 0 && state.items[selectedIndex] && (
        <Lightbox
          items={state.items}
          index={selectedIndex}
          onChange={(index) => setSelectedKey(state.items[index].key)}
          onClose={() => setSelectedKey(null)}
        />
      )}
    </main>
  )
}

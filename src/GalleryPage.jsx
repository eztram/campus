import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { getAllGalleryItems } from './gallery.js'
import Lightbox from './Lightbox.jsx'

export default function GalleryPage() {
  const [state, setState] = useState({ status: 'loading', items: [] })
  const [selectedKey, setSelectedKey] = useState(null)
  const selectedIndex = state.items.findIndex((item) => item.key === selectedKey)

  useEffect(() => {
    document.title = 'Galería — eztram Campus'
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
      <Link className="back-link" to="/inicio" aria-label="Volver"><ArrowLeft aria-hidden="true" /></Link>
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

import { useEffect, useRef } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'

export default function Lightbox({ items, index, onChange, onClose, label = 'Imagen ampliada' }) {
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
      aria-label={label}
      onTouchStart={(event) => { touchStartX.current = event.touches[0].clientX }}
      onTouchEnd={handleTouchEnd}
    >
      <button className="lightbox-close" type="button" onClick={onClose} aria-label="Cerrar" autoFocus><X aria-hidden="true" /></button>
      <button className="lightbox-previous" type="button" onClick={previous} aria-label="Anterior"><ChevronLeft aria-hidden="true" /></button>
      <img src={items[index].url} alt={items[index].alt ?? ''} />
      <button className="lightbox-next" type="button" onClick={next} aria-label="Siguiente"><ChevronRight aria-hidden="true" /></button>
    </div>
  )
}

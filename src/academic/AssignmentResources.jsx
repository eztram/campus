import { useState } from 'react'
import Lightbox from '../Lightbox.jsx'
import {
  formatFileSize,
  isImageResource,
  resourceFormat,
  resourcesOf,
  safeAssignmentPath,
  safeExternalUrl,
  safeYoutubeUrl,
  validYoutubeId,
} from './resources.js'

function FileResource({ resource }) {
  const href = safeAssignmentPath(resource.public_path)
  if (!href) return null
  const format = resourceFormat(resource)
  const size = formatFileSize(resource.size_bytes)
  const action = format === 'PDF' ? 'Abrir PDF' : 'Abrir'

  return (
    <a className="resource-file" href={href} target="_blank" rel="noopener">
      <strong>{resource.title ?? resource.filename ?? 'Archivo'}</strong>
      <span>{[format, size].filter(Boolean).join(' · ')}</span>
      <span>{action}</span>
    </a>
  )
}

function YoutubeResource({ resource }) {
  const videoId = validYoutubeId(resource.video_id)
  const externalUrl = safeYoutubeUrl(resource.url)
  if (!videoId && !externalUrl) return null

  return (
    <article className="resource-video">
      <h3>{resource.title ?? 'Video'}</h3>
      {videoId && (
        <div className="video-frame">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${videoId}`}
            title={resource.title ?? 'Video de apoyo'}
            loading="lazy"
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      )}
      {externalUrl && <a className="simple-button" href={externalUrl} target="_blank" rel="noopener noreferrer">Ver en YouTube</a>}
    </article>
  )
}

function LinkResource({ resource }) {
  const href = safeExternalUrl(resource.url)
  if (!href) return null
  return (
    <a className="resource-file" href={href} target="_blank" rel="noopener noreferrer">
      <strong>{resource.title ?? 'Enlace'}</strong>
      <span>Abrir</span>
    </a>
  )
}

export default function AssignmentResources({ assignment }) {
  const resources = resourcesOf(assignment)
  const images = resources.filter((resource) => resource.type === 'file' && isImageResource(resource) && safeAssignmentPath(resource.public_path))
  const files = resources.filter((resource) => resource.type === 'file' && !isImageResource(resource) && safeAssignmentPath(resource.public_path))
  const videos = resources.filter((resource) => resource.type === 'youtube' && (validYoutubeId(resource.video_id) || safeYoutubeUrl(resource.url)))
  const links = resources.filter((resource) => resource.type === 'link' && safeExternalUrl(resource.url))
  const [selectedImage, setSelectedImage] = useState(null)
  const lightboxItems = images.map((resource) => ({
    key: resource.public_path,
    url: safeAssignmentPath(resource.public_path),
    alt: resource.title ?? resource.filename ?? '',
  }))
  const selectedIndex = lightboxItems.findIndex((item) => item.key === selectedImage)

  if (!files.length && !images.length && !videos.length && !links.length) return null

  return (
    <section className="assignment-resources">
      <h2>Material</h2>
      {files.length > 0 && <div className="resource-list">{files.map((resource, index) => <FileResource key={resource.public_path ?? `${resource.title}-${index}`} resource={resource} />)}</div>}
      {images.length > 0 && (
        <div className="resource-images">
          {images.map((resource) => (
            <button type="button" key={resource.public_path} onClick={() => setSelectedImage(resource.public_path)}>
              <img src={safeAssignmentPath(resource.public_path)} alt={resource.title ?? resource.filename ?? ''} loading="lazy" />
              <span>{resource.title ?? resource.filename ?? 'Imagen'}</span>
            </button>
          ))}
        </div>
      )}
      {videos.map((resource, index) => <YoutubeResource key={resource.video_id ?? `${resource.title}-${index}`} resource={resource} />)}
      {links.length > 0 && <div className="resource-list">{links.map((resource, index) => <LinkResource key={resource.url ?? `${resource.title}-${index}`} resource={resource} />)}</div>}
      {selectedIndex >= 0 && (
        <Lightbox
          items={lightboxItems}
          index={selectedIndex}
          onChange={(index) => setSelectedImage(lightboxItems[index].key)}
          onClose={() => setSelectedImage(null)}
          label="Material ampliado"
        />
      )}
    </section>
  )
}

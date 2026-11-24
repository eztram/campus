import { useCallback, useRef, useState } from 'react'
import { Paperclip, X } from 'lucide-react'
import { uploadAssignmentFile } from '../assignments/api.js'
import { ASSIGNMENT_MESSAGES, UPLOAD_EXTENSIONS, assignmentErrorMessage, uploadProblem } from '../assignments/model.js'
import { AI_MESSAGES, MAX_ATTACHMENTS } from './model.js'

/** Uploads files as soon as they are picked; the message only sends ready upload ids. */
export function useAttachments(courseId, upload = uploadAssignmentFile) {
  const [items, setItemsState] = useState([])
  const [error, setError] = useState('')
  const counter = useRef(0)
  const current = useRef(items)
  const setItems = useCallback((next) => {
    current.current = typeof next === 'function' ? next(current.current) : next
    setItemsState(current.current)
  }, [])
  const patch = useCallback((key, values) => setItems((list) => list.map((item) => (item.key === key ? { ...item, ...values } : item))), [setItems])

  const add = useCallback((fileList) => {
    const files = [...(fileList ?? [])]
    if (!files.length) return
    setError('')
    const room = MAX_ATTACHMENTS - current.current.length
    if (files.length > room) setError(AI_MESSAGES.maxFiles)
    const accepted = []
    for (const file of files.slice(0, Math.max(0, room))) {
      const problem = uploadProblem(file)
      if (problem) {
        setError(problem === 'size' ? ASSIGNMENT_MESSAGES.tooLarge : ASSIGNMENT_MESSAGES.fileType)
        continue
      }
      counter.current += 1
      accepted.push({ key: `a${counter.current}`, filename: file.name, status: 'uploading', uploadId: null, file })
    }
    if (!accepted.length) return
    setItems((list) => [...list, ...accepted.map(({ file: _file, ...item }) => item)])
    for (const { key, file } of accepted) {
      upload(courseId, file)
        .then(({ uploadId }) => patch(key, { status: 'ready', uploadId }))
        .catch((caught) => {
          patch(key, { status: 'error' })
          setError(assignmentErrorMessage(caught))
        })
    }
  }, [courseId, upload, setItems, patch])

  return {
    items,
    error,
    add,
    remove: useCallback((key) => setItems((list) => list.filter((item) => item.key !== key)), [setItems]),
    clear: useCallback(() => {
      setItems([])
      setError('')
    }, [setItems]),
    uploading: items.some((item) => item.status === 'uploading'),
    hasFailed: items.some((item) => item.status === 'error'),
  }
}

export const readyUploads = (items) => items.filter((item) => item.status === 'ready').map((item) => ({ upload_id: item.uploadId }))

export function AttachmentList({ items, onRemove, disabled }) {
  if (!items.length) return null
  return (
    <ul className="chat-attachments" aria-label="Archivos adjuntos">
      {items.map((item) => (
        <li key={item.key} className={`is-${item.status}`}>
          {item.status === 'uploading' ? <span className="pay-spinner" aria-hidden="true" /> : <Paperclip aria-hidden="true" />}
          <span className="chat-attachment-name">{item.filename}</span>
          {item.status !== 'ready' && (
            <span className="chat-attachment-state">{item.status === 'uploading' ? 'Subiendo…' : 'No se subió'}</span>
          )}
          {onRemove && (
            <button type="button" disabled={disabled} onClick={() => onRemove(item.key)} aria-label={`Quitar ${item.filename}`}>
              <X aria-hidden="true" />
            </button>
          )}
        </li>
      ))}
    </ul>
  )
}

export function AttachButton({ attachments, disabled, label = 'Adjuntar archivo' }) {
  const full = attachments.items.length >= MAX_ATTACHMENTS
  return (
    <label className={`chat-attach-button${disabled || full ? ' is-disabled' : ''}`} aria-label={label} title={label}>
      <Paperclip aria-hidden="true" />
      <input
        type="file"
        multiple
        accept={UPLOAD_EXTENSIONS.join(',')}
        disabled={disabled || full}
        onChange={(event) => {
          attachments.add(event.target.files)
          event.target.value = ''
        }}
      />
    </label>
  )
}

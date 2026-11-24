import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { SendHorizontal } from 'lucide-react'
import { formatDateTime } from '../academic/dates.js'
import { useCampus } from '../account/CampusContext.jsx'
import { useOnlineStatus } from '../hooks.js'
import { ADMIN_MESSAGES, adminErrorMessage } from '../admin/errors.js'
import { askAssistant } from './api.js'

export const ASSISTANT_SUGGESTIONS = Object.freeze([
  '¿Qué tengo hoy?',
  '¿Qué toca mañana?',
  '¿Qué tareas tengo pendientes?',
  '¿Cuál es mi próxima clase?',
  '¿Debo algo?',
])
const OFFLINE = 'Necesitas conexión para usar el asistente.'

function OverdueList({ items }) {
  return (
    <ul className="assistant-items">
      {items.map((item) => (
        <li key={item.id}>
          <Link to={`/asignaciones/${item.id}`}>{item.title}</Link>
          <small>{[item.subject, item.dueAt && formatDateTime(item.dueAt, { weekday: true })].filter(Boolean).join(' · ')}</small>
        </li>
      ))}
    </ul>
  )
}

function Reply({ reply, onAsk }) {
  const [showOverdue, setShowOverdue] = useState(false)
  return (
    <>
      {reply.message.split(/\n{2,}/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}
      {reply.overdue.length > 0 && !showOverdue && (
        <button type="button" className="admin-text-button" onClick={() => setShowOverdue(true)}>Ver atrasadas</button>
      )}
      {showOverdue && <OverdueList items={reply.overdue} />}
      {reply.suggestions.length > 0 && onAsk && (
        <div className="assistant-followups">
          {reply.suggestions.map((suggestion) => <button key={suggestion} type="button" onClick={() => onAsk(suggestion)}>{suggestion}</button>)}
        </div>
      )}
    </>
  )
}

export function AssistantView({ messages, draft, sending, blocked, online, onDraft, onAsk }) {
  const canAsk = !sending && !blocked && online
  return (
    <main className="page assistant-page">
      <header className="assistant-header">
        <h1>Asistente</h1>
        <p>Pregúntame sobre tu curso.</p>
      </header>
      {!messages.length && (
        <div className="assistant-suggestions" aria-label="Sugerencias">
          {ASSISTANT_SUGGESTIONS.map((suggestion) => (
            <button key={suggestion} type="button" disabled={!canAsk} onClick={() => onAsk(suggestion)}>{suggestion}</button>
          ))}
        </div>
      )}
      <div className="assistant-log" aria-live="polite">
        {messages.map((message, index) => (
          <div key={index} className={`assistant-message ${message.role}${message.error ? ' error' : ''}`}>
            {message.reply
              ? <Reply reply={message.reply} onAsk={index === messages.length - 1 && canAsk ? onAsk : null} />
              : <p>{message.text}</p>}
          </div>
        ))}
        {sending && <div className="assistant-message assistant pending"><p>Pensando…</p></div>}
      </div>
      {!online && <p className="offline-label" role="status">{OFFLINE}</p>}
      <form
        className="assistant-input assistant-input-fixed"
        onSubmit={(event) => {
          event.preventDefault()
          onAsk(draft)
        }}
      >
        <input
          value={draft}
          onChange={(event) => onDraft(event.target.value)}
          placeholder="Pregunta sobre tu curso..."
          aria-label="Pregunta sobre tu curso"
          maxLength={500}
          enterKeyHint="send"
        />
        <button type="submit" aria-label="Enviar" disabled={!canAsk || !draft.trim()}>
          <SendHorizontal aria-hidden="true" />
        </button>
      </form>
    </main>
  )
}

export default function AssistantPage() {
  const { active, capabilities } = useCampus()
  const online = useOnlineStatus()
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const [conversationId, setConversationId] = useState(null)
  const unblockTimer = useRef(null)

  useEffect(() => { document.title = 'Asistente — eztram Campus' }, [])
  useEffect(() => () => clearTimeout(unblockTimer.current), [])

  if (!capabilities.canUseMemberAI()) {
    return (
      <main className="page assistant-page">
        <h1>Asistente</h1>
        <p role="status">{ADMIN_MESSAGES.featureDisabled}</p>
      </main>
    )
  }

  async function ask(question) {
    const text = question.trim()
    if (!text || sending || blocked) return
    setDraft('')
    setSending(true)
    setMessages((list) => [...list, { role: 'user', text }])
    try {
      const reply = await askAssistant(active.courseId, text, conversationId)
      if (reply.conversationId) setConversationId(reply.conversationId)
      setMessages((list) => [...list, { role: 'assistant', reply }])
    } catch (caught) {
      if (caught?.status === 429) {
        setBlocked(true)
        const seconds = Math.min(Math.max(Number(caught.retryAfter) || 10, 1), 120)
        unblockTimer.current = setTimeout(() => setBlocked(false), seconds * 1000)
      }
      const text = caught?.offline ? OFFLINE : adminErrorMessage(caught, { assistant: true })
      setMessages((list) => [...list, { role: 'assistant', text, error: true }])
    } finally {
      setSending(false)
    }
  }

  return <AssistantView messages={messages} draft={draft} sending={sending} blocked={blocked} online={online} onDraft={setDraft} onAsk={ask} />
}

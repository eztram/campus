import { addDays, formatDayKey, startOfWeek } from './dates.js'
import { ChevronLeft, ChevronRight } from 'lucide-react'

export default function DaySelector({ selected, onChange }) {
  const monday = startOfWeek(selected)
  const days = Array.from({ length: 5 }, (_, index) => addDays(monday, index))

  return (
    <div className="day-navigation">
      <div className="date-navigation">
        <button type="button" onClick={() => onChange(addDays(selected, -1))} aria-label="Día anterior"><ChevronLeft aria-hidden="true" /></button>
        <strong>{formatDayKey(selected, { month: 'long', year: true })}</strong>
        <button type="button" onClick={() => onChange(addDays(selected, 1))} aria-label="Día siguiente"><ChevronRight aria-hidden="true" /></button>
      </div>
      <div className="day-selector" aria-label="Días laborables">
        {days.map((day) => (
          <button
            type="button"
            key={day}
            className={day === selected ? 'selected' : ''}
            aria-pressed={day === selected}
            onClick={() => onChange(day)}
          >
            {formatDayKey(day, { weekday: true, month: undefined })}
          </button>
        ))}
      </div>
    </div>
  )
}

import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import ScheduleList from './ScheduleList.jsx'

describe('effective schedule list', () => {
  const schedule = [
    { id: 'past', starts_at: '08:00', ends_at: '08:45', subject: { id: 'math', display_name: 'Matemática' } },
    { id: 'current', starts_at: '10:00', ends_at: '10:35', subject: { id: 'mde', name: 'MDE_Electrodomésticos' } },
    { id: 'next', starts_at: '10:35', ends_at: '11:15', subject: { id: 'mee', name: 'MEE_Potencia y Control' } },
  ]

  it('renders clear times and live temporal states without internal subject codes', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ScheduleList schedule={schedule} date="2026-09-18" now={new Date('2026-09-18T14:15:00.000Z')} />
      </MemoryRouter>,
    )

    expect(html).toContain('temporal-past')
    expect(html).toContain('temporal-current')
    expect(html).toContain('temporal-next')
    expect(html).toContain('08:00')
    expect(html).toContain('08:45')
    expect(html).toContain('Taller')
    expect(html).toContain('Electrodomésticos')
    expect(html).not.toContain('MDE_')
  })

  it('links a class to the existing assignment subject filter', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ScheduleList schedule={schedule.slice(0, 1)} date="2026-09-18" now={new Date('2026-09-18T12:00:00.000Z')} />
      </MemoryRouter>,
    )
    expect(html).toContain('href="/asignaciones?subject=matematica"')
  })

  it('repeats the full range and does not link pauses', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ScheduleList schedule={[{
          id: 'break',
          starts_at: '09:30',
          ends_at: '09:50',
          display_name: 'Receso',
          subject: { id: 'break-subject' },
        }]} date="2026-09-18" now={new Date('2026-09-18T13:40:00.000Z')} />
      </MemoryRouter>,
    )
    expect(html).toContain('09:30 – 09:50')
    expect(html).toContain('schedule-pause')
    expect(html).not.toContain('/asignaciones?subject=')
  })

  it('renders the real start_time/end_time API shape and marks it past', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ScheduleList schedule={[{
          id: 'civic',
          start_time: '07:40:00',
          end_time: '08:00:00',
          display_name: 'Acto Cívico',
        }]} date="2026-09-18" now={new Date('2026-09-18T20:10:00.000Z')} />
      </MemoryRouter>,
    )
    expect(html).toContain('07:40 – 08:00')
    expect(html).toContain('temporal-past')
    expect(html).not.toContain('Próxima')
  })
})

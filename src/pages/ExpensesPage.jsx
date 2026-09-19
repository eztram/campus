import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { availableMoney, EXPENSE_STATE, formatMoney } from '../expenses.js'

function SummaryItem({ label, value, available = false }) {
  return (
    <div className={available ? 'expense-summary-item expense-summary-available' : 'expense-summary-item'}>
      <span>{label}</span>
      <strong>{formatMoney(value)}</strong>
    </div>
  )
}

export default function ExpensesPage() {
  useEffect(() => { document.title = 'Gastos — eztram Campus' }, [])

  return (
    <main className="page expenses-page">
      <Link className="back-link" to="/transparencia" aria-label="Volver"><ArrowLeft aria-hidden="true" /></Link>
      <h1>Gastos</h1>

      <section className="expense-summary" aria-label="Resumen del dinero">
        <SummaryItem label="Dinero recibido" value={EXPENSE_STATE.received} />
        <SummaryItem label="Gastado" value={EXPENSE_STATE.spent} />
        <SummaryItem label="Disponible" value={availableMoney(EXPENSE_STATE)} available />
      </section>

      <section className="expense-section">
        <h2>De dónde sale el dinero</h2>
        <dl className="expense-sources">
          {EXPENSE_STATE.sources.map((source) => (
            <div key={source.name}>
              <dt>{source.name}</dt>
              <dd>{formatMoney(source.amount)}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="expense-section">
        <h2>En qué se ha gastado</h2>
        <div className="expense-movements">
          {EXPENSE_STATE.movements.map((movement) => (
            <article key={movement.id}>
              <time>{movement.date}</time>
              <div className="expense-movement-heading">
                <h3>{movement.concept}</h3>
                <strong>{formatMoney(movement.amount)}</strong>
              </div>
              <p><span>Origen:</span><br />{movement.source}</p>
              {movement.description && <p>{movement.description}</p>}
            </article>
          ))}
        </div>
      </section>
    </main>
  )
}

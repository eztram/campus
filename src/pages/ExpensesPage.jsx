import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { getExpenses } from '../api.js'
import { expenseData, formatExpenseDate, formatMoney, fundSourceName, receiptHref } from '../expenses.js'
import { useRequest } from '../hooks.js'

function SummaryItem({ label, value, available = false }) {
  return (
    <div className={available ? 'expense-summary-item expense-summary-available' : 'expense-summary-item'}>
      <span>{label}</span>
      <strong>{formatMoney(value)}</strong>
    </div>
  )
}

function sourceName(source) {
  return source.name ?? source.title ?? source.label ?? 'Sin nombre'
}

export function ExpensesContent({ request }) {
  if (request.status === 'loading') return <p role="status">Cargando gastos...</p>
  if (request.status === 'error') return <p role="alert">No se pudieron cargar los gastos.</p>

  const { summary, sources, expenses } = expenseData(request.data)

  return (
    <>
      <section className="expense-summary" aria-label="Resumen del dinero">
        <SummaryItem label="Dinero recibido" value={summary.total_received} />
        <SummaryItem label="Gastado" value={summary.total_spent} />
        <SummaryItem label="Disponible" value={summary.remaining} available />
      </section>

      <section className="expense-section">
        <h2>De dónde sale el dinero</h2>
        {sources.length === 0 && <p>No hay fuentes de dinero registradas.</p>}
        {sources.length > 0 && (
          <dl className="expense-sources">
            {sources.map((source, index) => (
              <div key={source.id ?? `${sourceName(source)}-${index}`}>
                <dt>{sourceName(source)}</dt>
                <dd>{formatMoney(source.amount)}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      <section className="expense-section">
        <h2>En qué se ha gastado</h2>
        {expenses.length === 0 && <p>No hay gastos registrados.</p>}
        {expenses.length > 0 && (
          <div className="expense-movements">
            {expenses.map((expense) => {
              const receipt = receiptHref(expense.receipt)
              return (
                <article key={expense.id}>
                  <time dateTime={expense.spent_at}>{formatExpenseDate(expense.spent_at)}</time>
                  <div className="expense-movement-heading">
                    <h3>{expense.title}</h3>
                    <strong>{formatMoney(expense.amount)}</strong>
                  </div>
                  <p><span>Origen:</span><br />{fundSourceName(expense.fund_source)}</p>
                  {expense.description && <p>{expense.description}</p>}
                  {receipt && <p><a href={receipt} target="_blank" rel="noopener noreferrer">Ver comprobante</a></p>}
                </article>
              )
            })}
          </div>
        )}
      </section>
    </>
  )
}

export default function ExpensesPage() {
  const request = useRequest(getExpenses, [])

  useEffect(() => { document.title = 'Gastos — eztram Campus' }, [])

  return (
    <main className="page expenses-page">
      <Link className="back-link" to="/transparencia" aria-label="Volver"><ArrowLeft aria-hidden="true" /></Link>
      <h1>Gastos</h1>
      <ExpensesContent request={request} />
    </main>
  )
}

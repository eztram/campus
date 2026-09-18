export const EXPENSE_STATE = {
  received: 24500,
  spent: 16320,
  sources: [
    { name: 'Aportes del curso', amount: 15000 },
    { name: 'Actividad de recaudación', amount: 8000 },
    { name: 'Donación', amount: 1500 },
  ],
  movements: [
    {
      id: '2026-09-12-componentes',
      date: '12 septiembre',
      concept: 'Componentes electrónicos',
      amount: 2850,
      source: 'Aportes del curso',
      description: 'Resistencias, LEDs y cables.',
    },
    {
      id: '2026-09-08-montaje',
      date: '08 septiembre',
      concept: 'Materiales para montaje',
      amount: 1470,
      source: 'Actividad de recaudación',
    },
  ],
}

export function availableMoney(state = EXPENSE_STATE) {
  return state.received - state.spent
}

export function formatMoney(value) {
  return `RD$ ${new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value)}`
}

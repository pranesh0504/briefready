export function StatusBadge({ status }) {
  const styles = {
    completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    answered: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    pending: 'bg-gray-100 text-gray-700 border-gray-200',
    running: 'bg-blue-50 text-blue-700 border-blue-200',
    failed: 'bg-red-50 text-red-700 border-red-200',
    unanswered: 'bg-amber-50 text-amber-800 border-amber-200',
    blocker: 'bg-red-50 text-red-700 border-red-200',
    important: 'bg-amber-50 text-amber-800 border-amber-200',
    later: 'bg-gray-100 text-gray-700 border-gray-200',
  }

  const labels = {
    completed: 'Analysed',
    verified: 'Verified',
    answered: 'Answered',
    pending: 'Pending analysis',
    running: 'Analysing',
    failed: 'Failed',
    unanswered: 'Unanswered',
    blocker: 'Blocker',
    important: 'Important',
    later: 'Later',
  }

  const cls = styles[status] || 'bg-gray-100 text-gray-700 border-gray-200'
  const label = labels[status] || status

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded border whitespace-nowrap ${cls}`}
    >
      {label}
    </span>
  )
}

import { AlertCircle } from 'lucide-react'

export function ErrorBanner({ title = 'Action failed', message, onRetry, retryLabel = 'Retry' }) {
  if (!message) return null
  return (
    <div
      role="alert"
      className="flex flex-col sm:flex-row sm:items-start gap-3 p-3.5 rounded-md border border-red-200 bg-red-50 text-red-800"
    >
      <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-red-900">{title}</p>
        <p className="text-sm text-red-700 mt-0.5 break-words">{message}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="self-start shrink-0 px-3 py-1.5 text-xs font-medium rounded border border-red-300 bg-white text-red-700 hover:bg-red-50 transition-colors"
        >
          {retryLabel}
        </button>
      )}
    </div>
  )
}

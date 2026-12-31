import { AlertTriangle } from 'lucide-react'
import { EmptyState } from '../EmptyState'
import { formatCategoryLabel } from '../../utils/format'

export function UnclearSection({ items = [] }) {
  return (
    <div className="bg-white border border-gray-200 rounded-md">
      <div className="px-4 py-3 border-b border-gray-200 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">Unclear Requirements</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Vague terms, ambiguous expectations, conflicting statements, or items demoted during verification.
          </p>
        </div>
        <span className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
          {items.length} flagged
        </span>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="No unclear statements flagged"
          description="The ambiguity detection agent did not detect vague terms or conflicting statements in this request."
        />
      ) : (
        <ul className="divide-y divide-gray-200">
          {items.map((item, idx) => (
            <li key={item.id || idx} className="p-4 space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                  <p className="text-sm font-medium text-gray-900">{item.termOrStatement}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                    {formatCategoryLabel(item.category)}
                  </span>
                  {item.source === 'verification_demotion' && (
                    <span className="text-xs text-gray-600 bg-gray-100 border border-gray-200 px-2 py-0.5 rounded">
                      Demoted
                    </span>
                  )}
                </div>
              </div>

              <p className="ml-6 text-sm text-gray-700">{item.explanation}</p>

              {item.supportingText && (
                <p className="ml-6 text-xs text-gray-500 italic">
                  From request: “{item.supportingText}”
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

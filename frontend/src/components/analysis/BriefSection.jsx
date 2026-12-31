import { useEffect, useState } from 'react'
import { Edit3, Eye, Save, X } from 'lucide-react'
import { formatDateTime } from '../../utils/format'

function toLines(arr) {
  return Array.isArray(arr) ? arr.join('\n') : ''
}

function fromLines(str) {
  return str
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

export function BriefSection({ brief, originalBrief, onSaveBrief, saving }) {
  const [editing, setEditing] = useState(false)
  const [showOriginal, setShowOriginal] = useState(false)
  const [objective, setObjective] = useState('')
  const [scope, setScope] = useState('')
  const [confirmedText, setConfirmedText] = useState('')
  const [constraintsText, setConstraintsText] = useState('')
  const [unresolvedText, setUnresolvedText] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (brief) {
      setObjective(brief.objective || '')
      setScope(brief.scope || '')
      setConfirmedText(toLines(brief.confirmedSummary))
      setConstraintsText(toLines(brief.knownConstraints))
      setUnresolvedText(toLines(brief.unresolvedDecisions))
    }
  }, [brief])

  const displayed = showOriginal && originalBrief ? originalBrief : brief || {}

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (!objective.trim() || !scope.trim()) {
      setError('Objective and scope cannot be empty.')
      return
    }
    try {
      await onSaveBrief({
        objective: objective.trim(),
        scope: scope.trim(),
        confirmedSummary: fromLines(confirmedText),
        knownConstraints: fromLines(constraintsText),
        unresolvedDecisions: fromLines(unresolvedText),
      })
      setEditing(false)
      setShowOriginal(false)
    } catch (err) {
      setError(err.message || 'Failed to save brief.')
    }
  }

  return (
    <div className="bg-white border border-gray-200 rounded-md">
      <div className="px-4 py-3 border-b border-gray-200 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-gray-900">Project Brief</h2>
            {brief?.userEdited ? (
              <span className="text-xs font-medium text-blue-800 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded">
                User edited
              </span>
            ) : (
              <span className="text-xs font-medium text-gray-600 bg-gray-100 border border-gray-200 px-1.5 py-0.5 rounded">
                AI generated
              </span>
            )}
          </div>
          {brief?.userEdited && brief?.userEditedAt && (
            <p className="text-xs text-gray-500 mt-0.5">
              Last edited {formatDateTime(brief.userEditedAt)}. Original AI output is preserved.
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          {brief?.userEdited && originalBrief && !editing && (
            <button
              type="button"
              onClick={() => setShowOriginal((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
            >
              <Eye className="w-3.5 h-3.5" />
              {showOriginal ? 'View edited brief' : 'View original AI brief'}
            </button>
          )}
          {!editing && (
            <button
              type="button"
              onClick={() => {
                setShowOriginal(false)
                setEditing(true)
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Edit brief
            </button>
          )}
        </div>
      </div>

      {editing ? (
        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {error && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-md">
              {error}
            </p>
          )}
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Project objective
            </label>
            <textarea
              rows={2}
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Scope
            </label>
            <textarea
              rows={3}
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Confirmed requirements (one per line)
            </label>
            <textarea
              rows={4}
              value={confirmedText}
              onChange={(e) => setConfirmedText(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Known constraints (one per line)
            </label>
            <textarea
              rows={3}
              value={constraintsText}
              onChange={(e) => setConstraintsText(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Unresolved decisions (one per line)
            </label>
            <textarea
              rows={4}
              value={unresolvedText}
              onChange={(e) => setUnresolvedText(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={() => setEditing(false)}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
            >
              <X className="w-4 h-4" />
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        </form>
      ) : (
        <div className="divide-y divide-gray-200">
          {showOriginal && (
            <div className="px-4 py-2 bg-amber-50 text-xs text-amber-900 border-b border-amber-200">
              Viewing immutable original AI brief snapshot.
            </div>
          )}

          <div className="p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
              Project objective
            </h3>
            <p className="text-sm text-gray-900 leading-relaxed">{displayed.objective || '—'}</p>
          </div>

          <div className="p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
              Scope
            </h3>
            <p className="text-sm text-gray-800 leading-relaxed">{displayed.scope || '—'}</p>
          </div>

          <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-700 mb-2">
                Verified confirmed requirements
              </h3>
              {displayed.confirmedSummary?.length ? (
                <ul className="space-y-1.5 list-disc list-inside text-sm text-gray-800">
                  {displayed.confirmedSummary.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-gray-500">None verified from original request.</p>
              )}
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-800 mb-2">
                Unresolved decisions
              </h3>
              {displayed.unresolvedDecisions?.length ? (
                <ul className="space-y-1.5 list-disc list-inside text-sm text-gray-800">
                  {displayed.unresolvedDecisions.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-gray-500">None listed.</p>
              )}
            </div>
          </div>

          <div className="p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">
              Known constraints
            </h3>
            {displayed.knownConstraints?.length ? (
              <ul className="space-y-1.5 list-disc list-inside text-sm text-gray-800">
                {displayed.knownConstraints.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-gray-500">No explicit constraints stated in the original request.</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { EmptyState } from '../EmptyState'

export function DeliverablesSection({
  deliverables = [],
  onToggle,
  onAdd,
  onDelete,
  busyId,
}) {
  const [newTitle, setNewTitle] = useState('')
  const [newLink, setNewLink] = useState('')
  const [adding, setAdding] = useState(false)
  const [formError, setFormError] = useState('')

  const completedCount = deliverables.filter((d) => d.completed).length

  const handleAdd = async (e) => {
    e.preventDefault()
    setFormError('')
    if (newTitle.trim().length < 2) {
      setFormError('Enter a deliverable title (at least 2 characters).')
      return
    }
    setAdding(true)
    try {
      await onAdd({ title: newTitle.trim(), linkedRequirement: newLink.trim() })
      setNewTitle('')
      setNewLink('')
    } catch (err) {
      setFormError(err.message || 'Could not add deliverable.')
    } finally {
      setAdding(false)
    }
  }

  return (
    <div className="bg-white border border-gray-200 rounded-md">
      <div className="px-4 py-3 border-b border-gray-200 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">Deliverables Checklist</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Derived strictly from verified confirmed requirements. Changes persist automatically.
          </p>
        </div>
        <span className="text-xs font-medium text-gray-700 bg-gray-100 border border-gray-200 px-2 py-0.5 rounded">
          {completedCount} / {deliverables.length} completed
        </span>
      </div>

      {deliverables.length === 0 ? (
        <EmptyState
          title="No AI deliverables generated"
          description="Deliverables are only generated from verified confirmed requirements. You can add deliverables manually below once scope is confirmed."
        />
      ) : (
        <ul className="divide-y divide-gray-200">
          {deliverables.map((item) => (
            <li
              key={item.id}
              className="px-4 py-3 flex items-start justify-between gap-3 hover:bg-gray-50/60"
            >
              <label className="flex items-start gap-3 flex-1 min-w-0 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(item.completed)}
                  disabled={busyId === item.id}
                  onChange={(e) => onToggle(item.id, e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-gray-300 text-blue-700 focus:ring-blue-600"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-sm font-medium ${
                        item.completed ? 'line-through text-gray-400' : 'text-gray-900'
                      }`}
                    >
                      {item.title}
                    </span>
                    {item.source === 'user' && (
                      <span className="text-[11px] font-medium text-blue-800 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded">
                        Added by user
                      </span>
                    )}
                  </div>
                  {item.linkedRequirement && (
                    <p className="text-xs text-gray-500 mt-0.5">
                      Linked requirement: {item.linkedRequirement}
                    </p>
                  )}
                </div>
              </label>

              <button
                type="button"
                onClick={() => onDelete(item.id)}
                disabled={busyId === item.id}
                className="p-1 text-gray-400 hover:text-red-600 rounded transition-colors shrink-0"
                title="Remove deliverable"
                aria-label={`Remove ${item.title}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={handleAdd} className="p-4 bg-gray-50 border-t border-gray-200 space-y-2.5">
        <p className="text-xs font-medium text-gray-700">Add deliverable</p>
        {formError && <p className="text-xs text-red-700">{formError}</p>}
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2">
          <input
            type="text"
            placeholder="Deliverable title"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            className="px-3 py-1.5 text-sm bg-white border border-gray-300 rounded-md focus:border-blue-600 focus:outline-none"
          />
          <input
            type="text"
            placeholder="Linked requirement (optional)"
            value={newLink}
            onChange={(e) => setNewLink(e.target.value)}
            className="px-3 py-1.5 text-sm bg-white border border-gray-300 rounded-md focus:border-blue-600 focus:outline-none"
          />
          <button
            type="submit"
            disabled={adding}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-sm font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            {adding ? 'Adding...' : 'Add'}
          </button>
        </div>
      </form>
    </div>
  )
}

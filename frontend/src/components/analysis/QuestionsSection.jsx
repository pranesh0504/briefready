import { useState } from 'react'
import { Check, Edit3, Plus, Trash2, X } from 'lucide-react'
import { StatusBadge } from '../StatusBadge'
import { EmptyState } from '../EmptyState'

const PRIORITY_GROUPS = [
  { key: 'blocker', label: 'Blocker', hint: 'Must be answered before starting implementation' },
  { key: 'important', label: 'Important', hint: 'Affects effort, scope, or architecture' },
  { key: 'later', label: 'Later', hint: 'Can be resolved during development' },
]

function QuestionRow({ question, onUpdate, onDelete, busy }) {
  const [editing, setEditing] = useState(false)
  const [draftText, setDraftText] = useState(question.questionText)
  const [draftPriority, setDraftPriority] = useState(question.priority)
  const [draftAnswer, setDraftAnswer] = useState(question.answer || '')
  const [showAnswerBox, setShowAnswerBox] = useState(false)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')

  const handleSaveEdit = async (e) => {
    e.preventDefault()
    setErr('')
    if (draftText.trim().length < 5) {
      setErr('Question must be at least 5 characters.')
      return
    }
    setSaving(true)
    try {
      await onUpdate(question.questionId, {
        questionText: draftText.trim(),
        priority: draftPriority,
      })
      setEditing(false)
    } catch (error) {
      setErr(error.message || 'Failed to update question.')
    } finally {
      setSaving(false)
    }
  }

  const handleSaveAnswer = async (e) => {
    e.preventDefault()
    setErr('')
    setSaving(true)
    try {
      await onUpdate(question.questionId, {
        answer: draftAnswer.trim(),
        status: draftAnswer.trim() ? 'answered' : 'unanswered',
      })
      setShowAnswerBox(false)
    } catch (error) {
      setErr(error.message || 'Failed to save answer.')
    } finally {
      setSaving(false)
    }
  }

  const handleToggleStatus = async () => {
    const nextStatus = question.status === 'answered' ? 'unanswered' : 'answered'
    await onUpdate(question.questionId, { status: nextStatus })
  }

  return (
    <li className="p-4 space-y-2.5">
      {editing ? (
        <form onSubmit={handleSaveEdit} className="space-y-2.5">
          {err && <p className="text-xs text-red-700">{err}</p>}
          <textarea
            rows={2}
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-md focus:border-blue-600 focus:outline-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <select
              value={draftPriority}
              onChange={(e) => setDraftPriority(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-white border border-gray-300 rounded-md"
            >
              <option value="blocker">Blocker</option>
              <option value="important">Important</option>
              <option value="later">Later</option>
            </select>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
              >
                <X className="w-3.5 h-3.5" />
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-2.5 py-1 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save question'}
              </button>
            </div>
          </div>
        </form>
      ) : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="text-sm font-medium text-gray-900 flex-1 min-w-0">
              {question.questionText}
            </p>
            <div className="flex items-center gap-1.5 shrink-0">
              <StatusBadge status={question.status} />
              {question.source === 'user' && (
                <span className="text-[11px] font-medium text-blue-800 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded">
                  Custom
                </span>
              )}
              {question.source === 'ai' && question.userEdited && (
                <span className="text-[11px] font-medium text-gray-600 bg-gray-100 border border-gray-200 px-1.5 py-0.5 rounded">
                  Edited
                </span>
              )}
            </div>
          </div>

          {question.rationale && (
            <p className="text-xs text-gray-500">{question.rationale}</p>
          )}

          {question.answer && !showAnswerBox && (
            <div className="bg-emerald-50/60 border border-emerald-200 rounded-md px-3 py-2 text-sm text-gray-800">
              <p className="text-xs font-medium text-emerald-800 mb-0.5">Recorded client answer</p>
              <p className="whitespace-pre-wrap">{question.answer}</p>
            </div>
          )}

          {showAnswerBox && (
            <form onSubmit={handleSaveAnswer} className="space-y-2 pt-1">
              {err && <p className="text-xs text-red-700">{err}</p>}
              <textarea
                rows={2}
                placeholder="Record the client's answer..."
                value={draftAnswer}
                onChange={(e) => setDraftAnswer(e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-md focus:border-blue-600 focus:outline-none"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAnswerBox(false)}
                  className="px-2.5 py-1 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-2.5 py-1 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save answer'}
                </button>
              </div>
            </form>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
            <button
              type="button"
              disabled={busy}
              onClick={() => setShowAnswerBox((v) => !v)}
              className="font-medium text-blue-700 hover:text-blue-900"
            >
              {question.answer ? 'Edit answer' : 'Record answer'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleToggleStatus}
              className="inline-flex items-center gap-1 font-medium text-gray-600 hover:text-gray-900"
            >
              <Check className="w-3.5 h-3.5" />
              {question.status === 'answered' ? 'Mark unanswered' : 'Mark answered'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setDraftText(question.questionText)
                setDraftPriority(question.priority)
                setEditing(true)
              }}
              className="inline-flex items-center gap-1 font-medium text-gray-600 hover:text-gray-900"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Edit
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onDelete(question.questionId)}
              className="inline-flex items-center gap-1 font-medium text-gray-500 hover:text-red-700"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
          </div>
        </>
      )}
    </li>
  )
}

export function QuestionsSection({ questions = [], onAdd, onUpdate, onDelete, busyId }) {
  const [filter, setFilter] = useState('all')
  const [newText, setNewText] = useState('')
  const [newPriority, setNewPriority] = useState('blocker')
  const [newRationale, setNewRationale] = useState('')
  const [adding, setAdding] = useState(false)
  const [formError, setFormError] = useState('')

  const unansweredCount = questions.filter((q) => q.status !== 'answered').length

  const handleAdd = async (e) => {
    e.preventDefault()
    setFormError('')
    if (newText.trim().length < 5) {
      setFormError('Question must be at least 5 characters.')
      return
    }
    setAdding(true)
    try {
      await onAdd({
        questionText: newText.trim(),
        priority: newPriority,
        rationale: newRationale.trim(),
      })
      setNewText('')
      setNewRationale('')
    } catch (err) {
      setFormError(err.message || 'Could not add question.')
    } finally {
      setAdding(false)
    }
  }

  const groupsToRender =
    filter === 'all'
      ? PRIORITY_GROUPS
      : PRIORITY_GROUPS.filter((g) => g.key === filter)

  return (
    <div className="space-y-4">
      <div className="bg-white border border-gray-200 rounded-md">
        <div className="px-4 py-3 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-gray-900">Client Clarification Questions</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Unanswered questions are never converted into confirmed requirements automatically.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {['all', 'blocker', 'important', 'later'].map((key) => {
              const count =
                key === 'all'
                  ? questions.length
                  : questions.filter((q) => q.priority === key).length
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`px-2.5 py-1 text-xs font-medium rounded border capitalize transition-colors ${
                    filter === key
                      ? 'bg-blue-50 text-blue-800 border-blue-200'
                      : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  {key} ({count})
                </button>
              )
            })}
          </div>
        </div>

        <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 text-xs text-gray-600">
          {unansweredCount} unresolved question{unansweredCount === 1 ? '' : 's'} remaining.
        </div>

        {questions.length === 0 ? (
          <EmptyState
            title="No clarification questions yet"
            description="Run requirement analysis or add your own client questions below."
          />
        ) : (
          <div className="divide-y divide-gray-200">
            {groupsToRender.map((group) => {
              const items = questions.filter((q) => q.priority === group.key)
              if (items.length === 0) return null
              return (
                <div key={group.key}>
                  <div className="px-4 py-2 bg-gray-50/70 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <StatusBadge status={group.key} />
                      <span className="text-xs text-gray-500">{group.hint}</span>
                    </div>
                    <span className="text-xs text-gray-500">{items.length}</span>
                  </div>
                  <ul className="divide-y divide-gray-200">
                    {items.map((q) => (
                      <QuestionRow
                        key={q.questionId}
                        question={q}
                        onUpdate={onUpdate}
                        onDelete={onDelete}
                        busy={busyId === q.questionId}
                      />
                    ))}
                  </ul>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Add custom question */}
      <form
        onSubmit={handleAdd}
        className="bg-white border border-gray-200 rounded-md p-4 space-y-3"
      >
        <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
          Add clarification question
        </p>
        {formError && <p className="text-xs text-red-700">{formError}</p>}
        <textarea
          rows={2}
          placeholder="Write a question to ask the client..."
          value={newText}
          onChange={(e) => setNewText(e.target.value)}
          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:border-blue-600 focus:outline-none"
        />
        <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr_auto] gap-2">
          <select
            value={newPriority}
            onChange={(e) => setNewPriority(e.target.value)}
            className="px-3 py-1.5 text-sm bg-white border border-gray-300 rounded-md"
          >
            <option value="blocker">Blocker</option>
            <option value="important">Important</option>
            <option value="later">Later</option>
          </select>
          <input
            type="text"
            placeholder="Why this matters (optional)"
            value={newRationale}
            onChange={(e) => setNewRationale(e.target.value)}
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-md focus:border-blue-600 focus:outline-none"
          />
          <button
            type="submit"
            disabled={adding}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-sm font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            {adding ? 'Adding...' : 'Add question'}
          </button>
        </div>
      </form>
    </div>
  )
}

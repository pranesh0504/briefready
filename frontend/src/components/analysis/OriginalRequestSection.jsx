import { useEffect, useState } from 'react'
import { Edit3, Save, X } from 'lucide-react'
import { formatDateTime } from '../../utils/format'

export function OriginalRequestSection({ project, onSaveDetails, saving }) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(project.projectName || '')
  const [description, setDescription] = useState(project.description || '')
  const [error, setError] = useState('')

  useEffect(() => {
    setName(project.projectName || '')
    setDescription(project.description || '')
  }, [project.projectName, project.description])

  const handleSave = async (e) => {
    e.preventDefault()
    setError('')
    if (name.trim().length < 2) {
      setError('Project name must be at least 2 characters.')
      return
    }
    try {
      await onSaveDetails({
        projectName: name.trim(),
        description: description.trim(),
      })
      setEditing(false)
    } catch (err) {
      setError(err.message || 'Could not update project details.')
    }
  }

  const trace = project.analysisResults?.executionTrace || []
  const runs = project.analysisRuns || []

  return (
    <div className="space-y-4">
      <div className="bg-white border border-gray-200 rounded-md">
        <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-gray-900">Original Client Request</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Preserved verbatim as submitted. Neither AI analysis nor project edits modify this text.
            </p>
          </div>
          <span className="text-xs font-medium text-gray-600 bg-gray-100 border border-gray-200 px-2 py-0.5 rounded">
            Read-only
          </span>
        </div>
        <div className="p-4">
          <pre className="whitespace-pre-wrap font-sans text-sm text-gray-900 leading-relaxed bg-gray-50 border border-gray-200 rounded-md p-3.5">
            {project.originalRequest}
          </pre>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-md">
        <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-gray-900">Project Metadata</h3>
          {!editing && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Edit details
            </button>
          )}
        </div>

        {editing ? (
          <form onSubmit={handleSave} className="p-4 space-y-3">
            {error && <p className="text-xs text-red-700">{error}</p>}
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Project name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Optional description / context note
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                disabled={saving}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
              >
                <X className="w-4 h-4" />
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        ) : (
          <dl className="divide-y divide-gray-200 text-sm">
            <div className="px-4 py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
              <dt className="text-gray-500">Project name</dt>
              <dd className="sm:col-span-2 text-gray-900 font-medium">{project.projectName}</dd>
            </div>
            <div className="px-4 py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
              <dt className="text-gray-500">Description</dt>
              <dd className="sm:col-span-2 text-gray-800">
                {project.description || 'No description provided.'}
              </dd>
            </div>
            <div className="px-4 py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
              <dt className="text-gray-500">Created</dt>
              <dd className="sm:col-span-2 text-gray-800">{formatDateTime(project.createdAt)}</dd>
            </div>
            <div className="px-4 py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
              <dt className="text-gray-500">Last updated</dt>
              <dd className="sm:col-span-2 text-gray-800">{formatDateTime(project.updatedAt)}</dd>
            </div>
            <div className="px-4 py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
              <dt className="text-gray-500">Last analysed</dt>
              <dd className="sm:col-span-2 text-gray-800">
                {project.lastAnalysedAt ? formatDateTime(project.lastAnalysedAt) : 'Not yet analysed'}
              </dd>
            </div>
          </dl>
        )}
      </div>

      {trace.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-md">
          <div className="px-4 py-3 border-b border-gray-200">
            <h3 className="text-sm font-semibold text-gray-900">Agent Execution Trace</h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Actual LangGraph steps recorded during the most recent completed analysis run.
            </p>
          </div>
          <ul className="divide-y divide-gray-200 text-sm">
            {trace.map((step, i) => (
              <li key={i} className="px-4 py-2.5 flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <span className="font-medium text-gray-900">{step.agent}</span>
                  <p className="text-xs text-gray-600 mt-0.5">{step.detail}</p>
                </div>
                <span className="text-xs font-medium text-gray-600 bg-gray-100 border border-gray-200 px-1.5 py-0.5 rounded capitalize shrink-0">
                  {step.status?.replace(/_/g, ' ')}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {runs.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-md">
          <div className="px-4 py-3 border-b border-gray-200">
            <h3 className="text-sm font-semibold text-gray-900">Analysis Run History</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50 text-gray-500 uppercase">
                  <th className="py-2 px-4 font-medium">Started</th>
                  <th className="py-2 px-4 font-medium">Status</th>
                  <th className="py-2 px-4 font-medium">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {[...runs].reverse().map((run) => (
                  <tr key={run.runId}>
                    <td className="py-2.5 px-4 text-gray-700 whitespace-nowrap">
                      {formatDateTime(run.startedAt)}
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`px-1.5 py-0.5 rounded border font-medium ${
                          run.status === 'completed'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-red-50 text-red-700 border-red-200'
                        }`}
                      >
                        {run.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-gray-600">
                      {run.status === 'completed'
                        ? `${run.confirmedCount ?? 0} confirmed, ${run.unclearCount ?? 0} unclear, ${run.retriesUsed ?? 0} retries`
                        : run.error || 'Failed'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

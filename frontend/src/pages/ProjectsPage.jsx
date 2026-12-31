import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, RefreshCw, Search, Trash2 } from 'lucide-react'
import { analyseProject, deleteProject, fetchProjects } from '../api/projectsApi'
import { extractErrorMessage } from '../api/client'
import { ConfirmModal } from '../components/ConfirmModal'
import { EmptyState } from '../components/EmptyState'
import { ErrorBanner } from '../components/ErrorBanner'
import { StatusBadge } from '../components/StatusBadge'
import { formatDate } from '../utils/format'

export function ProjectsPage() {
  const [projects, setProjects] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reanalysingId, setReanalysingId] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(async (query = '') => {
    setLoading(true)
    setError('')
    try {
      const items = await fetchProjects(query)
      setProjects(items)
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load projects.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      load(search)
    }, 220)
    return () => clearTimeout(timer)
  }, [search, load])

  const handleReanalyse = async (projectId) => {
    setReanalysingId(projectId)
    setError('')
    try {
      const updated = await analyseProject(projectId)
      await load(search)
      if (updated.analysisStatus === 'failed' && updated.analysisError) {
        setError(updated.analysisError)
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Reanalysis failed.'))
    } finally {
      setReanalysingId(null)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    setError('')
    try {
      await deleteProject(deleteTarget.projectId)
      setDeleteTarget(null)
      await load(search)
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete project.'))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-900 tracking-tight">Project History</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            All saved requirement analyses belonging to your account.
          </p>
        </div>
        <Link
          to="/projects/new"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800"
        >
          <Plus className="w-4 h-4" />
          New Project
        </Link>
      </div>

      {error && <ErrorBanner title="Notice" message={error} onRetry={() => load(search)} />}

      <div className="bg-white border border-gray-200 rounded-md">
        <div className="p-3 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects by name, description, or request..."
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-gray-300 rounded-md focus:border-blue-600 focus:outline-none"
            />
          </div>
          <span className="text-xs text-gray-500 tabular-nums">
            {projects.length} project{projects.length === 1 ? '' : 's'}
          </span>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-gray-500">Loading project history...</div>
        ) : projects.length === 0 ? (
          <EmptyState
            title={search.trim() ? 'No matching projects' : 'No projects saved yet'}
            description={
              search.trim()
                ? 'Try a different search term or clear your filter.'
                : 'Create your first project to analyse client requirements and keep track of open questions.'
            }
            action={
              !search.trim() && (
                <Link
                  to="/projects/new"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800"
                >
                  <Plus className="w-4 h-4" />
                  Create project
                </Link>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  <th className="py-2.5 px-4">Project name</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Confirmed</th>
                  <th className="py-2.5 px-4">Unresolved Qs</th>
                  <th className="py-2.5 px-4">Created</th>
                  <th className="py-2.5 px-4">Updated</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 text-sm">
                {projects.map((p) => (
                  <tr key={p.projectId} className="hover:bg-gray-50/70">
                    <td className="py-3 px-4">
                      <Link
                        to={`/projects/${p.projectId}`}
                        className="font-medium text-gray-900 hover:text-blue-700"
                      >
                        {p.projectName}
                      </Link>
                      {p.description && (
                        <p className="text-xs text-gray-500 truncate max-w-xs mt-0.5">
                          {p.description}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={p.analysisStatus} />
                    </td>
                    <td className="py-3 px-4 text-gray-700 tabular-nums">
                      {p.confirmedCount ?? 0}
                    </td>
                    <td className="py-3 px-4 text-gray-700 tabular-nums">
                      {p.unresolvedQuestionsCount ?? 0}
                    </td>
                    <td className="py-3 px-4 text-gray-500 whitespace-nowrap">
                      {formatDate(p.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-gray-500 whitespace-nowrap">
                      {formatDate(p.updatedAt)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          to={`/projects/${p.projectId}`}
                          className="px-2.5 py-1 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded hover:bg-gray-50"
                        >
                          Open
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleReanalyse(p.projectId)}
                          disabled={reanalysingId === p.projectId}
                          title="Reanalyse project"
                          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-60"
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 ${
                              reanalysingId === p.projectId ? 'animate-spin' : ''
                            }`}
                          />
                          <span className="hidden xl:inline">
                            {reanalysingId === p.projectId ? 'Running' : 'Reanalyse'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          title="Delete project"
                          aria-label={`Delete ${p.projectName}`}
                          className="p-1.5 text-gray-500 hover:text-red-700 border border-transparent hover:border-red-200 hover:bg-red-50 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete project?"
        description={
          deleteTarget
            ? `This will permanently delete "${deleteTarget.projectName}", its saved analysis results, deliverables, and all clarification questions.`
            : ''
        }
        confirmLabel="Delete project"
        destructive
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}

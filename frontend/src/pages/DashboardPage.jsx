import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Plus } from 'lucide-react'
import { fetchDashboard } from '../api/dashboardApi'
import { extractErrorMessage } from '../api/client'
import { ErrorBanner } from '../components/ErrorBanner'
import { EmptyState } from '../components/EmptyState'
import { StatusBadge } from '../components/StatusBadge'
import { formatDate, formatRelativeTime } from '../utils/format'

function ProjectListTable({ projects, emptyTitle, emptyDescription, dateField = 'updatedAt' }) {
  if (!projects || projects.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        action={
          <Link
            to="/projects/new"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800"
          >
            <Plus className="w-4 h-4" />
            Create first project
          </Link>
        }
      />
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-gray-200 bg-gray-50 text-xs font-medium text-gray-500 uppercase tracking-wider">
            <th className="py-2.5 px-4">Project</th>
            <th className="py-2.5 px-4">Status</th>
            <th className="py-2.5 px-4">Confirmed</th>
            <th className="py-2.5 px-4">Open Qs</th>
            <th className="py-2.5 px-4 text-right">
              {dateField === 'createdAt' ? 'Created' : 'Updated'}
            </th>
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
              <td className="py-3 px-4 text-right text-gray-500 whitespace-nowrap">
                {dateField === 'createdAt'
                  ? formatDate(p.createdAt)
                  : formatRelativeTime(p.updatedAt)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function DashboardPage() {
  const [data, setData] = useState(null)
  const [activeList, setActiveList] = useState('updated')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const result = await fetchDashboard()
      setData(result)
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load dashboard data.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const stats = data?.stats || {
    totalProjects: 0,
    analysedProjects: 0,
    pendingClarification: 0,
    failedAnalyses: 0,
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-900 tracking-tight">Dashboard</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Live overview calculated from your saved projects and requirement analyses.
          </p>
        </div>
        <Link
          to="/projects/new"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors"
        >
          <Plus className="w-4 h-4" />
          New Project
        </Link>
      </div>

      {error && <ErrorBanner title="Failed to load dashboard" message={error} onRetry={load} />}

      {/* Compact single-strip summary stats (avoids oversized card grid) */}
      <div className="bg-white border border-gray-200 rounded-md grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-gray-200">
        <div className="p-4">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">
            Total projects
          </p>
          <p className="mt-1.5 text-2xl font-semibold text-gray-900 tabular-nums">
            {loading ? '—' : stats.totalProjects}
          </p>
          <p className="text-xs text-gray-500 mt-0.5">Saved in your workspace</p>
        </div>

        <div className="p-4">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">
            Analysed projects
          </p>
          <p className="mt-1.5 text-2xl font-semibold text-emerald-700 tabular-nums">
            {loading ? '—' : stats.analysedProjects}
          </p>
          <p className="text-xs text-gray-500 mt-0.5">Completed verified analysis</p>
        </div>

        <div className="p-4">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">
            Awaiting clarification
          </p>
          <p className="mt-1.5 text-2xl font-semibold text-amber-700 tabular-nums">
            {loading ? '—' : stats.pendingClarification}
          </p>
          <p className="text-xs text-gray-500 mt-0.5">Projects with open blocker questions</p>
        </div>
      </div>

      {stats.failedAnalyses > 0 && !loading && (
        <div className="px-4 py-2.5 bg-red-50 border border-red-200 rounded-md flex items-center justify-between gap-2 text-sm text-red-800">
          <span>
            {stats.failedAnalyses} project{stats.failedAnalyses === 1 ? ' has' : 's have'} a failed analysis run requiring retry.
          </span>
          <Link to="/projects" className="font-medium underline hover:text-red-900 whitespace-nowrap">
            Review projects
          </Link>
        </div>
      )}

      {/* Main content split: Recent Projects + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <section className="lg:col-span-2 bg-white border border-gray-200 rounded-md">
          <div className="px-4 py-3 border-b border-gray-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <h2 className="text-sm font-semibold text-gray-900">Projects</h2>
              <div className="flex items-center border border-gray-200 rounded-md overflow-hidden text-xs">
                <button
                  type="button"
                  onClick={() => setActiveList('updated')}
                  className={`px-2.5 py-1 font-medium ${
                    activeList === 'updated'
                      ? 'bg-gray-100 text-gray-900'
                      : 'bg-white text-gray-500 hover:text-gray-800'
                  }`}
                >
                  Recently updated
                </button>
                <button
                  type="button"
                  onClick={() => setActiveList('created')}
                  className={`px-2.5 py-1 font-medium border-l border-gray-200 ${
                    activeList === 'created'
                      ? 'bg-gray-100 text-gray-900'
                      : 'bg-white text-gray-500 hover:text-gray-800'
                  }`}
                >
                  Recently created
                </button>
              </div>
            </div>
            <Link
              to="/projects"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900"
            >
              View all
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-gray-500">Loading projects...</div>
          ) : (
            <ProjectListTable
              projects={
                activeList === 'created' ? data?.recentlyCreated : data?.recentlyUpdated
              }
              dateField={activeList === 'created' ? 'createdAt' : 'updatedAt'}
              emptyTitle="No projects yet"
              emptyDescription="Submit a client request to extract verified requirements, spot ambiguities, and generate clarification questions."
            />
          )}
        </section>

        <section className="bg-white border border-gray-200 rounded-md">
          <div className="px-4 py-3 border-b border-gray-200">
            <h2 className="text-sm font-semibold text-gray-900">Recent Activity</h2>
          </div>

          {loading ? (
            <div className="p-6 text-center text-sm text-gray-500">Loading activity...</div>
          ) : !data?.recentActivity?.length ? (
            <EmptyState
              title="No activity yet"
              description="Actions you take across projects, analyses, deliverables, and questions will appear here."
            />
          ) : (
            <ul className="divide-y divide-gray-200">
              {data.recentActivity.map((act) => (
                <li key={act.activityId} className="px-4 py-3">
                  <p className="text-sm text-gray-800 leading-snug">{act.summary}</p>
                  <div className="mt-1 flex items-center justify-between gap-2 text-xs text-gray-500">
                    {act.projectId ? (
                      <Link
                        to={`/projects/${act.projectId}`}
                        className="truncate hover:text-blue-700"
                      >
                        {act.projectName || 'View project'}
                      </Link>
                    ) : (
                      <span className="truncate">{act.projectName || 'Workspace'}</span>
                    )}
                    <span className="whitespace-nowrap shrink-0">
                      {formatRelativeTime(act.createdAt)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}

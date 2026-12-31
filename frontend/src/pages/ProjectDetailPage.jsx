import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Loader2, RefreshCw, Trash2 } from 'lucide-react'
import {
  addDeliverable,
  addQuestion,
  analyseProject,
  deleteDeliverable,
  deleteProject,
  deleteQuestion,
  fetchProject,
  updateDeliverable,
  updateProject,
  updateProjectBrief,
  updateQuestion,
} from '../api/projectsApi'
import { extractErrorMessage } from '../api/client'
import { ConfirmModal } from '../components/ConfirmModal'
import { ErrorBanner } from '../components/ErrorBanner'
import { StatusBadge } from '../components/StatusBadge'
import { ConfirmedSection } from '../components/analysis/ConfirmedSection'
import { UnclearSection } from '../components/analysis/UnclearSection'
import { MissingDecisionsSection } from '../components/analysis/MissingDecisionsSection'
import { BriefSection } from '../components/analysis/BriefSection'
import { DeliverablesSection } from '../components/analysis/DeliverablesSection'
import { QuestionsSection } from '../components/analysis/QuestionsSection'
import { OriginalRequestSection } from '../components/analysis/OriginalRequestSection'
import { formatDateTime } from '../utils/format'

const TABS = [
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'unclear', label: 'Unclear' },
  { id: 'missing', label: 'Missing Decisions' },
  { id: 'brief', label: 'Project Brief' },
  { id: 'deliverables', label: 'Deliverables' },
  { id: 'questions', label: 'Clarification Qs' },
  { id: 'original', label: 'Original Request' },
]

export function ProjectDetailPage() {
  const { projectId } = useParams()
  const navigate = useNavigate()

  const [project, setProject] = useState(null)
  const [activeTab, setActiveTab] = useState('confirmed')
  const [loading, setLoading] = useState(true)
  const [analysing, setAnalysing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [busyDeliverableId, setBusyDeliverableId] = useState(null)
  const [busyQuestionId, setBusyQuestionId] = useState(null)
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await fetchProject(projectId)
      setProject(data)
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load project.'))
    } finally {
      setLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    load()
  }, [load])

  const handleAnalyse = async () => {
    setAnalysing(true)
    setError('')
    try {
      const updated = await analyseProject(projectId)
      setProject(updated)
      if (updated.analysisStatus === 'completed') {
        setActiveTab('confirmed')
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Requirement analysis failed.'))
    } finally {
      setAnalysing(false)
    }
  }

  const handleSaveDetails = async (payload) => {
    setSaving(true)
    try {
      const updated = await updateProject(projectId, payload)
      setProject(updated)
    } catch (err) {
      throw new Error(extractErrorMessage(err, 'Could not update project details.'))
    } finally {
      setSaving(false)
    }
  }

  const handleSaveBrief = async (payload) => {
    setSaving(true)
    try {
      const updated = await updateProjectBrief(projectId, payload)
      setProject(updated)
    } catch (err) {
      throw new Error(extractErrorMessage(err, 'Could not update project brief.'))
    } finally {
      setSaving(false)
    }
  }

  const handleToggleDeliverable = async (deliverableId, completed) => {
    setBusyDeliverableId(deliverableId)
    setError('')
    try {
      const updated = await updateDeliverable(projectId, deliverableId, { completed })
      setProject(updated)
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not update deliverable.'))
    } finally {
      setBusyDeliverableId(null)
    }
  }

  const handleAddDeliverable = async (payload) => {
    try {
      const updated = await addDeliverable(projectId, payload)
      setProject(updated)
    } catch (err) {
      throw new Error(extractErrorMessage(err, 'Could not add deliverable.'))
    }
  }

  const handleDeleteDeliverable = async (deliverableId) => {
    setBusyDeliverableId(deliverableId)
    setError('')
    try {
      const updated = await deleteDeliverable(projectId, deliverableId)
      setProject(updated)
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not delete deliverable.'))
    } finally {
      setBusyDeliverableId(null)
    }
  }

  const handleAddQuestion = async (payload) => {
    try {
      await addQuestion(projectId, payload)
      const fresh = await fetchProject(projectId)
      setProject(fresh)
    } catch (err) {
      throw new Error(extractErrorMessage(err, 'Could not add question.'))
    }
  }

  const handleUpdateQuestion = async (questionId, payload) => {
    setBusyQuestionId(questionId)
    setError('')
    try {
      await updateQuestion(projectId, questionId, payload)
      const fresh = await fetchProject(projectId)
      setProject(fresh)
    } catch (err) {
      const msg = extractErrorMessage(err, 'Could not update question.')
      setError(msg)
      throw new Error(msg)
    } finally {
      setBusyQuestionId(null)
    }
  }

  const handleDeleteQuestion = async (questionId) => {
    setBusyQuestionId(questionId)
    setError('')
    try {
      await deleteQuestion(projectId, questionId)
      const fresh = await fetchProject(projectId)
      setProject(fresh)
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not delete question.'))
    } finally {
      setBusyQuestionId(null)
    }
  }

  const handleConfirmDelete = async () => {
    setDeleting(true)
    try {
      await deleteProject(projectId)
      navigate('/projects', { replace: true })
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not delete project.'))
      setConfirmDelete(false)
    } finally {
      setDeleting(false)
    }
  }

  if (loading) {
    return <div className="py-16 text-center text-sm text-gray-500">Loading project...</div>
  }

  if (!project) {
    return (
      <div className="space-y-4">
        <Link
          to="/projects"
          className="inline-flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-gray-800"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to projects
        </Link>
        <ErrorBanner title="Project unavailable" message={error || 'Project not found.'} onRetry={load} />
      </div>
    )
  }

  const analysis = project.analysisResults
  const originalSnapshot = project.originalAnalysisSnapshot
  const questions = project.questions || []
  const tabCounts = {
    confirmed: analysis?.confirmedRequirements?.length ?? 0,
    unclear: analysis?.unclearRequirements?.length ?? 0,
    missing: analysis?.missingDecisions?.length ?? 0,
    deliverables: analysis?.deliverables?.length ?? 0,
    questions: questions.length,
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <Link
            to="/projects"
            className="inline-flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-gray-800 mb-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Projects
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold text-gray-900 tracking-tight break-words">
              {project.projectName}
            </h1>
            <StatusBadge status={analysing ? 'running' : project.analysisStatus} />
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Updated {formatDateTime(project.updatedAt)}
            {project.lastAnalysedAt
              ? ` · Last analysed ${formatDateTime(project.lastAnalysedAt)}`
              : ''}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleAnalyse}
            disabled={analysing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-60"
          >
            {analysing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4" />
            )}
            {analysing
              ? 'Analysing...'
              : analysis
              ? 'Reanalyse'
              : 'Analyse Requirements'}
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:text-red-700 hover:border-red-300 hover:bg-red-50"
          >
            <Trash2 className="w-4 h-4" />
            <span className="hidden sm:inline">Delete</span>
          </button>
        </div>
      </div>

      {/* Errors */}
      {error && <ErrorBanner title="Error" message={error} />}
      {project.analysisStatus === 'failed' && project.analysisError && !analysing && (
        <ErrorBanner
          title="Requirement analysis failed"
          message={project.analysisError}
          onRetry={handleAnalyse}
          retryLabel="Retry analysis"
        />
      )}

      {/* Pending analysis notice */}
      {!analysis && project.analysisStatus !== 'failed' && !analysing && (
        <div className="bg-white border border-gray-200 rounded-md p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-gray-900">
              This project has not been analysed yet
            </p>
            <p className="text-sm text-gray-500 mt-0.5">
              Run the multi-agent workflow to extract verified requirements, flag unclear items, and generate client questions.
            </p>
          </div>
          <button
            type="button"
            onClick={handleAnalyse}
            className="px-3.5 py-2 text-sm font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800"
          >
            Analyse Requirements
          </button>
        </div>
      )}

      {analysing && (
        <div className="bg-blue-50 border border-blue-200 rounded-md p-4 flex items-center gap-3 text-sm text-blue-900">
          <Loader2 className="w-4 h-4 animate-spin shrink-0 text-blue-700" />
          <span>
            Running LangGraph workflow: Extraction and Ambiguity Detection in parallel, followed by Evidence Verification, Brief Generation, and Clarification Questions...
          </span>
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-gray-200 overflow-x-auto">
        <nav className="flex gap-1 -mb-px min-w-max" aria-label="Analysis sections">
          {TABS.map((tab) => {
            const active = activeTab === tab.id
            const count = tabCounts[tab.id]
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                  active
                    ? 'border-blue-700 text-blue-800'
                    : 'border-transparent text-gray-600 hover:text-gray-900 hover:border-gray-300'
                }`}
              >
                {tab.label}
                {typeof count === 'number' && (
                  <span
                    className={`ml-1.5 text-xs tabular-nums ${
                      active ? 'text-blue-700' : 'text-gray-400'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            )
          })}
        </nav>
      </div>

      {/* Section body */}
      <div>
        {activeTab === 'confirmed' && (
          <ConfirmedSection
            requirements={analysis?.confirmedRequirements || []}
            rejectedRequirements={analysis?.rejectedRequirements || []}
            verificationSummary={analysis?.verificationSummary}
          />
        )}
        {activeTab === 'unclear' && (
          <UnclearSection items={analysis?.unclearRequirements || []} />
        )}
        {activeTab === 'missing' && (
          <MissingDecisionsSection items={analysis?.missingDecisions || []} />
        )}
        {activeTab === 'brief' && (
          analysis?.brief ? (
            <BriefSection
              brief={analysis.brief}
              originalBrief={originalSnapshot?.brief}
              onSaveBrief={handleSaveBrief}
              saving={saving}
            />
          ) : (
            <div className="bg-white border border-gray-200 rounded-md p-8 text-center text-sm text-gray-500">
              No generated project brief yet. Run requirement analysis first.
            </div>
          )
        )}
        {activeTab === 'deliverables' && (
          <DeliverablesSection
            deliverables={analysis?.deliverables || []}
            onToggle={handleToggleDeliverable}
            onAdd={handleAddDeliverable}
            onDelete={handleDeleteDeliverable}
            busyId={busyDeliverableId}
          />
        )}
        {activeTab === 'questions' && (
          <QuestionsSection
            questions={questions}
            onAdd={handleAddQuestion}
            onUpdate={handleUpdateQuestion}
            onDelete={handleDeleteQuestion}
            busyId={busyQuestionId}
          />
        )}
        {activeTab === 'original' && (
          <OriginalRequestSection
            project={project}
            onSaveDetails={handleSaveDetails}
            saving={saving}
          />
        )}
      </div>

      <ConfirmModal
        open={confirmDelete}
        title="Delete project?"
        description={`This will permanently delete "${project.projectName}", its saved analysis results, deliverables, and all clarification questions.`}
        confirmLabel="Delete project"
        destructive
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  )
}

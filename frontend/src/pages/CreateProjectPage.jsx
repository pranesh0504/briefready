import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { createProject } from '../api/projectsApi'
import { extractErrorMessage } from '../api/client'
import { ErrorBanner } from '../components/ErrorBanner'

export function CreateProjectPage() {
  const navigate = useNavigate()
  const [projectName, setProjectName] = useState('')
  const [originalRequest, setOriginalRequest] = useState('')
  const [description, setDescription] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [savingOnly, setSavingOnly] = useState(false)
  const [error, setError] = useState('')

  const validate = () => {
    if (projectName.trim().length < 2) {
      setError('Project name must be at least 2 characters.')
      return false
    }
    if (originalRequest.trim().length < 10) {
      setError("Client's original request must be at least 10 characters.")
      return false
    }
    return true
  }

  const submit = async (runAnalysis) => {
    setError('')
    if (!validate()) return

    if (runAnalysis) {
      setSubmitting(true)
    } else {
      setSavingOnly(true)
    }

    try {
      const project = await createProject({
        projectName: projectName.trim(),
        originalRequest: originalRequest.trim(),
        description: description.trim(),
        runAnalysis,
      })
      navigate(`/projects/${project.projectId}`, { replace: true })
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to create project.'))
    } finally {
      setSubmitting(false)
      setSavingOnly(false)
    }
  }

  const busy = submitting || savingOnly

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <Link
          to="/"
          className="inline-flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-gray-800 mb-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to dashboard
        </Link>
        <h1 className="text-xl font-semibold text-gray-900 tracking-tight">
          Create New Project
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Paste the client&apos;s exact request below. BriefReady stores it verbatim and runs multi-agent extraction, ambiguity detection, evidence verification, brief generation, and question prioritisation.
        </p>
      </div>

      {error && <ErrorBanner title="Could not submit project" message={error} />}

      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit(true)
        }}
        className="bg-white border border-gray-200 rounded-md divide-y divide-gray-200"
      >
        <div className="p-5 space-y-4">
          <div>
            <label
              htmlFor="project-name"
              className="block text-sm font-medium text-gray-900 mb-1"
            >
              Project name <span className="text-red-600">*</span>
            </label>
            <input
              id="project-name"
              type="text"
              required
              maxLength={160}
              disabled={busy}
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="e.g., Retail storefront rebuild"
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:border-blue-600 focus:outline-none disabled:bg-gray-50"
            />
          </div>

          <div>
            <label
              htmlFor="original-request"
              className="block text-sm font-medium text-gray-900 mb-1"
            >
              Client&apos;s original project request <span className="text-red-600">*</span>
            </label>
            <textarea
              id="original-request"
              required
              rows={7}
              maxLength={15000}
              disabled={busy}
              value={originalRequest}
              onChange={(e) => setOriginalRequest(e.target.value)}
              placeholder="Paste the client's original email, chat message, or brief exactly as received..."
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:border-blue-600 focus:outline-none disabled:bg-gray-50 leading-relaxed"
            />
            <p className="text-xs text-gray-500 mt-1">
              Stored permanently without modification so every extracted requirement can be verified against exact quotes.
            </p>
          </div>

          <div>
            <label
              htmlFor="project-description"
              className="block text-sm font-medium text-gray-900 mb-1"
            >
              Optional project description / context note
            </label>
            <textarea
              id="project-description"
              rows={3}
              maxLength={2000}
              disabled={busy}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Internal notes for your own reference. Never treated as client-confirmed requirements."
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:border-blue-600 focus:outline-none disabled:bg-gray-50"
            />
          </div>
        </div>

        <div className="px-5 py-3.5 bg-gray-50 flex flex-wrap items-center justify-between gap-3 rounded-b-md">
          <div className="text-xs text-gray-500">
            {submitting
              ? 'Running LangGraph agents (extraction, ambiguity detection, verification, brief, questions)...'
              : 'Analysis calls the configured Gemini model via the backend.'}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => submit(false)}
              className="px-3.5 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-60"
            >
              {savingOnly ? 'Saving...' : 'Save without analysing'}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-60 transition-colors"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {submitting ? 'Analysing Requirements...' : 'Analyse Requirements'}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}

import { CheckCircle2 } from 'lucide-react'
import { StatusBadge } from '../StatusBadge'
import { EmptyState } from '../EmptyState'

export function ConfirmedSection({ requirements = [], rejectedRequirements = [], verificationSummary }) {
  return (
    <div className="space-y-4">
      <div className="bg-white border border-gray-200 rounded-md">
        <div className="px-4 py-3 border-b border-gray-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-gray-900">Confirmed Requirements</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Statements explicitly supported by verbatim quotes from the client request and verified semantically.
            </p>
          </div>
          <span className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
            {requirements.length} verified
          </span>
        </div>

        {requirements.length === 0 ? (
          <EmptyState
            title="No confirmed requirements verified"
            description="None of the extracted statements met strict verbatim and semantic evidence verification. Review the Unclear Requirements and Clarification Questions tabs before starting work."
          />
        ) : (
          <ul className="divide-y divide-gray-200">
            {requirements.map((item, idx) => (
              <li key={item.id || idx} className="p-4 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0 flex-1">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                    <p className="text-sm font-medium text-gray-900">{item.description}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {item.evidenceReference && (
                      <span className="text-xs text-gray-500 bg-gray-100 border border-gray-200 px-1.5 py-0.5 rounded">
                        {item.evidenceReference}
                      </span>
                    )}
                    <StatusBadge status={item.verificationStatus || 'verified'} />
                  </div>
                </div>

                <div className="ml-6 border-l-2 border-emerald-300 bg-emerald-50/50 pl-3 py-1.5 pr-2 rounded-r">
                  <p className="text-xs font-medium text-emerald-900 mb-0.5">Supporting original text</p>
                  <p className="text-sm text-gray-800 italic">“{item.supportingText}”</p>
                </div>

                {item.verificationNote && (
                  <p className="ml-6 text-xs text-gray-500">
                    Verification note: {item.verificationNote}
                    {item.confidence ? ` (confidence: ${item.confidence})` : ''}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {rejectedRequirements.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-md">
          <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-gray-900">
                Rejected During Verification
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Candidate statements blocked from being shown as confirmed because they lacked evidence.
              </p>
            </div>
            <span className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded">
              {rejectedRequirements.length} rejected
            </span>
          </div>
          <ul className="divide-y divide-gray-200">
            {rejectedRequirements.map((item, idx) => (
              <li key={item.id || idx} className="px-4 py-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-gray-800 line-through decoration-gray-400">
                    {item.description}
                  </span>
                  <span className="text-xs text-gray-500 uppercase tracking-wide">
                    {item.layer || 'check'}
                  </span>
                </div>
                <p className="text-xs text-red-700 mt-1">{item.reason}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {verificationSummary && (
        <div className="text-xs text-gray-500 px-1 flex flex-wrap gap-x-4 gap-y-1">
          <span>Candidates checked: {verificationSummary.totalCandidates ?? 0}</span>
          <span>Confirmed: {verificationSummary.confirmedCount ?? 0}</span>
          <span>Demoted to unclear: {verificationSummary.demotedCount ?? 0}</span>
          <span>Rejected: {verificationSummary.rejectedCount ?? 0}</span>
          <span>Retries used: {verificationSummary.retriesUsed ?? 0}</span>
        </div>
      )}
    </div>
  )
}

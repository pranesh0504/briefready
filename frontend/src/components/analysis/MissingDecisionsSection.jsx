import { EmptyState } from '../EmptyState'

export function MissingDecisionsSection({ items = [] }) {
  return (
    <div className="bg-white border border-gray-200 rounded-md">
      <div className="px-4 py-3 border-b border-gray-200 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">Missing Decisions</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Project-specific decisions absent from the client request that need resolution before implementation.
          </p>
        </div>
        <span className="text-xs font-medium text-gray-700 bg-gray-100 border border-gray-200 px-2 py-0.5 rounded">
          {items.length} open
        </span>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="No missing decisions listed"
          description="No critical omitted decisions were flagged for this request."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="py-2.5 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider w-56">
                  Decision area
                </th>
                <th className="py-2.5 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Why it matters
                </th>
                <th className="py-2.5 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider w-28">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 text-sm">
              {items.map((item, idx) => (
                <tr key={item.id || idx} className="align-top">
                  <td className="py-3 px-4 font-medium text-gray-900">{item.area}</td>
                  <td className="py-3 px-4 text-gray-700">{item.reason}</td>
                  <td className="py-3 px-4">
                    <span className="inline-flex px-2 py-0.5 text-xs font-medium rounded border border-amber-200 bg-amber-50 text-amber-800">
                      Unresolved
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

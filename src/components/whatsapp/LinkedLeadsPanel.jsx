import {
  Briefcase,
  AlertTriangle,
  AlertCircle,
  Clock,
  Eye,
  PhoneCall,
} from 'lucide-react'
import LeadStatusBadge from '../leads/LeadStatusBadge'
import LeadPriorityBadge from '../leads/LeadPriorityBadge'
import { formatISTDateTime, getCallbackStatusMeta } from '../../utils/whatsappUtils'

function LinkedLeadsPanel({
  conversation = null,
  linkedLeads = [],
  isLoading = false,
  error = null,
  onRetry = () => {},
  onViewLeadDetails = () => {},
}) {
  if (!conversation) {
    return (
      <div className="flex flex-col h-full bg-white p-4">
        <div className="flex items-center gap-2 pb-3 border-b border-odw-border">
          <Briefcase className="h-4 w-4 text-odw-primary shrink-0" />
          <h2 className="text-sm font-bold text-odw-text">Linked Leads</h2>
        </div>
        <div className="flex-1 flex items-center justify-center text-center p-4">
          <p className="text-xs text-odw-text-muted">
            Linked CRM leads and AI opportunity details will appear here when a conversation is selected.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full bg-white min-w-0">
      {/* Header */}
      <div className="p-3.5 border-b border-odw-border flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Briefcase className="h-4 w-4 text-odw-primary shrink-0" />
          <h2 className="text-sm font-bold text-odw-text truncate">Linked Leads</h2>
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
            {linkedLeads.length}
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3 custom-scrollbar">
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 2 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-odw-border p-3.5 space-y-2.5 animate-pulse"
              >
                <div className="h-3.5 w-36 rounded bg-slate-200" />
                <div className="flex gap-2">
                  <div className="h-4 w-16 rounded-full bg-slate-100" />
                  <div className="h-4 w-16 rounded-full bg-slate-100" />
                </div>
                <div className="h-3 w-full rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 text-center space-y-2">
            <AlertCircle className="h-5 w-5 text-rose-500 mx-auto" />
            <p className="text-xs font-semibold text-rose-800">
              Unable to load linked leads
            </p>
            <p className="text-[11px] text-rose-600 leading-relaxed">{error}</p>
            <button
              type="button"
              onClick={onRetry}
              className="rounded-lg border border-rose-200 bg-white px-3 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : linkedLeads.length === 0 ? (
          <div className="rounded-xl border border-dashed border-odw-border bg-slate-50/60 p-5 text-center space-y-1.5">
            <p className="text-xs font-semibold text-slate-700">
              No linked leads yet
            </p>
            <p className="text-[11px] text-odw-text-muted leading-relaxed">
              This conversation does not currently have any linked CRM lead records.
            </p>
          </div>
        ) : (
          linkedLeads.map((item) => {
            const { lead, intelligence } = item
            const businessLabel =
              lead?.company ||
              intelligence?.businessType ||
              lead?.name ||
              'Business Opportunity'
            const contactLabel =
              lead?.name && lead.name !== businessLabel ? lead.name : null
            const callbackBadge = getCallbackStatusMeta(intelligence?.callbackStatus)
            const formattedPreferredAt = intelligence?.callbackPreferredAt
              ? formatISTDateTime(intelligence.callbackPreferredAt)
              : null
            const showHumanReview = Boolean(
              intelligence &&
                (intelligence.needsHumanReview || intelligence.reviewReason)
            )

            return (
              <div
                key={item.key}
                className="rounded-xl border border-odw-border bg-slate-50/40 p-3.5 space-y-3"
              >
                {/* Title & Badges */}
                <div className="space-y-1.5">
                  <div className="min-w-0">
                    <h3 className="text-xs font-bold text-odw-text truncate">
                      {businessLabel}
                    </h3>
                    {contactLabel && (
                      <p className="text-[11px] text-odw-text-muted truncate">
                        {contactLabel}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {lead?.status && <LeadStatusBadge status={lead.status} />}
                    <LeadPriorityBadge
                      priority={intelligence?.priority}
                      hasIntelligence={Boolean(intelligence)}
                    />
                  </div>
                </div>

                {/* Metadata Grid */}
                <div className="space-y-1.5 text-[11px] border-t border-slate-200/70 pt-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Enquiry Stage</span>
                    <span className="font-medium text-odw-text text-right">
                      {intelligence?.enquiryStage || 'Not specified'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 inline-flex items-center gap-1">
                      <PhoneCall className="h-3 w-3 text-slate-400 shrink-0" />
                      Callback
                    </span>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border ${callbackBadge.className}`}
                    >
                      {callbackBadge.label}
                    </span>
                  </div>

                  {(formattedPreferredAt || intelligence?.preferredCallbackTime) && (
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-slate-500 inline-flex items-center gap-1 shrink-0">
                        <Clock className="h-3 w-3 text-slate-400 shrink-0" />
                        Preferred
                      </span>
                      <div className="text-right">
                        {formattedPreferredAt ? (
                          <span className="font-medium text-odw-text">
                            {formattedPreferredAt}
                          </span>
                        ) : (
                          <div>
                            <span className="font-medium text-odw-text">
                              {intelligence.preferredCallbackTime}
                            </span>
                            <span className="block text-[10px] text-odw-text-muted">
                              Stated preference
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Human Review Indicator (distinct from Human Takeover) */}
                {showHumanReview && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50/80 p-2.5 space-y-1">
                    <div className="flex items-center gap-1.5 text-amber-800">
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                      <span className="text-[10px] font-bold uppercase tracking-wider">
                        {intelligence.needsHumanReview
                          ? 'Human Review Flagged'
                          : 'Review Note'}
                      </span>
                    </div>
                    {intelligence.reviewReason && (
                      <p className="text-[11px] text-amber-900 leading-snug">
                        {intelligence.reviewReason}
                      </p>
                    )}
                  </div>
                )}

                {/* Reusable Read-Only Lead Details Action */}
                {lead ? (
                  <button
                    type="button"
                    onClick={() => onViewLeadDetails(lead)}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-odw-border bg-white px-3 py-1.5 text-[11px] font-semibold text-odw-text hover:bg-slate-50 hover:border-odw-primary/40 hover:text-odw-primary transition-colors cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5 shrink-0" />
                    <span>View Lead Details</span>
                  </button>
                ) : (
                  <p className="text-[10px] text-slate-400 italic text-center pt-1">
                    CRM lead record not linked yet.
                  </p>
                )}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}

export default LinkedLeadsPanel

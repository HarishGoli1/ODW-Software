import {
  Camera,
  Bot,
  AlertTriangle,
  ExternalLink,
  Mail,
  Phone,
  Building2,
  Ban,
  UserCheck,
} from 'lucide-react'
import InstagramRequestsList from './InstagramRequestsList'
import {
  formatConfidence,
  formatAiIntentLabel,
  resolveInstagramCustomerProfile,
} from '../../utils/instagramUtils'

function InstagramLeadIntelligenceSection({
  lead,
  igIntel,
  onViewInstagramConversation = null,
}) {
  if (!igIntel) {
    if (lead?.source === 'Instagram') {
      return (
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5">
            <Camera className="h-3.5 w-3.5 text-odw-primary shrink-0" />
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-odw-text-muted">
              Instagram Customer Intelligence
            </h3>
          </div>
          <div className="rounded-xl border border-dashed border-odw-border bg-slate-50/60 p-3.5 text-xs text-odw-text-muted">
            No linked Instagram conversation was found for this lead yet.
          </div>
        </div>
      )
    }
    return null
  }

  const conversation = igIntel.conversation || null
  const controls = igIntel.controls ?? conversation?.controls ?? null
  const analysis = igIntel.leadAnalysis || null
  const extracted = analysis?.extractedData || null
  const requests = igIntel.customerRequests || []

  const {
    customerName,
    phone,
    email,
    company,
    businessType,
    service,
    requirements,
    budget,
    timeline,
  } = resolveInstagramCustomerProfile({
    linkedLead: lead,
    conversation,
    customerRequests: requests,
    leadAnalysis: analysis,
  })
  const intentLabel = formatAiIntentLabel(analysis?.intent)

  const humanTakeover = Boolean(controls?.humanTakeover)
  const doNotContact = Boolean(controls?.doNotContact)
  const confidenceLabel = formatConfidence(analysis?.confidence)
  const showHumanReview = Boolean(
    analysis && (analysis.needsHumanReview || analysis.reviewReason)
  )
  const canOpenConversation = Boolean(
    igIntel.conversationId && typeof onViewInstagramConversation === 'function'
  )

  return (
    <div className="space-y-4">
      {/* Section Header + View Instagram Conversation CTA */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Camera className="h-3.5 w-3.5 text-odw-primary shrink-0" />
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-odw-text-muted">
            Instagram Customer Intelligence
          </h3>
        </div>
        {canOpenConversation && (
          <button
            type="button"
            onClick={() => onViewInstagramConversation(igIntel.conversationId)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-orange-200 bg-odw-primary-soft px-2.5 py-1 text-[11px] font-semibold text-odw-primary hover:bg-orange-100/80 transition-colors cursor-pointer"
          >
            <span>View Instagram Conversation</span>
            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Human Review Indicator */}
      {showHumanReview && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 space-y-1.5">
          <div className="flex items-center gap-2 text-amber-800">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
            <span className="text-[11px] font-bold uppercase tracking-wider">
              {analysis.needsHumanReview ? 'Human Review Required' : 'Human Review Note'}
            </span>
          </div>
          <p className="text-xs text-amber-900 leading-relaxed">
            {analysis.reviewReason || 'This Instagram conversation has been flagged for human review.'}
          </p>
        </div>
      )}

      {/* Customer & Contact Details */}
      <div className="rounded-xl border border-odw-border bg-slate-50/50 p-3.5 space-y-2.5 text-[11px]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500">Customer Name</span>
          <span className="font-semibold text-odw-text text-right">
            {customerName || 'Not provided'}
          </span>
        </div>
        <div className="border-t border-slate-200/50" />
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500">Instagram Handle</span>
          <span className="font-medium text-odw-text text-right">
            {conversation?.usernameFormatted ||
              (conversation?.senderId ? `ID: ${conversation.senderId}` : 'Not provided')}
          </span>
        </div>
        <div className="border-t border-slate-200/50" />
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500">Phone</span>
          {phone ? (
            <a
              href={`tel:${phone}`}
              className="font-medium font-mono text-odw-text hover:text-odw-primary transition-colors inline-flex items-center gap-1"
            >
              <Phone className="h-3 w-3 text-slate-400 shrink-0" />
              {phone}
            </a>
          ) : (
            <span className="text-slate-400">Not provided</span>
          )}
        </div>
        <div className="border-t border-slate-200/50" />
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500">Email</span>
          {email ? (
            <a
              href={`mailto:${email}`}
              className="font-medium text-odw-text hover:text-odw-primary transition-colors truncate max-w-[220px] inline-flex items-center gap-1"
            >
              <Mail className="h-3 w-3 text-slate-400 shrink-0" />
              <span className="truncate">{email}</span>
            </a>
          ) : (
            <span className="text-slate-400">Not provided</span>
          )}
        </div>
        <div className="border-t border-slate-200/50" />
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500">Company</span>
          <span className="font-medium text-odw-text inline-flex items-center gap-1 text-right">
            {company ? (
              <>
                <Building2 className="h-3 w-3 text-slate-400 shrink-0" />
                <span>{company}</span>
              </>
            ) : (
              <span className="text-slate-400 font-normal">Not provided</span>
            )}
          </span>
        </div>
        <div className="border-t border-slate-200/50" />
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500">Business Type</span>
          <span className="font-medium text-odw-text text-right">
            {businessType || 'Not provided'}
          </span>
        </div>
      </div>

      {/* Service, Budget, Timeline & Requirements */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-odw-border bg-slate-50/50 p-3">
            <span className="text-slate-500 text-[10px] uppercase font-semibold block">
              Required Service
            </span>
            <p className="mt-1 font-semibold text-odw-text leading-snug">
              {service || 'Not provided'}
            </p>
          </div>
          <div className="rounded-xl border border-odw-border bg-slate-50/50 p-3">
            <span className="text-slate-500 text-[10px] uppercase font-semibold block">
              Customer Budget
            </span>
            <p className="mt-1 font-semibold text-odw-text leading-snug">
              {budget || 'Not provided'}
            </p>
          </div>
          <div className="rounded-xl border border-odw-border bg-slate-50/50 p-3 col-span-2">
            <span className="text-slate-500 text-[10px] uppercase font-semibold block">
              Timeline
            </span>
            <p className="mt-1 font-semibold text-odw-text leading-snug">
              {timeline || 'Not provided'}
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
            Project Requirements
          </span>
          <div className="rounded-xl border border-odw-border bg-white p-3.5 text-xs text-slate-700 leading-relaxed shadow-2xs">
            {requirements ? (
              <p className="whitespace-pre-wrap break-words">{requirements}</p>
            ) : (
              <p className="text-slate-400 italic">Not provided</p>
            )}
          </div>
        </div>
      </div>

      {/* AI Intent, Confidence, Human Review, Takeover & Do-Not-Contact Status */}
      <div className="rounded-xl border border-odw-border bg-slate-50/50 p-3.5 space-y-2.5 text-[11px]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500 inline-flex items-center gap-1">
            <Bot className="h-3.5 w-3.5 text-odw-primary shrink-0" />
            <span>AI Intent</span>
          </span>
          <span className="font-semibold text-odw-text text-right">
            {intentLabel || 'Not specified'}
          </span>
        </div>
        <div className="border-t border-slate-200/50" />
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500">Confidence</span>
          <span className="font-medium text-odw-text">
            {confidenceLabel || 'Not specified'}
          </span>
        </div>
        <div className="border-t border-slate-200/50" />
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500">Human Review Status</span>
          {analysis ? (
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                analysis.needsHumanReview
                  ? 'bg-amber-50 text-amber-700 border-amber-200/80'
                  : 'bg-slate-100 text-slate-600 border-slate-200/80'
              }`}
            >
              {analysis.needsHumanReview ? 'Required' : 'Not Flagged'}
            </span>
          ) : (
            <span className="text-slate-400">No completed analysis</span>
          )}
        </div>
        <div className="border-t border-slate-200/50" />
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500 inline-flex items-center gap-1">
            <UserCheck className="h-3 w-3 text-slate-400 shrink-0" />
            <span>AI / Human Takeover</span>
          </span>
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
              humanTakeover
                ? 'bg-orange-50 text-odw-primary border-orange-200/80'
                : 'bg-slate-100 text-slate-700 border-slate-200/80'
            }`}
          >
            {humanTakeover ? 'Human Takeover' : 'AI Active'}
          </span>
        </div>
        <div className="border-t border-slate-200/50" />
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500 inline-flex items-center gap-1">
            <Ban className="h-3 w-3 text-slate-400 shrink-0" />
            <span>Do-Not-Contact Status</span>
          </span>
          {doNotContact ? (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border bg-rose-50 text-rose-700 border-rose-200/80">
              Do Not Contact
            </span>
          ) : (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border bg-emerald-50 text-emerald-700 border-emerald-200/70">
              Allowed
            </span>
          )}
        </div>
        {!controls && (
          <p className="text-[10px] text-odw-text-muted">
            No explicit customer control row saved yet; defaults to AI Active and Allowed.
          </p>
        )}
      </div>

      {/* Callback, Consultation, Human Takeover Requests & Notification Status */}
      <InstagramRequestsList
        customerRequests={requests}
        extractedData={extracted}
        heading="Instagram Requests & Notifications"
      />
    </div>
  )
}

export default InstagramLeadIntelligenceSection

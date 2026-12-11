import { useEffect, useState } from 'react'
import {
  User,
  Bot,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Info,
  Briefcase,
  Eye,
  Mail,
  Phone,
  Building2,
  Ban,
  UserCheck,
  Loader2,
  X,
} from 'lucide-react'
import LeadStatusBadge from '../leads/LeadStatusBadge'
import InstagramRequestsList from './InstagramRequestsList'
import {
  formatConfidence,
  formatAiIntentLabel,
  formatISTDateTime,
  resolveInstagramCustomerProfile,
} from '../../utils/instagramUtils'

function InstagramCustomerPanel({
  conversation = null,
  controls = null,
  controlsLoadFailed = false,
  controlsError = null,
  leadAnalysis = null,
  customerRequests = [],
  linkedLead = null,
  isLoading = false,
  error = null,
  canManageAiMode = false,
  isUpdatingMode = false,
  modeFeedback = null,
  onRetry = () => {},
  onViewLeadDetails = () => {},
  onRequestAiModeChange = null,
  onDismissModeFeedback = () => {},
}) {
  const [pendingConfirmation, setPendingConfirmation] = useState(null)

  const activeConfirmation =
    pendingConfirmation &&
    conversation?.id &&
    pendingConfirmation.conversationId === conversation.id
      ? pendingConfirmation
      : null

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && activeConfirmation && !isUpdatingMode) {
        setPendingConfirmation(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [activeConfirmation, isUpdatingMode])

  if (!conversation) {
    return (
      <div className="flex flex-col h-full bg-white p-4">
        <div className="flex items-center gap-2 pb-3 border-b border-odw-border">
          <User className="h-4 w-4 text-odw-primary shrink-0" />
          <h2 className="text-sm font-bold text-odw-text">Customer Details</h2>
        </div>
        <div className="flex-1 flex items-center justify-center text-center p-4">
          <p className="text-xs text-odw-text-muted">
            Customer profile, AI lead intelligence, saved requests, and linked CRM lead details will appear here when a conversation is selected.
          </p>
        </div>
      </div>
    )
  }

  const extracted = leadAnalysis?.extractedData || null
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
    linkedLead,
    conversation,
    customerRequests,
    leadAnalysis,
  })
  const intentLabel = formatAiIntentLabel(leadAnalysis?.intent)

  const activeControls = controlsLoadFailed ? null : controls ?? conversation.controls
  const humanTakeover = Boolean(
    activeControls ? activeControls.humanTakeover : conversation.humanTakeover
  )
  const doNotContact = Boolean(
    activeControls ? activeControls.doNotContact : conversation.doNotContact
  )
  const manualModeChangedLabel = activeControls?.manualModeChangedAt
    ? formatISTDateTime(activeControls.manualModeChangedAt)
    : null

  const normalizedConvStatus = (conversation.status || '').trim().toLowerCase()
  const isConversationClosed = normalizedConvStatus === 'closed'
  const showModeButton =
    canManageAiMode && typeof onRequestAiModeChange === 'function'
  const targetHumanTakeover = !humanTakeover
  const isResumeBlockedByOptOut = !targetHumanTakeover && doNotContact
  const isResumeBlockedByClosed = !targetHumanTakeover && isConversationClosed
  const isModeActionDisabled =
    isLoading ||
    isUpdatingMode ||
    controlsLoadFailed ||
    isResumeBlockedByOptOut ||
    isResumeBlockedByClosed

  const activeFeedback =
    modeFeedback && modeFeedback.conversationId === conversation.id
      ? modeFeedback
      : null

  const confidenceLabel = formatConfidence(leadAnalysis?.confidence)
  const showHumanReviewBanner = Boolean(
    leadAnalysis && (leadAnalysis.needsHumanReview || leadAnalysis.reviewReason)
  )

  const handleOpenConfirmation = () => {
    if (!showModeButton || isModeActionDisabled) return
    onDismissModeFeedback()
    setPendingConfirmation({
      conversationId: conversation.id,
      targetHumanTakeover,
    })
  }

  const handleConfirmModeChange = async () => {
    if (!activeConfirmation || isUpdatingMode || !showModeButton) return
    try {
      await onRequestAiModeChange(
        conversation,
        activeConfirmation.targetHumanTakeover
      )
    } finally {
      setPendingConfirmation(null)
    }
  }

  return (
    <div className="flex flex-col h-full bg-white min-w-0">
      {/* Header */}
      <div className="p-3.5 border-b border-odw-border flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <User className="h-4 w-4 text-odw-primary shrink-0" />
          <h2 className="text-sm font-bold text-odw-text truncate">
            Customer Details
          </h2>
        </div>
        {!canManageAiMode && (
          <span className="text-[10px] font-semibold uppercase tracking-wider text-odw-text-muted">
            Read-Only
          </span>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4 custom-scrollbar text-xs">
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-odw-border p-3.5 space-y-2.5 animate-pulse"
              >
                <div className="h-3.5 w-32 rounded bg-slate-200" />
                <div className="h-3 w-full rounded bg-slate-100" />
                <div className="h-3 w-4/5 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 text-center space-y-2">
            <AlertCircle className="h-5 w-5 text-rose-500 mx-auto" />
            <p className="text-xs font-semibold text-rose-800">
              Unable to load customer details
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
        ) : (
          <>
            {/* 1. Customer Profile */}
            <div className="space-y-2">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-odw-text-muted">
                Customer Profile
              </h3>
              <div className="rounded-xl border border-odw-border bg-slate-50/50 p-3 space-y-2 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Customer Name</span>
                  <span className="font-semibold text-odw-text text-right">
                    {customerName || 'Not provided'}
                  </span>
                </div>
                <div className="border-t border-slate-200/50" />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Instagram</span>
                  <span className="font-medium text-odw-text text-right">
                    {conversation.usernameFormatted || 'Not provided'}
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
                      className="font-medium text-odw-text hover:text-odw-primary transition-colors truncate max-w-[190px] inline-flex items-center gap-1"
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
            </div>

            {/* 2. Automation Controls */}
            <div className="space-y-2">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-odw-text-muted">
                Automation Controls
              </h3>
              <div className="rounded-xl border border-odw-border bg-slate-50/50 p-3 space-y-2.5 text-[11px]">
                {controlsLoadFailed ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">AI / Human Mode</span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border bg-amber-50 text-amber-800 border-amber-200/80">
                        Unavailable
                      </span>
                    </div>
                    <div className="rounded-lg border border-rose-200 bg-rose-50/80 p-2.5 space-y-1.5 text-[11px] text-rose-800">
                      <div className="flex items-start gap-1.5">
                        <AlertCircle className="h-3.5 w-3.5 text-rose-600 shrink-0 mt-0.5" />
                        <span>
                          {controlsError ||
                            'Automation controls failed to load. Mode changes are disabled until settings reload.'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={onRetry}
                        className="rounded-md border border-rose-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        Retry Loading Controls
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">AI / Human Mode</span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                          humanTakeover
                            ? 'bg-orange-50 text-odw-primary border-orange-200/80'
                            : 'bg-slate-100 text-slate-700 border-slate-200/80'
                        }`}
                      >
                        {humanTakeover ? (
                          <>
                            <UserCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>Human Takeover</span>
                          </>
                        ) : (
                          <>
                            <Bot className="h-3 w-3 shrink-0 text-slate-500" aria-hidden="true" />
                            <span>AI Active</span>
                          </>
                        )}
                      </span>
                    </div>

                    <div className="border-t border-slate-200/50" />

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Contact Status</span>
                      {doNotContact ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border bg-rose-50 text-rose-700 border-rose-200/80">
                          <Ban className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                          <span>Opted Out</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border bg-emerald-50 text-emerald-700 border-emerald-200/70">
                          Allowed
                        </span>
                      )}
                    </div>

                    {manualModeChangedLabel && (
                      <>
                        <div className="border-t border-slate-200/50" />
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-500">Mode Changed</span>
                          <span className="font-medium text-odw-text text-right">
                            {manualModeChangedLabel}
                          </span>
                        </div>
                      </>
                    )}

                    {!activeControls && (
                      <p className="text-[10px] text-odw-text-muted pt-0.5">
                        No explicit control record saved yet; defaults to AI Active.
                      </p>
                    )}
                  </>
                )}

                {/* Mode Update Feedback Banner */}
                {activeFeedback && (
                  <div
                    role="status"
                    className={`rounded-lg border p-2.5 flex items-start justify-between gap-2 text-[11px] leading-snug ${
                      activeFeedback.type === 'success'
                        ? 'border-emerald-200 bg-emerald-50/90 text-emerald-800'
                        : activeFeedback.type === 'info'
                        ? 'border-sky-200 bg-sky-50/90 text-sky-800'
                        : activeFeedback.type === 'warning'
                        ? 'border-amber-200 bg-amber-50/90 text-amber-800'
                        : 'border-rose-200 bg-rose-50/90 text-rose-800'
                    }`}
                  >
                    <div className="flex items-start gap-1.5 min-w-0">
                      {activeFeedback.type === 'success' ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      ) : activeFeedback.type === 'info' ? (
                        <Info className="h-3.5 w-3.5 text-sky-600 shrink-0 mt-0.5" />
                      ) : activeFeedback.type === 'warning' ? (
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                      ) : (
                        <AlertCircle className="h-3.5 w-3.5 text-rose-600 shrink-0 mt-0.5" />
                      )}
                      <span>{activeFeedback.text}</span>
                    </div>
                    <button
                      type="button"
                      onClick={onDismissModeFeedback}
                      className="inline-flex h-4 w-4 items-center justify-center rounded text-current/70 hover:text-current cursor-pointer shrink-0"
                      aria-label="Dismiss status message"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                )}

                {/* Mode Action Button (Authorized active admin/manager only) */}
                {showModeButton && (
                  <div className="border-t border-slate-200/60 pt-2.5 space-y-1.5">
                    <button
                      type="button"
                      onClick={handleOpenConfirmation}
                      disabled={isModeActionDisabled}
                      title={
                        controlsLoadFailed
                          ? 'Controls failed to load'
                          : isResumeBlockedByOptOut
                          ? 'Customer has opted out. AI automation cannot be resumed.'
                          : isResumeBlockedByClosed
                          ? 'AI automation cannot be resumed for a closed conversation.'
                          : humanTakeover
                          ? 'Resume AI automation for new eligible messages'
                          : 'Pause AI automation and take human control'
                      }
                      className={`w-full inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                        humanTakeover
                          ? 'bg-odw-charcoal text-white shadow-2xs hover:bg-odw-charcoal-light'
                          : 'bg-odw-primary text-white shadow-2xs hover:bg-odw-primary-hover'
                      }`}
                    >
                      {isUpdatingMode ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                          <span>Updating...</span>
                        </>
                      ) : humanTakeover ? (
                        <>
                          <Bot className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>Resume AI Assistant</span>
                        </>
                      ) : (
                        <>
                          <UserCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>Take Human Control</span>
                        </>
                      )}
                    </button>

                    {!controlsLoadFailed && isResumeBlockedByOptOut && (
                      <p className="text-[10px] text-rose-700 leading-snug">
                        Customer is Opted Out. AI automation cannot be resumed.
                      </p>
                    )}

                    {!controlsLoadFailed && !isResumeBlockedByOptOut && isResumeBlockedByClosed && (
                      <p className="text-[10px] text-odw-text-muted leading-snug">
                        This conversation is closed. AI automation cannot be resumed.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* 3. Project & Service Requirements */}
            <div className="space-y-2">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-odw-text-muted">
                Opportunity Details
              </h3>
              <div className="rounded-xl border border-odw-border bg-slate-50/50 p-3 space-y-2 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Required Service</span>
                  <span className="font-semibold text-odw-text text-right">
                    {service || 'Not provided'}
                  </span>
                </div>
                <div className="border-t border-slate-200/50" />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Customer Budget</span>
                  <span className="font-medium text-odw-text text-right">
                    {budget || 'Not provided'}
                  </span>
                </div>
                <div className="border-t border-slate-200/50" />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Project Timeline</span>
                  <span className="font-medium text-odw-text text-right">
                    {timeline || 'Not provided'}
                  </span>
                </div>
                <div className="border-t border-slate-200/50" />
                <div className="space-y-1">
                  <span className="text-slate-500 block">Project Requirements</span>
                  <div className="rounded-lg border border-odw-border bg-white p-2.5 text-slate-700 leading-relaxed">
                    {requirements ? (
                      <p className="whitespace-pre-wrap break-words">{requirements}</p>
                    ) : (
                      <p className="text-slate-400 italic">Not provided</p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* 4. AI Analysis & Human Review */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <Bot className="h-3.5 w-3.5 text-odw-primary shrink-0" />
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-odw-text-muted">
                  AI Lead Analysis
                </h3>
              </div>

              {leadAnalysis ? (
                <div className="space-y-2.5">
                  {showHumanReviewBanner && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3 space-y-1">
                      <div className="flex items-center gap-1.5 text-amber-800">
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                        <span className="text-[10px] font-bold uppercase tracking-wider">
                          {leadAnalysis.needsHumanReview
                            ? 'Human Review Flagged'
                            : 'Human Review Note'}
                        </span>
                      </div>
                      <p className="text-[11px] text-amber-900 leading-snug">
                        {leadAnalysis.reviewReason ||
                          'Flagged for team review by AI analysis.'}
                      </p>
                    </div>
                  )}

                  <div className="rounded-xl border border-odw-border bg-slate-50/50 p-3 space-y-2 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">AI Intent</span>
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
                      <span className="text-slate-500">Human Review</span>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                          leadAnalysis.needsHumanReview
                            ? 'bg-amber-50 text-amber-700 border-amber-200/80'
                            : 'bg-slate-100 text-slate-600 border-slate-200/80'
                        }`}
                      >
                        {leadAnalysis.needsHumanReview ? 'Required' : 'Not Flagged'}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-odw-border bg-slate-50/60 p-3 text-[11px] text-odw-text-muted">
                  No completed AI analysis recorded for this conversation yet.
                </div>
              )}
            </div>

            {/* 5. Linked CRM Lead */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <Briefcase className="h-3.5 w-3.5 text-odw-primary shrink-0" />
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-odw-text-muted">
                  Linked CRM Lead
                </h3>
              </div>

              {linkedLead ? (
                <div className="rounded-xl border border-odw-border bg-slate-50/50 p-3 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-odw-text truncate">
                        {linkedLead.company || linkedLead.name || 'Linked Lead'}
                      </p>
                      {linkedLead.name && linkedLead.company && (
                        <p className="text-[11px] text-odw-text-muted truncate">
                          {linkedLead.name}
                        </p>
                      )}
                    </div>
                    {linkedLead.status && (
                      <LeadStatusBadge status={linkedLead.status} />
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px] border-t border-slate-200/60 pt-2">
                    <span className="text-slate-500">Source</span>
                    <span className="font-medium text-odw-text">
                      {linkedLead.source || 'Instagram'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onViewLeadDetails(linkedLead)}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-odw-border bg-white px-3 py-1.5 text-[11px] font-semibold text-odw-text hover:bg-slate-50 hover:border-odw-primary/40 hover:text-odw-primary transition-colors cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5 shrink-0" />
                    <span>View Lead Details</span>
                  </button>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-odw-border bg-slate-50/60 p-3 text-[11px] text-odw-text-muted">
                  No CRM lead record linked yet.
                </div>
              )}
            </div>

            {/* 6. Customer Requests (Callback, Consultation, Human Takeover) */}
            <InstagramRequestsList
              customerRequests={customerRequests}
              extractedData={extracted}
            />
          </>
        )}
      </div>

      {/* Confirmation Dialog for Take Human Control / Resume AI Assistant */}
      {activeConfirmation && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ig-mode-confirm-title"
          aria-describedby="ig-mode-confirm-description"
        >
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity cursor-pointer"
            onClick={() => {
              if (!isUpdatingMode) setPendingConfirmation(null)
            }}
            aria-hidden="true"
          />

          <div
            className="relative w-full max-w-md rounded-xl border border-odw-border bg-white p-5 sm:p-6 shadow-xl z-10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-full border shrink-0 ${
                  activeConfirmation.targetHumanTakeover
                    ? 'bg-orange-50 text-odw-primary border-orange-200/70'
                    : 'bg-slate-100 text-odw-charcoal border-slate-200/80'
                }`}
              >
                {activeConfirmation.targetHumanTakeover ? (
                  <UserCheck className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Bot className="h-5 w-5" aria-hidden="true" />
                )}
              </div>
              <button
                type="button"
                onClick={() => setPendingConfirmation(null)}
                disabled={isUpdatingMode}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/70 text-slate-400 hover:text-odw-text hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
                aria-label="Close dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3.5">
              <h2
                id="ig-mode-confirm-title"
                className="text-base font-bold text-odw-text"
              >
                {activeConfirmation.targetHumanTakeover
                  ? 'Take Human Control?'
                  : 'Resume AI Assistant?'}
              </h2>
              <p
                id="ig-mode-confirm-description"
                className="mt-1.5 text-xs text-slate-600 leading-relaxed"
              >
                {activeConfirmation.targetHumanTakeover
                  ? 'Automatic AI replies for this customer will be paused. Your team can manage this conversation directly.'
                  : 'AI automation will resume for new eligible customer messages. Previous messages will not be automatically replied to.'}
              </p>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPendingConfirmation(null)}
                disabled={isUpdatingMode}
                className="rounded-lg border border-odw-border bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmModeChange}
                disabled={isUpdatingMode}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white shadow-2xs transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                  activeConfirmation.targetHumanTakeover
                    ? 'bg-odw-primary hover:bg-odw-primary-hover'
                    : 'bg-odw-charcoal hover:bg-odw-charcoal-light'
                }`}
              >
                {isUpdatingMode ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Updating...</span>
                  </>
                ) : (
                  <span>
                    {activeConfirmation.targetHumanTakeover
                      ? 'Take Control'
                      : 'Resume AI'}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default InstagramCustomerPanel

import { useEffect, useState, useRef } from 'react'
import {
  X,
  Mail,
  Phone,
  Building2,
  Sparkles,
  Bot,
  AlertTriangle,
  PhoneCall,
  Clock,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Loader2,
  Info,
} from 'lucide-react'
import LeadStatusBadge from './LeadStatusBadge'
import LeadPriorityBadge from './LeadPriorityBadge'
import InstagramLeadIntelligenceSection from '../instagram/InstagramLeadIntelligenceSection'
import {
  pickFirstNonEmpty,
  resolveInstagramCustomerProfile,
} from '../../utils/instagramUtils'

const MAX_CALLBACK_NOTES_LENGTH = 5000

const CALLBACK_STATUS_STYLES = {
  requested: {
    label: 'Requested',
    className: 'bg-amber-50 text-amber-700 border-amber-200/80',
  },
  scheduled: {
    label: 'Scheduled',
    className: 'bg-sky-50 text-sky-700 border-sky-200/80',
  },
  completed: {
    label: 'Completed',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
  },
  cancelled: {
    label: 'Cancelled',
    className: 'bg-rose-50 text-rose-700 border-rose-200/80',
  },
  canceled: {
    label: 'Cancelled',
    className: 'bg-rose-50 text-rose-700 border-rose-200/80',
  },
  none: {
    label: 'Not Requested',
    className: 'bg-slate-100 text-slate-600 border-slate-200/80',
  },
  not_requested: {
    label: 'Not Requested',
    className: 'bg-slate-100 text-slate-600 border-slate-200/80',
  },
}

function getCallbackStatusBadge(status) {
  if (!status || typeof status !== 'string' || !status.trim()) {
    return {
      label: 'Not specified',
      className: 'bg-slate-100 text-slate-500 border-slate-200/80',
    }
  }
  const normalized = status.trim().toLowerCase()
  if (CALLBACK_STATUS_STYLES[normalized]) {
    return CALLBACK_STATUS_STYLES[normalized]
  }
  const formattedLabel = status
    .trim()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
  return {
    label: formattedLabel,
    className: 'bg-slate-100 text-slate-700 border-slate-200/80',
  }
}

/**
 * Formats an ISO timestamp into Asia/Kolkata timezone with explicit IST label.
 */
function formatISTDateTime(isoString) {
  if (!isoString) return null
  try {
    const date = new Date(isoString)
    if (isNaN(date.getTime())) return null
    const formatted = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(date)
    return `${formatted} IST`
  } catch {
    return null
  }
}

function CallbackDetailsSection({
  lead,
  intel,
  canManageCallbacks,
  onUpdateCallbackOutcome,
}) {
  const [notes, setNotes] = useState(intel.callbackNotes || '')
  const [pendingOutcome, setPendingOutcome] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const submitLockRef = useRef(false)
  const isMountedRef = useRef(true)

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  const normalizedCallbackStatus = (intel.callbackStatus || '').trim().toLowerCase()
  const isCompleted = normalizedCallbackStatus === 'completed'
  const isCancelled =
    normalizedCallbackStatus === 'cancelled' || normalizedCallbackStatus === 'canceled'
  const isActiveCallback =
    normalizedCallbackStatus === 'requested' || normalizedCallbackStatus === 'scheduled'

  const canShowOutcomeActions = Boolean(
    canManageCallbacks &&
      typeof onUpdateCallbackOutcome === 'function' &&
      intel.callbackRequested === true &&
      isActiveCallback &&
      intel.callbackRequestedMessageId &&
      String(intel.callbackRequestedMessageId).trim().length > 0
  )

  const statusBadge = getCallbackStatusBadge(intel.callbackStatus)
  const formattedCallbackPreferredAt = formatISTDateTime(intel.callbackPreferredAt)
  const formattedCompletedAt = formatISTDateTime(intel.callbackCompletedAt)
  const formattedCancelledAt = formatISTDateTime(intel.callbackCancelledAt)

  const handleNotesChange = (e) => {
    const next = e.target.value.slice(0, MAX_CALLBACK_NOTES_LENGTH)
    setNotes(next)
  }

  const handleSelectOutcome = (outcome) => {
    if (isSubmitting || submitLockRef.current) return
    setFeedback(null)
    setPendingOutcome(outcome)
  }

  const handleConfirmOutcome = async () => {
    if (
      !pendingOutcome ||
      isSubmitting ||
      submitLockRef.current ||
      !canShowOutcomeActions
    ) {
      return
    }

    const trimmedNotes = notes.trim()
    if (trimmedNotes.length > MAX_CALLBACK_NOTES_LENGTH) {
      setFeedback({
        type: 'error',
        text: `Call notes cannot exceed ${MAX_CALLBACK_NOTES_LENGTH} characters.`,
      })
      return
    }

    submitLockRef.current = true
    setIsSubmitting(true)
    setFeedback(null)

    try {
      const result = await onUpdateCallbackOutcome(lead, {
        outcome: pendingOutcome,
        notes: trimmedNotes,
      })

      if (!isMountedRef.current) return

      setPendingOutcome(null)

      if (result?.status === 'already_updated') {
        setFeedback({
          type: 'info',
          text: 'This callback was already updated. Showing the latest saved details.',
        })
      } else {
        setFeedback({
          type: 'success',
          text:
            pendingOutcome === 'completed'
              ? 'Callback marked as completed.'
              : 'Callback cancelled.',
        })
      }
    } catch (err) {
      if (!isMountedRef.current) return
      setPendingOutcome(null)
      setFeedback({
        type: 'error',
        text: err?.message || 'Failed to update callback outcome.',
      })
    } finally {
      submitLockRef.current = false
      if (isMountedRef.current) {
        setIsSubmitting(false)
      }
    }
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-1.5">
        <PhoneCall className="h-3.5 w-3.5 text-odw-primary shrink-0" />
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-odw-text-muted">
          Callback Details
        </h3>
      </div>

      <div className="rounded-xl border border-odw-border bg-slate-50/50 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500 text-[11px]">Callback Requested</span>
          <span className="font-semibold text-odw-text">
            {intel.callbackRequested === true
              ? 'Yes'
              : intel.callbackRequested === false
              ? 'No'
              : 'Not specified'}
          </span>
        </div>

        <div className="border-t border-slate-200/50" />

        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500 text-[11px]">Callback Status</span>
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${statusBadge.className}`}
          >
            {statusBadge.label}
          </span>
        </div>

        <div className="border-t border-slate-200/50" />

        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500 text-[11px]">Callback Phone</span>
          {intel.callbackPhone ? (
            <a
              href={`tel:${intel.callbackPhone}`}
              className="font-medium font-mono text-odw-text hover:text-odw-primary transition-colors inline-flex items-center gap-1"
            >
              <Phone className="h-3 w-3 text-slate-400 shrink-0" />
              {intel.callbackPhone}
            </a>
          ) : (
            <span className="text-slate-400">Not provided</span>
          )}
        </div>

        <div className="border-t border-slate-200/50" />

        <div className="space-y-1">
          <span className="text-slate-500 text-[11px] block">
            Preferred Callback Date &amp; Time
          </span>
          {formattedCallbackPreferredAt ? (
            <div>
              <p className="font-semibold text-odw-text">
                {formattedCallbackPreferredAt}
              </p>
              {intel.preferredCallbackTime && (
                <p className="mt-0.5 text-[11px] text-odw-text-muted">
                  Stated preference: {intel.preferredCallbackTime}
                </p>
              )}
            </div>
          ) : intel.preferredCallbackTime ? (
            <div>
              <p className="font-semibold text-odw-text">
                {intel.preferredCallbackTime}
              </p>
              <p className="mt-0.5 text-[10px] text-odw-text-muted">
                Customer&apos;s stated preference (not a confirmed appointment)
              </p>
            </div>
          ) : (
            <p className="text-slate-400">Not provided</p>
          )}
        </div>

        {/* Completion / Cancellation Timestamp (IST) */}
        {(isCompleted || formattedCompletedAt) && (
          <>
            <div className="border-t border-slate-200/50" />
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 text-[11px]">Completed At</span>
              <span className="font-medium text-odw-text text-right">
                {formattedCompletedAt || 'Not recorded'}
              </span>
            </div>
          </>
        )}

        {(isCancelled || formattedCancelledAt) && (
          <>
            <div className="border-t border-slate-200/50" />
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 text-[11px]">Cancelled At</span>
              <span className="font-medium text-odw-text text-right">
                {formattedCancelledAt || 'Not recorded'}
              </span>
            </div>
          </>
        )}

        {/* Saved Call Notes (shown after completion/cancellation or whenever present) */}
        {(isCompleted || isCancelled || intel.callbackNotes) && (
          <>
            <div className="border-t border-slate-200/50" />
            <div className="space-y-1">
              <span className="text-slate-500 text-[11px] block">Call Notes</span>
              <div className="rounded-lg border border-odw-border bg-white p-2.5 text-xs text-slate-700 leading-relaxed">
                {intel.callbackNotes ? (
                  <p className="whitespace-pre-wrap break-words">{intel.callbackNotes}</p>
                ) : (
                  <p className="text-slate-400 italic">No call notes recorded.</p>
                )}
              </div>
            </div>
          </>
        )}

        {/* Outcome Action Feedback Banner */}
        {feedback && (
          <div
            role="status"
            className={`flex items-start gap-2 rounded-lg border p-2.5 text-[11px] leading-snug ${
              feedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50/80 text-emerald-800'
                : feedback.type === 'info'
                ? 'border-sky-200 bg-sky-50/80 text-sky-800'
                : 'border-rose-200 bg-rose-50/80 text-rose-800'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
            ) : feedback.type === 'info' ? (
              <Info className="h-3.5 w-3.5 text-sky-600 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5 text-rose-600 shrink-0 mt-0.5" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Manual Outcome Controls (Authorized active admin/manager + active callback only) */}
        {canShowOutcomeActions && (
          <>
            <div className="border-t border-slate-200/50" />
            <div className="space-y-3 pt-0.5">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor={`callback-notes-${lead.id}`}
                    className="block text-[11px] font-semibold text-odw-text"
                  >
                    Call Notes
                  </label>
                  <span className="text-[10px] text-odw-text-muted tabular-nums">
                    {notes.length} / {MAX_CALLBACK_NOTES_LENGTH}
                  </span>
                </div>
                <textarea
                  id={`callback-notes-${lead.id}`}
                  rows={3}
                  maxLength={MAX_CALLBACK_NOTES_LENGTH}
                  value={notes}
                  onChange={handleNotesChange}
                  disabled={isSubmitting}
                  placeholder="Record call discussion summary or next steps..."
                  className="w-full rounded-lg border border-odw-border bg-white px-3 py-2 text-xs text-odw-text placeholder:text-slate-400 focus:border-odw-primary focus:outline-none focus:ring-1 focus:ring-odw-primary transition-colors resize-none disabled:bg-slate-50 disabled:text-slate-500"
                />
              </div>

              {!pendingOutcome ? (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectOutcome('completed')}
                    disabled={isSubmitting}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-odw-primary px-3 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-odw-primary-hover active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>Mark Call Completed</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectOutcome('cancelled')}
                    disabled={isSubmitting}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100/70 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    <XCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>Cancel Callback</span>
                  </button>
                </div>
              ) : (
                <div className="rounded-lg border border-odw-border bg-white p-3 space-y-2.5 shadow-2xs">
                  <p className="text-[11px] font-medium text-odw-text leading-relaxed">
                    {pendingOutcome === 'completed'
                      ? 'Confirm marking this WhatsApp callback as completed? Any call notes entered above will be saved.'
                      : 'Confirm cancelling this WhatsApp callback? Any call notes entered above will be saved.'}
                  </p>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setPendingOutcome(null)}
                      disabled={isSubmitting}
                      className="rounded-lg border border-odw-border bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmOutcome}
                      disabled={isSubmitting}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                        pendingOutcome === 'completed'
                          ? 'bg-odw-primary hover:bg-odw-primary-hover'
                          : 'bg-rose-600 hover:bg-rose-700'
                      }`}
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Saving...</span>
                        </>
                      ) : pendingOutcome === 'completed' ? (
                        <span>Confirm Completion</span>
                      ) : (
                        <span>Confirm Cancellation</span>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function LeadDetailsDrawer({
  lead,
  isOpen,
  onClose,
  onEdit,
  canEdit = true,
  canViewWhatsAppIntelligence = false,
  canManageCallbacks = false,
  onUpdateCallbackOutcome = null,
  canViewInstagramIntelligence = false,
  onViewInstagramConversation = null,
}) {
  // Escape key closes drawer
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen || !lead) return null

  const intel = canViewWhatsAppIntelligence ? lead.whatsappIntelligence : null
  const igIntel = canViewInstagramIntelligence ? lead.instagramIntelligence : null
  const isInstagramLead = lead.source === 'Instagram' || Boolean(igIntel)
  const igProfile = igIntel
    ? resolveInstagramCustomerProfile({
        linkedLead: lead,
        conversation: igIntel.conversation,
        customerRequests: igIntel.customerRequests,
        leadAnalysis: igIntel.leadAnalysis,
      })
    : null
  const displayName =
    pickFirstNonEmpty(lead.name, igProfile?.customerName) || 'Not provided'
  const displayEmail = pickFirstNonEmpty(lead.email, igProfile?.email)
  const displayPhone = pickFirstNonEmpty(lead.phone, igProfile?.phone)
  const displayCompany = pickFirstNonEmpty(lead.company, igProfile?.company)
  const displayService =
    pickFirstNonEmpty(lead.service, igProfile?.service) || 'Not provided'
  const displayBudget = pickFirstNonEmpty(lead.budget, igProfile?.budget)
  const displayTimeline = pickFirstNonEmpty(lead.timeline, igProfile?.timeline)
  const formattedLastMessageAt = intel
    ? formatISTDateTime(intel.lastCustomerMessageAt)
    : null
  const showHumanReview = Boolean(
    intel && (intel.needsHumanReview || intel.reviewReason)
  )

  const handleEditClick = () => {
    if (onEdit) {
      onEdit(lead)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lead-details-title"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity cursor-pointer"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-over Drawer Panel */}
      <div className="fixed inset-y-0 right-0 max-w-full flex pl-6 sm:pl-10">
        <aside
          className="w-screen max-w-[440px] sm:max-w-[480px] bg-white shadow-2xl border-l border-odw-border flex flex-col justify-between"
          onClick={(e) => e.stopPropagation()}
        >
          {/* 1. Drawer Header */}
          <div className="border-b border-odw-border p-5 shrink-0 bg-white">
            <div className="flex items-start justify-between gap-3">
              {/* Avatar + Name + Company */}
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-orange-100/70 text-odw-primary font-bold text-sm shrink-0 border border-orange-200/50">
                  {lead.initials || 'LD'}
                </div>
                <div className="min-w-0">
                  <h2
                    id="lead-details-title"
                    className="text-base font-bold text-odw-text truncate"
                  >
                    {displayName}
                  </h2>
                  <p className="text-xs text-odw-text-muted truncate">
                    {displayCompany || 'Not provided'}
                  </p>
                </div>
              </div>

              {/* Close Button */}
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/70 text-slate-400 hover:text-odw-text hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
                aria-label="Close drawer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Sub-header meta bar */}
            <div className="mt-3.5 flex items-center justify-between pt-2 border-t border-slate-100">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-odw-text-muted">
                Lead Details
              </span>
              <div className="flex items-center gap-1.5">
                {intel && (
                  <LeadPriorityBadge
                    priority={intel.priority}
                    hasIntelligence={true}
                  />
                )}
                <LeadStatusBadge status={lead.status} />
              </div>
            </div>
          </div>

          {/* 2. Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5 custom-scrollbar text-xs">
            {/* Contact Information */}
            <div className="space-y-2.5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-odw-text-muted">
                Contact Information
              </h3>
              <div className="rounded-xl border border-odw-border bg-slate-50/50 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 text-[11px]">Email</span>
                  {displayEmail ? (
                    <a
                      href={`mailto:${displayEmail}`}
                      className="font-medium text-odw-text hover:text-odw-primary transition-colors truncate max-w-[240px] inline-flex items-center gap-1"
                    >
                      <Mail className="h-3 w-3 text-slate-400 shrink-0" />
                      {displayEmail}
                    </a>
                  ) : (
                    <span className="text-slate-400">Not provided</span>
                  )}
                </div>
                <div className="border-t border-slate-200/50" />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 text-[11px]">Phone</span>
                  {displayPhone ? (
                    <a
                      href={`tel:${displayPhone}`}
                      className="font-medium font-mono text-odw-text hover:text-odw-primary transition-colors inline-flex items-center gap-1"
                    >
                      <Phone className="h-3 w-3 text-slate-400 shrink-0" />
                      {displayPhone}
                    </a>
                  ) : (
                    <span className="text-slate-400">Not provided</span>
                  )}
                </div>
                <div className="border-t border-slate-200/50" />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 text-[11px]">Company</span>
                  {displayCompany ? (
                    <span className="font-medium text-odw-text inline-flex items-center gap-1">
                      <Building2 className="h-3 w-3 text-slate-400 shrink-0" />
                      {displayCompany}
                    </span>
                  ) : (
                    <span className="text-slate-400">Not provided</span>
                  )}
                </div>
              </div>
            </div>

            {/* Lead Information (2-column layout) */}
            <div className="space-y-2.5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-odw-text-muted">
                Lead Information
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-odw-border bg-slate-50/50 p-3">
                  <span className="text-slate-500 text-[10px] uppercase font-semibold block">
                    Service Required
                  </span>
                  <p className="mt-1 font-semibold text-odw-text leading-snug">
                    {displayService}
                  </p>
                </div>

                <div className="rounded-xl border border-odw-border bg-slate-50/50 p-3">
                  <span className="text-slate-500 text-[10px] uppercase font-semibold block">
                    Lead Source
                  </span>
                  <p className="mt-1 font-semibold text-odw-text leading-snug">
                    {lead.source}
                  </p>
                </div>

                <div className="rounded-xl border border-odw-border bg-slate-50/50 p-3">
                  <span className="text-slate-500 text-[10px] uppercase font-semibold block">
                    Lead Status
                  </span>
                  <div className="mt-1">
                    <LeadStatusBadge status={lead.status} />
                  </div>
                </div>

                <div className="rounded-xl border border-odw-border bg-slate-50/50 p-3">
                  <span className="text-slate-500 text-[10px] uppercase font-semibold block">
                    Created
                  </span>
                  <p className="mt-1 font-semibold text-odw-text leading-snug">
                    {lead.created}
                  </p>
                </div>
              </div>
            </div>

            {/* Website / CRM enquiry details */}
            <div className="space-y-2.5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-odw-text-muted">
                Project Requirements
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-odw-border bg-slate-50/50 p-3">
                  <span className="text-slate-500 text-[10px] uppercase font-semibold block">
                    {isInstagramLead ? 'Customer Budget' : 'Estimated Budget'}
                  </span>
                  <p className="mt-1 font-semibold text-odw-text leading-snug">
                    {displayBudget || 'Not provided'}
                  </p>
                </div>
                <div className="rounded-xl border border-odw-border bg-slate-50/50 p-3">
                  <span className="text-slate-500 text-[10px] uppercase font-semibold block">Project Timeline</span>
                  <p className="mt-1 font-semibold text-odw-text leading-snug">
                    {displayTimeline || 'Not provided'}
                  </p>
                </div>
              </div>
            </div>

            {/* Customer Message */}
            <div className="space-y-2">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-odw-text-muted">
                Customer Message
              </h3>
              <div className="rounded-xl border border-odw-border bg-white p-3.5 text-xs text-slate-700 leading-relaxed shadow-2xs">
                {lead.message ? (
                  <p className="whitespace-pre-wrap">{lead.message}</p>
                ) : (
                  <p className="text-slate-400 italic">No customer message added.</p>
                )}
              </div>
            </div>

            {/* Internal Notes */}
            <div className="space-y-2">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-odw-text-muted">
                Internal Notes
              </h3>
              <div className="rounded-xl border border-odw-border bg-white p-3.5 text-xs text-slate-700 leading-relaxed shadow-2xs">
                {lead.notes ? (
                  <p className="whitespace-pre-wrap">{lead.notes}</p>
                ) : (
                  <p className="text-slate-400 italic">No internal notes added.</p>
                )}
              </div>
            </div>

            {/* Activity / Timeline */}
            <div className="space-y-2.5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-odw-text-muted">
                Activity
              </h3>
              <div className="rounded-xl border border-odw-border bg-slate-50/50 p-3.5 space-y-3">
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-orange-100 text-odw-primary shrink-0 border border-orange-200/70">
                    <Sparkles className="h-2.5 w-2.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-odw-text">Lead created</p>
                      <span className="text-[10px] text-slate-400">· {lead.created}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Status: {lead.status} · Initial lead captured in CRM.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* AI Lead Intelligence (Authorized roles + existing intelligence record only) */}
            {intel && (
              <>
                {/* Human Review Indicator (when applicable) */}
                {showHumanReview && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 space-y-1.5">
                    <div className="flex items-center gap-2 text-amber-800">
                      <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                      <span className="text-[11px] font-bold uppercase tracking-wider">
                        {intel.needsHumanReview
                          ? 'Human Review Required'
                          : 'Human Review Note'}
                      </span>
                    </div>
                    <p className="text-xs text-amber-900 leading-relaxed">
                      {intel.reviewReason || 'This lead has been flagged for human review.'}
                    </p>
                  </div>
                )}

                {/* AI Lead Intelligence Details */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-1.5">
                    <Bot className="h-3.5 w-3.5 text-odw-primary shrink-0" />
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-odw-text-muted">
                      AI Lead Intelligence
                    </h3>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl border border-odw-border bg-slate-50/50 p-3">
                      <span className="text-slate-500 text-[10px] uppercase font-semibold block">
                        Priority
                      </span>
                      <div className="mt-1">
                        <LeadPriorityBadge
                          priority={intel.priority}
                          hasIntelligence={true}
                        />
                      </div>
                    </div>

                    <div className="rounded-xl border border-odw-border bg-slate-50/50 p-3">
                      <span className="text-slate-500 text-[10px] uppercase font-semibold block">
                        Enquiry Stage
                      </span>
                      <p className="mt-1 font-semibold text-odw-text leading-snug">
                        {intel.enquiryStage || 'Not specified'}
                      </p>
                    </div>

                    <div className="rounded-xl border border-odw-border bg-slate-50/50 p-3">
                      <span className="text-slate-500 text-[10px] uppercase font-semibold block">
                        Business Type
                      </span>
                      <p className="mt-1 font-semibold text-odw-text leading-snug">
                        {intel.businessType || 'Not provided'}
                      </p>
                    </div>

                    <div className="rounded-xl border border-odw-border bg-slate-50/50 p-3">
                      <span className="text-slate-500 text-[10px] uppercase font-semibold block">
                        Last Customer Message
                      </span>
                      <p className="mt-1 font-semibold text-odw-text leading-snug inline-flex items-center gap-1">
                        <Clock className="h-3 w-3 text-slate-400 shrink-0" />
                        <span>{formattedLastMessageAt || 'Not recorded'}</span>
                      </p>
                    </div>
                  </div>

                  {/* AI Lead Summary */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                      AI Lead Summary
                    </span>
                    <div className="rounded-xl border border-odw-border bg-white p-3.5 text-xs text-slate-700 leading-relaxed shadow-2xs">
                      {intel.leadSummary ? (
                        <p className="whitespace-pre-wrap">{intel.leadSummary}</p>
                      ) : (
                        <p className="text-slate-400 italic">
                          No AI lead summary available.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Customer Requirements */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                      Customer Requirements
                    </span>
                    <div className="rounded-xl border border-odw-border bg-white p-3.5 text-xs text-slate-700 leading-relaxed shadow-2xs">
                      {intel.requirements ? (
                        <p className="whitespace-pre-wrap">{intel.requirements}</p>
                      ) : (
                        <p className="text-slate-400 italic">
                          No customer requirements recorded.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Lead-level Contact Restriction */}
                  <div className="rounded-xl border border-odw-border bg-slate-50/50 p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500 text-[11px] inline-flex items-center gap-1.5">
                        <ShieldAlert className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        Lead-Level Contact Restriction
                      </span>
                      {intel.doNotContact === true ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border bg-rose-50 text-rose-700 border-rose-200/80">
                          Do Not Contact
                        </span>
                      ) : intel.doNotContact === false ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border bg-emerald-50 text-emerald-700 border-emerald-200/70">
                          Allowed
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium text-slate-500">
                          Not specified
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-odw-text-muted leading-snug">
                      Applies to this lead record only; does not represent customer-wide communication preferences.
                    </p>
                  </div>
                </div>

                {/* Callback Details */}
                <CallbackDetailsSection
                  key={lead.id}
                  lead={lead}
                  intel={intel}
                  canManageCallbacks={canManageCallbacks}
                  onUpdateCallbackOutcome={onUpdateCallbackOutcome}
                />
              </>
            )}

            {/* Instagram Customer Intelligence (Authorized active admin/manager only) */}
            {canViewInstagramIntelligence && (
              <InstagramLeadIntelligenceSection
                lead={lead}
                igIntel={igIntel}
                onViewInstagramConversation={onViewInstagramConversation}
              />
            )}
          </div>

          {/* 3. Sticky Footer */}
          <div className="flex items-center justify-end gap-2.5 border-t border-odw-border p-4 bg-slate-50/70 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-odw-border bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 active:scale-[0.98] transition-all cursor-pointer"
            >
              Close
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={handleEditClick}
                className="inline-flex items-center gap-1.5 rounded-lg bg-odw-primary px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-odw-primary-hover active:scale-[0.98] transition-all cursor-pointer"
              >
                Edit Lead
              </button>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}

export default LeadDetailsDrawer

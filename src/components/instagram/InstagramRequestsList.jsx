import {
  Clock,
  PhoneCall,
  CalendarClock,
  UserCheck,
  Bell,
} from 'lucide-react'
import {
  formatISTDateTime,
  formatResolvedDateTime,
  getRequestStatusMeta,
  getTimeResolutionStatusMeta,
  getNotificationStatusMeta,
  getRequestTypeLabel,
} from '../../utils/instagramUtils'

function RequestTimingBlock({ request }) {
  const isResolved = request.timeResolutionStatus === 'resolved'
  const resolvedTimestamp =
    isResolved && request.preferredAt
      ? formatResolvedDateTime(request.preferredAt, request.preferredTimezone)
      : null
  const resolutionMeta = getTimeResolutionStatusMeta(request.timeResolutionStatus)

  const localParts = [
    request.preferredLocalDate,
    request.preferredLocalTime,
    request.preferredTimezone,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <div className="space-y-1.5 border-t border-slate-200/70 pt-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1">
          <Clock className="h-3 w-3 text-slate-400 shrink-0" />
          <span>Preferred Time</span>
        </span>
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border ${resolutionMeta.className}`}
        >
          {resolutionMeta.label}
        </span>
      </div>

      {resolvedTimestamp ? (
        <div className="space-y-0.5">
          <p className="text-[11px] font-semibold text-odw-text">
            {resolvedTimestamp}
          </p>
          {localParts && (
            <p className="text-[10px] text-odw-text-muted">{localParts}</p>
          )}
          {request.preferredTime && (
            <p className="text-[10px] text-odw-text-muted">
              Stated preference: {request.preferredTime}
            </p>
          )}
        </div>
      ) : request.preferredTime ? (
        <div className="space-y-0.5">
          <p className="text-[11px] font-semibold text-odw-text">
            {request.preferredTime}
          </p>
          <p className="text-[10px] text-amber-700">
            Customer&apos;s stated preference (not a confirmed appointment)
          </p>
          {localParts && (
            <p className="text-[10px] text-odw-text-muted">{localParts}</p>
          )}
        </div>
      ) : (
        <p className="text-[11px] text-slate-400">Not provided</p>
      )}
    </div>
  )
}

function RequestCard({ request }) {
  const typeLabel = getRequestTypeLabel(request.requestType)
  const statusMeta = getRequestStatusMeta(request.status)
  const notifMeta = getNotificationStatusMeta(request.notificationStatus)

  const RequestIcon =
    request.requestType === 'consultation'
      ? CalendarClock
      : request.requestType === 'human_takeover'
      ? UserCheck
      : PhoneCall

  const confirmedFormatted = formatISTDateTime(request.confirmedAt)
  const completedFormatted = formatISTDateTime(request.completedAt)
  const notificationSentFormatted = formatISTDateTime(request.notificationSentAt)

  return (
    <div className="rounded-xl border border-odw-border bg-slate-50/50 p-3 space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <RequestIcon className="h-3.5 w-3.5 text-odw-primary shrink-0" />
          <span className="text-xs font-bold text-odw-text truncate">
            {typeLabel}
          </span>
        </div>
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border shrink-0 ${statusMeta.className}`}
        >
          {statusMeta.label}
        </span>
      </div>

      {/* Preferred time / resolution (callback & consultation only; never for human_takeover) */}
      {(request.requestType === 'callback' ||
        request.requestType === 'consultation') && <RequestTimingBlock request={request} />}

      {/* Confirmed / Completed timestamps when actually present */}
      {(confirmedFormatted || completedFormatted) && (
        <div className="space-y-1 border-t border-slate-200/70 pt-2 text-[11px]">
          {confirmedFormatted && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Confirmed At</span>
              <span className="font-medium text-odw-text text-right">
                {confirmedFormatted}
              </span>
            </div>
          )}
          {completedFormatted && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Completed At</span>
              <span className="font-medium text-odw-text text-right">
                {completedFormatted}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Notification Delivery Status */}
      <div className="space-y-1 border-t border-slate-200/70 pt-2 text-[11px]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500 inline-flex items-center gap-1">
            <Bell className="h-3 w-3 text-slate-400 shrink-0" />
            <span>Notification</span>
          </span>
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border ${notifMeta.className}`}
          >
            {notifMeta.label}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 text-[10px] text-odw-text-muted">
          <span>
            {request.notificationEnabled === false
              ? 'Notifications disabled'
              : request.notificationEnabled === true
              ? 'Notifications enabled'
              : 'Notification setting unspecified'}
          </span>
          {typeof request.notificationAttempts === 'number' && (
            <span>Attempts: {request.notificationAttempts}</span>
          )}
        </div>

        {notificationSentFormatted && (
          <div className="flex items-center justify-between gap-2 text-[10px] text-odw-text-muted">
            <span>Sent at</span>
            <span>{notificationSentFormatted}</span>
          </div>
        )}
      </div>
    </div>
  )
}

function InstagramRequestsList({
  customerRequests = [],
  extractedData = null,
  heading = 'Customer Requests',
}) {
  const callbackRequests = customerRequests.filter(
    (r) => r.requestType === 'callback'
  )
  const consultationRequests = customerRequests.filter(
    (r) => r.requestType === 'consultation'
  )
  const takeoverRequests = customerRequests.filter(
    (r) => r.requestType === 'human_takeover' || r.requestType === 'human_agent_request'
  )
  const otherRequests = customerRequests.filter(
    (r) =>
      r.requestType !== 'callback' &&
      r.requestType !== 'consultation' &&
      r.requestType !== 'human_takeover' &&
      r.requestType !== 'human_agent_request'
  )

  return (
    <div className="space-y-2.5">
      <h3 className="text-[11px] font-bold uppercase tracking-wider text-odw-text-muted">
        {heading}
      </h3>

      {/* Callback Request Section */}
      {callbackRequests.length > 0 ? (
        callbackRequests.map((req) => <RequestCard key={req.id} request={req} />)
      ) : (
        <div className="rounded-xl border border-odw-border bg-slate-50/40 p-3 space-y-1 text-[11px]">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-odw-text inline-flex items-center gap-1.5">
              <PhoneCall className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              Callback Request
            </span>
            <span className="text-slate-500">
              {extractedData?.callbackRequested === true
                ? 'Detected in AI analysis'
                : 'None'}
            </span>
          </div>
          {extractedData?.preferredCallbackTime && (
            <p className="text-[10px] text-odw-text-muted">
              Stated preference (unconfirmed): {extractedData.preferredCallbackTime}
            </p>
          )}
        </div>
      )}

      {/* Consultation Request Section */}
      {consultationRequests.length > 0 ? (
        consultationRequests.map((req) => <RequestCard key={req.id} request={req} />)
      ) : (
        <div className="rounded-xl border border-odw-border bg-slate-50/40 p-3 flex items-center justify-between gap-2 text-[11px]">
          <span className="font-semibold text-odw-text inline-flex items-center gap-1.5">
            <CalendarClock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            Consultation Request
          </span>
          <span className="text-slate-500">
            {extractedData?.consultationRequested === true
              ? 'Detected in AI analysis'
              : 'None'}
          </span>
        </div>
      )}

      {/* Human Takeover Request Section */}
      {takeoverRequests.length > 0 ? (
        takeoverRequests.map((req) => <RequestCard key={req.id} request={req} />)
      ) : (
        <div className="rounded-xl border border-odw-border bg-slate-50/40 p-3 flex items-center justify-between gap-2 text-[11px]">
          <span className="font-semibold text-odw-text inline-flex items-center gap-1.5">
            <UserCheck className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            Human Takeover Request
          </span>
          <span className="text-slate-500">
            {extractedData?.humanTakeoverRequested === true
              ? 'Detected in AI analysis'
              : 'None'}
          </span>
        </div>
      )}

      {/* Any additional request rows */}
      {otherRequests.map((req) => (
        <RequestCard key={req.id} request={req} />
      ))}
    </div>
  )
}

export default InstagramRequestsList

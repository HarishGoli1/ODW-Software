const IST_TIMEZONE = 'Asia/Kolkata'

/**
 * Formats an ISO timestamp into Asia/Kolkata time ('2:15 PM IST').
 */
export function formatISTTimeOnly(isoString) {
  if (!isoString) return ''
  try {
    const date = new Date(isoString)
    if (Number.isNaN(date.getTime())) return ''
    const formatted = new Intl.DateTimeFormat('en-IN', {
      timeZone: IST_TIMEZONE,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(date)
    return `${formatted} IST`
  } catch {
    return ''
  }
}

/**
 * Formats an ISO timestamp into full Asia/Kolkata date + time ('7 Dec 2026, 2:15 PM IST').
 */
export function formatISTDateTime(isoString) {
  if (!isoString) return null
  try {
    const date = new Date(isoString)
    if (Number.isNaN(date.getTime())) return null
    const formatted = new Intl.DateTimeFormat('en-IN', {
      timeZone: IST_TIMEZONE,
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

/**
 * Formats a resolved timestamp in a specified IANA timezone, falling back to IST.
 */
export function formatResolvedDateTime(isoString, timeZone) {
  if (!isoString) return null
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return null

  const targetZone =
    typeof timeZone === 'string' && timeZone.trim() ? timeZone.trim() : IST_TIMEZONE

  try {
    const formatted = new Intl.DateTimeFormat('en-IN', {
      timeZone: targetZone,
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZoneName: 'short',
    }).format(date)
    return formatted
  } catch {
    return formatISTDateTime(isoString)
  }
}

/**
 * Returns a YYYY-MM-DD key in Asia/Kolkata timezone for date separator grouping.
 */
export function getISTDateKey(isoString) {
  if (!isoString) return 'unknown'
  try {
    const date = new Date(isoString)
    if (Number.isNaN(date.getTime())) return 'unknown'
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: IST_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date)
  } catch {
    return 'unknown'
  }
}

/**
 * Formats a human-friendly date separator label in Asia/Kolkata ('Today', 'Yesterday', or '7 Dec 2026').
 */
export function formatISTDateSeparator(isoString) {
  const key = getISTDateKey(isoString)
  if (key === 'unknown') return 'Unknown Date'

  const now = new Date()
  const todayKey = getISTDateKey(now.toISOString())
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000)
  const yesterdayKey = getISTDateKey(yesterday.toISOString())

  if (key === todayKey) return 'Today'
  if (key === yesterdayKey) return 'Yesterday'

  try {
    const date = new Date(isoString)
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: IST_TIMEZONE,
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date)
  } catch {
    return key
  }
}

/**
 * Formats compact timestamp for conversation list rows in Asia/Kolkata.
 */
export function formatISTListTimestamp(isoString) {
  if (!isoString) return 'No messages'
  const key = getISTDateKey(isoString)
  if (key === 'unknown') return ''

  const todayKey = getISTDateKey(new Date().toISOString())
  if (key === todayKey) {
    return formatISTTimeOnly(isoString)
  }

  try {
    const date = new Date(isoString)
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: IST_TIMEZONE,
      day: 'numeric',
      month: 'short',
    }).format(date)
  } catch {
    return ''
  }
}

/**
 * Normalizes an Instagram username with a single leading '@' for display.
 */
export function formatInstagramHandle(username) {
  if (!username || typeof username !== 'string') return null
  const trimmed = username.trim().replace(/^@+/, '')
  return trimmed ? `@${trimmed}` : null
}

/**
 * Derive 2-letter uppercase initials from customer name, username, or sender_id.
 */
export function deriveInstagramInitials(customerName, username, senderId) {
  if (customerName && typeof customerName === 'string' && customerName.trim()) {
    const parts = customerName.trim().split(/\s+/)
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
    }
    return customerName.trim().slice(0, 2).toUpperCase()
  }
  if (username && typeof username === 'string' && username.trim()) {
    const clean = username.trim().replace(/^@+/, '')
    if (clean.length >= 2) return clean.slice(0, 2).toUpperCase()
    if (clean.length === 1) return `${clean.toUpperCase()}I`
  }
  if (senderId && typeof senderId === 'string') {
    const clean = senderId.trim()
    if (clean.length >= 2) return clean.slice(-2).toUpperCase()
  }
  return 'IG'
}

function formatFallbackEnumLabel(value, fallback = 'Unknown') {
  if (!value || typeof value !== 'string' || !value.trim()) return fallback
  return value
    .trim()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

const CONVERSATION_STATUS_META = {
  open: {
    label: 'Open',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
  },
  closed: {
    label: 'Closed',
    className: 'bg-slate-100 text-slate-600 border-slate-200/80',
  },
}

export function getInstagramConversationStatusMeta(status) {
  const normalized = typeof status === 'string' ? status.trim().toLowerCase() : ''
  return (
    CONVERSATION_STATUS_META[normalized] || {
      label: formatFallbackEnumLabel(status, 'Open'),
      className: 'bg-slate-100 text-slate-700 border-slate-200/80',
    }
  )
}

const DELIVERY_STATUS_META = {
  received: {
    label: 'Received',
    className: 'text-slate-500',
  },
  pending: {
    label: 'Pending',
    className: 'text-amber-600',
  },
  sent: {
    label: 'Sent',
    className: 'text-emerald-600',
  },
  failed: {
    label: 'Failed',
    className: 'text-rose-600 font-semibold',
  },
  uncertain: {
    label: 'Uncertain',
    className: 'text-amber-700 font-semibold',
  },
  cancelled: {
    label: 'Cancelled',
    className: 'text-slate-500',
  },
}

export function getDeliveryStatusMeta(status, isDarkBubble = false) {
  const normalized = typeof status === 'string' ? status.trim().toLowerCase() : ''
  if (!normalized) return null
  if (isDarkBubble) {
    if (normalized === 'failed') {
      return { label: 'Failed', className: 'text-rose-300 font-semibold' }
    }
    if (normalized === 'uncertain' || normalized === 'pending') {
      return {
        label: formatFallbackEnumLabel(normalized),
        className: 'text-amber-300 font-semibold',
      }
    }
    return {
      label: formatFallbackEnumLabel(normalized),
      className: 'text-slate-300',
    }
  }
  return (
    DELIVERY_STATUS_META[normalized] || {
      label: formatFallbackEnumLabel(status),
      className: 'text-slate-500',
    }
  )
}

const REQUEST_STATUS_META = {
  collecting_details: {
    label: 'Collecting Details',
    className: 'bg-slate-100 text-slate-700 border-slate-200/80',
  },
  requested: {
    label: 'Requested',
    className: 'bg-amber-50 text-amber-700 border-amber-200/80',
  },
  confirmed: {
    label: 'Confirmed',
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
}

export function getRequestStatusMeta(status) {
  const normalized = typeof status === 'string' ? status.trim().toLowerCase() : ''
  return (
    REQUEST_STATUS_META[normalized] || {
      label: formatFallbackEnumLabel(status, 'Not specified'),
      className: 'bg-slate-100 text-slate-600 border-slate-200/80',
    }
  )
}

const TIME_RESOLUTION_META = {
  pending: {
    label: 'Pending Resolution',
    className: 'bg-slate-100 text-slate-700 border-slate-200/80',
  },
  resolved: {
    label: 'Resolved',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
  },
  needs_clarification: {
    label: 'Needs Clarification',
    className: 'bg-amber-50 text-amber-700 border-amber-200/80',
  },
  needs_review: {
    label: 'Needs Review',
    className: 'bg-orange-50 text-odw-primary border-orange-200/80',
  },
}

export function getTimeResolutionStatusMeta(status) {
  const normalized = typeof status === 'string' ? status.trim().toLowerCase() : ''
  return (
    TIME_RESOLUTION_META[normalized] || {
      label: formatFallbackEnumLabel(status, 'Not specified'),
      className: 'bg-slate-100 text-slate-600 border-slate-200/80',
    }
  )
}

const NOTIFICATION_STATUS_META = {
  not_ready: {
    label: 'Not Ready',
    className: 'bg-slate-100 text-slate-600 border-slate-200/80',
  },
  pending: {
    label: 'Pending',
    className: 'bg-amber-50 text-amber-700 border-amber-200/80',
  },
  processing: {
    label: 'Processing',
    className: 'bg-sky-50 text-sky-700 border-sky-200/80',
  },
  sent: {
    label: 'Sent',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
  },
  failed: {
    label: 'Failed',
    className: 'bg-rose-50 text-rose-700 border-rose-200/80',
  },
  uncertain: {
    label: 'Uncertain',
    className: 'bg-amber-50 text-amber-800 border-amber-200/80',
  },
}

export function getNotificationStatusMeta(status) {
  const normalized = typeof status === 'string' ? status.trim().toLowerCase() : ''
  return (
    NOTIFICATION_STATUS_META[normalized] || {
      label: formatFallbackEnumLabel(status, 'Not specified'),
      className: 'bg-slate-100 text-slate-600 border-slate-200/80',
    }
  )
}

export function getRequestTypeLabel(requestType) {
  const normalized = typeof requestType === 'string' ? requestType.trim().toLowerCase() : ''
  if (normalized === 'callback') return 'Callback Request'
  if (normalized === 'consultation') return 'Consultation Request'
  if (normalized === 'human_takeover') return 'Human Takeover Request'
  if (normalized === 'human_agent_request') return 'Human Agent Request'
  return formatFallbackEnumLabel(requestType, 'Customer Request')
}

const AI_INTENT_LABELS = {
  human_agent_request: 'Human Agent Request',
  human_takeover: 'Human Takeover',
  human_takeover_request: 'Human Takeover Request',
  callback_request: 'Callback Request',
  consultation_request: 'Consultation Request',
}

export function formatAiIntentLabel(intent) {
  if (!intent || typeof intent !== 'string' || !intent.trim()) return null
  const normalized = intent.trim().toLowerCase()
  if (AI_INTENT_LABELS[normalized]) {
    return AI_INTENT_LABELS[normalized]
  }
  return formatFallbackEnumLabel(intent, null)
}

export function pickFirstNonEmpty(...values) {
  for (const val of values) {
    if (typeof val === 'string' && val.trim()) {
      return val.trim()
    }
  }
  return null
}

function pickFromRequests(requests = [], field) {
  if (!Array.isArray(requests)) return null
  for (const req of requests) {
    const val = req?.[field]
    if (typeof val === 'string' && val.trim()) {
      return val.trim()
    }
  }
  return null
}

/**
 * Resolves customer profile fields for a single Instagram conversation using strict priority:
 *   1. Established linked CRM lead data (public.leads)
 *   2. Matching saved customer request records (instagram_customer_requests for this conversation)
 *   3. Conversation header / latest completed AI extraction (fallback only)
 * Empty strings and null/undefined are treated as missing.
 */
export function resolveInstagramCustomerProfile({
  linkedLead = null,
  conversation = null,
  customerRequests = [],
  leadAnalysis = null,
} = {}) {
  const extracted = leadAnalysis?.extractedData || null

  return {
    customerName: pickFirstNonEmpty(
      linkedLead?.name,
      pickFromRequests(customerRequests, 'customerName'),
      conversation?.customerName,
      extracted?.customerName
    ),
    company: pickFirstNonEmpty(
      linkedLead?.company,
      pickFromRequests(customerRequests, 'company'),
      extracted?.company
    ),
    phone: pickFirstNonEmpty(
      linkedLead?.phone,
      pickFromRequests(customerRequests, 'customerPhone'),
      extracted?.phone
    ),
    email: pickFirstNonEmpty(
      linkedLead?.email,
      pickFromRequests(customerRequests, 'customerEmail'),
      extracted?.email
    ),
    businessType: pickFirstNonEmpty(
      pickFromRequests(customerRequests, 'businessType'),
      extracted?.businessType
    ),
    service: pickFirstNonEmpty(
      linkedLead?.service,
      pickFromRequests(customerRequests, 'service'),
      extracted?.service
    ),
    budget: pickFirstNonEmpty(
      linkedLead?.budget,
      pickFromRequests(customerRequests, 'budget'),
      extracted?.budget
    ),
    timeline: pickFirstNonEmpty(
      linkedLead?.timeline,
      pickFromRequests(customerRequests, 'timeline'),
      extracted?.timeline
    ),
    requirements: pickFirstNonEmpty(
      linkedLead?.message,
      pickFromRequests(customerRequests, 'requirements'),
      extracted?.requirements
    ),
  }
}

export function formatConfidence(confidence) {
  if (confidence === null || confidence === undefined || confidence === '') return null
  if (typeof confidence === 'number' && !Number.isNaN(confidence)) {
    if (confidence >= 0 && confidence <= 1) {
      return `${Math.round(confidence * 100)}%`
    }
    return `${Math.round(confidence)}%`
  }
  const num = Number(confidence)
  if (!Number.isNaN(num)) {
    if (num >= 0 && num <= 1) {
      return `${Math.round(num * 100)}%`
    }
    return `${Math.round(num)}%`
  }
  return String(confidence)
}

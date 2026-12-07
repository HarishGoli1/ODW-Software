const IST_TIMEZONE = 'Asia/Kolkata'

/**
 * Formats an ISO timestamp into Asia/Kolkata time ('2:15 PM IST').
 */
export function formatISTTimeOnly(isoString) {
  if (!isoString) return ''
  try {
    const date = new Date(isoString)
    if (isNaN(date.getTime())) return ''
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
    if (isNaN(date.getTime())) return null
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
 * Returns a YYYY-MM-DD key in Asia/Kolkata timezone for date separator grouping.
 */
export function getISTDateKey(isoString) {
  if (!isoString) return 'unknown'
  try {
    const date = new Date(isoString)
    if (isNaN(date.getTime())) return 'unknown'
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

export function getCallbackStatusMeta(status) {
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

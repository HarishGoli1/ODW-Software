const PRIORITY_STYLES = {
  Hot: 'bg-rose-50 text-rose-700 border-rose-200/80',
  Warm: 'bg-amber-50 text-amber-700 border-amber-200/80',
  Cold: 'bg-sky-50 text-sky-700 border-sky-200/80',
  Unclassified: 'bg-slate-100 text-slate-600 border-slate-200/80',
}

function normalizeDisplayPriority(priority) {
  if (!priority || typeof priority !== 'string') return 'Unclassified'
  const lower = priority.trim().toLowerCase()
  if (lower === 'hot') return 'Hot'
  if (lower === 'warm') return 'Warm'
  if (lower === 'cold') return 'Cold'
  return 'Unclassified'
}

function LeadPriorityBadge({ priority, hasIntelligence = true }) {
  if (!hasIntelligence) {
    return (
      <span
        className="text-xs text-slate-400 select-none"
        title="No WhatsApp AI intelligence available"
        aria-label="No priority intelligence"
      >
        —
      </span>
    )
  }

  const label = normalizeDisplayPriority(priority)
  const badgeClass = PRIORITY_STYLES[label] || PRIORITY_STYLES.Unclassified

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap ${badgeClass}`}
    >
      {label}
    </span>
  )
}

export default LeadPriorityBadge

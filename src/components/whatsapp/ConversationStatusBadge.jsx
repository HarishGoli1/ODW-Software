const STATUS_STYLES = {
  open: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
  closed: 'bg-slate-100 text-slate-600 border-slate-200/80',
  resolved: 'bg-slate-100 text-slate-600 border-slate-200/80',
  pending: 'bg-amber-50 text-amber-700 border-amber-200/80',
}

function ConversationStatusBadge({ status }) {
  const raw = typeof status === 'string' && status.trim() ? status.trim() : 'open'
  const normalized = raw.toLowerCase()
  const label = raw.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
  const badgeClass =
    STATUS_STYLES[normalized] || 'bg-slate-100 text-slate-700 border-slate-200/80'

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border whitespace-nowrap ${badgeClass}`}
    >
      {label}
    </span>
  )
}

export default ConversationStatusBadge

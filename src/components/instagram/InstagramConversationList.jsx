import {
  Search,
  RefreshCw,
  AlertCircle,
  MessageSquare,
  Bot,
  UserCheck,
  Ban,
  AtSign,
} from 'lucide-react'
import {
  formatInstagramMessagePreview,
} from '../../services/instagramInboxService'
import {
  formatISTListTimestamp,
  getInstagramConversationStatusMeta,
} from '../../utils/instagramUtils'

const MODE_FILTER_OPTIONS = [
  { key: 'ALL', label: 'All' },
  { key: 'AI_MODE', label: 'AI Mode' },
  { key: 'HUMAN_TAKEOVER', label: 'Human Takeover' },
]

const STATUS_FILTER_OPTIONS = [
  { key: 'ALL', label: 'All Status' },
  { key: 'open', label: 'Open' },
  { key: 'closed', label: 'Closed' },
]

function InstagramConversationList({
  conversations = [],
  totalCount = 0,
  page = 1,
  totalPages = 1,
  searchQuery = '',
  modeFilter = 'ALL',
  statusFilter = 'ALL',
  optOutOnly = false,
  selectedConversationId = null,
  isLoading = false,
  isRefreshing = false,
  error = null,
  previewWarning = false,
  onSearchChange = () => {},
  onModeFilterChange = () => {},
  onStatusFilterChange = () => {},
  onOptOutOnlyChange = () => {},
  onPageChange = () => {},
  onSelectConversation = () => {},
  onRefresh = () => {},
}) {
  const hasActiveFilters =
    Boolean(searchQuery) ||
    modeFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    optOutOnly

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Header & Controls */}
      <div className="p-3.5 border-b border-odw-border space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-sm font-bold text-odw-text truncate">Conversations</h2>
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
              {totalCount}
            </span>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading || isRefreshing}
            className="inline-flex items-center gap-1 rounded-lg border border-odw-border bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
            title="Refresh conversations"
          >
            <RefreshCw
              className={`h-3 w-3 ${isRefreshing ? 'animate-spin text-odw-primary' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search name, @username, or sender ID..."
            aria-label="Search Instagram conversations by customer name, username, or sender ID"
            className="w-full rounded-lg border border-odw-border bg-white pl-8 pr-3 py-1.5 text-xs text-odw-text placeholder:text-slate-400 focus:border-odw-primary focus:outline-none focus:ring-1 focus:ring-odw-primary transition-colors"
          />
        </div>

        {/* Mode Filter Tabs */}
        <div
          className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100/80 p-1 border border-slate-200/70"
          role="tablist"
          aria-label="Filter conversations by AI or human mode"
        >
          {MODE_FILTER_OPTIONS.map((opt) => {
            const isActive = modeFilter === opt.key
            return (
              <button
                key={opt.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onModeFilterChange(opt.key)}
                className={`flex-1 min-w-fit whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer text-center ${
                  isActive
                    ? 'bg-white text-odw-text shadow-2xs border border-slate-200/70 font-semibold'
                    : 'text-slate-600 hover:text-odw-text'
                }`}
              >
                {opt.label}
              </button>
            )
          })}
        </div>

        {/* Conversation Status & Opt-Out Filters */}
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value)}
            aria-label="Filter by conversation status"
            className="flex-1 rounded-lg border border-odw-border bg-white px-2.5 py-1 text-[11px] font-medium text-odw-text focus:border-odw-primary focus:outline-none focus:ring-1 focus:ring-odw-primary cursor-pointer transition-colors"
          >
            {STATUS_FILTER_OPTIONS.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => onOptOutOnlyChange(!optOutOnly)}
            aria-pressed={optOutOnly}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer shrink-0 ${
              optOutOnly
                ? 'bg-rose-50 text-rose-700 border-rose-200 font-semibold'
                : 'bg-white text-slate-600 border-odw-border hover:bg-slate-50 hover:text-odw-text'
            }`}
            title="Show only customers with Do Not Contact enabled"
          >
            <Ban className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>Opted Out</span>
          </button>
        </div>

        {previewWarning && !error && (
          <p className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200/70 rounded-md px-2 py-1">
            Message previews are temporarily unavailable.
          </p>
        )}
      </div>

      {/* Conversation List Body */}
      <div className="flex-1 overflow-y-auto custom-scrollbar divide-y divide-odw-border">
        {isLoading ? (
          <div className="p-3 space-y-2.5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="flex items-start gap-3 p-2.5 rounded-lg border border-slate-100 animate-pulse"
              >
                <div className="h-9 w-9 rounded-full bg-slate-200 shrink-0" />
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="h-3 w-28 rounded bg-slate-200" />
                    <div className="h-2.5 w-12 rounded bg-slate-200" />
                  </div>
                  <div className="h-2.5 w-36 rounded bg-slate-100" />
                  <div className="h-2.5 w-full rounded bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="p-6 flex flex-col items-center justify-center text-center gap-2">
            <AlertCircle className="h-6 w-6 text-rose-500" />
            <p className="text-xs font-semibold text-rose-800">
              Unable to load conversations
            </p>
            <p className="text-[11px] text-rose-600 leading-relaxed">{error}</p>
            <button
              type="button"
              onClick={onRefresh}
              className="mt-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : conversations.length === 0 ? (
          <div className="p-8 flex flex-col items-center justify-center text-center gap-2 text-odw-text-muted">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <MessageSquare className="h-5 w-5" />
            </div>
            <p className="text-xs font-semibold text-slate-700">
              No conversations found
            </p>
            <p className="text-[11px] text-slate-400">
              {hasActiveFilters
                ? 'Try adjusting your search or active filters.'
                : 'Instagram conversations will appear here once recorded.'}
            </p>
          </div>
        ) : (
          conversations.map((conv) => {
            const isSelected = conv.id === selectedConversationId
            const previewText =
              formatInstagramMessagePreview(conv.latestMessage) || 'No messages yet'
            const timestampLabel = formatISTListTimestamp(
              conv.lastMessageAt || conv.latestMessage?.messageTimestamp
            )
            const statusMeta = getInstagramConversationStatusMeta(conv.status)
            const identityLabel = conv.usernameFormatted
              ? conv.usernameFormatted
              : conv.senderId
              ? `ID: ${conv.senderId}`
              : null

            return (
              <button
                key={conv.id}
                type="button"
                onClick={() => onSelectConversation(conv)}
                aria-current={isSelected ? 'true' : undefined}
                className={`w-full text-left p-3.5 transition-colors cursor-pointer flex items-start gap-3 border-l-2 ${
                  isSelected
                    ? 'bg-odw-primary-soft/60 border-l-odw-primary'
                    : 'bg-white border-l-transparent hover:bg-slate-50/80'
                }`}
              >
                {/* Avatar */}
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-full font-bold text-xs shrink-0 border ${
                    isSelected
                      ? 'bg-odw-primary text-white border-odw-primary'
                      : 'bg-orange-100/70 text-odw-primary border-orange-200/50'
                  }`}
                >
                  {conv.initials}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-odw-text truncate">
                      {conv.displayName}
                    </p>
                    <span className="text-[10px] text-odw-text-muted whitespace-nowrap shrink-0">
                      {timestampLabel}
                    </span>
                  </div>

                  {identityLabel && (
                    <p className="text-[11px] text-odw-text-muted truncate inline-flex items-center gap-1 max-w-full">
                      {conv.usernameFormatted ? (
                        <>
                          <AtSign className="h-2.5 w-2.5 text-slate-400 shrink-0" aria-hidden="true" />
                          <span className="truncate">{conv.usernameFormatted.replace(/^@/, '')}</span>
                        </>
                      ) : (
                        <span className="font-mono truncate">{identityLabel}</span>
                      )}
                    </p>
                  )}

                  <p className="text-[11px] text-slate-600 truncate">
                    {previewText}
                  </p>

                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {conv.humanTakeover ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border bg-orange-50 text-odw-primary border-orange-200/80 whitespace-nowrap">
                        <UserCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>Human Takeover</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border bg-slate-100 text-slate-700 border-slate-200/80 whitespace-nowrap">
                        <Bot className="h-3 w-3 shrink-0 text-slate-500" aria-hidden="true" />
                        <span>AI Active</span>
                      </span>
                    )}

                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border whitespace-nowrap ${statusMeta.className}`}
                    >
                      {statusMeta.label}
                    </span>

                    {conv.doNotContact && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border bg-rose-50 text-rose-700 border-rose-200/80 whitespace-nowrap">
                        <Ban className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                        <span>Opted Out</span>
                      </span>
                    )}
                  </div>
                </div>
              </button>
            )
          })
        )}
      </div>

      {/* Pagination Footer */}
      {!error && totalCount > 0 && (
        <div className="border-t border-odw-border px-3.5 py-2.5 flex items-center justify-between gap-2 text-[11px] text-odw-text-muted bg-slate-50/50 shrink-0">
          <span>
            Page <strong className="text-odw-text">{page}</strong> of{' '}
            <strong className="text-odw-text">{totalPages}</strong>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onPageChange(page - 1)}
              disabled={page <= 1 || isLoading}
              className="px-2.5 py-1 rounded-md border border-odw-border bg-white text-[11px] font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Prev
            </button>
            <button
              type="button"
              onClick={() => onPageChange(page + 1)}
              disabled={page >= totalPages || isLoading}
              className="px-2.5 py-1 rounded-md border border-odw-border bg-white text-[11px] font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default InstagramConversationList

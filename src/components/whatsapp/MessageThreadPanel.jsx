import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  RefreshCw,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  MessageSquare,
  Lock,
  ChevronUp,
  Loader2,
  Bot,
  UserCheck,
  User,
  X,
} from 'lucide-react'
import ConversationModeBadge from './ConversationModeBadge'
import ConversationStatusBadge from './ConversationStatusBadge'
import {
  formatISTTimeOnly,
  formatISTDateSeparator,
  getISTDateKey,
} from '../../utils/whatsappUtils'

/**
 * Resolve alignment, label, and styling for customer, ai, human, or unknown sender types.
 */
function getMessageAppearance(msg) {
  const sender = (msg.senderType || '').toLowerCase()
  const direction = (msg.direction || '').toLowerCase()

  if (sender === 'customer') {
    return {
      isRightAligned: false,
      label: 'Customer',
      Icon: User,
      bubbleClass:
        'bg-white text-odw-text border border-odw-border shadow-2xs rounded-tl-xs',
      metaClass: 'text-odw-text-muted',
    }
  }

  if (sender === 'ai') {
    return {
      isRightAligned: true,
      label: 'AI Assistant',
      Icon: Bot,
      bubbleClass:
        'bg-odw-primary-soft text-odw-text border border-orange-200/80 shadow-2xs rounded-tr-xs',
      metaClass: 'text-odw-text-muted',
    }
  }

  if (sender === 'human') {
    return {
      isRightAligned: true,
      label: 'Team Member',
      Icon: UserCheck,
      bubbleClass:
        'bg-odw-charcoal text-white border border-odw-charcoal shadow-2xs rounded-tr-xs',
      metaClass: 'text-slate-300',
    }
  }

  const isOutbound = direction === 'outbound' || direction === 'outgoing'
  const fallbackLabel = sender
    ? sender.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    : isOutbound
    ? 'Outgoing'
    : 'Message'

  return {
    isRightAligned: isOutbound,
    label: fallbackLabel,
    Icon: isOutbound ? UserCheck : User,
    bubbleClass: isOutbound
      ? 'bg-slate-800 text-white border border-slate-700 shadow-2xs rounded-tr-xs'
      : 'bg-slate-100 text-odw-text border border-slate-200 shadow-2xs rounded-tl-xs',
    metaClass: isOutbound ? 'text-slate-300' : 'text-odw-text-muted',
  }
}

function MessageThreadPanel({
  conversation = null,
  messages = [],
  hasMoreMessages = false,
  isLoadingMessages = false,
  isLoadingOlder = false,
  isRefreshing = false,
  messagesError = null,
  canManageTakeover = false,
  isUpdatingTakeover = false,
  takeoverFeedback = null,
  onBackToList = () => {},
  onRefresh = () => {},
  onLoadOlderMessages = () => {},
  onRequestTakeoverChange = null,
  onDismissTakeoverFeedback = () => {},
}) {
  const scrollContainerRef = useRef(null)
  const pendingScrollRef = useRef({ type: 'bottom', conversationId: null })
  const lastConversationIdRef = useRef(null)
  const wasNearBottomRef = useRef(true)
  const [pendingConfirmation, setPendingConfirmation] = useState(null)

  const activeConfirmation =
    pendingConfirmation &&
    conversation?.id &&
    pendingConfirmation.conversationId === conversation.id
      ? pendingConfirmation
      : null

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && activeConfirmation && !isUpdatingTakeover) {
        setPendingConfirmation(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [activeConfirmation, isUpdatingTakeover])

  useLayoutEffect(() => {
    const el = scrollContainerRef.current
    const convId = conversation?.id ?? null

    if (convId !== lastConversationIdRef.current) {
      lastConversationIdRef.current = convId
      pendingScrollRef.current = {
        type: 'bottom',
        conversationId: convId,
      }
      wasNearBottomRef.current = true
    }

    if (!el || isLoadingMessages || !convId) return

    const pending = pendingScrollRef.current
    if (pending && pending.conversationId === convId) {
      if (pending.type === 'bottom') {
        el.scrollTop = el.scrollHeight
        pendingScrollRef.current = null
        return
      }
      if (pending.type === 'preserve') {
        const heightDelta = el.scrollHeight - (pending.prevScrollHeight || 0)
        el.scrollTop = (pending.prevScrollTop || 0) + Math.max(0, heightDelta)
        pendingScrollRef.current = null
        return
      }
    }

    if (wasNearBottomRef.current) {
      el.scrollTop = el.scrollHeight
    }
  }, [messages, isLoadingMessages, conversation?.id])

  const handleScroll = () => {
    const el = scrollContainerRef.current
    if (!el) return
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    wasNearBottomRef.current = distanceFromBottom < 80
  }

  const handleLoadOlderClick = () => {
    if (isLoadingOlder || !hasMoreMessages || !conversation?.id) return
    const el = scrollContainerRef.current
    pendingScrollRef.current = {
      type: 'preserve',
      conversationId: conversation.id,
      prevScrollHeight: el ? el.scrollHeight : 0,
      prevScrollTop: el ? el.scrollTop : 0,
    }
    onLoadOlderMessages()
  }

  if (!conversation) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-8 text-center bg-slate-50/50">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-orange-50 text-odw-primary border border-orange-200/70 mb-3">
          <MessageSquare className="h-6 w-6" />
        </div>
        <h3 className="text-sm font-bold text-odw-text">
          Select a WhatsApp Conversation
        </h3>
        <p className="mt-1 max-w-xs text-xs text-odw-text-muted leading-relaxed">
          Choose a conversation from the list to view message history, AI or human mode, and linked CRM leads.
        </p>
      </div>
    )
  }

  const normalizedStatus = (conversation.status || '').trim().toLowerCase()
  const isConversationActive =
    normalizedStatus === 'open' || normalizedStatus === 'active'
  const showTakeoverControl =
    canManageTakeover && typeof onRequestTakeoverChange === 'function'
  const activeFeedback =
    takeoverFeedback && takeoverFeedback.conversationId === conversation.id
      ? takeoverFeedback
      : null

  const handleOpenConfirmation = (targetHumanTakeover) => {
    if (!showTakeoverControl || !isConversationActive || isUpdatingTakeover) return
    onDismissTakeoverFeedback()
    setPendingConfirmation({
      conversationId: conversation.id,
      targetHumanTakeover,
    })
  }

  const handleConfirmTakeover = async () => {
    if (!activeConfirmation || isUpdatingTakeover || !showTakeoverControl) return
    try {
      await onRequestTakeoverChange(
        conversation,
        activeConfirmation.targetHumanTakeover
      )
    } finally {
      setPendingConfirmation(null)
    }
  }

  return (
    <div className="flex flex-col h-full bg-slate-50/40 min-w-0">
      {/* 1. Conversation Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-odw-border bg-white px-4 py-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          {/* Mobile Back Button */}
          <button
            type="button"
            onClick={onBackToList}
            className="lg:hidden inline-flex h-8 w-8 items-center justify-center rounded-lg border border-odw-border bg-white text-slate-600 hover:bg-slate-50 hover:text-odw-text transition-colors cursor-pointer shrink-0"
            aria-label="Back to conversations"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          {/* Avatar */}
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-orange-100/70 text-odw-primary font-bold text-xs shrink-0 border border-orange-200/50">
            {conversation.initials}
          </div>

          <div className="min-w-0">
            <h2 className="text-sm font-bold text-odw-text truncate">
              {conversation.displayName}
            </h2>
            {conversation.customerPhone && (
              <p className="text-[11px] font-mono text-odw-text-muted truncate">
                {conversation.customerPhone}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <ConversationModeBadge humanTakeover={conversation.humanTakeover} />
          <ConversationStatusBadge status={conversation.status} />

          {showTakeoverControl && (
            <button
              type="button"
              onClick={() => handleOpenConfirmation(!conversation.humanTakeover)}
              disabled={!isConversationActive || isUpdatingTakeover}
              title={
                !isConversationActive
                  ? 'Mode switching is only available for active conversations'
                  : conversation.humanTakeover
                  ? 'Resume AI automatic replies'
                  : 'Pause AI and take human control'
              }
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                conversation.humanTakeover
                  ? 'border border-odw-border bg-white text-odw-text hover:bg-slate-50'
                  : 'bg-odw-primary text-white shadow-2xs hover:bg-odw-primary-hover'
              }`}
            >
              {isUpdatingTakeover ? (
                <>
                  <Loader2 className="h-3 w-3 animate-spin shrink-0" aria-hidden="true" />
                  <span>Updating...</span>
                </>
              ) : conversation.humanTakeover ? (
                <>
                  <Bot className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Resume AI</span>
                </>
              ) : (
                <>
                  <UserCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Take Human Control</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoadingMessages || isRefreshing || isUpdatingTakeover}
            className="inline-flex items-center gap-1 rounded-lg border border-odw-border bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            title="Refresh conversation messages"
          >
            <RefreshCw
              className={`h-3 w-3 ${isRefreshing ? 'animate-spin text-odw-primary' : ''}`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {/* 1b. Human Takeover Active Banner */}
      {conversation.humanTakeover && (
        <div
          role="status"
          className="border-b border-orange-200/80 bg-odw-primary-soft px-4 py-2 flex items-center gap-2 text-xs text-odw-text shrink-0"
        >
          <UserCheck className="h-4 w-4 text-odw-primary shrink-0" aria-hidden="true" />
          <span className="font-medium">
            Human Takeover is active. AI automatic replies are paused for this conversation.
          </span>
        </div>
      )}

      {/* 1c. Mode Switch Feedback Banner */}
      {activeFeedback && (
        <div
          role="status"
          className={`border-b px-4 py-2 flex items-center justify-between gap-2 text-xs shrink-0 ${
            activeFeedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50/90 text-emerald-800'
              : activeFeedback.type === 'info'
              ? 'border-sky-200 bg-sky-50/90 text-sky-800'
              : activeFeedback.type === 'warning'
              ? 'border-amber-200 bg-amber-50/90 text-amber-800'
              : 'border-rose-200 bg-rose-50/90 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {activeFeedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            ) : activeFeedback.type === 'info' ? (
              <Info className="h-4 w-4 text-sky-600 shrink-0" />
            ) : activeFeedback.type === 'warning' ? (
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
            )}
            <span>{activeFeedback.text}</span>
          </div>
          <button
            type="button"
            onClick={onDismissTakeoverFeedback}
            className="inline-flex h-5 w-5 items-center justify-center rounded text-current/70 hover:text-current cursor-pointer shrink-0"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 2. Scrollable Message History */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar"
      >
        {isLoadingMessages ? (
          <div className="space-y-3 py-2">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div
                key={idx}
                className={`flex ${idx % 2 === 1 ? 'justify-end' : 'justify-start'}`}
              >
                <div className="w-2/3 max-w-xs rounded-xl border border-slate-200 bg-white p-3 space-y-2 animate-pulse">
                  <div className="h-2.5 w-20 rounded bg-slate-200" />
                  <div className="h-3 w-full rounded bg-slate-100" />
                  <div className="h-3 w-4/5 rounded bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        ) : messagesError ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 gap-2">
            <AlertCircle className="h-6 w-6 text-rose-500" />
            <p className="text-xs font-semibold text-rose-800">
              Unable to load message history
            </p>
            <p className="text-[11px] text-rose-600 max-w-sm leading-relaxed">
              {messagesError}
            </p>
            <button
              type="button"
              onClick={onRefresh}
              className="mt-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 gap-2 text-odw-text-muted">
            <MessageSquare className="h-6 w-6 text-slate-300" />
            <p className="text-xs font-semibold text-slate-700">
              No messages recorded yet
            </p>
            <p className="text-[11px] text-slate-400">
              Messages exchanged on this WhatsApp thread will appear here.
            </p>
          </div>
        ) : (
          <>
            {/* Load Older Messages Button */}
            {hasMoreMessages && (
              <div className="flex justify-center pb-2">
                <button
                  type="button"
                  onClick={handleLoadOlderClick}
                  disabled={isLoadingOlder}
                  className="inline-flex items-center gap-1.5 rounded-full border border-odw-border bg-white px-3.5 py-1.5 text-[11px] font-medium text-slate-700 shadow-2xs hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isLoadingOlder ? (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin text-odw-primary" />
                      <span>Loading older messages...</span>
                    </>
                  ) : (
                    <>
                      <ChevronUp className="h-3.5 w-3.5 text-slate-500" />
                      <span>Load Older Messages</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Chronological Messages with Date Separators */}
            {messages.map((msg, index) => {
              const dateKey = getISTDateKey(msg.messageTimestamp)
              const prevDateKey =
                index > 0
                  ? getISTDateKey(messages[index - 1].messageTimestamp)
                  : null
              const showDateSeparator = dateKey !== prevDateKey

              const { isRightAligned, label, Icon, bubbleClass, metaClass } =
                getMessageAppearance(msg)
              const timeLabel = formatISTTimeOnly(msg.messageTimestamp)
              const hasText =
                typeof msg.messageText === 'string' && msg.messageText.trim().length > 0
              const nonTextType =
                msg.messageType && msg.messageType !== 'text'
                  ? msg.messageType.toUpperCase()
                  : null

              return (
                <div key={msg.id} className="space-y-2">
                  {showDateSeparator && (
                    <div className="flex items-center justify-center py-1.5">
                      <span className="rounded-full bg-slate-200/70 px-3 py-0.5 text-[10px] font-semibold text-slate-600">
                        {formatISTDateSeparator(msg.messageTimestamp)}
                      </span>
                    </div>
                  )}

                  <div
                    className={`flex ${isRightAligned ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-3.5 py-2.5 text-xs ${bubbleClass}`}
                    >
                      <div className="flex items-center justify-between gap-3 mb-1">
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-semibold ${
                            msg.senderType === 'human'
                              ? 'text-orange-300'
                              : msg.senderType === 'ai'
                              ? 'text-odw-primary'
                              : metaClass
                          }`}
                        >
                          <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>{label}</span>
                        </span>
                        {timeLabel && (
                          <span className={`text-[10px] whitespace-nowrap ${metaClass}`}>
                            {timeLabel}
                          </span>
                        )}
                      </div>

                      {nonTextType && (
                        <span
                          className={`inline-block mb-1 rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide ${
                            msg.senderType === 'human'
                              ? 'bg-slate-700 text-slate-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200/70'
                          }`}
                        >
                          {nonTextType}
                        </span>
                      )}

                      {hasText ? (
                        <p className="whitespace-pre-wrap break-words leading-relaxed">
                          {msg.messageText}
                        </p>
                      ) : (
                        <p
                          className={`italic text-[11px] ${
                            msg.senderType === 'human' ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          [{msg.messageType || 'message'} attachment]
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </>
        )}
      </div>

      {/* 3. Read-Only Footer Notice */}
      <div className="border-t border-odw-border bg-white px-4 py-2.5 flex items-center gap-2 text-[11px] text-odw-text-muted shrink-0">
        <Lock className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
        <span>
          {conversation.humanTakeover
            ? 'Human Takeover is active — Manual WhatsApp messaging from the CRM is not yet enabled.'
            : 'AI Mode is active — Manual WhatsApp messaging from the CRM is not yet enabled.'}
        </span>
      </div>

      {/* 4. Confirmation Dialog for Take Human Control / Resume AI */}
      {activeConfirmation && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="takeover-confirm-title"
          aria-describedby="takeover-confirm-description"
        >
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity cursor-pointer"
            onClick={() => {
              if (!isUpdatingTakeover) setPendingConfirmation(null)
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
                disabled={isUpdatingTakeover}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/70 text-slate-400 hover:text-odw-text hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
                aria-label="Close dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3.5">
              <h2
                id="takeover-confirm-title"
                className="text-base font-bold text-odw-text"
              >
                {activeConfirmation.targetHumanTakeover
                  ? 'Take Human Control'
                  : 'Resume AI'}
              </h2>
              <p
                id="takeover-confirm-description"
                className="mt-1.5 text-xs text-slate-600 leading-relaxed"
              >
                {activeConfirmation.targetHumanTakeover
                  ? 'AI automatic replies will be paused for this conversation. Do you want to continue?'
                  : 'AI automatic replies will resume for future incoming messages. Do you want to continue?'}
              </p>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPendingConfirmation(null)}
                disabled={isUpdatingTakeover}
                className="rounded-lg border border-odw-border bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmTakeover}
                disabled={isUpdatingTakeover}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white shadow-2xs transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                  activeConfirmation.targetHumanTakeover
                    ? 'bg-odw-primary hover:bg-odw-primary-hover'
                    : 'bg-odw-charcoal hover:bg-odw-charcoal-light'
                }`}
              >
                {isUpdatingTakeover ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Updating...</span>
                  </>
                ) : (
                  <span>Confirm</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default MessageThreadPanel

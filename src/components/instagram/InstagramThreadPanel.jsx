import { useLayoutEffect, useRef } from 'react'
import {
  ArrowLeft,
  RefreshCw,
  AlertCircle,
  MessageSquare,
  Lock,
  ChevronUp,
  Loader2,
  Bot,
  UserCheck,
  User,
  Ban,
  Camera,
} from 'lucide-react'
import {
  formatISTTimeOnly,
  formatISTDateSeparator,
  getISTDateKey,
  getInstagramConversationStatusMeta,
  getDeliveryStatusMeta,
} from '../../utils/instagramUtils'

/**
 * Resolves bubble alignment, sender badge, and theme classes using verified
 * direction ('incoming' | 'outgoing') and sender_type when known.
 */
function getMessageAppearance(msg) {
  const direction = (msg.direction || '').toLowerCase()
  const sender = (msg.senderType || '').toLowerCase()

  const isOutgoing =
    direction === 'outgoing' ||
    (direction !== 'incoming' && (sender === 'ai' || sender === 'human'))

  if (!isOutgoing) {
    return {
      isRightAligned: false,
      label: sender === 'customer' || !sender ? 'Customer' : sender.replace(/_/g, ' '),
      Icon: User,
      isDarkBubble: false,
      bubbleClass:
        'bg-white text-odw-text border border-odw-border shadow-2xs rounded-tl-xs',
      metaClass: 'text-odw-text-muted',
    }
  }

  if (sender === 'human') {
    return {
      isRightAligned: true,
      label: 'Team Member',
      Icon: UserCheck,
      isDarkBubble: true,
      bubbleClass:
        'bg-odw-charcoal text-white border border-odw-charcoal shadow-2xs rounded-tr-xs',
      metaClass: 'text-slate-300',
    }
  }

  if (sender === 'ai') {
    return {
      isRightAligned: true,
      label: 'AI Assistant',
      Icon: Bot,
      isDarkBubble: false,
      bubbleClass:
        'bg-odw-primary-soft text-odw-text border border-orange-200/80 shadow-2xs rounded-tr-xs',
      metaClass: 'text-odw-text-muted',
    }
  }

  return {
    isRightAligned: true,
    label: sender
      ? sender.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
      : 'Outgoing',
    Icon: UserCheck,
    isDarkBubble: true,
    bubbleClass:
      'bg-slate-800 text-white border border-slate-700 shadow-2xs rounded-tr-xs',
    metaClass: 'text-slate-300',
  }
}

function InstagramThreadPanel({
  conversation = null,
  controls = null,
  controlsLoadFailed = false,
  messages = [],
  hasMoreMessages = false,
  isLoadingMessages = false,
  isLoadingOlder = false,
  isRefreshing = false,
  messagesError = null,
  onBackToList = () => {},
  onRefresh = () => {},
  onLoadOlderMessages = () => {},
}) {
  const scrollContainerRef = useRef(null)
  const pendingScrollRef = useRef({ type: 'bottom', conversationId: null })
  const lastConversationIdRef = useRef(null)
  const wasNearBottomRef = useRef(true)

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
          <Camera className="h-6 w-6" />
        </div>
        <h3 className="text-sm font-bold text-odw-text">
          Select an Instagram Conversation
        </h3>
        <p className="mt-1 max-w-xs text-xs text-odw-text-muted leading-relaxed">
          Choose a conversation from the list to inspect message history, customer controls, AI analysis, and saved requests.
        </p>
      </div>
    )
  }

  const activeControls = controlsLoadFailed ? null : controls ?? conversation.controls
  const humanTakeover = controlsLoadFailed
    ? false
    : Boolean(
        activeControls ? activeControls.humanTakeover : conversation.humanTakeover
      )
  const doNotContact = controlsLoadFailed
    ? false
    : Boolean(
        activeControls ? activeControls.doNotContact : conversation.doNotContact
      )
  const statusMeta = getInstagramConversationStatusMeta(conversation.status)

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
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-odw-text-muted">
              {conversation.usernameFormatted && (
                <span className="font-medium text-slate-700 truncate">
                  {conversation.usernameFormatted}
                </span>
              )}
              {conversation.senderId && (
                <span className="font-mono truncate">
                  ID: {conversation.senderId}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {controlsLoadFailed ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border bg-amber-50 text-amber-800 border-amber-200/80 whitespace-nowrap">
              <span>Controls Unavailable</span>
            </span>
          ) : humanTakeover ? (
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

          {!controlsLoadFailed && doNotContact && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border bg-rose-50 text-rose-700 border-rose-200/80 whitespace-nowrap">
              <Ban className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Opted Out</span>
            </span>
          )}

          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoadingMessages || isRefreshing}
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

      {/* 1b. Human Takeover Status Banner */}
      {!controlsLoadFailed && humanTakeover && (
        <div
          role="status"
          className="border-b border-orange-200/80 bg-odw-primary-soft px-4 py-2 flex items-center gap-2 text-xs text-odw-text shrink-0"
        >
          <UserCheck className="h-4 w-4 text-odw-primary shrink-0" aria-hidden="true" />
          <span className="font-medium">
            Human Takeover is active for this customer. AI automatic replies are paused.
          </span>
        </div>
      )}

      {/* 1c. Opted Out / Do-Not-Contact Warning */}
      {!controlsLoadFailed && doNotContact && (
        <div
          role="alert"
          className="border-b border-rose-200 bg-rose-50/90 px-4 py-2 flex items-center gap-2 text-xs text-rose-900 shrink-0"
        >
          <Ban className="h-4 w-4 text-rose-600 shrink-0" aria-hidden="true" />
          <span className="font-medium">
            Opted Out (Do Not Contact) is active for this customer. AI automation cannot be resumed.
          </span>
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
              Messages exchanged on this Instagram thread will appear here.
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

              const {
                isRightAligned,
                label,
                Icon,
                isDarkBubble,
                bubbleClass,
                metaClass,
              } = getMessageAppearance(msg)

              const timeLabel = formatISTTimeOnly(msg.messageTimestamp)
              const deliveryMeta = getDeliveryStatusMeta(
                msg.deliveryStatus,
                isDarkBubble
              )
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
                            msg.senderType === 'human' && isDarkBubble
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
                            isDarkBubble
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
                            isDarkBubble ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          [{msg.messageType || 'message'} attachment]
                        </p>
                      )}

                      {(deliveryMeta || msg.replyToMessageId) && (
                        <div
                          className={`mt-1.5 pt-1 border-t flex items-center justify-between gap-2 text-[10px] ${
                            isDarkBubble
                              ? 'border-slate-700/80 text-slate-300'
                              : 'border-slate-200/60 text-odw-text-muted'
                          }`}
                        >
                          {msg.replyToMessageId ? (
                            <span className="truncate opacity-80">
                              Reply ref: {String(msg.replyToMessageId).slice(0, 12)}
                            </span>
                          ) : (
                            <span />
                          )}
                          {deliveryMeta && (
                            <span className={deliveryMeta.className}>
                              {deliveryMeta.label}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </>
        )}
      </div>

      {/* 3. Read-Only Messaging Footer Notice */}
      <div className="border-t border-odw-border bg-white px-4 py-2.5 flex items-center gap-2 text-[11px] text-odw-text-muted shrink-0">
        <Lock className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
        <span>
          To reply manually, use the official Instagram app. Authorized team members can manage AI automation from the Customer Details panel.
        </span>
      </div>
    </div>
  )
}

export default InstagramThreadPanel

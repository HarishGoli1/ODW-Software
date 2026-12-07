import { useState, useEffect, useCallback, useRef } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { hasWhatsAppAccess } from '../utils/whatsappPermissions'
import ConversationList from '../components/whatsapp/ConversationList'
import MessageThreadPanel from '../components/whatsapp/MessageThreadPanel'
import LinkedLeadsPanel from '../components/whatsapp/LinkedLeadsPanel'
import LeadDetailsDrawer from '../components/leads/LeadDetailsDrawer'
import {
  getConversationsPage,
  getConversationById,
  getConversationMessages,
  getLinkedLeadsForConversation,
  setWhatsAppHumanTakeover,
} from '../services/whatsappInboxService'

const CONVERSATIONS_PAGE_SIZE = 20
const MESSAGES_PAGE_SIZE = 50
const POLL_INTERVAL_MS = 30000

/**
 * Deduplicates messages by id and sorts chronologically by (messageTimestamp, id).
 */
function mergeMessagesChronologically(existing = [], incoming = []) {
  const byId = new Map()
  existing.forEach((msg) => {
    if (msg?.id != null) byId.set(msg.id, msg)
  })
  incoming.forEach((msg) => {
    if (msg?.id != null) byId.set(msg.id, msg)
  })

  return Array.from(byId.values()).sort((a, b) => {
    const timeA = a.messageTimestamp ? new Date(a.messageTimestamp).getTime() : 0
    const timeB = b.messageTimestamp ? new Date(b.messageTimestamp).getTime() : 0
    if (timeA !== timeB) return timeA - timeB
    return String(a.id).localeCompare(String(b.id))
  })
}

function WhatsAppInbox() {
  const { employee } = useAuth()
  const isAuthorized = hasWhatsAppAccess(employee)

  // Conversation list state
  const [conversations, setConversations] = useState([])
  const [totalCount, setTotalCount] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [modeFilter, setModeFilter] = useState('ALL')
  const [isLoadingList, setIsLoadingList] = useState(true)
  const [isRefreshingList, setIsRefreshingList] = useState(false)
  const [listError, setListError] = useState(null)
  const [previewWarning, setPreviewWarning] = useState(false)

  // Selected conversation & mobile view state
  const [selectedConversation, setSelectedConversation] = useState(null)
  const [mobileShowDetail, setMobileShowDetail] = useState(false)

  // Messages state
  const [messages, setMessages] = useState([])
  const [hasMoreMessages, setHasMoreMessages] = useState(false)
  const [oldestCursor, setOldestCursor] = useState(null)
  const [isLoadingMessages, setIsLoadingMessages] = useState(false)
  const [isLoadingOlder, setIsLoadingOlder] = useState(false)
  const [isRefreshingThread, setIsRefreshingThread] = useState(false)
  const [messagesError, setMessagesError] = useState(null)

  // Linked leads state
  const [linkedLeads, setLinkedLeads] = useState([])
  const [isLoadingLinkedLeads, setIsLoadingLinkedLeads] = useState(false)
  const [linkedLeadsError, setLinkedLeadsError] = useState(null)

  // Reusable read-only LeadDetailsDrawer state
  const [viewingLead, setViewingLead] = useState(null)

  // Human Takeover / Resume AI state
  const [isUpdatingTakeover, setIsUpdatingTakeover] = useState(false)
  const [takeoverFeedback, setTakeoverFeedback] = useState(null)

  // Request sequencing & overlap protection refs
  const listRequestIdRef = useRef(0)
  const threadRequestIdRef = useRef(0)
  const olderRequestIdRef = useRef(0)
  const selectedConversationIdRef = useRef(null)
  const selectedConversationRef = useRef(null)
  const pollInFlightRef = useRef(false)
  const isLoadingOlderRef = useRef(false)
  const isUpdatingTakeoverRef = useRef(false)
  const mutationVersionRef = useRef(0)

  useEffect(() => {
    selectedConversationIdRef.current = selectedConversation?.id ?? null
    selectedConversationRef.current = selectedConversation ?? null
  }, [selectedConversation])

  useEffect(() => {
    isLoadingOlderRef.current = isLoadingOlder
  }, [isLoadingOlder])

  useEffect(() => {
    isUpdatingTakeoverRef.current = isUpdatingTakeover
  }, [isUpdatingTakeover])

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput)
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  // Fetch paginated conversation list
  const loadConversations = useCallback(
    async ({ silent = false } = {}) => {
      if (!isAuthorized) return

      const requestId = ++listRequestIdRef.current
      const startMutationVersion = mutationVersionRef.current

      if (silent) {
        setIsRefreshingList(true)
      } else {
        setIsLoadingList(true)
      }
      setListError(null)

      try {
        const result = await getConversationsPage({
          page,
          pageSize: CONVERSATIONS_PAGE_SIZE,
          search: debouncedSearch,
          modeFilter,
        })

        if (requestId !== listRequestIdRef.current) return
        // Discard stale background poll results if a mode mutation happened while in flight
        if (silent && startMutationVersion !== mutationVersionRef.current) return

        setConversations(result.conversations)
        setTotalCount(result.totalCount)
        setTotalPages(result.totalPages)
        setPreviewWarning(result.previewWarning)

        // Keep selectedConversation metadata synced if visible on current page
        if (startMutationVersion === mutationVersionRef.current) {
          setSelectedConversation((prev) => {
            if (!prev) return prev
            const updated = result.conversations.find((c) => c.id === prev.id)
            return updated ? { ...prev, ...updated } : prev
          })
        }
      } catch (err) {
        if (requestId !== listRequestIdRef.current) return
        setListError(err?.message || 'Failed to load conversations.')
      } finally {
        if (requestId === listRequestIdRef.current) {
          setIsLoadingList(false)
          setIsRefreshingList(false)
        }
      }
    },
    [isAuthorized, page, debouncedSearch, modeFilter]
  )

  useEffect(() => {
    loadConversations({ silent: false })
  }, [loadConversations])

  // Fetch initial messages + linked leads for a conversation
  const loadConversationDetail = useCallback(
    async (conversation, { refreshOnly = false } = {}) => {
      if (!isAuthorized || !conversation?.id) return

      const targetId = conversation.id
      const requestId = ++threadRequestIdRef.current

      if (refreshOnly) {
        setIsRefreshingThread(true)
      } else {
        setIsLoadingMessages(true)
        setIsLoadingLinkedLeads(true)
        setMessages([])
        setHasMoreMessages(false)
        setOldestCursor(null)
        setLinkedLeads([])
      }
      setMessagesError(null)
      setLinkedLeadsError(null)

      const [messagesOutcome, leadsOutcome] = await Promise.allSettled([
        getConversationMessages({
          conversationId: targetId,
          limit: MESSAGES_PAGE_SIZE,
        }),
        getLinkedLeadsForConversation({
          conversationId: targetId,
          fallbackLeadId: conversation.leadId,
        }),
      ])

      if (
        requestId !== threadRequestIdRef.current ||
        selectedConversationIdRef.current !== targetId
      ) {
        return
      }

      if (messagesOutcome.status === 'fulfilled') {
        const msgResult = messagesOutcome.value
        if (refreshOnly) {
          setMessages((prev) =>
            mergeMessagesChronologically(prev, msgResult.messages)
          )
          // Preserve older-loaded cursor if we already had older messages loaded
          setOldestCursor((prev) => prev || msgResult.oldestCursor)
          setHasMoreMessages((prev) => prev || msgResult.hasMore)
        } else {
          setMessages(msgResult.messages)
          setHasMoreMessages(msgResult.hasMore)
          setOldestCursor(msgResult.oldestCursor)
        }
      } else {
        setMessagesError(
          messagesOutcome.reason?.message || 'Failed to load conversation messages.'
        )
      }

      if (leadsOutcome.status === 'fulfilled') {
        setLinkedLeads(leadsOutcome.value)
      } else {
        setLinkedLeadsError(
          leadsOutcome.reason?.message || 'Failed to load linked leads.'
        )
      }

      setIsLoadingMessages(false)
      setIsLoadingLinkedLeads(false)
      setIsRefreshingThread(false)
    },
    [isAuthorized]
  )

  // Load older message page for selected conversation
  const handleLoadOlderMessages = useCallback(async () => {
    const activeConvId = selectedConversationIdRef.current
    if (
      !isAuthorized ||
      !activeConvId ||
      !hasMoreMessages ||
      !oldestCursor ||
      isLoadingOlderRef.current
    ) {
      return
    }

    const requestId = ++olderRequestIdRef.current
    setIsLoadingOlder(true)

    try {
      const result = await getConversationMessages({
        conversationId: activeConvId,
        limit: MESSAGES_PAGE_SIZE,
        beforeCursor: oldestCursor,
      })

      if (
        requestId !== olderRequestIdRef.current ||
        selectedConversationIdRef.current !== activeConvId
      ) {
        return
      }

      setMessages((prev) => mergeMessagesChronologically(result.messages, prev))
      setHasMoreMessages(result.hasMore)
      if (result.oldestCursor) {
        setOldestCursor(result.oldestCursor)
      }
    } catch (err) {
      if (
        requestId === olderRequestIdRef.current &&
        selectedConversationIdRef.current === activeConvId
      ) {
        setMessagesError(
          err?.message || 'Failed to load older messages. Please retry.'
        )
      }
    } finally {
      if (requestId === olderRequestIdRef.current) {
        setIsLoadingOlder(false)
      }
    }
  }, [isAuthorized, hasMoreMessages, oldestCursor])

  // Controlled visibility-aware polling (no overlapping requests)
  useEffect(() => {
    if (!isAuthorized) return undefined

    const runPoll = async () => {
      if (
        document.visibilityState !== 'visible' ||
        pollInFlightRef.current ||
        isLoadingOlderRef.current ||
        isUpdatingTakeoverRef.current
      ) {
        return
      }

      pollInFlightRef.current = true
      try {
        await loadConversations({ silent: true })
        const activeConv = selectedConversationRef.current
        if (
          activeConv &&
          !isLoadingOlderRef.current &&
          !isUpdatingTakeoverRef.current
        ) {
          await loadConversationDetail(activeConv, { refreshOnly: true })
        }
      } finally {
        pollInFlightRef.current = false
      }
    }

    const intervalId = setInterval(runPoll, POLL_INTERVAL_MS)

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        runPoll()
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      clearInterval(intervalId)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [isAuthorized, loadConversations, loadConversationDetail])

  const handleToggleHumanTakeover = useCallback(
    async (targetConversation, targetHumanTakeover) => {
      if (
        !isAuthorized ||
        !targetConversation?.id ||
        isUpdatingTakeoverRef.current
      ) {
        return
      }

      const normalizedStatus = (targetConversation.status || '')
        .trim()
        .toLowerCase()
      if (normalizedStatus !== 'open' && normalizedStatus !== 'active') {
        setTakeoverFeedback({
          conversationId: targetConversation.id,
          type: 'error',
          text: 'Only active conversations can switch modes.',
        })
        return
      }

      const targetId = targetConversation.id
      isUpdatingTakeoverRef.current = true
      setIsUpdatingTakeover(true)
      setTakeoverFeedback(null)
      mutationVersionRef.current += 1

      try {
        const rpcResult = await setWhatsAppHumanTakeover(
          targetId,
          targetHumanTakeover
        )

        mutationVersionRef.current += 1

        // Refresh the affected conversation from Supabase after the RPC response
        let refreshedConv = null
        try {
          refreshedConv = await getConversationById(targetId)
        } catch (refreshErr) {
          console.warn(
            'Failed to refresh conversation after takeover update:',
            refreshErr
          )
        }

        if (refreshedConv) {
          setConversations((prev) =>
            prev.map((c) => (c.id === targetId ? { ...c, ...refreshedConv } : c))
          )
          setSelectedConversation((prev) =>
            prev?.id === targetId ? { ...prev, ...refreshedConv } : prev
          )
        }

        if (selectedConversationIdRef.current !== targetId) {
          return
        }

        if (rpcResult.status === 'reply_in_progress') {
          setTakeoverFeedback({
            conversationId: targetId,
            type: 'warning',
            text: 'An AI reply is currently being processed. Please try again later.',
          })
          return
        }

        if (rpcResult.status === 'already_updated') {
          setTakeoverFeedback({
            conversationId: targetId,
            type: 'info',
            text: 'Conversation mode was already updated. Showing the latest status.',
          })
          return
        }

        setTakeoverFeedback({
          conversationId: targetId,
          type: 'success',
          text: targetHumanTakeover
            ? 'Human Takeover is active. AI automatic replies are paused.'
            : 'AI Mode resumed for future incoming messages.',
        })
      } catch (err) {
        if (selectedConversationIdRef.current === targetId) {
          setTakeoverFeedback({
            conversationId: targetId,
            type: 'error',
            text: err?.message || 'Failed to update conversation mode.',
          })
        }
      } finally {
        isUpdatingTakeoverRef.current = false
        setIsUpdatingTakeover(false)
      }
    },
    [isAuthorized]
  )

  const handleSelectConversation = (conv) => {
    if (!conv) return
    setSelectedConversation(conv)
    setMobileShowDetail(true)
    if (conv.id !== selectedConversationIdRef.current) {
      selectedConversationIdRef.current = conv.id
      setTakeoverFeedback(null)
      loadConversationDetail(conv, { refreshOnly: false })
    }
  }

  const handleModeFilterChange = (nextMode) => {
    setModeFilter(nextMode)
    setPage(1)
  }

  const handlePageChange = (nextPage) => {
    if (nextPage >= 1 && nextPage <= totalPages) {
      setPage(nextPage)
    }
  }

  // Defensive authorization redirect (kept after all hooks)
  if (!isAuthorized) {
    return <Navigate to="/dashboard" replace />
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 1. Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-xs text-odw-text-muted"
          >
            <Link
              to="/dashboard"
              className="hover:text-odw-primary transition-colors font-medium"
            >
              Dashboard
            </Link>
            <span className="text-slate-300">/</span>
            <span className="text-odw-text font-semibold">WhatsApp Inbox</span>
          </nav>
          <h1 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight text-odw-text">
            WhatsApp Inbox
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-odw-text-muted">
            Monitor customer WhatsApp conversations, manage AI/human mode, and inspect linked CRM opportunities.
          </p>
        </div>
      </div>

      {/* 2. Responsive Split Workspace */}
      <div className="rounded-xl border border-odw-border bg-white shadow-2xs overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[310px_minmax(0,1fr)_320px] lg:h-[calc(100vh-12rem)] lg:min-h-[540px]">
          {/* Left Pane: Conversation List */}
          <div
            className={`${
              mobileShowDetail ? 'hidden lg:block' : 'block'
            } border-b lg:border-b-0 lg:border-r border-odw-border min-h-[520px] lg:min-h-0 lg:h-full overflow-hidden`}
          >
            <ConversationList
              conversations={conversations}
              totalCount={totalCount}
              page={page}
              totalPages={totalPages}
              searchQuery={searchInput}
              modeFilter={modeFilter}
              selectedConversationId={selectedConversation?.id ?? null}
              isLoading={isLoadingList}
              isRefreshing={isRefreshingList}
              error={listError}
              previewWarning={previewWarning}
              onSearchChange={setSearchInput}
              onModeFilterChange={handleModeFilterChange}
              onPageChange={handlePageChange}
              onSelectConversation={handleSelectConversation}
              onRefresh={() => loadConversations({ silent: Boolean(conversations.length) })}
            />
          </div>

          {/* Center Pane: Selected Conversation Message History */}
          <div
            className={`${
              mobileShowDetail ? 'block' : 'hidden lg:block'
            } h-[520px] lg:h-full min-w-0 overflow-hidden border-b xl:border-b-0 xl:border-r border-odw-border`}
          >
            <MessageThreadPanel
              conversation={selectedConversation}
              messages={messages}
              hasMoreMessages={hasMoreMessages}
              isLoadingMessages={isLoadingMessages}
              isLoadingOlder={isLoadingOlder}
              isRefreshing={isRefreshingThread}
              messagesError={messagesError}
              canManageTakeover={isAuthorized}
              isUpdatingTakeover={isUpdatingTakeover}
              takeoverFeedback={takeoverFeedback}
              onBackToList={() => setMobileShowDetail(false)}
              onRefresh={() =>
                selectedConversation &&
                loadConversationDetail(selectedConversation, {
                  refreshOnly: messages.length > 0,
                })
              }
              onLoadOlderMessages={handleLoadOlderMessages}
              onRequestTakeoverChange={handleToggleHumanTakeover}
              onDismissTakeoverFeedback={() => setTakeoverFeedback(null)}
            />
          </div>

          {/* Right Pane (xl) / Stacked Below Thread (lg & mobile detail): Linked Leads */}
          <div
            className={`${
              mobileShowDetail ? 'block' : 'hidden lg:block'
            } lg:col-span-2 xl:col-span-1 border-t xl:border-t-0 border-odw-border max-h-[420px] lg:max-h-[260px] xl:max-h-none xl:h-full overflow-hidden`}
          >
            <LinkedLeadsPanel
              conversation={selectedConversation}
              linkedLeads={linkedLeads}
              isLoading={isLoadingLinkedLeads}
              error={linkedLeadsError}
              onRetry={() =>
                selectedConversation &&
                loadConversationDetail(selectedConversation, { refreshOnly: false })
              }
              onViewLeadDetails={(lead) => setViewingLead(lead)}
            />
          </div>
        </div>
      </div>

      {/* 3. Reusable Read-Only Lead Details Drawer */}
      <LeadDetailsDrawer
        lead={viewingLead}
        isOpen={Boolean(viewingLead)}
        onClose={() => setViewingLead(null)}
        canEdit={false}
        canViewWhatsAppIntelligence={isAuthorized}
        canManageCallbacks={false}
      />
    </div>
  )
}

export default WhatsAppInbox

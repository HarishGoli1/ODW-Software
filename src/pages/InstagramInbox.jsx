import { useState, useEffect, useCallback, useRef } from 'react'
import { Link, Navigate, useParams, useSearchParams, useNavigate } from 'react-router-dom'
import { AlertCircle } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { hasInstagramAccess } from '../utils/instagramPermissions'
import InstagramConversationList from '../components/instagram/InstagramConversationList'
import InstagramThreadPanel from '../components/instagram/InstagramThreadPanel'
import InstagramCustomerPanel from '../components/instagram/InstagramCustomerPanel'
import LeadDetailsDrawer from '../components/leads/LeadDetailsDrawer'
import {
  getInstagramConversationsPage,
  getInstagramConversationById,
  getInstagramMessages,
  getInstagramCustomerControls,
  getLatestCompletedLeadAnalysis,
  getInstagramCustomerRequests,
  getLinkedInstagramLead,
  setInstagramAiMode,
} from '../services/instagramInboxService'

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

function InstagramInbox() {
  const { conversationId: routeParamConversationId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const targetRouteConversationId =
    routeParamConversationId || searchParams.get('conversationId') || null

  const { employee } = useAuth()
  const isAuthorized = hasInstagramAccess(employee)
  const [routeError, setRouteError] = useState(null)

  // Conversation list state
  const [conversations, setConversations] = useState([])
  const [totalCount, setTotalCount] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [modeFilter, setModeFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [optOutOnly, setOptOutOnly] = useState(false)
  const [isLoadingList, setIsLoadingList] = useState(true)
  const [isRefreshingList, setIsRefreshingList] = useState(false)
  const [listError, setListError] = useState(null)
  const [previewWarning, setPreviewWarning] = useState(false)

  // Selected conversation & mobile navigation state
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

  // Right-panel customer context & controls state
  const [customerControls, setCustomerControls] = useState(null)
  const [controlsLoadFailed, setControlsLoadFailed] = useState(false)
  const [controlsError, setControlsError] = useState(null)
  const [leadAnalysis, setLeadAnalysis] = useState(null)
  const [customerRequests, setCustomerRequests] = useState([])
  const [linkedLead, setLinkedLead] = useState(null)
  const [isLoadingCustomerPanel, setIsLoadingCustomerPanel] = useState(false)
  const [customerPanelError, setCustomerPanelError] = useState(null)

  // AI Mode / Human Takeover state
  const [isUpdatingMode, setIsUpdatingMode] = useState(false)
  const [modeFeedback, setModeFeedback] = useState(null)

  // Read-only LeadDetailsDrawer state
  const [viewingLead, setViewingLead] = useState(null)

  // Race-safe sequencing & overlap protection refs
  const isMountedRef = useRef(true)
  const listRequestIdRef = useRef(0)
  const detailRequestIdRef = useRef(0)
  const olderRequestIdRef = useRef(0)
  const routeRequestIdRef = useRef(0)
  const selectedConversationIdRef = useRef(null)
  const selectedConversationRef = useRef(null)
  const customerControlsRef = useRef(null)
  const pollInFlightRef = useRef(false)
  const isLoadingOlderRef = useRef(false)
  const isUpdatingModeRef = useRef(false)
  const mutationVersionRef = useRef(0)
  const hasCustomerPanelDataRef = useRef(false)

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  useEffect(() => {
    selectedConversationIdRef.current = selectedConversation?.id ?? null
    selectedConversationRef.current = selectedConversation ?? null
  }, [selectedConversation])

  useEffect(() => {
    customerControlsRef.current = customerControls
  }, [customerControls])

  useEffect(() => {
    isLoadingOlderRef.current = isLoadingOlder
  }, [isLoadingOlder])

  useEffect(() => {
    isUpdatingModeRef.current = isUpdatingMode
  }, [isUpdatingMode])

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput)
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  // Fetch paginated Instagram conversation list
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
        const result = await getInstagramConversationsPage({
          page,
          pageSize: CONVERSATIONS_PAGE_SIZE,
          search: debouncedSearch,
          statusFilter,
          modeFilter,
          optOutOnly,
        })

        if (!isMountedRef.current || requestId !== listRequestIdRef.current) return
        // Discard stale background poll results if an AI mode mutation happened in flight
        if (silent && startMutationVersion !== mutationVersionRef.current) return

        setConversations(result.conversations)
        setTotalCount(result.totalCount)
        setTotalPages(result.totalPages)
        setPreviewWarning(result.previewWarning)

        if (startMutationVersion === mutationVersionRef.current) {
          setSelectedConversation((prev) => {
            if (!prev) return prev
            const updated = result.conversations.find((c) => c.id === prev.id)
            return updated ? { ...prev, ...updated } : prev
          })
        }
      } catch (err) {
        if (!isMountedRef.current || requestId !== listRequestIdRef.current) return
        setListError(err?.message || 'Failed to load Instagram conversations.')
      } finally {
        if (isMountedRef.current && requestId === listRequestIdRef.current) {
          setIsLoadingList(false)
          setIsRefreshingList(false)
        }
      }
    },
    [isAuthorized, page, debouncedSearch, statusFilter, modeFilter, optOutOnly]
  )

  useEffect(() => {
    if (!isAuthorized) return undefined
    const timer = setTimeout(() => {
      loadConversations({ silent: false })
    }, 0)
    return () => clearTimeout(timer)
  }, [isAuthorized, loadConversations])

  // Fetch messages, customer controls, latest completed analysis, requests & linked lead
  const loadConversationDetail = useCallback(
    async (conversation, { refreshOnly = false } = {}) => {
      if (!isAuthorized || !conversation?.id) return

      const targetId = conversation.id
      const requestId = ++detailRequestIdRef.current
      const startMutationVersion = mutationVersionRef.current

      if (refreshOnly) {
        setIsRefreshingThread(true)
      } else {
        setIsLoadingMessages(true)
        setIsLoadingCustomerPanel(true)
        setMessages([])
        setHasMoreMessages(false)
        setOldestCursor(null)
        setCustomerControls(conversation.controls ?? null)
        setControlsLoadFailed(false)
        setControlsError(null)
        setLeadAnalysis(null)
        setCustomerRequests([])
        setLinkedLead(null)
        hasCustomerPanelDataRef.current = false
      }
      setMessagesError(null)
      setCustomerPanelError(null)

      const [
        conversationOutcome,
        messagesOutcome,
        controlsOutcome,
        analysisOutcome,
        requestsOutcome,
      ] = await Promise.allSettled([
        refreshOnly
          ? getInstagramConversationById(targetId)
          : Promise.resolve(conversation),
        getInstagramMessages({
          conversationId: targetId,
          limit: MESSAGES_PAGE_SIZE,
        }),
        getInstagramCustomerControls({
          instagramAccountId: conversation.instagramAccountId,
          senderId: conversation.senderId,
        }),
        getLatestCompletedLeadAnalysis(targetId),
        getInstagramCustomerRequests(targetId),
      ])

      if (
        !isMountedRef.current ||
        requestId !== detailRequestIdRef.current ||
        selectedConversationIdRef.current !== targetId
      ) {
        return
      }

      const freshConversation =
        conversationOutcome.status === 'fulfilled' && conversationOutcome.value
          ? conversationOutcome.value
          : conversation

      if (refreshOnly && conversationOutcome.status === 'fulfilled' && conversationOutcome.value) {
        setSelectedConversation((prev) =>
          prev?.id === targetId ? { ...prev, ...conversationOutcome.value } : prev
        )
      }

      if (messagesOutcome.status === 'fulfilled') {
        const msgResult = messagesOutcome.value
        if (refreshOnly) {
          setMessages((prev) =>
            mergeMessagesChronologically(prev, msgResult.messages)
          )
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

      if (controlsOutcome.status === 'fulfilled') {
        setControlsLoadFailed(false)
        setControlsError(null)
        if (startMutationVersion === mutationVersionRef.current) {
          const freshControls = controlsOutcome.value
          setCustomerControls(freshControls)
          customerControlsRef.current = freshControls
          setSelectedConversation((prev) =>
            prev?.id === targetId
              ? {
                  ...prev,
                  controls: freshControls,
                  hasControlRecord: Boolean(freshControls),
                  humanTakeover: Boolean(freshControls?.humanTakeover),
                  doNotContact: Boolean(freshControls?.doNotContact),
                }
              : prev
          )
          if (freshControls) hasCustomerPanelDataRef.current = true
        }
      } else {
        setControlsLoadFailed(true)
        setControlsError(
          controlsOutcome.reason?.message ||
            'Automation controls failed to load. Mode changes are disabled until settings reload.'
        )
        if (!refreshOnly) {
          setCustomerControls(null)
          customerControlsRef.current = null
        }
      }

      const resolvedAnalysis =
        analysisOutcome.status === 'fulfilled' ? analysisOutcome.value : null
      if (analysisOutcome.status === 'fulfilled') {
        setLeadAnalysis(resolvedAnalysis)
        if (resolvedAnalysis) hasCustomerPanelDataRef.current = true
      }

      const resolvedRequests =
        requestsOutcome.status === 'fulfilled' ? requestsOutcome.value : []
      if (requestsOutcome.status === 'fulfilled') {
        setCustomerRequests(resolvedRequests)
        if (resolvedRequests.length > 0) hasCustomerPanelDataRef.current = true
      }

      const panelErrors = []
      if (analysisOutcome.status === 'rejected') {
        panelErrors.push(analysisOutcome.reason?.message || 'Failed to load AI analysis.')
      }
      if (requestsOutcome.status === 'rejected') {
        panelErrors.push(requestsOutcome.reason?.message || 'Failed to load customer requests.')
      }

      // Resolve linked CRM lead ID from conversation, analysis, or requests
      const candidateLeadId =
        freshConversation?.leadId ||
        resolvedAnalysis?.leadId ||
        resolvedRequests.find((r) => r.leadId)?.leadId ||
        null

      if (candidateLeadId) {
        try {
          const leadRecord = await getLinkedInstagramLead(candidateLeadId)
          if (
            !isMountedRef.current ||
            requestId !== detailRequestIdRef.current ||
            selectedConversationIdRef.current !== targetId
          ) {
            return
          }
          setLinkedLead(leadRecord)
        } catch (leadErr) {
          if (
            !isMountedRef.current ||
            requestId !== detailRequestIdRef.current ||
            selectedConversationIdRef.current !== targetId
          ) {
            return
          }
          panelErrors.push(leadErr?.message || 'Failed to load linked CRM lead.')
        }
      } else {
        setLinkedLead(null)
      }

      if (panelErrors.length > 0 && (!refreshOnly || !hasCustomerPanelDataRef.current)) {
        setCustomerPanelError(panelErrors[0])
      }

      setIsLoadingMessages(false)
      setIsLoadingCustomerPanel(false)
      setIsRefreshingThread(false)
    },
    [isAuthorized]
  )

  // Load older messages with keyset pagination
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
      const result = await getInstagramMessages({
        conversationId: activeConvId,
        limit: MESSAGES_PAGE_SIZE,
        beforeCursor: oldestCursor,
      })

      if (
        !isMountedRef.current ||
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
        isMountedRef.current &&
        requestId === olderRequestIdRef.current &&
        selectedConversationIdRef.current === activeConvId
      ) {
        setMessagesError(
          err?.message || 'Failed to load older messages. Please retry.'
        )
      }
    } finally {
      if (isMountedRef.current && requestId === olderRequestIdRef.current) {
        setIsLoadingOlder(false)
      }
    }
  }, [isAuthorized, hasMoreMessages, oldestCursor])

  // Visibility-aware 30-second background polling without overlapping requests
  useEffect(() => {
    if (!isAuthorized) return undefined

    const runPoll = async () => {
      if (
        document.visibilityState !== 'visible' ||
        pollInFlightRef.current ||
        isLoadingOlderRef.current ||
        isUpdatingModeRef.current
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
          !isUpdatingModeRef.current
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

  const handleRequestAiModeChange = useCallback(
    async (targetConversation, targetHumanTakeover) => {
      if (
        !isAuthorized ||
        !targetConversation?.id ||
        isUpdatingModeRef.current
      ) {
        return
      }

      if (controlsLoadFailed && selectedConversationIdRef.current === targetConversation.id) {
        setModeFeedback({
          conversationId: targetConversation.id,
          type: 'error',
          text: 'Automation controls failed to load. Please retry before changing mode.',
        })
        return
      }

      const activeControlsForTarget =
        selectedConversationIdRef.current === targetConversation.id
          ? customerControlsRef.current ?? targetConversation.controls
          : targetConversation.controls

      const targetDoNotContact = Boolean(
        activeControlsForTarget
          ? activeControlsForTarget.doNotContact
          : targetConversation.doNotContact
      )
      const normalizedStatus = (targetConversation.status || '').trim().toLowerCase()

      if (!targetHumanTakeover && targetDoNotContact) {
        setModeFeedback({
          conversationId: targetConversation.id,
          type: 'error',
          text: 'This customer has opted out. AI automation cannot be resumed.',
        })
        return
      }

      if (!targetHumanTakeover && normalizedStatus === 'closed') {
        setModeFeedback({
          conversationId: targetConversation.id,
          type: 'error',
          text: 'AI automation cannot be resumed for a closed conversation.',
        })
        return
      }

      const targetId = targetConversation.id
      const targetAccountId = targetConversation.instagramAccountId
      const targetSenderId = targetConversation.senderId
      const expectedModeVersion = activeControlsForTarget?.modeVersion ?? 0

      isUpdatingModeRef.current = true
      setIsUpdatingMode(true)
      setModeFeedback(null)
      mutationVersionRef.current += 1

      const applyRefreshedControlsToState = (refreshedControls, fallbackRpcResult = null) => {
        const nextHumanTakeover = refreshedControls
          ? refreshedControls.humanTakeover
          : Boolean(fallbackRpcResult?.humanTakeover)
        const nextDoNotContact = refreshedControls
          ? refreshedControls.doNotContact
          : Boolean(fallbackRpcResult?.doNotContact)

        setConversations((prev) =>
          prev.map((c) => {
            const matchesSameCustomer =
              c.id === targetId ||
              (targetAccountId &&
                targetSenderId &&
                c.instagramAccountId === targetAccountId &&
                c.senderId === targetSenderId)
            if (!matchesSameCustomer) return c
            return {
              ...c,
              controls: refreshedControls ?? c.controls,
              hasControlRecord: Boolean(refreshedControls ?? c.controls),
              humanTakeover: nextHumanTakeover,
              doNotContact: nextDoNotContact,
            }
          })
        )

        if (selectedConversationIdRef.current === targetId) {
          setControlsLoadFailed(false)
          setControlsError(null)
          setCustomerControls(refreshedControls)
          customerControlsRef.current = refreshedControls
          setSelectedConversation((prev) =>
            prev?.id === targetId
              ? {
                  ...prev,
                  controls: refreshedControls ?? prev.controls,
                  hasControlRecord: Boolean(refreshedControls ?? prev.controls),
                  humanTakeover: nextHumanTakeover,
                  doNotContact: nextDoNotContact,
                }
              : prev
          )
        }
      }

      try {
        const rpcResult = await setInstagramAiMode({
          conversationId: targetId,
          humanTakeover: targetHumanTakeover,
          expectedModeVersion,
        })

        mutationVersionRef.current += 1
        if (!isMountedRef.current) return

        let refreshedControls = null
        try {
          refreshedControls = await getInstagramCustomerControls({
            instagramAccountId: targetAccountId,
            senderId: targetSenderId,
          })
        } catch (refreshErr) {
          console.warn(
            'Failed to refresh Instagram customer controls after mode change:',
            refreshErr
          )
          refreshedControls = {
            instagramAccountId: targetAccountId ?? null,
            senderId: targetSenderId ?? null,
            doNotContact: rpcResult.doNotContact,
            humanTakeover: rpcResult.humanTakeover,
            updatedAt: rpcResult.manualModeChangedAt ?? new Date().toISOString(),
            modeVersion: rpcResult.modeVersion,
            manualModeChangedAt: rpcResult.manualModeChangedAt,
          }
        }

        if (!isMountedRef.current) return

        applyRefreshedControlsToState(refreshedControls, rpcResult)
        loadConversations({ silent: true })

        if (selectedConversationIdRef.current !== targetId) {
          return
        }

        if (!rpcResult.changed) {
          setModeFeedback({
            conversationId: targetId,
            type: 'info',
            text: 'Automation mode was already up to date. Showing the latest settings.',
          })
          return
        }

        setModeFeedback({
          conversationId: targetId,
          type: 'success',
          text: rpcResult.humanTakeover
            ? 'Human Takeover is active. Automatic AI replies are paused.'
            : 'AI Assistant resumed for new eligible customer messages.',
        })
      } catch (err) {
        if (!isMountedRef.current) return

        if (err?.reason === 'mode_version_conflict' && targetAccountId && targetSenderId) {
          try {
            const latestControls = await getInstagramCustomerControls({
              instagramAccountId: targetAccountId,
              senderId: targetSenderId,
            })
            if (isMountedRef.current && latestControls) {
              applyRefreshedControlsToState(latestControls)
            }
          } catch (refreshErr) {
            console.warn(
              'Failed to refresh controls after mode_version_conflict:',
              refreshErr
            )
          }
        }

        if (selectedConversationIdRef.current === targetId) {
          setModeFeedback({
            conversationId: targetId,
            type: 'error',
            text:
              err?.message ||
              'Failed to update Instagram automation settings. Please try again.',
          })
        }
      } finally {
        isUpdatingModeRef.current = false
        if (isMountedRef.current) {
          setIsUpdatingMode(false)
        }
      }
    },
    [isAuthorized, controlsLoadFailed, loadConversations]
  )

  const handleSelectConversation = (conv) => {
    if (!conv) return
    setRouteError(null)
    setModeFeedback(null)
    setSelectedConversation(conv)
    setMobileShowDetail(true)
    if (conv.id !== selectedConversationIdRef.current) {
      selectedConversationIdRef.current = conv.id
      setViewingLead(null)
      loadConversationDetail(conv, { refreshOnly: false })
    }
    if (targetRouteConversationId && targetRouteConversationId !== conv.id) {
      navigate('/instagram-inbox', { replace: true })
    }
  }

  const handleModeFilterChange = (nextMode) => {
    setModeFilter(nextMode)
    setPage(1)
  }

  const handleStatusFilterChange = (nextStatus) => {
    setStatusFilter(nextStatus)
    setPage(1)
  }

  const handleOptOutOnlyChange = (nextVal) => {
    setOptOutOnly(Boolean(nextVal))
    setPage(1)
  }

  const handlePageChange = (nextPage) => {
    if (nextPage >= 1 && nextPage <= totalPages) {
      setPage(nextPage)
    }
  }

  // Deep-link selection when navigated with a verified conversation ID
  useEffect(() => {
    if (!isAuthorized || !targetRouteConversationId) return undefined

    if (selectedConversationIdRef.current === targetRouteConversationId) {
      return undefined
    }

    const requestId = ++routeRequestIdRef.current
    const timer = setTimeout(async () => {
      setRouteError(null)
      try {
        const conv = await getInstagramConversationById(targetRouteConversationId)
        if (!isMountedRef.current || requestId !== routeRequestIdRef.current) return

        if (!conv) {
          setRouteError('The linked Instagram conversation could not be found.')
          return
        }

        selectedConversationIdRef.current = conv.id
        setSelectedConversation(conv)
        setMobileShowDetail(true)
        setViewingLead(null)
        loadConversationDetail(conv, { refreshOnly: false })
      } catch (err) {
        if (!isMountedRef.current || requestId !== routeRequestIdRef.current) return
        setRouteError(
          err?.message || 'Unable to open the linked Instagram conversation.'
        )
      }
    }, 0)

    return () => clearTimeout(timer)
  }, [isAuthorized, targetRouteConversationId, loadConversationDetail])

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
            <span className="text-odw-text font-semibold">Instagram Inbox</span>
          </nav>
          <h1 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight text-odw-text">
            Instagram Inbox
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-odw-text-muted">
            Monitor customer Instagram conversations, AI analysis, customer requests, and linked CRM leads.
          </p>
        </div>
      </div>

      {/* 1b. Deep-link Notice if Target Conversation Unavailable */}
      {routeError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50/80 px-4 py-2.5 text-xs text-rose-800"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
            <span>{routeError}</span>
          </div>
          <button
            type="button"
            onClick={() => setRouteError(null)}
            className="text-[11px] font-semibold text-rose-700 hover:underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 2. Responsive Three-Panel Split Workspace */}
      <div className="rounded-xl border border-odw-border bg-white shadow-2xs overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[310px_minmax(0,1fr)_340px] lg:h-[calc(100vh-12rem)] lg:min-h-[540px]">
          {/* Left Pane: Conversation List */}
          <div
            className={`${
              mobileShowDetail ? 'hidden lg:block' : 'block'
            } border-b lg:border-b-0 lg:border-r border-odw-border min-h-[520px] lg:min-h-0 lg:h-full overflow-hidden`}
          >
            <InstagramConversationList
              conversations={conversations}
              totalCount={totalCount}
              page={page}
              totalPages={totalPages}
              searchQuery={searchInput}
              modeFilter={modeFilter}
              statusFilter={statusFilter}
              optOutOnly={optOutOnly}
              selectedConversationId={selectedConversation?.id ?? null}
              isLoading={isLoadingList}
              isRefreshing={isRefreshingList}
              error={listError}
              previewWarning={previewWarning}
              onSearchChange={setSearchInput}
              onModeFilterChange={handleModeFilterChange}
              onStatusFilterChange={handleStatusFilterChange}
              onOptOutOnlyChange={handleOptOutOnlyChange}
              onPageChange={handlePageChange}
              onSelectConversation={handleSelectConversation}
              onRefresh={() => loadConversations({ silent: Boolean(conversations.length) })}
            />
          </div>

          {/* Center Pane: Message History */}
          <div
            className={`${
              mobileShowDetail ? 'block' : 'hidden lg:block'
            } h-[520px] lg:h-full min-w-0 overflow-hidden border-b xl:border-b-0 xl:border-r border-odw-border`}
          >
            <InstagramThreadPanel
              conversation={selectedConversation}
              controls={customerControls}
              controlsLoadFailed={controlsLoadFailed}
              messages={messages}
              hasMoreMessages={hasMoreMessages}
              isLoadingMessages={isLoadingMessages}
              isLoadingOlder={isLoadingOlder}
              isRefreshing={isRefreshingThread}
              messagesError={messagesError}
              onBackToList={() => setMobileShowDetail(false)}
              onRefresh={() =>
                selectedConversation &&
                loadConversationDetail(selectedConversation, {
                  refreshOnly: messages.length > 0,
                })
              }
              onLoadOlderMessages={handleLoadOlderMessages}
            />
          </div>

          {/* Right Pane: Customer Details, AI Analysis & Requests */}
          <div
            className={`${
              mobileShowDetail ? 'block' : 'hidden lg:block'
            } lg:col-span-2 xl:col-span-1 border-t xl:border-t-0 border-odw-border max-h-[460px] lg:max-h-[280px] xl:max-h-none xl:h-full overflow-hidden`}
          >
            <InstagramCustomerPanel
              conversation={selectedConversation}
              controls={customerControls}
              controlsLoadFailed={controlsLoadFailed}
              controlsError={controlsError}
              leadAnalysis={leadAnalysis}
              customerRequests={customerRequests}
              linkedLead={linkedLead}
              isLoading={isLoadingCustomerPanel}
              error={customerPanelError}
              canManageAiMode={isAuthorized}
              isUpdatingMode={isUpdatingMode}
              modeFeedback={modeFeedback}
              onRetry={() =>
                selectedConversation &&
                loadConversationDetail(selectedConversation, { refreshOnly: false })
              }
              onViewLeadDetails={(lead) => setViewingLead(lead)}
              onRequestAiModeChange={handleRequestAiModeChange}
              onDismissModeFeedback={() => setModeFeedback(null)}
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
        canViewWhatsAppIntelligence={false}
        canManageCallbacks={false}
      />
    </div>
  )
}

export default InstagramInbox

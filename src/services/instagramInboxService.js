import { supabase } from '../lib/supabase'
import { mapLeadFromDB } from './leadsService'
import {
  deriveInstagramInitials,
  formatInstagramHandle,
} from '../utils/instagramUtils'

const INSTAGRAM_CONVERSATIONS_COLUMNS = [
  'id',
  'instagram_account_id',
  'sender_id',
  'customer_name',
  'username',
  'status',
  'lead_id',
  'last_message_at',
  'last_incoming_message_at',
  'created_at',
  'updated_at',
].join(', ')

const INSTAGRAM_CONVERSATION_HEADER_COLUMNS = [
  'id',
  'instagram_account_id',
  'sender_id',
  'last_message_at',
].join(', ')

const INSTAGRAM_MESSAGE_PREVIEW_COLUMNS = [
  'id',
  'conversation_id',
  'direction',
  'sender_type',
  'message_type',
  'message_text',
  'delivery_status',
  'message_timestamp',
  'created_at',
  'sent_at',
].join(', ')

const INSTAGRAM_CONVERSATIONS_WITH_PREVIEW_SELECT = [
  INSTAGRAM_CONVERSATIONS_COLUMNS,
  `instagram_messages(${INSTAGRAM_MESSAGE_PREVIEW_COLUMNS})`,
].join(', ')

const INSTAGRAM_MESSAGES_COLUMNS = [
  'id',
  'conversation_id',
  'reply_to_message_id',
  'direction',
  'sender_type',
  'message_type',
  'message_text',
  'delivery_status',
  'message_timestamp',
  'created_at',
  'sent_at',
].join(', ')

const INSTAGRAM_CUSTOMER_CONTROLS_COLUMNS = [
  'instagram_account_id',
  'sender_id',
  'do_not_contact',
  'human_takeover',
  'updated_at',
  'mode_version',
  'manual_mode_changed_at',
].join(', ')

const INSTAGRAM_LEAD_ANALYSIS_COLUMNS = [
  'id',
  'conversation_id',
  'message_id',
  'lead_id',
  'intent',
  'is_lead',
  'confidence',
  'extracted_data',
  'needs_human_review',
  'review_reason',
  'processing_status',
  'crm_processing_status',
  'created_at',
  'updated_at',
  'processed_at',
].join(', ')

const INSTAGRAM_CUSTOMER_REQUESTS_COLUMNS = [
  'id',
  'conversation_id',
  'analysis_id',
  'lead_id',
  'request_type',
  'status',
  'customer_name',
  'customer_phone',
  'customer_email',
  'company',
  'business_type',
  'service',
  'requirements',
  'budget',
  'timeline',
  'preferred_time',
  'preferred_local_date',
  'preferred_local_time',
  'preferred_timezone',
  'preferred_at',
  'time_resolution_status',
  'request_version',
  'notified_version',
  'notification_enabled',
  'notification_status',
  'notification_attempts',
  'notification_sent_at',
  'created_at',
  'updated_at',
  'confirmed_at',
  'completed_at',
].join(', ')

const LEADS_INBOX_COLUMNS = [
  'id',
  'name',
  'company',
  'email',
  'phone',
  'service',
  'source',
  'status',
  'client_id',
  'created_at',
  'message',
  'budget',
  'timeline',
  'notes',
].join(', ')

/**
 * Composite key joining instagram_conversations and instagram_customer_controls
 * strictly on BOTH instagram_account_id and sender_id.
 */
function buildCustomerControlKey(instagramAccountId, senderId) {
  if (!instagramAccountId || !senderId) return null
  return `${String(instagramAccountId)}::${String(senderId)}`
}

/**
 * Classifies Supabase errors so permission failures are distinguished from missing data.
 */
function buildInstagramServiceError(error, fallbackMessage) {
  const msg = error?.message || fallbackMessage || 'Unexpected Instagram Inbox error.'
  const lower = msg.toLowerCase()
  const isPermissionError =
    error?.code === '42501' ||
    error?.status === 401 ||
    error?.status === 403 ||
    lower.includes('permission') ||
    lower.includes('unauthorized') ||
    lower.includes('not authorized') ||
    lower.includes('forbidden') ||
    lower.includes('row-level security') ||
    lower.includes('can_access_instagram_inbox')

  const wrapped = new Error(
    isPermissionError
      ? 'You do not have permission to view Instagram Inbox records.'
      : msg
  )
  wrapped.code = isPermissionError ? 'PERMISSION_DENIED' : error?.code || 'QUERY_ERROR'
  wrapped.isPermissionDenied = isPermissionError
  return wrapped
}

function isMissingRelationshipError(error) {
  const code = String(error?.code || '').toUpperCase()
  const msg = String(error?.message || '').toLowerCase()
  return (
    code === 'PGRST200' ||
    msg.includes('could not find a relationship') ||
    msg.includes('schema cache')
  )
}

/**
 * Sanitizes search input for PostgREST `.or()` filter syntax.
 */
function sanitizeSearchTerm(search) {
  if (!search || typeof search !== 'string') return ''
  return search.trim().replace(/[,()%*\\]/g, ' ').replace(/\s+/g, ' ').trim()
}

export function mapInstagramControlsFromDB(row) {
  if (!row) return null
  const parsedModeVersion =
    row.mode_version !== null && row.mode_version !== undefined && row.mode_version !== ''
      ? Number(row.mode_version)
      : null

  return {
    instagramAccountId: row.instagram_account_id ?? null,
    senderId: row.sender_id ?? null,
    doNotContact: Boolean(row.do_not_contact),
    humanTakeover: Boolean(row.human_takeover),
    updatedAt: row.updated_at ?? null,
    modeVersion: Number.isFinite(parsedModeVersion) ? parsedModeVersion : null,
    manualModeChangedAt: row.manual_mode_changed_at ?? null,
  }
}

export function mapInstagramMessageFromDB(row) {
  if (!row) return null
  return {
    id: row.id,
    conversationId: row.conversation_id,
    replyToMessageId: row.reply_to_message_id ?? null,
    direction: row.direction ? String(row.direction).toLowerCase() : null,
    senderType: row.sender_type ? String(row.sender_type).toLowerCase() : null,
    messageType: row.message_type ? String(row.message_type).toLowerCase() : 'text',
    messageText: row.message_text ?? '',
    deliveryStatus: row.delivery_status
      ? String(row.delivery_status).toLowerCase()
      : null,
    messageTimestamp: row.message_timestamp ?? row.created_at ?? null,
    createdAt: row.created_at ?? null,
    sentAt: row.sent_at ?? null,
  }
}

export function mapInstagramConversationFromDB(
  row,
  latestMessage = null,
  controls = null
) {
  if (!row) return null
  const usernameFormatted = formatInstagramHandle(row.username)
  const displayName =
    row.customer_name?.trim() ||
    usernameFormatted ||
    row.sender_id ||
    'Unknown Contact'

  return {
    id: row.id,
    instagramAccountId: row.instagram_account_id ?? null,
    senderId: row.sender_id ?? '',
    customerName: row.customer_name || '',
    username: row.username || '',
    usernameFormatted,
    displayName,
    initials: deriveInstagramInitials(row.customer_name, row.username, row.sender_id),
    status: row.status ? String(row.status).toLowerCase() : 'open',
    leadId: row.lead_id ?? null,
    lastMessageAt: row.last_message_at ?? null,
    lastIncomingMessageAt: row.last_incoming_message_at ?? null,
    createdAt: row.created_at ?? null,
    updatedAt: row.updated_at ?? null,
    latestMessage,
    controls,
    hasControlRecord: Boolean(controls),
    humanTakeover: Boolean(controls?.humanTakeover),
    doNotContact: Boolean(controls?.doNotContact),
  }
}

function mapExtractedData(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  return {
    customerName: raw.customer_name ?? null,
    company: raw.company ?? null,
    businessType: raw.business_type ?? null,
    phone: raw.phone ?? null,
    email: raw.email ?? null,
    service: raw.service ?? null,
    requirements: raw.requirements ?? null,
    budget: raw.budget ?? null,
    timeline: raw.timeline ?? null,
    callbackRequested:
      typeof raw.callback_requested === 'boolean' ? raw.callback_requested : null,
    consultationRequested:
      typeof raw.consultation_requested === 'boolean'
        ? raw.consultation_requested
        : null,
    preferredCallbackTime: raw.preferred_callback_time ?? null,
    humanTakeoverRequested:
      typeof raw.human_takeover_requested === 'boolean'
        ? raw.human_takeover_requested
        : null,
  }
}

export function mapLeadAnalysisFromDB(row) {
  if (!row) return null
  return {
    id: row.id,
    conversationId: row.conversation_id ?? null,
    messageId: row.message_id ?? null,
    leadId: row.lead_id ?? null,
    intent: row.intent ?? null,
    isLead: typeof row.is_lead === 'boolean' ? row.is_lead : null,
    confidence: row.confidence ?? null,
    extractedData: mapExtractedData(row.extracted_data),
    needsHumanReview: Boolean(row.needs_human_review),
    reviewReason: row.review_reason ?? null,
    processingStatus: row.processing_status ?? null,
    crmProcessingStatus: row.crm_processing_status ?? null,
    createdAt: row.created_at ?? null,
    updatedAt: row.updated_at ?? null,
    processedAt: row.processed_at ?? null,
  }
}

export function mapCustomerRequestFromDB(row) {
  if (!row) return null
  return {
    id: row.id,
    conversationId: row.conversation_id ?? null,
    analysisId: row.analysis_id ?? null,
    leadId: row.lead_id ?? null,
    requestType: row.request_type ? String(row.request_type).toLowerCase() : null,
    status: row.status ? String(row.status).toLowerCase() : null,
    customerName: row.customer_name ?? null,
    customerPhone: row.customer_phone ?? null,
    customerEmail: row.customer_email ?? null,
    company: row.company ?? null,
    businessType: row.business_type ?? null,
    service: row.service ?? null,
    requirements: row.requirements ?? null,
    budget: row.budget ?? null,
    timeline: row.timeline ?? null,
    preferredTime: row.preferred_time ?? null,
    preferredLocalDate: row.preferred_local_date ?? null,
    preferredLocalTime: row.preferred_local_time ?? null,
    preferredTimezone: row.preferred_timezone ?? null,
    preferredAt: row.preferred_at ?? null,
    timeResolutionStatus: row.time_resolution_status
      ? String(row.time_resolution_status).toLowerCase()
      : null,
    requestVersion: row.request_version ?? null,
    notifiedVersion: row.notified_version ?? null,
    notificationEnabled:
      typeof row.notification_enabled === 'boolean'
        ? row.notification_enabled
        : null,
    notificationStatus: row.notification_status
      ? String(row.notification_status).toLowerCase()
      : null,
    notificationAttempts: row.notification_attempts ?? null,
    notificationSentAt: row.notification_sent_at ?? null,
    createdAt: row.created_at ?? null,
    updatedAt: row.updated_at ?? null,
    confirmedAt: row.confirmed_at ?? null,
    completedAt: row.completed_at ?? null,
  }
}

/**
 * Builds a plain-text preview string for a message row.
 */
export function formatInstagramMessagePreview(message) {
  if (!message) return null
  const text = typeof message.messageText === 'string' ? message.messageText.trim() : ''
  if (text) return text
  const type = message.messageType || 'message'
  return `[${type.charAt(0).toUpperCase() + type.slice(1)}]`
}

function chunkArray(items = [], chunkSize = 100) {
  const chunks = []
  for (let i = 0; i < items.length; i += chunkSize) {
    chunks.push(items.slice(i, i + chunkSize))
  }
  return chunks
}

/**
 * Batch-fetches instagram_customer_controls for a set of conversations,
 * indexing strictly on (instagram_account_id, sender_id).
 */
async function fetchControlsMapForConversations(conversationRows = []) {
  const accountIdSet = new Set()
  const senderIdSet = new Set()

  conversationRows.forEach((row) => {
    if (row?.instagram_account_id && row?.sender_id) {
      accountIdSet.add(row.instagram_account_id)
      senderIdSet.add(row.sender_id)
    }
  })

  const accountIds = Array.from(accountIdSet)
  const senderIds = Array.from(senderIdSet)

  if (accountIds.length === 0 || senderIds.length === 0) {
    return new Map()
  }

  const senderChunks = chunkArray(senderIds, 100)
  const chunkResults = await Promise.all(
    senderChunks.map((chunk) =>
      supabase
        .from('instagram_customer_controls')
        .select(INSTAGRAM_CUSTOMER_CONTROLS_COLUMNS)
        .in('instagram_account_id', accountIds)
        .in('sender_id', chunk)
    )
  )

  const controlsMap = new Map()
  for (const { data, error } of chunkResults) {
    if (error) {
      console.error('instagramInboxService.fetchControlsMapForConversations error:', error)
      throw buildInstagramServiceError(
        error,
        'Failed to load Instagram customer control statuses.'
      )
    }
    ;(data || []).forEach((row) => {
      const key = buildCustomerControlKey(row.instagram_account_id, row.sender_id)
      if (key) {
        controlsMap.set(key, mapInstagramControlsFromDB(row))
      }
    })
  }
  return controlsMap
}

/**
 * Batch-fetches latest message preview per conversation ID when PostgREST
 * relational embedding is unavailable.
 */
async function fetchLatestPreviewsFallback(conversationIds = []) {
  if (!conversationIds.length) return { byConvId: new Map(), previewWarning: false }

  const { data, error } = await supabase
    .from('instagram_messages')
    .select(INSTAGRAM_MESSAGE_PREVIEW_COLUMNS)
    .in('conversation_id', conversationIds)
    .order('message_timestamp', { ascending: false, nullsFirst: false })
    .order('id', { ascending: false })
    .limit(Math.max(100, conversationIds.length * 5))

  if (error) {
    const classified = buildInstagramServiceError(
      error,
      'Failed to load Instagram message previews.'
    )
    if (classified.isPermissionDenied) {
      throw classified
    }
    console.warn('instagramInboxService.fetchLatestPreviewsFallback warning:', error)
    return { byConvId: new Map(), previewWarning: true }
  }

  const byConvId = new Map()
  ;(data || []).forEach((row) => {
    if (row?.conversation_id && !byConvId.has(row.conversation_id)) {
      byConvId.set(row.conversation_id, mapInstagramMessageFromDB(row))
    }
  })

  return { byConvId, previewWarning: false }
}

function applyConversationListFilters(query, { search = '', statusFilter = 'ALL' }) {
  let nextQuery = query

  if (statusFilter === 'open' || statusFilter === 'closed') {
    nextQuery = nextQuery.eq('status', statusFilter)
  }

  const sanitizedSearch = sanitizeSearchTerm(search)
  if (sanitizedSearch) {
    nextQuery = nextQuery.or(
      `customer_name.ilike.%${sanitizedSearch}%,username.ilike.%${sanitizedSearch}%,sender_id.ilike.%${sanitizedSearch}%`
    )
  }

  return nextQuery
}

/**
 * Fetches all matching conversation headers in bounded chunks so control-table
 * filters (human_takeover / do_not_contact) evaluate the entire dataset rather
 * than only the currently loaded page.
 */
async function fetchAllMatchingConversationHeaders({ search = '', statusFilter = 'ALL' }) {
  const BATCH_SIZE = 500
  const headers = []
  let from = 0

  while (true) {
    let query = supabase
      .from('instagram_conversations')
      .select(INSTAGRAM_CONVERSATION_HEADER_COLUMNS, { count: 'exact' })

    query = applyConversationListFilters(query, { search, statusFilter })

    const { data, count, error } = await query
      .order('last_message_at', { ascending: false, nullsFirst: false })
      .order('id', { ascending: false })
      .range(from, from + BATCH_SIZE - 1)

    if (error) {
      throw buildInstagramServiceError(
        error,
        'Failed to load Instagram conversations.'
      )
    }

    const rows = data || []
    headers.push(...rows)

    const total = typeof count === 'number' ? count : headers.length
    if (rows.length < BATCH_SIZE || headers.length >= total) {
      break
    }
    from += BATCH_SIZE
  }

  return headers
}

/**
 * Fetches all instagram_customer_controls rows in bounded chunks when a
 * control-based filter is active across the full dataset.
 */
async function fetchAllCustomerControlsMap() {
  const BATCH_SIZE = 1000
  const controlsMap = new Map()
  let from = 0

  while (true) {
    const { data, count, error } = await supabase
      .from('instagram_customer_controls')
      .select(INSTAGRAM_CUSTOMER_CONTROLS_COLUMNS, { count: 'exact' })
      .order('instagram_account_id', { ascending: true })
      .order('sender_id', { ascending: true })
      .range(from, from + BATCH_SIZE - 1)

    if (error) {
      throw buildInstagramServiceError(
        error,
        'Failed to load Instagram customer controls.'
      )
    }

    const rows = data || []
    rows.forEach((row) => {
      const key = buildCustomerControlKey(row.instagram_account_id, row.sender_id)
      if (key) {
        controlsMap.set(key, mapInstagramControlsFromDB(row))
      }
    })

    const total = typeof count === 'number' ? count : from + rows.length
    if (rows.length < BATCH_SIZE || from + rows.length >= total) {
      break
    }
    from += BATCH_SIZE
  }

  return controlsMap
}

async function fetchConversationRowsWithPreviews({
  search = '',
  statusFilter = 'ALL',
  from = 0,
  to = 19,
  conversationIds = null,
}) {
  let embeddedQuery = supabase
    .from('instagram_conversations')
    .select(
      INSTAGRAM_CONVERSATIONS_WITH_PREVIEW_SELECT,
      conversationIds ? undefined : { count: 'exact' }
    )

  if (Array.isArray(conversationIds)) {
    embeddedQuery = embeddedQuery.in('id', conversationIds)
  } else {
    embeddedQuery = applyConversationListFilters(embeddedQuery, {
      search,
      statusFilter,
    })
  }

  embeddedQuery = embeddedQuery
    .order('last_message_at', { ascending: false, nullsFirst: false })
    .order('id', { ascending: false })
    .order('message_timestamp', {
      referencedTable: 'instagram_messages',
      ascending: false,
      nullsFirst: false,
    })
    .order('id', {
      referencedTable: 'instagram_messages',
      ascending: false,
    })
    .limit(1, { referencedTable: 'instagram_messages' })

  if (!Array.isArray(conversationIds)) {
    embeddedQuery = embeddedQuery.range(from, to)
  }

  const { data, count, error } = await embeddedQuery

  if (!error) {
    const rows = data || []
    const latestByConvId = new Map()
    rows.forEach((row) => {
      const embedded = row?.instagram_messages
      const latestRow = Array.isArray(embedded)
        ? embedded[0] ?? null
        : embedded ?? null
      if (row?.id && latestRow) {
        latestByConvId.set(row.id, mapInstagramMessageFromDB(latestRow))
      }
    })
    return {
      rows,
      count,
      latestByConvId,
      previewWarning: false,
    }
  }

  if (!isMissingRelationshipError(error)) {
    throw buildInstagramServiceError(
      error,
      'Failed to load Instagram conversations.'
    )
  }

  // Fallback when PostgREST FK embedding is not exposed
  let plainQuery = supabase
    .from('instagram_conversations')
    .select(
      INSTAGRAM_CONVERSATIONS_COLUMNS,
      conversationIds ? undefined : { count: 'exact' }
    )

  if (Array.isArray(conversationIds)) {
    plainQuery = plainQuery.in('id', conversationIds)
  } else {
    plainQuery = applyConversationListFilters(plainQuery, {
      search,
      statusFilter,
    })
  }

  plainQuery = plainQuery
    .order('last_message_at', { ascending: false, nullsFirst: false })
    .order('id', { ascending: false })

  if (!Array.isArray(conversationIds)) {
    plainQuery = plainQuery.range(from, to)
  }

  const {
    data: plainRows,
    count: plainCount,
    error: plainError,
  } = await plainQuery

  if (plainError) {
    throw buildInstagramServiceError(
      plainError,
      'Failed to load Instagram conversations.'
    )
  }

  const rows = plainRows || []
  const ids = rows.map((r) => r.id).filter(Boolean)
  const { byConvId, previewWarning } = await fetchLatestPreviewsFallback(ids)

  return {
    rows,
    count: plainCount,
    latestByConvId: byConvId,
    previewWarning,
  }
}

/**
 * Fetches paginated Instagram conversations with batched latest message previews
 * and batched customer controls joined on (instagram_account_id, sender_id).
 */
export async function getInstagramConversationsPage({
  page = 1,
  pageSize = 20,
  search = '',
  statusFilter = 'ALL',
  modeFilter = 'ALL',
  optOutOnly = false,
} = {}) {
  const safePage = Math.max(1, Number(page) || 1)
  const safePageSize = Math.min(50, Math.max(1, Number(pageSize) || 20))
  const from = (safePage - 1) * safePageSize
  const to = from + safePageSize - 1

  const hasControlFilter = modeFilter !== 'ALL' || Boolean(optOutOnly)

  if (!hasControlFilter) {
    const { rows, count, latestByConvId, previewWarning } =
      await fetchConversationRowsWithPreviews({
        search,
        statusFilter,
        from,
        to,
      })

    const controlsMap = await fetchControlsMapForConversations(rows)
    const totalCount = typeof count === 'number' ? count : rows.length
    const totalPages = Math.max(1, Math.ceil(totalCount / safePageSize))

    return {
      conversations: rows.map((row) => {
        const key = buildCustomerControlKey(row.instagram_account_id, row.sender_id)
        const controls = key ? controlsMap.get(key) ?? null : null
        return mapInstagramConversationFromDB(
          row,
          latestByConvId.get(row.id) ?? null,
          controls
        )
      }),
      totalCount,
      totalPages,
      page: safePage,
      pageSize: safePageSize,
      previewWarning,
    }
  }

  // Dataset-wide filtering when filtering by instagram_customer_controls fields
  const [headers, controlsMap] = await Promise.all([
    fetchAllMatchingConversationHeaders({ search, statusFilter }),
    fetchAllCustomerControlsMap(),
  ])

  const filteredHeaders = headers.filter((row) => {
    const key = buildCustomerControlKey(row.instagram_account_id, row.sender_id)
    const controls = key ? controlsMap.get(key) ?? null : null

    if (modeFilter === 'HUMAN_TAKEOVER' && !controls?.humanTakeover) {
      return false
    }
    if (modeFilter === 'AI_MODE' && controls?.humanTakeover) {
      return false
    }
    if (optOutOnly && !controls?.doNotContact) {
      return false
    }
    return true
  })

  const totalCount = filteredHeaders.length
  const totalPages = Math.max(1, Math.ceil(totalCount / safePageSize))
  const pageIds = filteredHeaders.slice(from, to + 1).map((h) => h.id)

  if (pageIds.length === 0) {
    return {
      conversations: [],
      totalCount,
      totalPages,
      page: safePage,
      pageSize: safePageSize,
      previewWarning: false,
    }
  }

  const { rows, latestByConvId, previewWarning } =
    await fetchConversationRowsWithPreviews({
      conversationIds: pageIds,
    })

  return {
    conversations: rows.map((row) => {
      const key = buildCustomerControlKey(row.instagram_account_id, row.sender_id)
      const controls = key ? controlsMap.get(key) ?? null : null
      return mapInstagramConversationFromDB(
        row,
        latestByConvId.get(row.id) ?? null,
        controls
      )
    }),
    totalCount,
    totalPages,
    page: safePage,
    pageSize: safePageSize,
    previewWarning,
  }
}

/**
 * Fetches a single Instagram conversation (with latest message preview and controls).
 */
export async function getInstagramConversationById(conversationId) {
  if (!conversationId || typeof conversationId !== 'string' || !conversationId.trim()) {
    throw new Error('Conversation ID is required.')
  }

  const trimmedId = conversationId.trim()
  let row = null
  let latestMessage = null

  const { data, error } = await supabase
    .from('instagram_conversations')
    .select(INSTAGRAM_CONVERSATIONS_WITH_PREVIEW_SELECT)
    .eq('id', trimmedId)
    .order('message_timestamp', {
      referencedTable: 'instagram_messages',
      ascending: false,
      nullsFirst: false,
    })
    .order('id', {
      referencedTable: 'instagram_messages',
      ascending: false,
    })
    .limit(1, { referencedTable: 'instagram_messages' })
    .maybeSingle()

  if (!error) {
    row = data
    const embedded = data?.instagram_messages
    const latestRow = Array.isArray(embedded)
      ? embedded[0] ?? null
      : embedded ?? null
    latestMessage = latestRow ? mapInstagramMessageFromDB(latestRow) : null
  } else if (isMissingRelationshipError(error)) {
    const { data: plainRow, error: plainErr } = await supabase
      .from('instagram_conversations')
      .select(INSTAGRAM_CONVERSATIONS_COLUMNS)
      .eq('id', trimmedId)
      .maybeSingle()

    if (plainErr) {
      throw buildInstagramServiceError(
        plainErr,
        'Failed to load Instagram conversation.'
      )
    }
    row = plainRow
    if (row?.id) {
      const { byConvId } = await fetchLatestPreviewsFallback([row.id])
      latestMessage = byConvId.get(row.id) ?? null
    }
  } else {
    throw buildInstagramServiceError(
      error,
      'Failed to load Instagram conversation.'
    )
  }

  if (!row) return null

  const controls = await getInstagramCustomerControls({
    instagramAccountId: row.instagram_account_id,
    senderId: row.sender_id,
  })

  return mapInstagramConversationFromDB(row, latestMessage, controls)
}

/**
 * Fetches paginated Instagram messages for a conversation using keyset cursor pagination.
 * Returns messages sorted chronologically (oldest -> newest).
 */
export async function getInstagramMessages({
  conversationId,
  limit = 50,
  beforeCursor = null,
} = {}) {
  if (!conversationId) {
    throw new Error('Conversation ID is required to load messages.')
  }

  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 50))

  let query = supabase
    .from('instagram_messages')
    .select(INSTAGRAM_MESSAGES_COLUMNS)
    .eq('conversation_id', conversationId)

  if (beforeCursor?.id) {
    if (beforeCursor.messageTimestamp) {
      const ts = beforeCursor.messageTimestamp
      query = query.or(
        `message_timestamp.lt.${ts},and(message_timestamp.eq.${ts},id.lt.${beforeCursor.id})`
      )
    } else {
      query = query.lt('id', beforeCursor.id)
    }
  }

  const { data, error } = await query
    .order('message_timestamp', { ascending: false, nullsFirst: false })
    .order('id', { ascending: false })
    .limit(safeLimit + 1)

  if (error) {
    console.error(`instagramInboxService.getInstagramMessages(${conversationId}) error:`, error)
    throw buildInstagramServiceError(
      error,
      'Failed to load Instagram messages.'
    )
  }

  const rawRows = data || []
  const hasMore = rawRows.length > safeLimit
  const pageRows = hasMore ? rawRows.slice(0, safeLimit) : rawRows

  const orderedMessages = pageRows.map(mapInstagramMessageFromDB).reverse()
  const oldest = orderedMessages[0] || null

  return {
    messages: orderedMessages,
    hasMore,
    oldestCursor: oldest
      ? {
          messageTimestamp: oldest.messageTimestamp,
          id: oldest.id,
        }
      : null,
  }
}

/**
 * Fetches customer controls joined strictly on BOTH instagram_account_id and sender_id.
 * Returns null if no control record exists yet; throws on database/permission errors.
 */
export async function getInstagramCustomerControls({
  instagramAccountId,
  senderId,
} = {}) {
  if (!instagramAccountId || !senderId) {
    return null
  }

  const { data, error } = await supabase
    .from('instagram_customer_controls')
    .select(INSTAGRAM_CUSTOMER_CONTROLS_COLUMNS)
    .eq('instagram_account_id', instagramAccountId)
    .eq('sender_id', senderId)
    .maybeSingle()

  if (error) {
    console.error('instagramInboxService.getInstagramCustomerControls error:', error)
    throw buildInstagramServiceError(
      error,
      'Failed to load customer control settings.'
    )
  }

  return data ? mapInstagramControlsFromDB(data) : null
}

/**
 * Fetches the latest completed AI lead analysis for a conversation.
 * Returns null when none exists; throws on database/permission errors.
 */
export async function getLatestCompletedLeadAnalysis(conversationId) {
  if (!conversationId) return null

  const { data, error } = await supabase
    .from('instagram_lead_analysis')
    .select(INSTAGRAM_LEAD_ANALYSIS_COLUMNS)
    .eq('conversation_id', conversationId)
    .in('processing_status', ['completed', 'Completed'])
    .order('processed_at', { ascending: false, nullsFirst: false })
    .order('updated_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false, nullsFirst: false })
    .order('id', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) {
    console.error(
      `instagramInboxService.getLatestCompletedLeadAnalysis(${conversationId}) error:`,
      error
    )
    throw buildInstagramServiceError(
      error,
      'Failed to load AI lead analysis.'
    )
  }

  return data ? mapLeadAnalysisFromDB(data) : null
}

/**
 * Fetches saved customer requests (callback, consultation, human_takeover) for a conversation.
 */
export async function getInstagramCustomerRequests(conversationId) {
  if (!conversationId) return []

  const { data, error } = await supabase
    .from('instagram_customer_requests')
    .select(INSTAGRAM_CUSTOMER_REQUESTS_COLUMNS)
    .eq('conversation_id', conversationId)
    .order('updated_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false, nullsFirst: false })
    .order('id', { ascending: false })

  if (error) {
    console.error(
      `instagramInboxService.getInstagramCustomerRequests(${conversationId}) error:`,
      error
    )
    throw buildInstagramServiceError(
      error,
      'Failed to load customer requests.'
    )
  }

  return (data || []).map(mapCustomerRequestFromDB)
}

/**
 * Fetches a linked CRM lead from public.leads using authorized service patterns.
 */
export async function getLinkedInstagramLead(leadId) {
  if (!leadId) return null

  const { data, error } = await supabase
    .from('leads')
    .select(LEADS_INBOX_COLUMNS)
    .eq('id', leadId)
    .maybeSingle()

  if (error) {
    console.error(`instagramInboxService.getLinkedInstagramLead(${leadId}) error:`, error)
    throw buildInstagramServiceError(error, 'Failed to load linked CRM lead.')
  }

  return data ? mapLeadFromDB(data, null) : null
}

/**
 * Batch-fetches read-only Instagram conversation intelligence keyed by lead_id
 * via leads.id === instagram_conversations.lead_id (avoids N+1 queries).
 * Never throws so enrichment/RLS restrictions cannot break the Leads page.
 */
export async function getInstagramLeadIntelligenceMap() {
  try {
    const BATCH_SIZE = 500
    const convRows = []
    let from = 0

    while (true) {
      const { data, count, error } = await supabase
        .from('instagram_conversations')
        .select(INSTAGRAM_CONVERSATIONS_COLUMNS, { count: 'exact' })
        .not('lead_id', 'is', null)
        .order('last_message_at', { ascending: false, nullsFirst: false })
        .order('updated_at', { ascending: false, nullsFirst: false })
        .order('id', { ascending: false })
        .range(from, from + BATCH_SIZE - 1)

      if (error) {
        console.warn('instagramInboxService.getInstagramLeadIntelligenceMap conversations warning:', error.message)
        return { byLeadId: {}, unavailable: true }
      }

      const rows = data || []
      convRows.push(...rows)
      const total = typeof count === 'number' ? count : convRows.length
      if (rows.length < BATCH_SIZE || convRows.length >= total) {
        break
      }
      from += BATCH_SIZE
    }

    if (convRows.length === 0) {
      return { byLeadId: {}, unavailable: false }
    }

    const primaryConvByLeadId = {}
    const convIds = []

    convRows.forEach((row) => {
      if (!row?.id || !row?.lead_id) return
      convIds.push(row.id)
      if (!primaryConvByLeadId[row.lead_id]) {
        primaryConvByLeadId[row.lead_id] = row
      }
    })

    if (convIds.length === 0) {
      return { byLeadId: {}, unavailable: false }
    }

    const convChunks = chunkArray(convIds, 100)

    const [controlsMap, analysisChunkRes, requestsChunkRes] = await Promise.all([
      fetchControlsMapForConversations(convRows),
      Promise.all(
        convChunks.map((chunk) =>
          supabase
            .from('instagram_lead_analysis')
            .select(INSTAGRAM_LEAD_ANALYSIS_COLUMNS)
            .in('conversation_id', chunk)
            .in('processing_status', ['completed', 'Completed'])
            .order('processed_at', { ascending: false, nullsFirst: false })
            .order('updated_at', { ascending: false, nullsFirst: false })
            .order('created_at', { ascending: false, nullsFirst: false })
            .order('id', { ascending: false })
        )
      ),
      Promise.all(
        convChunks.map((chunk) =>
          supabase
            .from('instagram_customer_requests')
            .select(INSTAGRAM_CUSTOMER_REQUESTS_COLUMNS)
            .in('conversation_id', chunk)
            .order('updated_at', { ascending: false, nullsFirst: false })
            .order('created_at', { ascending: false, nullsFirst: false })
            .order('id', { ascending: false })
        )
      ),
    ])

    const analysisByConvId = new Map()
    for (const { data, error } of analysisChunkRes) {
      if (error) {
        console.warn('instagramInboxService.getInstagramLeadIntelligenceMap analysis warning:', error.message)
        return { byLeadId: {}, unavailable: true }
      }
      ;(data || []).forEach((row) => {
        if (row?.conversation_id && !analysisByConvId.has(row.conversation_id)) {
          analysisByConvId.set(row.conversation_id, mapLeadAnalysisFromDB(row))
        }
      })
    }

    const requestsByConvId = new Map()
    for (const { data, error } of requestsChunkRes) {
      if (error) {
        console.warn('instagramInboxService.getInstagramLeadIntelligenceMap requests warning:', error.message)
        return { byLeadId: {}, unavailable: true }
      }
      ;(data || []).forEach((row) => {
        if (!row?.conversation_id) return
        const existing = requestsByConvId.get(row.conversation_id) || []
        existing.push(mapCustomerRequestFromDB(row))
        requestsByConvId.set(row.conversation_id, existing)
      })
    }

    // Attach intelligence strictly for the primary conversation of each lead_id;
    // never combine customer details across different conversations.
    const byLeadId = {}
    Object.entries(primaryConvByLeadId).forEach(([leadId, primaryConv]) => {
      const controlKey = buildCustomerControlKey(
        primaryConv.instagram_account_id,
        primaryConv.sender_id
      )
      const controls = controlKey ? controlsMap.get(controlKey) ?? null : null
      const mappedConversation = mapInstagramConversationFromDB(
        primaryConv,
        null,
        controls
      )

      const leadAnalysis = analysisByConvId.get(primaryConv.id) ?? null
      const customerRequests = [...(requestsByConvId.get(primaryConv.id) || [])]

      byLeadId[leadId] = {
        conversationId: primaryConv.id,
        conversation: mappedConversation,
        controls,
        leadAnalysis,
        customerRequests,
      }
    })

    return { byLeadId, unavailable: false }
  } catch (err) {
    console.warn('instagramInboxService.getInstagramLeadIntelligenceMap unexpected error:', err)
    return { byLeadId: {}, unavailable: true }
  }
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const INSTAGRAM_AI_MODE_REASON_MESSAGES = {
  mode_version_conflict:
    'Conversation settings have changed. Please review the latest settings and try again.',
  outgoing_ai_message_unresolved:
    'An outgoing AI message is still being processed or its delivery is unresolved. Please check its status before trying again.',
  customer_opted_out:
    'This customer has opted out. AI automation cannot be resumed.',
  conversation_closed:
    'AI automation cannot be resumed for a closed conversation.',
  conversation_not_found:
    'This conversation is no longer available.',
  invalid_parameters:
    'Unable to update automation settings. Please refresh and try again.',
}

function createAiModeError(reason, fallbackMessage) {
  const normalizedReason =
    typeof reason === 'string' ? reason.trim().toLowerCase() : null
  const mappedMessage =
    (normalizedReason && INSTAGRAM_AI_MODE_REASON_MESSAGES[normalizedReason]) ||
    fallbackMessage ||
    'Failed to update Instagram automation mode. Please try again.'
  const err = new Error(mappedMessage)
  err.reason = normalizedReason
  if (
    normalizedReason === 'unauthorized' ||
    normalizedReason === 'forbidden' ||
    normalizedReason === 'permission_denied'
  ) {
    err.code = 'PERMISSION_DENIED'
    err.isPermissionDenied = true
  } else {
    err.code = normalizedReason ? normalizedReason.toUpperCase() : 'RPC_ERROR'
  }
  return err
}

function extractKnownReasonFromText(text) {
  if (!text || typeof text !== 'string') return null
  const lower = text.toLowerCase()
  for (const key of Object.keys(INSTAGRAM_AI_MODE_REASON_MESSAGES)) {
    if (lower.includes(key)) {
      return key
    }
  }
  return null
}

/**
 * Updates Instagram AI Mode / Human Takeover via the authoritative Supabase RPC
 * `set_instagram_ai_mode(p_conversation_id, p_human_takeover, p_expected_mode_version)`.
 */
export async function setInstagramAiMode({
  conversationId,
  humanTakeover,
  expectedModeVersion,
} = {}) {
  if (
    !conversationId ||
    typeof conversationId !== 'string' ||
    !UUID_REGEX.test(conversationId.trim())
  ) {
    throw createAiModeError('invalid_parameters')
  }

  if (typeof humanTakeover !== 'boolean') {
    throw createAiModeError('invalid_parameters')
  }

  const parsedVersion =
    expectedModeVersion !== null &&
    expectedModeVersion !== undefined &&
    expectedModeVersion !== ''
      ? Number(expectedModeVersion)
      : NaN

  if (!Number.isInteger(parsedVersion) || parsedVersion < 0) {
    throw createAiModeError('invalid_parameters')
  }

  const { data, error } = await supabase.rpc('set_instagram_ai_mode', {
    p_conversation_id: conversationId.trim(),
    p_human_takeover: humanTakeover,
    p_expected_mode_version: parsedVersion,
  })

  if (error) {
    const msg = error.message || ''
    const lowerMsg = msg.toLowerCase()

    if (
      error.code === '42501' ||
      error.status === 401 ||
      error.status === 403 ||
      lowerMsg.includes('permission') ||
      lowerMsg.includes('unauthorized') ||
      lowerMsg.includes('not authorized') ||
      lowerMsg.includes('forbidden') ||
      lowerMsg.includes('admin or manager') ||
      lowerMsg.includes('can_access_instagram_inbox')
    ) {
      const permErr = new Error(
        'You do not have permission to change Instagram automation settings.'
      )
      permErr.code = 'PERMISSION_DENIED'
      permErr.isPermissionDenied = true
      throw permErr
    }

    const matchedReason = extractKnownReasonFromText(msg)
    if (matchedReason) {
      throw createAiModeError(matchedReason)
    }

    throw createAiModeError(
      null,
      msg || 'Failed to update Instagram automation settings. Please try again.'
    )
  }

  const result = Array.isArray(data) ? data[0] : data

  if (!result || typeof result !== 'object') {
    throw createAiModeError(
      null,
      'Unexpected response when updating Instagram automation settings.'
    )
  }

  if (result.success !== true) {
    const rawReason =
      result.reason ||
      result.error_code ||
      result.code ||
      result.error ||
      result.status ||
      extractKnownReasonFromText(result.message)

    const normalizedReason =
      typeof rawReason === 'string' ? rawReason.trim().toLowerCase() : null

    if (
      normalizedReason === 'unauthorized' ||
      normalizedReason === 'forbidden' ||
      normalizedReason === 'permission_denied'
    ) {
      const permErr = new Error(
        'You do not have permission to change Instagram automation settings.'
      )
      permErr.code = 'PERMISSION_DENIED'
      permErr.isPermissionDenied = true
      throw permErr
    }

    throw createAiModeError(normalizedReason, result.message)
  }

  const returnedVersion =
    result.mode_version !== null &&
    result.mode_version !== undefined &&
    result.mode_version !== ''
      ? Number(result.mode_version)
      : null

  return {
    success: true,
    changed: Boolean(result.changed),
    conversationId: result.conversation_id ?? conversationId.trim(),
    humanTakeover: Boolean(result.human_takeover),
    doNotContact: Boolean(result.do_not_contact),
    modeVersion: Number.isFinite(returnedVersion) ? returnedVersion : null,
    manualModeChangedAt: result.manual_mode_changed_at ?? null,
  }
}

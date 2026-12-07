import { supabase } from '../lib/supabase'
import { mapLeadFromDB, mapWhatsAppLeadDetailsFromDB } from './leadsService'

const WHATSAPP_CONVERSATIONS_COLUMNS = [
  'id',
  'customer_phone',
  'customer_name',
  'phone_number_id',
  'waba_id',
  'lead_id',
  'status',
  'human_takeover',
  'last_message_at',
  'created_at',
  'updated_at',
].join(', ')

const WHATSAPP_MESSAGE_PREVIEW_COLUMNS = [
  'id',
  'conversation_id',
  'direction',
  'sender_type',
  'message_type',
  'message_text',
  'message_timestamp',
  'created_at',
].join(', ')

const WHATSAPP_CONVERSATIONS_WITH_PREVIEW_SELECT = [
  WHATSAPP_CONVERSATIONS_COLUMNS,
  `whatsapp_messages(${WHATSAPP_MESSAGE_PREVIEW_COLUMNS})`,
].join(', ')

const WHATSAPP_MESSAGES_COLUMNS = [
  'id',
  'conversation_id',
  'message_id',
  'direction',
  'sender_type',
  'message_type',
  'message_text',
  'message_timestamp',
  'created_at',
].join(', ')

const WHATSAPP_LEAD_DETAILS_INBOX_COLUMNS = [
  'id',
  'conversation_id',
  'lead_id',
  'business_type',
  'requirements',
  'priority',
  'enquiry_stage',
  'lead_summary',
  'callback_requested',
  'callback_requested_message_id',
  'callback_phone',
  'preferred_callback_time',
  'callback_preferred_at',
  'callback_status',
  'callback_completed_at',
  'callback_cancelled_at',
  'callback_notes',
  'do_not_contact',
  'needs_human_review',
  'review_reason',
  'last_customer_message_at',
  'updated_at',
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
 * Derive 2-letter uppercase initials from customer name or phone fallback.
 */
function deriveCustomerInitials(name, phone) {
  if (name && typeof name === 'string' && name.trim()) {
    const parts = name.trim().split(/\s+/)
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
    }
    return name.trim().slice(0, 2).toUpperCase()
  }
  if (phone && typeof phone === 'string') {
    const digits = phone.replace(/\D/g, '')
    if (digits.length >= 2) {
      return digits.slice(-2)
    }
  }
  return 'WA'
}

/**
 * Maps a public.whatsapp_conversations row into a UI-safe object.
 */
export function mapConversationFromDB(row, latestMessage = null) {
  if (!row) return null
  return {
    id: row.id,
    customerPhone: row.customer_phone || '',
    customerName: row.customer_name || '',
    displayName: row.customer_name?.trim() || row.customer_phone || 'Unknown Contact',
    initials: deriveCustomerInitials(row.customer_name, row.customer_phone),
    phoneNumberId: row.phone_number_id ?? null,
    wabaId: row.waba_id ?? null,
    leadId: row.lead_id ?? null,
    status: row.status || 'open',
    humanTakeover: Boolean(row.human_takeover),
    lastMessageAt: row.last_message_at ?? null,
    createdAt: row.created_at ?? null,
    updatedAt: row.updated_at ?? null,
    latestMessage,
  }
}

/**
 * Maps a public.whatsapp_messages row into a UI-safe object.
 */
export function mapMessageFromDB(row) {
  if (!row) return null
  return {
    id: row.id,
    conversationId: row.conversation_id,
    messageId: row.message_id ?? null,
    direction: row.direction ? String(row.direction).toLowerCase() : null,
    senderType: row.sender_type ? String(row.sender_type).toLowerCase() : null,
    messageType: row.message_type ? String(row.message_type).toLowerCase() : 'text',
    messageText: row.message_text ?? '',
    messageTimestamp: row.message_timestamp ?? row.created_at ?? null,
    createdAt: row.created_at ?? null,
  }
}

/**
 * Build a readable plain-text preview for a message row.
 */
export function formatMessagePreview(message) {
  if (!message) return null
  const text = typeof message.messageText === 'string' ? message.messageText.trim() : ''
  if (text) return text
  const type = message.messageType || 'message'
  return `[${type.charAt(0).toUpperCase() + type.slice(1)}]`
}

/**
 * Sanitizes search input for PostgREST `.or()` filter syntax.
 */
function sanitizeSearchTerm(search) {
  if (!search || typeof search !== 'string') return ''
  return search.trim().replace(/[,()%*\\]/g, ' ').replace(/\s+/g, ' ').trim()
}

/**
 * Fetches paginated WhatsApp conversations with per-conversation latest message preview
 * via a single relational PostgREST query (1 latest message per conversation).
 * Throws on database error so callers never mistake failures for empty data.
 */
export async function getConversationsPage({
  page = 1,
  pageSize = 20,
  search = '',
  modeFilter = 'ALL',
} = {}) {
  const safePage = Math.max(1, Number(page) || 1)
  const safePageSize = Math.min(50, Math.max(1, Number(pageSize) || 20))
  const from = (safePage - 1) * safePageSize
  const to = from + safePageSize - 1

  let query = supabase
    .from('whatsapp_conversations')
    .select(WHATSAPP_CONVERSATIONS_WITH_PREVIEW_SELECT, { count: 'exact' })

  if (modeFilter === 'AI_MODE') {
    query = query.eq('human_takeover', false)
  } else if (modeFilter === 'HUMAN_TAKEOVER') {
    query = query.eq('human_takeover', true)
  }

  const sanitizedSearch = sanitizeSearchTerm(search)
  if (sanitizedSearch) {
    query = query.or(
      `customer_name.ilike.%${sanitizedSearch}%,customer_phone.ilike.%${sanitizedSearch}%`
    )
  }

  const { data: conversationRows, count, error } = await query
    .order('last_message_at', { ascending: false, nullsFirst: false })
    .order('id', { ascending: false })
    .order('message_timestamp', {
      referencedTable: 'whatsapp_messages',
      ascending: false,
      nullsFirst: false,
    })
    .order('id', {
      referencedTable: 'whatsapp_messages',
      ascending: false,
    })
    .limit(1, { referencedTable: 'whatsapp_messages' })
    .range(from, to)

  if (error) {
    console.error('whatsappInboxService.getConversationsPage error:', error)
    throw new Error(error.message || 'Failed to load WhatsApp conversations.')
  }

  const rows = conversationRows || []
  const totalCount = typeof count === 'number' ? count : rows.length
  const totalPages = Math.max(1, Math.ceil(totalCount / safePageSize))

  return {
    conversations: rows.map((row) => {
      const embedded = row?.whatsapp_messages
      const latestRow = Array.isArray(embedded)
        ? embedded[0] ?? null
        : embedded ?? null
      return mapConversationFromDB(
        row,
        latestRow ? mapMessageFromDB(latestRow) : null
      )
    }),
    totalCount,
    totalPages,
    page: safePage,
    pageSize: safePageSize,
    previewWarning: false,
  }
}

/**
 * Fetches paginated messages for a single conversation using keyset cursor pagination.
 * Returns messages sorted chronologically (oldest -> newest) for chat rendering.
 */
export async function getConversationMessages({
  conversationId,
  limit = 50,
  beforeCursor = null,
} = {}) {
  if (!conversationId) {
    throw new Error('Conversation ID is required to load messages.')
  }

  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 50))

  let query = supabase
    .from('whatsapp_messages')
    .select(WHATSAPP_MESSAGES_COLUMNS)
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
    console.error(
      `whatsappInboxService.getConversationMessages(${conversationId}) error:`,
      error
    )
    throw new Error(error.message || 'Failed to load conversation messages.')
  }

  const rawRows = data || []
  const hasMore = rawRows.length > safeLimit
  const pageRows = hasMore ? rawRows.slice(0, safeLimit) : rawRows

  // Reverse descending query slice into chronological ascending order
  const orderedMessages = pageRows.map(mapMessageFromDB).reverse()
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
 * Fetches all linked leads for a conversation using whatsapp_lead_details.conversation_id
 * and batch-fetches matching rows from public.leads by lead_id (avoiding N+1 queries).
 */
export async function getLinkedLeadsForConversation({
  conversationId,
  fallbackLeadId = null,
} = {}) {
  if (!conversationId) {
    return []
  }

  const { data: detailRows, error: detailsError } = await supabase
    .from('whatsapp_lead_details')
    .select(WHATSAPP_LEAD_DETAILS_INBOX_COLUMNS)
    .eq('conversation_id', conversationId)
    .order('updated_at', { ascending: false })

  if (detailsError) {
    console.error(
      `whatsappInboxService.getLinkedLeadsForConversation(${conversationId}) details error:`,
      detailsError
    )
    throw new Error(detailsError.message || 'Failed to load linked lead intelligence.')
  }

  const details = detailRows || []
  const leadIdSet = new Set()
  details.forEach((row) => {
    if (row.lead_id) leadIdSet.add(row.lead_id)
  })
  if (fallbackLeadId) {
    leadIdSet.add(fallbackLeadId)
  }

  const uniqueLeadIds = Array.from(leadIdSet)
  let leadsById = {}

  if (uniqueLeadIds.length > 0) {
    const { data: leadRows, error: leadsError } = await supabase
      .from('leads')
      .select(LEADS_INBOX_COLUMNS)
      .in('id', uniqueLeadIds)

    if (leadsError) {
      console.error(
        `whatsappInboxService.getLinkedLeadsForConversation(${conversationId}) leads error:`,
        leadsError
      )
      throw new Error(leadsError.message || 'Failed to load linked CRM leads.')
    }

    ;(leadRows || []).forEach((row) => {
      if (row.id) {
        leadsById[row.id] = row
      }
    })
  }

  const linkedItems = []
  const representedLeadIds = new Set()

  details.forEach((detailRow) => {
    const mappedIntel = mapWhatsAppLeadDetailsFromDB(detailRow)
    const leadRow = detailRow.lead_id ? leadsById[detailRow.lead_id] ?? null : null
    if (detailRow.lead_id) {
      representedLeadIds.add(detailRow.lead_id)
    }

    const mappedLead = leadRow ? mapLeadFromDB(leadRow, mappedIntel) : null

    linkedItems.push({
      key: detailRow.id || `${conversationId}-${detailRow.lead_id || linkedItems.length}`,
      leadId: detailRow.lead_id ?? null,
      lead: mappedLead,
      intelligence: mappedIntel,
    })
  })

  if (fallbackLeadId && !representedLeadIds.has(fallbackLeadId)) {
    const fallbackRow = leadsById[fallbackLeadId] ?? null
    if (fallbackRow) {
      linkedItems.push({
        key: `fallback-${fallbackLeadId}`,
        leadId: fallbackLeadId,
        lead: mapLeadFromDB(fallbackRow, null),
        intelligence: null,
      })
    }
  }

  return linkedItems
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Fetches a single WhatsApp conversation (with its latest message preview) by ID.
 */
export async function getConversationById(conversationId) {
  if (!conversationId || typeof conversationId !== 'string' || !conversationId.trim()) {
    throw new Error('Conversation ID is required.')
  }

  const { data, error } = await supabase
    .from('whatsapp_conversations')
    .select(WHATSAPP_CONVERSATIONS_WITH_PREVIEW_SELECT)
    .eq('id', conversationId.trim())
    .order('message_timestamp', {
      referencedTable: 'whatsapp_messages',
      ascending: false,
      nullsFirst: false,
    })
    .order('id', {
      referencedTable: 'whatsapp_messages',
      ascending: false,
    })
    .limit(1, { referencedTable: 'whatsapp_messages' })
    .maybeSingle()

  if (error) {
    console.error(
      `whatsappInboxService.getConversationById(${conversationId}) error:`,
      error
    )
    throw new Error(error.message || 'Failed to refresh conversation details.')
  }

  if (!data) return null

  const embedded = data?.whatsapp_messages
  const latestRow = Array.isArray(embedded)
    ? embedded[0] ?? null
    : embedded ?? null

  return mapConversationFromDB(
    data,
    latestRow ? mapMessageFromDB(latestRow) : null
  )
}

/**
 * Switches a WhatsApp conversation between AI Mode (false) and Human Takeover (true)
 * via the authoritative Supabase RPC `set_whatsapp_human_takeover(p_conversation_id, p_human_takeover)`.
 * Handles `updated`, `already_updated`, and `reply_in_progress` responses.
 */
export async function setWhatsAppHumanTakeover(conversationId, humanTakeover) {
  if (
    !conversationId ||
    typeof conversationId !== 'string' ||
    !UUID_REGEX.test(conversationId.trim())
  ) {
    throw new Error('A valid conversation ID is required.')
  }

  if (typeof humanTakeover !== 'boolean') {
    throw new Error('humanTakeover must be a boolean value.')
  }

  const { data, error } = await supabase.rpc('set_whatsapp_human_takeover', {
    p_conversation_id: conversationId.trim(),
    p_human_takeover: humanTakeover,
  })

  if (error) {
    const msg = error.message || 'Failed to update conversation mode.'
    const lowerMsg = msg.toLowerCase()

    if (
      error.code === '42501' ||
      lowerMsg.includes('permission') ||
      lowerMsg.includes('unauthorized') ||
      lowerMsg.includes('not authorized') ||
      lowerMsg.includes('forbidden') ||
      lowerMsg.includes('admin or manager') ||
      lowerMsg.includes('can_access_whatsapp_inbox')
    ) {
      const permErr = new Error(
        'You do not have permission to change WhatsApp conversation mode.'
      )
      permErr.code = 'PERMISSION_DENIED'
      throw permErr
    }

    if (lowerMsg.includes('reply_in_progress') || lowerMsg.includes('reply in progress')) {
      return {
        status: 'reply_in_progress',
        data: null,
      }
    }

    throw new Error(msg)
  }

  const result = Array.isArray(data) ? data[0] : data
  const rawStatus =
    typeof result === 'string'
      ? result
      : result?.status || result?.result || result?.outcome || null
  const normalizedStatus =
    typeof rawStatus === 'string' ? rawStatus.trim().toLowerCase() : null

  if (normalizedStatus === 'reply_in_progress') {
    return {
      status: 'reply_in_progress',
      data: result,
    }
  }

  if (
    normalizedStatus === 'forbidden' ||
    normalizedStatus === 'unauthorized' ||
    normalizedStatus === 'permission_denied'
  ) {
    const permErr = new Error(
      result?.message ||
        'You do not have permission to change WhatsApp conversation mode.'
    )
    permErr.code = 'PERMISSION_DENIED'
    throw permErr
  }

  if (result?.ok === false || result?.success === false) {
    throw new Error(result?.message || 'Failed to update conversation mode.')
  }

  if (normalizedStatus === 'already_updated' || result?.already_updated === true) {
    return {
      status: 'already_updated',
      data: result,
    }
  }

  return {
    status: 'updated',
    data: result,
  }
}

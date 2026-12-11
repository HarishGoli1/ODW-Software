import { supabase } from '../lib/supabase'

/**
 * Format ISO timestamp into UI display string ('Oct 5, 2026')
 */
const formatLeadDate = (isoString) => {
  if (!isoString) return ''
  try {
    const d = new Date(isoString)
    if (isNaN(d.getTime())) return isoString
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  } catch {
    return isoString
  }
}

/**
 * Derive 2-letter uppercase initials from full name
 */
const deriveInitials = (name) => {
  if (!name) return 'LD'
  const parts = name.trim().split(/\s+/)
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
  }
  return name.trim().slice(0, 2).toUpperCase()
}

const WHATSAPP_LEAD_DETAILS_COLUMNS = [
  'id',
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

/**
 * Normalize raw priority strings from whatsapp_lead_details into UI labels
 */
export const normalizeLeadPriority = (priority) => {
  if (!priority || typeof priority !== 'string') return 'Unclassified'
  const normalized = priority.trim().toLowerCase()
  if (normalized === 'hot') return 'Hot'
  if (normalized === 'warm') return 'Warm'
  if (normalized === 'cold') return 'Cold'
  if (normalized === 'unclassified') return 'Unclassified'
  return 'Unclassified'
}

/**
 * Maps a public.whatsapp_lead_details row into a UI-safe intelligence object
 */
export const mapWhatsAppLeadDetailsFromDB = (row) => {
  if (!row) return null
  return {
    id: row.id,
    leadId: row.lead_id,
    businessType: row.business_type ?? null,
    requirements: row.requirements ?? null,
    priority: normalizeLeadPriority(row.priority),
    rawPriority: row.priority ?? null,
    enquiryStage: row.enquiry_stage ?? null,
    leadSummary: row.lead_summary ?? null,
    callbackRequested:
      typeof row.callback_requested === 'boolean' ? row.callback_requested : null,
    callbackRequestedMessageId: row.callback_requested_message_id ?? null,
    callbackPhone: row.callback_phone ?? null,
    preferredCallbackTime: row.preferred_callback_time ?? null,
    callbackPreferredAt: row.callback_preferred_at ?? null,
    callbackStatus: row.callback_status ?? null,
    callbackCompletedAt: row.callback_completed_at ?? null,
    callbackCancelledAt: row.callback_cancelled_at ?? null,
    callbackNotes: row.callback_notes ?? null,
    doNotContact:
      typeof row.do_not_contact === 'boolean' ? row.do_not_contact : null,
    needsHumanReview: Boolean(row.needs_human_review),
    reviewReason: row.review_reason ?? null,
    lastCustomerMessageAt: row.last_customer_message_at ?? null,
    updatedAt: row.updated_at ?? null,
  }
}

/**
 * Maps a public.leads database row to the Phase 1 UI-compatible object
 */
export const mapLeadFromDB = (row, whatsappIntelligence = null) => {
  if (!row) return null
  const source = row.source || 'Website'
  const isInstagramSource =
    typeof source === 'string' && source.trim().toLowerCase() === 'instagram'
  const normalizedService =
    typeof row.service === 'string' ? row.service.trim() : row.service

  return {
    id: row.id,
    name: row.name || '',
    company: row.company || '',
    email: row.email || '',
    phone: row.phone || '',
    service: isInstagramSource
      ? normalizedService || null
      : row.service || 'Business Website',
    source,
    status: row.status || 'New',
    clientId: row.client_id || null,
    created: formatLeadDate(row.created_at),
    createdAt: row.created_at,
    initials: deriveInitials(row.name),
    message: row.message ?? null,
    budget: row.budget ?? null,
    timeline: row.timeline ?? null,
    notes: row.notes ?? null,
    whatsappIntelligence,
  }
}

/**
 * 1. Fetch all leads ordered by newest first
 */
export const getLeads = async () => {
  const { data, error } = await supabase
    .from('leads')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    console.error('leadsService.getLeads error:', error)
    throw error
  }

  return (data || []).map((row) => mapLeadFromDB(row))
}

/**
 * Batch-fetch read-only WhatsApp AI lead intelligence keyed by lead_id.
 * Never throws so enrichment errors/RLS restrictions cannot break the Leads page.
 */
export const getWhatsAppLeadDetailsMap = async () => {
  try {
    const { data, error } = await supabase
      .from('whatsapp_lead_details')
      .select(WHATSAPP_LEAD_DETAILS_COLUMNS)
      .not('lead_id', 'is', null)
      .order('updated_at', { ascending: false })

    if (error) {
      console.warn('leadsService.getWhatsAppLeadDetailsMap warning:', error.message)
      return { byLeadId: {}, unavailable: true }
    }

    const byLeadId = {}
    ;(data || []).forEach((row) => {
      if (row.lead_id && !byLeadId[row.lead_id]) {
        byLeadId[row.lead_id] = mapWhatsAppLeadDetailsFromDB(row)
      }
    })

    return { byLeadId, unavailable: false }
  } catch (err) {
    console.warn('leadsService.getWhatsAppLeadDetailsMap unexpected error:', err)
    return { byLeadId: {}, unavailable: true }
  }
}

/**
 * Fetch leads and, for authorized roles, batch-enrich with WhatsApp AI intelligence
 * matched strictly on whatsapp_lead_details.lead_id === leads.id.
 */
export const getLeadsWithWhatsAppIntelligence = async ({
  includeWhatsAppIntelligence = false,
} = {}) => {
  const leadsPromise = supabase
    .from('leads')
    .select('*')
    .order('created_at', { ascending: false })

  if (!includeWhatsAppIntelligence) {
    const { data, error } = await leadsPromise
    if (error) {
      console.error('leadsService.getLeadsWithWhatsAppIntelligence error:', error)
      throw error
    }
    return {
      leads: (data || []).map((row) => mapLeadFromDB(row, null)),
      enrichmentUnavailable: false,
    }
  }

  const [leadsRes, intelligenceRes] = await Promise.all([
    leadsPromise,
    getWhatsAppLeadDetailsMap(),
  ])

  if (leadsRes.error) {
    console.error('leadsService.getLeadsWithWhatsAppIntelligence error:', leadsRes.error)
    throw leadsRes.error
  }

  const byLeadId = intelligenceRes.byLeadId || {}

  return {
    leads: (leadsRes.data || []).map((row) =>
      mapLeadFromDB(row, byLeadId[row.id] ?? null)
    ),
    enrichmentUnavailable: Boolean(intelligenceRes.unavailable),
  }
}

/**
 * Fetch latest WhatsApp AI lead intelligence for a single lead by lead_id.
 */
export const getWhatsAppLeadDetailsByLeadId = async (leadId) => {
  if (!leadId) return null

  const { data, error } = await supabase
    .from('whatsapp_lead_details')
    .select(WHATSAPP_LEAD_DETAILS_COLUMNS)
    .eq('lead_id', leadId)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) {
    console.warn(`leadsService.getWhatsAppLeadDetailsByLeadId(${leadId}) warning:`, error.message)
    throw error
  }

  return data ? mapWhatsAppLeadDetailsFromDB(data) : null
}

/**
 * Update a WhatsApp callback outcome via the authoritative Supabase RPC
 * `update_whatsapp_callback_outcome(p_lead_id, p_expected_message_id, p_outcome, p_notes)`.
 * Supports `updated` and `already_updated` responses, plus stale & permission error classification.
 */
export const updateWhatsAppCallbackOutcome = async ({
  leadId,
  expectedMessageId,
  outcome,
  notes = '',
}) => {
  if (!leadId) {
    throw new Error('Lead ID is required to update callback outcome.')
  }
  if (!expectedMessageId || !String(expectedMessageId).trim()) {
    const err = new Error('Callback request message ID is missing or stale.')
    err.code = 'STALE_REQUEST'
    err.isStale = true
    throw err
  }
  if (outcome !== 'completed' && outcome !== 'cancelled') {
    throw new Error('Invalid callback outcome. Must be "completed" or "cancelled".')
  }

  const normalizedNotes = typeof notes === 'string' ? notes.trim() : ''
  if (normalizedNotes.length > 5000) {
    throw new Error('Call notes cannot exceed 5000 characters.')
  }

  const { data, error } = await supabase.rpc('update_whatsapp_callback_outcome', {
    p_lead_id: leadId,
    p_expected_message_id: String(expectedMessageId).trim(),
    p_outcome: outcome,
    p_notes: normalizedNotes || null,
  })

  if (error) {
    const msg = error.message || 'Failed to update callback outcome.'
    const lowerMsg = msg.toLowerCase()

    if (
      error.code === '42501' ||
      lowerMsg.includes('permission') ||
      lowerMsg.includes('unauthorized') ||
      lowerMsg.includes('not authorized') ||
      lowerMsg.includes('forbidden') ||
      lowerMsg.includes('admin or manager')
    ) {
      const permErr = new Error(msg || 'You do not have permission to update WhatsApp callbacks.')
      permErr.code = 'PERMISSION_DENIED'
      throw permErr
    }

    if (
      lowerMsg.includes('stale') ||
      lowerMsg.includes('mismatch') ||
      lowerMsg.includes('expected_message_id') ||
      lowerMsg.includes('no active callback') ||
      lowerMsg.includes('already') ||
      lowerMsg.includes('changed')
    ) {
      const staleErr = new Error(
        'This callback request has changed or is no longer active. Latest details have been refreshed.'
      )
      staleErr.code = 'STALE_REQUEST'
      staleErr.isStale = true
      throw staleErr
    }

    throw new Error(msg)
  }

  const result = Array.isArray(data) ? data[0] : data
  const rawStatus =
    typeof result === 'string'
      ? result
      : result?.status || result?.result || result?.outcome_status || null
  const normalizedStatus =
    typeof rawStatus === 'string' ? rawStatus.trim().toLowerCase() : null

  if (
    result?.ok === false ||
    result?.success === false ||
    normalizedStatus === 'stale' ||
    normalizedStatus === 'conflict' ||
    normalizedStatus === 'mismatch'
  ) {
    const staleErr = new Error(
      result?.message ||
        'This callback request has changed or is no longer active. Latest details have been refreshed.'
    )
    staleErr.code = 'STALE_REQUEST'
    staleErr.isStale = true
    throw staleErr
  }

  if (
    normalizedStatus === 'forbidden' ||
    normalizedStatus === 'unauthorized' ||
    normalizedStatus === 'permission_denied'
  ) {
    const permErr = new Error(
      result?.message || 'You do not have permission to update WhatsApp callbacks.'
    )
    permErr.code = 'PERMISSION_DENIED'
    throw permErr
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

/**
 * 2. Fetch single lead by ID
 */
export const getLeadById = async (id) => {
  const { data, error } = await supabase
    .from('leads')
    .select('*')
    .eq('id', id)
    .single()

  if (error) {
    console.error(`leadsService.getLeadById(${id}) error:`, error)
    throw error
  }

  return mapLeadFromDB(data)
}

/**
 * 3. Create a new lead in public.leads
 * Only sends approved database columns:
 * name, company, email, phone, service, source, status, client_id
 */
export const createLead = async (payload) => {
  const dbPayload = {
    name: payload.name.trim(),
    company: payload.company ? payload.company.trim() : null,
    email: payload.email ? payload.email.trim() : null,
    phone: payload.phone ? payload.phone.trim() : null,
    service: payload.service || 'Business Website',
    source: payload.source || 'Website',
    status: payload.status || 'New',
    client_id: payload.clientId || payload.client_id || null,
  }

  const { data, error } = await supabase
    .from('leads')
    .insert([dbPayload])
    .select()
    .single()

  if (error) {
    console.error('leadsService.createLead error:', error)
    throw error
  }

  return mapLeadFromDB(data)
}

/**
 * 4. Update an existing lead in public.leads
 */
export const updateLead = async (id, payload) => {
  const dbPayload = {}
  if (payload.name !== undefined) dbPayload.name = payload.name.trim()
  if (payload.company !== undefined) dbPayload.company = payload.company ? payload.company.trim() : null
  if (payload.email !== undefined) dbPayload.email = payload.email ? payload.email.trim() : null
  if (payload.phone !== undefined) dbPayload.phone = payload.phone ? payload.phone.trim() : null
  if (payload.service !== undefined) dbPayload.service = payload.service
  if (payload.source !== undefined) dbPayload.source = payload.source
  if (payload.status !== undefined) dbPayload.status = payload.status
  if (payload.clientId !== undefined || payload.client_id !== undefined) {
    dbPayload.client_id = payload.clientId ?? payload.client_id ?? null
  }

  const { data, error } = await supabase
    .from('leads')
    .update(dbPayload)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    console.error(`leadsService.updateLead(${id}) error:`, error)
    throw error
  }

  return mapLeadFromDB(data)
}

/**
 * 5. Delete a lead from public.leads
 */
export const deleteLead = async (id) => {
  const { error } = await supabase
    .from('leads')
    .delete()
    .eq('id', id)

  if (error) {
    console.error(`leadsService.deleteLead(${id}) error:`, error)
    throw error
  }

  return true
}

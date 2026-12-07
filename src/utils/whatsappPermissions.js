/**
 * Checks whether an authenticated employee record satisfies the Supabase
 * `can_access_whatsapp_inbox()` policy:
 *   - status === 'Active' (exact case-sensitive match; missing/null/empty denies access)
 *   - system_role is 'admin' or 'manager'
 */
export function hasWhatsAppAccess(employee) {
  return (
    employee?.status === 'Active' &&
    ['admin', 'manager'].includes(employee?.system_role)
  )
}

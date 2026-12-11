/**
 * Checks whether an authenticated employee record satisfies the Supabase
 * `public.can_access_instagram_inbox()` policy:
 *   - status === 'Active' (exact case-sensitive match; missing/null/empty denies access)
 *   - system_role is 'admin' or 'manager'
 */
export function hasInstagramAccess(employee) {
  return (
    employee?.status === 'Active' &&
    ['admin', 'manager'].includes(employee?.system_role)
  )
}

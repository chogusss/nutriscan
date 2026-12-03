// POST /api/admin-reset-password
// Admin-only. Resets a user's password using the Supabase service role key.

import { createServiceClient, requireAdmin } from './_lib/auth.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed.' })
  }

  const auth = await requireAdmin(req)
  if (!auth) {
    return res.status(403).json({ success: false, message: 'Forbidden. Admin access required.' })
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {}
  const userId = String(body.userId || '').trim()
  const newPassword = String(body.newPassword || '')

  if (!userId) {
    return res.status(422).json({ success: false, message: 'Invalid user ID.' })
  }
  if (newPassword.length < 8) {
    return res.status(422).json({ success: false, message: 'New password must be at least 8 characters.' })
  }

  const service = createServiceClient()
  if (!service) {
    return res.status(500).json({
      success: false,
      message: 'SUPABASE_SERVICE_ROLE_KEY is not configured on the server.',
    })
  }

  const { error } = await service.auth.admin.updateUserById(userId, { password: newPassword })
  if (error) {
    return res.status(400).json({ success: false, message: error.message })
  }

  return res.status(200).json({
    success: true,
    message: 'Password updated successfully.',
    data: { userId },
  })
}

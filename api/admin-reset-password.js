import { createServiceClient, requireAdmin } from './_lib/auth.js'

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ success: false, message: 'Method not allowed.' })
  }

  try {
    const auth = await requireAdmin(req)
    if (!auth) {
      return res.status(403).json({ success: false, message: 'Administrator access required.' })
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {}
    const userId = typeof body.userId === 'string' ? body.userId.trim() : ''
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : ''
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

    if (!uuidPattern.test(userId)) {
      return res.status(422).json({ success: false, message: 'Invalid user ID.' })
    }

    if (newPassword.length < 12 || Buffer.byteLength(newPassword, 'utf8') > 72 || !newPassword.trim()) {
      return res.status(422).json({ success: false, message: 'Password must contain at least 12 characters and no more than 72 UTF-8 bytes.' })
    }

    if (userId === auth.user.id) {
      return res.status(403).json({ success: false, message: 'Use account recovery to change your own password.' })
    }

    const service = createServiceClient()
    if (!service) {
      return res.status(503).json({ success: false, message: 'Password reset service is unavailable.' })
    }

    const { data: target, error: profileError } = await service
      .from('profiles')
      .select('id,role')
      .eq('id', userId)
      .maybeSingle()

    if (profileError || !target) {
      return res.status(404).json({ success: false, message: 'Eligible user account not found.' })
    }

    if (target.role !== 'user') {
      return res.status(403).json({ success: false, message: 'Administrator accounts cannot be reset through this endpoint.' })
    }

    const { error } = await service.auth.admin.updateUserById(userId, { password: newPassword })
    if (error) {
      return res.status(400).json({ success: false, message: 'Unable to reset password. Check the password requirements.' })
    }

    let activityRecorded = false
    try {
      const { error: logError } = await service.from('activity_logs').insert({
        user_id: auth.user.id,
        action: 'admin_password_reset',
        description: `Administrator reset password for account ${userId}`,
      })
      activityRecorded = !logError
    } catch { /* Do not expose credentials or internal errors. */ }

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully.',
      data: { userId, activityRecorded },
    })
  } catch {
    return res.status(500).json({ success: false, message: 'Password reset could not be completed.' })
  }
}

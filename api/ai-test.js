// POST /api/ai-test
// Admin-only connection test for the configured AI provider.

import { requireAdmin } from './_lib/auth.js'
import { testConnection } from './_lib/ai.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed.' })
  }

  const auth = await requireAdmin(req)
  if (!auth) {
    return res.status(403).json({ success: false, message: 'Forbidden. Admin access required.' })
  }

  const result = await testConnection()
  return res.status(200).json({
    success: true,
    message: result.message,
    data: result,
  })
}

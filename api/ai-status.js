// GET /api/ai-status
// Returns non-sensitive AI provider metadata for the Settings page.
// The API key itself is never exposed.

import { requireUser } from './_lib/auth.js'
import { getPublicStatus } from './_lib/ai.js'

export default async function handler(req, res) {
  const auth = await requireUser(req)
  if (!auth) {
    return res.status(401).json({ success: false, message: 'Unauthorized. Please log in first.' })
  }

  return res.status(200).json({ success: true, data: getPublicStatus() })
}

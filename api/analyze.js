// POST /api/analyze
// Analyzes a food photo or text description with the configured AI provider.
// Requires a valid Supabase access token. The AI API key stays server-side.

import { requireUser } from './_lib/auth.js'
import { analyzeFood } from './_lib/ai.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed.' })
  }

  const auth = await requireUser(req)
  if (!auth) {
    return res.status(401).json({ success: false, message: 'Unauthorized. Please log in first.' })
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {}

  try {
    const result = await analyzeFood({
      mode: body.mode === 'text' ? 'text' : 'image',
      imageBase64: body.imageBase64,
      mimeType: body.mimeType,
      text: body.text,
      note: body.note,
      language: body.language,
    })

    return res.status(200).json({
      success: true,
      message: 'Food analyzed successfully.',
      data: result,
    })
  } catch (err) {
    const code = err?.status >= 400 && err?.status < 600 ? err.status : 500
    return res.status(code).json({
      success: false,
      message: err?.message || 'Food scan failed.',
    })
  }
}

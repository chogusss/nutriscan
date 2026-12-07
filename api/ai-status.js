import { requireAdmin } from './_lib/auth.js'
import { getPublicStatus } from './_lib/ai.js'

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ success: false, message: 'Method not allowed.' })
  }

  try {
    const auth = await requireAdmin(req)
    if (!auth) {
      return res.status(403).json({ success: false, message: 'Administrator access required.' })
    }

    const status = getPublicStatus()
    const data = {
      active_adapter: status.active_adapter,
      provider: status.provider,
      api_format: status.api_format,
      model: status.model,
      endpoint_host: status.endpoint_host,
      timeout_sec: status.timeout_sec,
      max_retries: status.max_retries,
      api_key_set: Boolean(status.api_key_set),
      using_mock_mode: Boolean(status.using_mock_mode),
    }

    return res.status(200).json({ success: true, data })
  } catch {
    return res.status(500).json({ success: false, message: 'AI configuration status is unavailable.' })
  }
}

import { requireUser, createUserClient } from './_lib/auth.js'
import { generateNutritionReply } from './_lib/ai.js'

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ success: false, message: 'Method not allowed.' })
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {}
  const lang = body.language === 'en' ? 'en' : 'id'
  const tr = (id, en) => lang === 'en' ? en : id

  try {
    const auth = await requireUser(req)
    if (!auth) return res.status(401).json({ success: false, message: tr('Silakan masuk terlebih dahulu.', 'Please sign in first.') })

    if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 12) {
      return res.status(422).json({ success: false, message: tr('Percakapan tidak valid.', 'Invalid conversation.') })
    }

    const messages = []
    let totalLength = 0
    for (const message of body.messages) {
      if (!message || !['user','assistant'].includes(message.role) || typeof message.content !== 'string') {
        return res.status(422).json({ success: false, message: tr('Format pesan tidak valid.', 'Invalid message format.') })
      }
      const content = message.content.trim()
      if (!content || content.length > 4000) {
        return res.status(422).json({ success: false, message: tr('Pesan harus berisi 1 sampai 4000 karakter.', 'Messages must contain 1 to 4000 characters.') })
      }
      totalLength += content.length
      messages.push({ role: message.role, content })
    }
    if (totalLength > 24000 || messages[messages.length - 1].role !== 'user') {
      return res.status(422).json({ success: false, message: tr('Riwayat percakapan tidak valid atau terlalu panjang.', 'Invalid or excessively long conversation history.') })
    }

    const client = createUserClient(auth.token)
    let context = null

    // Read personalization preferences from the authenticated account only.
    // Never trust client-supplied consent or health-profile data.
    if (body.personalize === true) {
      const { data: preferences, error } = await client
        .from('wellness_preferences')
        .select('ai_context_consent,health_goal,diet_type,allergies,food_preferences')
        .eq('user_id', auth.user.id)
        .maybeSingle()

      if (error) {
        return res.status(503).json({ success: false, message: tr('Preferensi personalisasi belum dapat dimuat. Nonaktifkan personalisasi atau coba kembali.', 'Personalization preferences could not be loaded. Disable personalization or try again.') })
      }

      if (preferences?.ai_context_consent === true) {
        context = {
          health_goal: preferences.health_goal,
          diet_type: preferences.diet_type,
          allergies: Array.isArray(preferences.allergies) ? preferences.allergies.slice(0,30).map(value => String(value).slice(0,100)) : [],
          food_preferences: String(preferences.food_preferences || '').slice(0,1500),
        }
      } else {
        return res.status(403).json({ success: false, message: tr('Aktifkan persetujuan personalisasi pada pengaturan preferensi terlebih dahulu.', 'Enable personalization consent in your preferences first.') })
      }
    }

    // Require an atomic database-backed quota before contacting the paid AI provider.
    // The quota function must be installed by the security migration.
    const { data: allowed, error: quotaError } = await client.rpc('consume_ai_quota', { p_feature: 'nutrition_chat' })
    if (quotaError) {
      return res.status(503).json({ success: false, message: tr('Layanan asisten belum siap. Silakan coba kembali nanti.', 'The assistant service is not ready. Please try again later.') })
    }
    if (allowed !== true) {
      return res.status(429).json({ success: false, message: tr('Batas penggunaan asisten telah tercapai.', 'Assistant usage limit reached.') })
    }

    const result = await generateNutritionReply({ messages, language: lang, context })
    return res.status(200).json({ success: true, data: { reply: result.reply, disclaimer: result.disclaimer, personalized: context !== null } })
  } catch (err) {
    const status = err?.status === 429 ? 429 : err?.status === 422 ? 422 : err?.status === 503 ? 503 : err?.status === 504 ? 504 : 502
    const message = status === 429
      ? tr('Batas penggunaan AI tercapai. Coba kembali nanti.', 'AI usage limit reached. Try again later.')
      : status === 503
        ? tr('Provider AI belum tersedia atau belum dikonfigurasi.', 'The AI provider is unavailable or not configured.')
        : status === 504
          ? tr('Respons AI melebihi batas waktu.', 'The AI response timed out.')
          : status === 422
            ? tr('Permintaan tidak valid.', 'Invalid request.')
            : tr('Asisten belum dapat memberikan respons. Silakan coba kembali.', 'The assistant could not respond. Please try again.')
    return res.status(status).json({ success: false, message })
  }
}

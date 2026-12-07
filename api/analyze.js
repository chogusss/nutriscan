// POST /api/analyze
// Analyzes a food photo or text description with the configured AI provider.
// Requires a valid Supabase access token. The AI API key stays server-side.

import { requireUser, createUserClient } from './_lib/auth.js'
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
  const en = body.language === 'en'
  const tr = (id, english) => en ? english : id
  res.setHeader('Cache-Control', 'no-store')

  try {
    if (body.mode === 'text') {
      const text = typeof body.text === 'string' ? body.text.trim() : ''
      if (text.length < 3 || text.length > 2000) {
        return res.status(422).json({ success: false, message: tr('Deskripsi makanan harus berisi 3 sampai 2000 karakter.', 'Food description must contain 3 to 2000 characters.') })
      }
    } else {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(body.mimeType)) {
        return res.status(415).json({ success: false, message: tr('Gunakan gambar JPEG, PNG, atau WEBP.', 'Use a JPEG, PNG, or WEBP image.') })
      }
      if (typeof body.imageBase64 !== 'string' || !body.imageBase64.length || body.imageBase64.length > 4000000 || body.imageBase64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(body.imageBase64)) {
        return res.status(422).json({ success: false, message: tr('Gambar tidak valid atau terlalu besar.', 'The image is invalid or too large.') })
      }
      if (String(body.note || '').length > 1000) {
        return res.status(422).json({ success: false, message: tr('Catatan maksimal 1000 karakter.', 'Notes must not exceed 1000 characters.') })
      }
    }

    const client = createUserClient(auth.token)
    const { data: allowed, error: quotaError } = await client.rpc('consume_ai_quota', { p_feature: 'food_scan' })
    if (quotaError) {
      return res.status(503).json({ success: false, message: tr('Layanan pemindaian belum siap. Silakan coba kembali.', 'The scanning service is not ready. Please try again.') })
    }
    if (allowed !== true) {
      return res.status(429).json({ success: false, message: tr('Batas penggunaan pemindaian AI tercapai.', 'AI scanning usage limit reached.') })
    }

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
    const code = [413,415,422,429,503,504].includes(err?.status) ? err.status : 502
    const messages = {
      413: tr('Gambar terlalu besar.', 'Image is too large.'),
      415: tr('Format gambar tidak didukung.', 'Unsupported image format.'),
      422: tr('Makanan tidak dapat dianalisis. Periksa foto atau deskripsi Anda.', 'Food could not be analyzed. Check your photo or description.'),
      429: tr('Batas penggunaan AI tercapai. Coba kembali nanti.', 'AI usage limit reached. Try again later.'),
      503: tr('Layanan AI belum tersedia.', 'AI service is unavailable.'),
      504: tr('Analisis melebihi batas waktu.', 'Analysis timed out.'),
      502: tr('Analisis AI gagal. Silakan coba kembali.', 'AI analysis failed. Please try again.'),
    }
    return res.status(code).json({ success: false, message: messages[code] })
  }
}

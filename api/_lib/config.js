// Reads AI integration configuration from server environment variables.
// These variables are NEVER exposed to the browser.

export function getAiConfig() {
  const extraRaw = process.env.AI_EXTRA_HEADERS || '{}'
  let extraHeaders = {}
  try {
    extraHeaders = JSON.parse(extraRaw)
  } catch {
    extraHeaders = {}
  }
  if (!extraHeaders || typeof extraHeaders !== 'object' || Array.isArray(extraHeaders)) {
    extraHeaders = {}
  }

  return {
    provider: (process.env.AI_PROVIDER || 'custom').toLowerCase().trim(),
    apiUrl: (process.env.AI_API_URL || '').trim(),
    apiKey: (process.env.AI_API_KEY || '').trim(),
    model: (process.env.AI_MODEL || '').trim(),
    apiFormat: (process.env.AI_API_FORMAT || 'openai_compatible').toLowerCase().trim(),
    timeout: Math.max(5, Number.parseInt(process.env.AI_TIMEOUT || '60', 10) || 60),
    maxRetries: Math.min(5, Math.max(0, Number.parseInt(process.env.AI_MAX_RETRIES || '2', 10) || 0)),
    temperature: Number.parseFloat(process.env.AI_TEMPERATURE || '0.2') || 0.2,
    maxTokens: Math.max(256, Number.parseInt(process.env.AI_MAX_TOKENS || '1200', 10) || 1200),
    mockMode: String(process.env.AI_MOCK_MODE || '').toLowerCase() === 'true',
    extraHeaders,
  }
}

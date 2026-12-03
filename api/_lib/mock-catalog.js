// Built-in mock food catalog. Mirrors the original PHP MockProvider so the
// application stays fully usable without any AI API key configured.

const CATALOG = {
  'nasi goreng': {
    name: 'Nasi Goreng Telur',
    portion: 250,
    portion_unit: 'gram',
    calories: 380,
    protein: 12,
    carbohydrates: 54,
    fat: 13,
    fiber: 3,
    sugar: 4,
    sodium: 640,
    description: 'Nasi goreng dengan telur dan irisan sayuran',
    confidence: 0.91,
  },
  ayam: {
    name: 'Ayam Bakar & Nasi Putih',
    portion: 300,
    portion_unit: 'gram',
    calories: 460,
    protein: 32,
    carbohydrates: 52,
    fat: 13,
    fiber: 2.5,
    sugar: 6,
    sodium: 580,
    description: 'Dada ayam bakar bumbu kecap dengan nasi putih dan lalapan',
    confidence: 0.89,
  },
  gado: {
    name: 'Gado-Gado Sayur Bumbu Kacang',
    portion: 280,
    portion_unit: 'gram',
    calories: 340,
    protein: 14,
    carbohydrates: 36,
    fat: 16,
    fiber: 7.5,
    sugar: 9,
    sodium: 490,
    description: 'Sayuran rebus, tahu, tempe, telur, dan saus kacang',
    confidence: 0.9,
  },
  salad: {
    name: 'Grilled Chicken Garden Salad',
    portion: 240,
    portion_unit: 'gram',
    calories: 265,
    protein: 26,
    carbohydrates: 14,
    fat: 11,
    fiber: 5.5,
    sugar: 4,
    sodium: 310,
    description: 'Mixed greens, cherry tomatoes, grilled chicken breast, light dressing',
    confidence: 0.93,
  },
  oat: {
    name: 'Oatmeal Pisang & Madu',
    portion: 220,
    portion_unit: 'gram',
    calories: 290,
    protein: 9,
    carbohydrates: 52,
    fat: 5,
    fiber: 6.5,
    sugar: 14,
    sodium: 85,
    description: 'Oatmeal hangat dengan potongan pisang dan sedikit madu',
    confidence: 0.92,
  },
  soto: {
    name: 'Soto Ayam Kuah Bening',
    portion: 320,
    portion_unit: 'gram',
    calories: 310,
    protein: 22,
    carbohydrates: 30,
    fat: 11,
    fiber: 2.5,
    sugar: 3,
    sodium: 780,
    description: 'Soto ayam suwir dengan soun, kol, telur rebus, dan kuah kunyit',
    confidence: 0.88,
  },
  salmon: {
    name: 'Pan-Seared Salmon & Broccoli',
    portion: 260,
    portion_unit: 'gram',
    calories: 410,
    protein: 35,
    carbohydrates: 12,
    fat: 24,
    fiber: 4.2,
    sugar: 2.5,
    sodium: 340,
    description: 'Fillet salmon panggang dengan brokoli kukus',
    confidence: 0.94,
  },
}

export function buildMockResponse(hint) {
  const lower = String(hint || '').toLowerCase()
  const matched = []

  for (const [keyword, item] of Object.entries(CATALOG)) {
    if (lower.includes(keyword)) {
      matched.push(item)
    }
  }

  if (matched.length === 0) {
    matched.push(CATALOG['nasi goreng'])
  }

  const total = {
    calories: 0,
    protein: 0,
    carbohydrates: 0,
    fat: 0,
    fiber: 0,
    sugar: 0,
    sodium: 0,
  }

  for (const food of matched) {
    for (const key of Object.keys(total)) {
      total[key] += Number(food[key]) || 0
    }
  }

  return {
    foods: matched,
    total,
    disclaimer: 'Nilai nutrisi merupakan estimasi AI (Mode Mock untuk pengujian).',
  }
}

export function mockPing() {
  return {
    ok: true,
    provider: 'mock',
    model: 'nutriscan-mock-v1',
    latency_ms: 12,
    is_mock: true,
    message:
      'Mock AI mode is active and ready for local testing. Configure AI_API_URL, AI_API_KEY, and AI_MODEL to use a live AI provider.',
  }
}

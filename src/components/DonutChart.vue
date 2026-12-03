<script setup>
import { computed } from 'vue'

const props = defineProps({
  segments: { type: Array, default: () => [] }, // [{ label, value, color }]
  size: { type: Number, default: 124 },
  thickness: { type: Number, default: 13 },
  centerValue: { type: [String, Number], default: '' },
  centerLabel: { type: String, default: '' },
  trackColor: { type: String, default: 'var(--surface-2)' },
})

const radius = computed(() => (props.size - props.thickness) / 2)
const circumference = computed(() => 2 * Math.PI * radius.value)
const total = computed(() => props.segments.reduce((sum, s) => sum + (Number(s.value) || 0), 0))

const arcs = computed(() => {
  let offset = 0
  const grand = total.value || 1
  return props.segments.map((s) => {
    const value = Number(s.value) || 0
    const length = (value / grand) * circumference.value
    const arc = {
      color: s.color,
      dash: `${length} ${circumference.value - length}`,
      offset: -offset,
    }
    offset += length
    return arc
  })
})
</script>

<template>
  <svg :width="size" :height="size" :viewBox="`0 0 ${size} ${size}`">
    <circle
      :cx="size / 2"
      :cy="size / 2"
      :r="radius"
      fill="none"
      :stroke="trackColor"
      :stroke-width="thickness"
    />
    <circle
      v-for="(arc, i) in arcs"
      :key="i"
      :cx="size / 2"
      :cy="size / 2"
      :r="radius"
      fill="none"
      :stroke="arc.color"
      :stroke-width="thickness"
      stroke-linecap="butt"
      :stroke-dasharray="arc.dash"
      :stroke-dashoffset="arc.offset"
      :transform="`rotate(-90 ${size / 2} ${size / 2})`"
    />
    <text
      v-if="centerValue !== ''"
      :x="size / 2"
      :y="size / 2 - 2"
      text-anchor="middle"
      font-size="17"
      font-weight="800"
      fill="currentColor"
    >
      {{ centerValue }}
    </text>
    <text
      v-if="centerLabel"
      :x="size / 2"
      :y="size / 2 + 15"
      text-anchor="middle"
      font-size="10.5"
      font-weight="600"
      fill="var(--muted)"
    >
      {{ centerLabel }}
    </text>
  </svg>
</template>

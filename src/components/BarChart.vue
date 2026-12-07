<script setup>
import { computed } from 'vue'

// Rounded vertical bar chart. Each point: { label, value, day? }.
const props = defineProps({
  points: { type: Array, default: () => [] },
  target: { type: Number, default: 0 },
  accent: { type: String, default: 'var(--primary)' },
  height: { type: Number, default: 145 },
})

const maxValue = computed(() => {
  const values = props.points.map((p) => Number(p.value) || 0)
  return Math.max(props.target || 0, ...values, 1)
})

function barHeight(value) {
  const v = Number(value) || 0
  return Math.max(0, Math.min(props.height, (v / maxValue.value) * props.height))
}

function fillColor(point) {
  if (props.target > 0 && (Number(point.value) || 0) > props.target) return 'var(--danger)'
  return props.accent
}
</script>

<template>
  <div class="chart-bars" role="img" :aria-label="points.map(point => `${point.label}: ${point.value}`).join(', ')">
    <div v-for="(point, i) in points" :key="i" class="chart-col" :title="`${point.label}: ${point.value}`">
      <div class="chart-track" :style="{ height: `${height}px` }">
        <div
          class="chart-fill"
          :style="{ height: `${barHeight(point.value)}px`, background: fillColor(point) }"
        />
      </div>
      <span class="chart-label">{{ (point.label || '').slice(0, 3) }}</span>
    </div>
  </div>
</template>

<style scoped>
.chart-bars {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  padding-top: 12px;
}
.chart-col {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
}
.chart-track {
  width: 100%;
  max-width: 30px;
  background: var(--pale);
  border-radius: 999px;
  display: flex;
  align-items: flex-end;
  overflow: hidden;
}
.chart-fill {
  width: 100%;
  border-radius: 999px;
  transition: height 0.4s ease;
}
.chart-label {
  font-size: 10.5px;
  font-weight: 700;
  color: var(--muted);
  white-space: nowrap;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
}
@media (prefers-reduced-motion: reduce) {
  .chart-fill { transition: none; }
}
</style>

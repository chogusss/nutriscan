<script setup>
import { computed } from 'vue'

const props = defineProps({
  label: { type: String, required: true },
  value: { type: [Number, String], default: 0 },
  target: { type: [Number, String], default: 0 },
  unit: { type: String, default: 'g' },
  color: { type: String, default: 'var(--primary)' },
  trackColor: { type: String, default: 'var(--surface-2)' },
})

const percent = computed(() => {
  const t = Number(props.target) || 0
  if (t <= 0) return 0
  return Math.min(100, Math.round(((Number(props.value) || 0) / t) * 100))
})
</script>

<template>
  <div class="macro-line">
    <div class="macro-line-head">
      <span>{{ label }}</span>
      <strong>{{ value }}{{ unit }}<span v-if="Number(target) > 0" class="muted"> / {{ Math.round(Number(target)) }}{{ unit }}</span></strong>
    </div>
    <div class="progress" :style="{ background: trackColor }">
      <div class="progress-bar" :style="{ width: `${percent}%`, background: color }" />
    </div>
  </div>
</template>

<style scoped>
.macro-line {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.macro-line-head {
  display: flex;
  justify-content: space-between;
  font-size: 0.85rem;
  font-weight: 700;
}
.macro-line-head .muted {
  font-weight: 600;
}
</style>

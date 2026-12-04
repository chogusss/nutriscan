<script setup>
// Friendly NutriScan mascot — a little sprout character. Hand-drawn cozy style.
const props = defineProps({
  size: { type: [Number, String], default: 160 },
  mood: { type: String, default: 'happy' }, // happy | wink | cheer
})
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 200 200"
    fill="none"
    role="img"
    aria-label="NutriScan mascot"
  >
    <!-- shadow -->
    <ellipse cx="100" cy="184" rx="52" ry="9" fill="var(--forest)" opacity="0.12" />

    <!-- sprout leaves -->
    <path
      d="M100 44c-2-14-12-24-27-26 1 15 11 25 27 26Z"
      fill="var(--forest)"
      opacity="0.92"
    />
    <path
      d="M100 44c2-16 13-27 30-29-1 17-12 29-30 29Z"
      fill="var(--sage)"
    />
    <path d="M100 62V42" stroke="var(--forest-deep)" stroke-width="4.5" stroke-linecap="round" />

    <!-- body -->
    <path
      d="M100 58c-30 0-50 20-50 50 0 24 13 42 32 50 5 2 11 3 18 3s13-1 18-3c19-8 32-26 32-50 0-30-20-50-50-50Z"
      fill="var(--sage)"
    />
    <path
      d="M100 66c-24 0-41 17-41 42 0 20 10 35 25 42 4 2 10 3 16 3s12-1 16-3c15-7 25-22 25-42 0-25-17-42-41-42Z"
      fill="var(--mint)"
    />

    <!-- arms -->
    <path
      v-if="mood === 'cheer'"
      d="M52 96c-10-8-20-10-28-7"
      stroke="var(--forest)"
      stroke-width="7"
      stroke-linecap="round"
    />
    <path
      v-else
      d="M52 104c-10 0-18 4-23 11"
      stroke="var(--forest)"
      stroke-width="7"
      stroke-linecap="round"
    />
    <path
      v-if="mood === 'cheer'"
      d="M148 96c10-8 20-10 28-7"
      stroke="var(--forest)"
      stroke-width="7"
      stroke-linecap="round"
    />
    <path
      v-else
      d="M148 104c10 0 18 4 23 11"
      stroke="var(--forest)"
      stroke-width="7"
      stroke-linecap="round"
    />

    <!-- cheeks -->
    <circle cx="72" cy="118" r="9" fill="var(--coral)" opacity="0.55" />
    <circle cx="128" cy="118" r="9" fill="var(--coral)" opacity="0.55" />

    <!-- eyes -->
    <template v-if="mood === 'wink'">
      <path d="M66 104c4-5 12-5 16 0" stroke="var(--forest-deep)" stroke-width="5" stroke-linecap="round" />
      <circle cx="126" cy="103" r="6.5" fill="var(--forest-deep)" />
      <circle cx="128" cy="101" r="2.2" fill="#fff" />
    </template>
    <template v-else>
      <ellipse cx="74" cy="103" rx="6.4" ry="7.6" fill="var(--forest-deep)" />
      <ellipse cx="126" cy="103" rx="6.4" ry="7.6" fill="var(--forest-deep)" />
      <circle cx="76" cy="100" r="2.2" fill="#fff" />
      <circle cx="128" cy="100" r="2.2" fill="#fff" />
    </template>

    <!-- smile -->
    <path
      d="M88 122c4 6 20 6 24 0"
      stroke="var(--forest-deep)"
      stroke-width="4.5"
      stroke-linecap="round"
      fill="none"
    />
  </svg>
</template>

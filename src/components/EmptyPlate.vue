<script setup>
// Simple cozy empty-state illustration: a bowl with a sprout.
defineProps({
  size: { type: [Number, String], default: 180 },
})
</script>

<template>
  <svg
    :width="size"
    viewBox="0 0 240 180"
    fill="none"
    role="img"
    aria-label="Empty bowl illustration"
  >
    <ellipse cx="120" cy="158" rx="66" ry="10" fill="var(--forest)" opacity="0.1" />

    <!-- sprout -->
    <path d="M120 96V72" stroke="var(--forest)" stroke-width="5" stroke-linecap="round" />
    <path d="M120 76c-2-12-11-21-24-23 1 13 10 22 24 23Z" fill="var(--forest)" />
    <path d="M120 76c2-14 12-24 27-26-1 15-11 26-27 26Z" fill="var(--sage)" />

    <!-- bowl -->
    <path
      d="M42 96h156c0 33-27 54-78 54S42 129 42 96Z"
      fill="var(--mint)"
      stroke="var(--sage)"
      stroke-width="4"
    />
    <path d="M42 96h156" stroke="var(--sage)" stroke-width="5" stroke-linecap="round" />
    <ellipse cx="120" cy="96" rx="78" ry="12" fill="var(--surface-2)" />

    <!-- steam dots -->
    <circle cx="96" cy="60" r="5" fill="var(--sage)" opacity="0.7" />
    <circle cx="146" cy="52" r="4" fill="var(--sage)" opacity="0.5" />
  </svg>
</template>

<script setup>
// Wide hand-drawn nature landscape used in landing hero, auth aside and hero banner.
defineProps({
  height: { type: [Number, String], default: 260 },
  showMascot: { type: Boolean, default: false },
})

const uid = `ns${Math.random().toString(36).slice(2, 8)}`
</script>

<template>
  <svg
    viewBox="0 0 1200 420"
    :style="{ width: '100%', height: typeof height === 'number' ? `${height}px` : height }"
    preserveAspectRatio="xMidYMax slice"
    role="img"
    aria-label="Calm nature landscape"
  >
    <defs>
      <linearGradient :id="`${uid}-sky`" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="var(--mint)" />
        <stop offset="100%" stop-color="var(--sage-soft)" />
      </linearGradient>
      <linearGradient :id="`${uid}-hill`" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="var(--sage)" />
        <stop offset="100%" stop-color="#8fb9a1" />
      </linearGradient>
    </defs>

    <!-- sky -->
    <rect x="0" y="0" width="1200" height="420" :fill="`url(#${uid}-sky)`" />

    <!-- sun -->
    <circle cx="980" cy="96" r="52" fill="#f7d9a0" opacity="0.85" />
    <circle cx="980" cy="96" r="76" fill="#f7d9a0" opacity="0.28" />

    <!-- clouds -->
    <g fill="#ffffff" opacity="0.9">
      <ellipse cx="220" cy="90" rx="62" ry="26" />
      <ellipse cx="270" cy="82" rx="46" ry="30" />
      <ellipse cx="180" cy="96" rx="40" ry="22" />
    </g>
    <g fill="#ffffff" opacity="0.75">
      <ellipse cx="640" cy="66" rx="52" ry="22" />
      <ellipse cx="684" cy="60" rx="38" ry="24" />
    </g>

    <!-- distant mountains -->
    <path d="M0 300 L180 190 L320 300 Z" fill="var(--sage)" opacity="0.55" />
    <path d="M250 300 L430 178 L610 300 Z" fill="var(--sage)" opacity="0.4" />

    <!-- rolling hills -->
    <path d="M0 316c150-40 280-40 420-6 130 32 300 30 460-10 120-30 230-26 320-4v128H0Z" :fill="`url(#${uid}-hill)`" />
    <path d="M0 356c180-34 320-30 460 4 150 36 320 30 480-8 90-22 180-20 260-6v74H0Z" fill="#7fb096" />
    <path d="M0 392c200-26 360-22 520 6 150 26 330 22 500-8 70-12 130-10 180-2v32H0Z" fill="var(--forest)" opacity="0.9" />

    <!-- trees -->
    <g>
      <rect x="150" y="272" width="12" height="52" rx="5" fill="#7a5a3a" />
      <circle cx="156" cy="256" r="34" fill="var(--forest)" />
      <circle cx="128" cy="276" r="24" fill="#3d6b58" />
      <circle cx="184" cy="276" r="24" fill="#3d6b58" />
    </g>
    <g>
      <rect x="1016" y="264" width="12" height="56" rx="5" fill="#7a5a3a" />
      <circle cx="1022" cy="246" r="36" fill="var(--forest)" />
      <circle cx="992" cy="268" r="26" fill="#3d6b58" />
      <circle cx="1052" cy="268" r="26" fill="#3d6b58" />
    </g>
    <g>
      <rect x="878" y="300" width="9" height="40" rx="4" fill="#7a5a3a" />
      <circle cx="882" cy="288" r="26" fill="var(--forest)" opacity="0.9" />
    </g>

    <!-- bushes -->
    <g fill="var(--mint)">
      <circle cx="430" cy="352" r="22" />
      <circle cx="466" cy="356" r="18" />
      <circle cx="700" cy="356" r="20" />
      <circle cx="734" cy="360" r="16" />
    </g>

    <!-- path -->
    <path
      d="M600 420c-40-40-30-84 6-120 30-30 26-70-4-104"
      stroke="#e6dcc4"
      stroke-width="26"
      stroke-linecap="round"
      fill="none"
      opacity="0.65"
    />

    <!-- small seedling (optional mascot companion) -->
    <g v-if="showMascot" :transform="`translate(560 300) scale(0.34)`">
      <circle cx="100" cy="150" r="46" fill="var(--sage)" />
      <path d="M100 108c-2-14-12-24-27-26 1 15 11 25 27 26Z" fill="var(--forest)" />
      <path d="M100 108c2-16 13-27 30-29-1 17-12 29-30 29Z" fill="var(--sage)" />
      <path d="M100 122v-14" stroke="var(--forest-deep)" stroke-width="8" stroke-linecap="round" />
      <ellipse cx="84" cy="150" rx="6" ry="7" fill="var(--forest-deep)" />
      <ellipse cx="116" cy="150" rx="6" ry="7" fill="var(--forest-deep)" />
      <path d="M88 166c4 5 20 5 24 0" stroke="var(--forest-deep)" stroke-width="5" stroke-linecap="round" fill="none" />
    </g>
  </svg>
</template>

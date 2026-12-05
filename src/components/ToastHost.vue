<script setup>
import { toasts, dismissToast } from '@/lib/toast'
</script>

<template>
  <div class="toast-container">
    <div
      v-for="toast in toasts"
      :key="toast.id"
      class="toast"
      :class="{
        'toast-success': toast.type === 'success',
        'toast-error':   toast.type === 'error',
        'toast-info':    toast.type === 'info',
        'toast-warn':    toast.type === 'warn',
      }"
      @click="dismissToast(toast.id)"
    >
      {{ toast.message }}
    </div>
  </div>
</template>

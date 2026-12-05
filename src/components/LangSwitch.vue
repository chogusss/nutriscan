<script setup>
import { useI18n } from '@/i18n'

const { lang, setLang } = useI18n()

defineProps({
  variant: { type: String, default: 'default' }, // default | onDark
})
</script>

<template>
  <div class="lang-switch" :class="{ 'lang-switch-on-dark': variant === 'onDark' }">
    <button type="button" :class="{ active: lang === 'id' }" @click="setLang('id')">ID</button>
    <button type="button" :class="{ active: lang === 'en' }" @click="setLang('en')">EN</button>
  </div>
</template>

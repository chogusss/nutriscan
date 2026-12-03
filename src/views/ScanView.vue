<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { createFoodScan, recordActivity, uploadImage } from '@/services/data'
import { apiRequest } from '@/lib/api'
import { showError } from '@/lib/toast'
import AppIcon from '@/components/AppIcon.vue'

const { t, lang } = useI18n()
const auth = useAuthStore()
const router = useRouter()

const tab = ref('photo') // photo | text
const previewUrl = ref('')
const file = ref(null)
const note = ref('')
const textInput = ref('')
const dragOver = ref(false)
const analyzing = ref(false)

const fileInput = ref(null)
const cameraInput = ref(null)

const canAnalyze = computed(() => (tab.value === 'photo' ? !!file.value : textInput.value.trim().length >= 3))

function pickFile(event) {
  const selected = event.target.files?.[0]
  if (selected) setFile(selected)
}

function setFile(selected) {
  if (!selected.type.startsWith('image/')) {
    showError('Please choose an image file.')
    return
  }
  file.value = selected
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
  previewUrl.value = URL.createObjectURL(selected)
}

function onDrop(event) {
  dragOver.value = false
  const dropped = event.dataTransfer?.files?.[0]
  if (dropped) setFile(dropped)
}

function readBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = String(reader.result || '')
      resolve(result.split(',')[1] || '')
    }
    reader.onerror = () => reject(new Error('Failed to read the image file.'))
    reader.readAsDataURL(blob)
  })
}

async function analyze() {
  if (!auth.user || !canAnalyze.value) return
  analyzing.value = true
  try {
    const body = { mode: tab.value, language: lang.value }
    let imagePath = null

    if (tab.value === 'photo') {
      body.imageBase64 = await readBase64(file.value)
      body.mimeType = file.value.type || 'image/jpeg'
      body.note = note.value
      try {
        imagePath = await uploadImage(file.value, 'foods')
      } catch {
        imagePath = null
      }
    } else {
      body.text = textInput.value.trim()
    }

    const response = await apiRequest('/api/analyze', { method: 'POST', body })
    const data = response.data

    const scan = await createFoodScan(auth.user.id, {
      image_path: imagePath,
      input_text: tab.value === 'text' ? textInput.value.trim() : note.value || null,
      provider_used: data.provider_used || 'mock',
      model_used: data.model_used || null,
      is_mock: !!data.is_mock,
      raw_response: data.raw_response || null,
      parsed_result: data.parsed,
      status: 'completed',
    })

    void recordActivity(auth.user.id, 'scan', 'Scan AI makanan')
    router.push({ name: 'scan-result', params: { id: scan.id } })
  } catch (err) {
    showError(err.message)
  } finally {
    analyzing.value = false
  }
}
</script>

<template>
  <div class="page">
    <div class="page-header">
      <div>
        <h1>{{ t('scan_title') }}</h1>
        <p class="page-sub">{{ t('scan_subtitle') }}</p>
      </div>
      <span class="badge badge-accent">
        <AppIcon name="sparkle" :size="13" />
        {{ t('ai_vision') }}
      </span>
    </div>

    <div class="segmented">
      <button type="button" :class="{ active: tab === 'photo' }" @click="tab = 'photo'">{{ t('scan_photo_tab') }}</button>
      <button type="button" :class="{ active: tab === 'text' }" @click="tab = 'text'">{{ t('scan_text_tab') }}</button>
    </div>

    <div class="scan-grid">
      <section class="card">
        <div class="card-body">
          <template v-if="tab === 'photo'">
            <div
              v-if="!previewUrl"
              class="dropzone"
              :class="{ dragover: dragOver }"
              @click="fileInput?.click()"
              @dragover.prevent="dragOver = true"
              @dragleave.prevent="dragOver = false"
              @drop.prevent="onDrop"
            >
              <AppIcon name="upload" :size="30" />
              <p style="margin: 10px 0 0; font-weight: 700">{{ t('scan_dropzone') }}</p>
              <div class="inline" style="justify-content: center; margin-top: 14px">
                <button type="button" class="btn btn-secondary btn-sm" @click.stop="cameraInput?.click()">
                  <AppIcon name="camera" :size="15" />
                  {{ t('device_camera') }}
                </button>
                <button type="button" class="btn btn-secondary btn-sm" @click.stop="fileInput?.click()">
                  <AppIcon name="upload" :size="15" />
                  {{ t('scan_upload') }}
                </button>
              </div>
            </div>

            <div v-else>
              <img :src="previewUrl" alt="preview" class="scan-preview" />
              <div class="inline" style="margin-top: 12px">
                <button type="button" class="btn btn-secondary btn-sm" @click="fileInput?.click()">{{ t('edit') }}</button>
                <button type="button" class="btn btn-soft btn-sm" @click="previewUrl = ''; file = null">
                  <AppIcon name="x" :size="14" /> {{ t('delete') }}
                </button>
              </div>
            </div>

            <div class="field" style="margin-top: 16px; margin-bottom: 0">
              <label class="field-label" for="note">{{ t('scan_note_label') }}</label>
              <textarea id="note" v-model="note" class="textarea" :placeholder="t('scan_note_placeholder')" />
            </div>
          </template>

          <template v-else>
            <div class="field" style="margin-bottom: 0">
              <label class="field-label" for="desc">{{ t('meal_description') }}</label>
              <textarea
                id="desc"
                v-model="textInput"
                class="textarea"
                style="min-height: 140px"
                :placeholder="t('scan_text_placeholder')"
              />
            </div>
          </template>

          <input ref="fileInput" type="file" accept="image/*" hidden @change="pickFile" />
          <input ref="cameraInput" type="file" accept="image/*" capture="environment" hidden @change="pickFile" />
        </div>
      </section>

      <section class="card">
        <div class="card-body stack">
          <div class="alert">
            <AppIcon name="info" :size="15" /> {{ t('scan_disclaimer') }}
          </div>

          <button type="button" class="btn btn-primary btn-block" :disabled="!canAnalyze || analyzing" @click="analyze">
            <AppIcon name="sparkle" :size="16" />
            {{ analyzing ? t('scan_analyzing') : t('scan_analyze_btn') }}
          </button>

          <div v-if="analyzing" class="stack-sm">
            <div class="skeleton" style="height: 14px; width: 100%" />
            <div class="skeleton" style="height: 14px; width: 80%" />
            <div class="skeleton" style="height: 14px; width: 60%" />
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.dropzone {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 240px;
  color: var(--muted);
}
</style>

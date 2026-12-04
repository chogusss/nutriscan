<script setup>
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { createFoodScan, recordActivity, uploadImage } from '@/services/data'
import { apiRequest } from '@/lib/api'
import { showError } from '@/lib/toast'
import AppIcon from '@/components/AppIcon.vue'
import Mascot from '@/components/Mascot.vue'

const { t, lang } = useI18n()
const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const tab = ref(route.query.mode === 'text' ? 'text' : 'photo') // photo | text
const previewUrl = ref('')
const file = ref(null)
const note = ref('')
const textInput = ref('')
const dragOver = ref(false)
const analyzing = ref(false)

const fileInput = ref(null)
const cameraInput = ref(null)
const videoEl = ref(null)

const cameraActive = ref(false)
const cameraError = ref('')
let stream = null

const canAnalyze = computed(() => (tab.value === 'photo' ? !!file.value : textInput.value.trim().length >= 3))

function setTab(next) {
  if (tab.value === next) return
  if (next === 'text') stopCamera()
  tab.value = next
}

function pickFile(event) {
  const selected = event.target.files?.[0]
  if (selected) setFile(selected)
  event.target.value = ''
}

function setFile(selected) {
  if (!selected.type.startsWith('image/')) {
    showError(t('scan_no_image'))
    return
  }
  stopCamera()
  file.value = selected
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
  previewUrl.value = URL.createObjectURL(selected)
}

function retake() {
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
  previewUrl.value = ''
  file.value = null
}

function onDrop(event) {
  dragOver.value = false
  const dropped = event.dataTransfer?.files?.[0]
  if (dropped) setFile(dropped)
}

async function startCamera() {
  cameraError.value = ''
  if (!navigator.mediaDevices?.getUserMedia) {
    cameraError.value = t('camera_unsupported')
    return
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment' },
      audio: false,
    })
    cameraActive.value = true
    await nextTick()
    if (videoEl.value) {
      videoEl.value.srcObject = stream
      await videoEl.value.play().catch(() => {})
    }
  } catch {
    cameraError.value = t('camera_error')
    stopCamera()
  }
}

function stopCamera() {
  cameraActive.value = false
  if (stream) {
    for (const track of stream.getTracks()) track.stop()
    stream = null
  }
}

function capturePhoto() {
  const video = videoEl.value
  if (!video) return
  const canvas = document.createElement('canvas')
  canvas.width = video.videoWidth || 720
  canvas.height = video.videoHeight || 540
  const ctx = canvas.getContext('2d')
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
  canvas.toBlob(
    (blob) => {
      if (!blob) return
      const captured = new File([blob], `capture-${Date.now()}.jpg`, { type: 'image/jpeg' })
      stopCamera()
      setFile(captured)
    },
    'image/jpeg',
    0.9
  )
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
  if (!auth.user || !canAnalyze.value || analyzing.value) return
  stopCamera()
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

onBeforeUnmount(() => {
  stopCamera()
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
})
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
      <button type="button" :class="{ active: tab === 'photo' }" @click="setTab('photo')">
        <AppIcon name="camera" :size="14" /> {{ t('scan_photo_tab') }}
      </button>
      <button type="button" :class="{ active: tab === 'text' }" @click="setTab('text')">
        <AppIcon name="edit" :size="14" /> {{ t('scan_text_tab') }}
      </button>
    </div>

    <div class="scan-grid">
      <section class="card">
        <div class="card-body">
          <!-- Analyzing ---------------------------------------------------- -->
          <div v-if="analyzing" class="analyzing scan-analyzing-pulse">
            <Mascot mood="cheer" :size="120" />
            <h3 style="margin: 10px 0 4px; color: var(--forest)">{{ t('analyzing_meal') }}</h3>
            <p class="page-sub" style="margin: 0">{{ t('analyzing_hint') }}</p>
            <div class="stack-sm" style="width: 100%; max-width: 240px; margin-top: 14px">
              <div class="skeleton" style="height: 10px; width: 100%; border-radius: 20px" />
              <div class="skeleton" style="height: 10px; width: 75%; border-radius: 20px" />
              <div class="skeleton" style="height: 10px; width: 55%; border-radius: 20px" />
            </div>
          </div>

          <!-- Photo tab ---------------------------------------------------- -->
          <template v-else-if="tab === 'photo'">
            <!-- Live camera -->
            <div v-if="cameraActive">
              <div class="scan-stage-label">
                <span class="badge badge-accent">
                  <AppIcon name="camera" :size="12" /> {{ t('scan_camera_preview') }}
                </span>
              </div>
              <div class="camera-frame">
                <video ref="videoEl" playsinline muted autoplay />
                <div class="frame-corners" />
              </div>
              <div class="scan-actions">
                <button type="button" class="btn btn-primary" @click="capturePhoto">
                  <AppIcon name="camera" :size="15" /> {{ t('capture') }}
                </button>
                <button type="button" class="btn btn-secondary" @click="stopCamera">{{ t('retake') }}</button>
              </div>
            </div>

            <!-- Preview image -->
            <div v-else-if="previewUrl">
              <div class="camera-frame">
                <img :src="previewUrl" alt="preview" class="scan-preview" />
                <div class="frame-corners" />
              </div>
              <div class="scan-actions">
                <button type="button" class="btn btn-secondary" @click="retake">
                  <AppIcon name="refresh" :size="14" /> {{ t('retake') }}
                </button>
                <button type="button" class="btn btn-soft" @click="fileInput?.click()">
                  <AppIcon name="upload" :size="14" /> {{ t('upload_image') }}
                </button>
              </div>
            </div>

            <!-- Drop zone -->
            <div v-else>
              <div
                class="dropzone"
                :class="{ dragover: dragOver }"
                @click="fileInput?.click()"
                @dragover.prevent="dragOver = true"
                @dragleave.prevent="dragOver = false"
                @drop.prevent="onDrop"
              >
                <Mascot mood="happy" :size="100" />
                <p style="margin: 8px 0 0; font-weight: 700; color: var(--text); font-size: 0.95rem">
                  {{ t('scan_dropzone') }}
                </p>
                <p class="text-sm muted" style="margin: 4px 0 12px">
                  Drag & drop or click to browse
                </p>
                <div class="scan-actions" style="justify-content: center">
                  <button type="button" class="btn btn-primary btn-sm" @click.stop="startCamera">
                    <AppIcon name="camera" :size="14" /> {{ t('start_camera') }}
                  </button>
                  <button type="button" class="btn btn-secondary btn-sm" @click.stop="fileInput?.click()">
                    <AppIcon name="upload" :size="14" /> {{ t('scan_upload') }}
                  </button>
                  <button type="button" class="btn btn-soft btn-sm" @click.stop="cameraInput?.click()">
                    <AppIcon name="camera" :size="14" /> {{ t('scan_camera') }}
                  </button>
                </div>
                <p v-if="cameraError" class="scan-error">{{ cameraError }}</p>
              </div>
            </div>

            <div class="field" style="margin-top: 16px; margin-bottom: 0">
              <label class="field-label" for="note">{{ t('scan_note_label') }}</label>
              <textarea
                id="note"
                v-model="note"
                class="textarea"
                :placeholder="t('scan_note_placeholder')"
                style="min-height: 76px"
              />
            </div>
          </template>

          <!-- Text tab ---------------------------------------------------- -->
          <template v-else>
            <div class="field" style="margin-bottom: 0">
              <label class="field-label" for="desc">{{ t('meal_description') }}</label>
              <textarea
                id="desc"
                v-model="textInput"
                class="textarea"
                style="min-height: 180px"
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
          <!-- Mascot tip -->
          <div class="ai-tip">
            <Mascot mood="wink" :size="68" />
            <div>
              <strong style="display: block; margin-bottom: 4px; font-size: 0.9rem; color: var(--text)">
                {{ t('ai_vision') }}
              </strong>
              <span class="page-sub" style="margin: 0; font-size: 0.82rem">{{ t('analyzing_hint') }}</span>
            </div>
          </div>

          <!-- How it works steps -->
          <div class="scan-how-steps">
            <div v-for="(step, i) in [
              { icon: 'camera', text: t('how_step1') },
              { icon: 'sparkle', text: t('how_step2') },
              { icon: 'chart', text: t('how_step3') },
            ]" :key="i" class="scan-step-item">
              <span class="scan-step-num">{{ i + 1 }}</span>
              <AppIcon :name="step.icon" :size="14" style="color: var(--green); flex-shrink: 0" />
              <span class="text-sm" style="color: var(--text-soft)">{{ step.text }}</span>
            </div>
          </div>

          <div class="alert">
            <AppIcon name="info" :size="14" /> {{ t('scan_disclaimer') }}
          </div>

          <button
            type="button"
            class="btn btn-primary btn-block"
            :disabled="!canAnalyze || analyzing"
            style="padding: 13px 20px; font-size: 0.95rem"
            @click="analyze"
          >
            <AppIcon name="sparkle" :size="17" />
            {{ analyzing ? t('scan_analyzing') : t('scan_analyze_btn') }}
          </button>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.scan-stage-label {
  display: flex;
  justify-content: center;
  margin-bottom: 12px;
}

.scan-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 12px;
}

.scan-error {
  margin: 10px 0 0;
  font-size: 0.8rem;
  color: var(--coral);
  font-weight: 600;
}

.ai-tip {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 16px;
  border-radius: var(--radius);
  background: var(--green-light);
  border: 1px solid var(--green-muted);
}

.scan-how-steps {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.scan-step-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--surface-2);
}

.scan-step-num {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--green);
  color: white;
  font-size: 0.72rem;
  font-weight: 800;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
</style>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from '@/i18n'
import { defaultPreferences, getWellnessPreferences, saveWellnessPreferences } from '@/services/wellness'
import { showError, showSuccess } from '@/lib/toast'
import AppIcon from '@/components/AppIcon.vue'

const router = useRouter()
const { lang, t } = useI18n()
const tr = (id, en) => lang.value === 'en' ? en : id
const step = ref(0)
const loading = ref(true)
const loadError = ref('')
const saving = ref(false)
const form = ref({ ...defaultPreferences, allergies: [] })
const allergiesText = ref('')
const goals = computed(() => [
  { key:'balanced', icon:'heart', title:tr('Pola makan seimbang','Balanced eating'), desc:tr('Memahami dan membangun kebiasaan makan','Understand and build eating habits') },
  { key:'maintain', icon:'target', title:tr('Menjaga berat badan','Maintain weight'), desc:tr('Menjaga rutinitas yang sesuai kebutuhan','Maintain a sustainable routine') },
  { key:'lose', icon:'activity', title:tr('Mengelola penurunan berat badan','Manage weight loss'), desc:tr('Memantau perkembangan secara bertahap','Monitor gradual progress') },
  { key:'gain', icon:'chart', title:tr('Mengelola kenaikan berat badan','Manage weight gain'), desc:tr('Memantau kecukupan asupan','Monitor adequate intake') },
  { key:'fitness', icon:'flame', title:tr('Mendukung aktivitas fisik','Support physical activity'), desc:tr('Menyesuaikan nutrisi dengan aktivitas','Match nutrition to activity') },
])
const diets = computed(() => [
  ['none',tr('Tidak ada preferensi','No preference')], ['vegetarian','Vegetarian'], ['vegan','Vegan'], ['pescatarian','Pescatarian'], ['halal','Halal'], ['other',tr('Lainnya','Other')],
])
const titles = computed(() => [tr('Apa tujuan kesehatan Anda?','What is your wellness goal?'),tr('Sesuaikan preferensi makanan','Personalize your food preferences'),tr('Privasi dan pengingat','Privacy and reminders')])
const progress = computed(() => (step.value + 1) / 3 * 100)

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    form.value = await getWellnessPreferences()
    allergiesText.value = form.value.allergies.join(', ')
  } catch (err) {
    loadError.value = tr('Preferensi tidak dapat dimuat. Pastikan migrasi database telah diterapkan.','Preferences could not be loaded. Verify that the database migration has been applied.')
  } finally { loading.value = false }
}

async function finish() {
  if (saving.value || loadError.value || loading.value) return
  saving.value = true
  try {
    await saveWellnessPreferences({ ...form.value, allergies: allergiesText.value.split(',').map(x=>x.trim()).filter(Boolean), onboarding_completed: true })
    showSuccess(tr('Preferensi berhasil disimpan.','Preferences saved.'))
    router.push({ name:'dashboard' })
  } catch (err) { showError(err.message) }
  finally { saving.value = false }
}
onMounted(load)
</script>

<template>
  <div class="page onboarding-page">
    <div class="page-header"><div><span class="eyebrow">NUTRISCAN AI / PERSONALIZATION</span><h1>{{ tr('Personalisasi kesehatan','Wellness personalization') }}</h1><p class="page-sub">{{ tr('Atur pengalaman NutriScan sesuai kebutuhan Anda. Semua preferensi dapat diubah kembali.','Customize your NutriScan experience. Preferences can be changed later.') }}</p></div><RouterLink :to="{name:'dashboard'}" class="btn btn-secondary">{{ tr('Nanti saja','Skip for now') }}</RouterLink></div>
    <div v-if="loading" class="card card-body" role="status">{{ t('loading') }}</div>
    <div v-else-if="loadError" class="card card-body stack"><div class="alert alert-danger">{{ loadError }}</div><button class="btn btn-secondary" @click="load">{{ tr('Coba lagi','Retry') }}</button></div>
    <div v-else class="onboarding-layout">
      <aside class="card card-body onboarding-aside"><div class="onboard-symbol"><AppIcon name="heart" :size="28" /></div><h2>{{ tr('Profil kesehatan Anda','Your wellness profile') }}</h2><p class="muted">{{ tr('Tiga langkah sederhana untuk menyesuaikan aplikasi dengan kebutuhan Anda.','Three simple steps to personalize your experience.') }}</p><div v-for="(title,i) in titles" :key="i" class="onboard-stage" :class="{active:i===step,done:i<step}"><span class="stage-number"><AppIcon v-if="i<step" name="check" :size="14" /><template v-else>{{ i+1 }}</template></span><span>{{ title }}</span></div></aside>
      <section class="card card-body onboarding-main">
        <div class="spread"><span class="badge">{{ tr('Langkah','Step') }} {{step+1}}/3</span><span class="note">{{Math.round(progress)}}%</span></div><div class="progress"><div class="progress-bar" :style="{width:progress+'%'}" /></div>
        <h2>{{ titles[step] }}</h2>
        <form class="stack" @submit.prevent="step<2 ? step++ : finish()">
          <template v-if="step===0"><div class="goal-options"><button v-for="goal in goals" :key="goal.key" type="button" class="goal-option" :class="{selected:form.health_goal===goal.key}" :aria-pressed="form.health_goal===goal.key" @click="form.health_goal=goal.key"><span class="goal-icon"><AppIcon :name="goal.icon" :size="20" /></span><span class="goal-text"><strong>{{goal.title}}</strong><small>{{goal.desc}}</small></span><span class="goal-radio" /></button></div><p class="note">{{tr('Pemilihan tujuan tidak otomatis menetapkan defisit atau surplus kalori. Target nutrisi dapat diatur secara terpisah.','Choosing a goal does not automatically prescribe a calorie deficit or surplus. Nutrition targets can be configured separately.')}}</p></template>
          <template v-else-if="step===1"><label class="field"><span class="field-label">{{tr('Preferensi diet','Diet preference')}}</span><select v-model="form.diet_type" class="select"><option v-for="diet in diets" :key="diet[0]" :value="diet[0]">{{diet[1]}}</option></select></label><label class="field"><span class="field-label">{{tr('Alergi makanan (opsional)','Food allergies (optional)')}}</span><input v-model="allergiesText" class="input" maxlength="1500" :placeholder="tr('Contoh: kacang, susu, telur','Example: peanuts, milk, eggs')" /><small class="note">{{tr('Pisahkan dengan koma. AI tidak dapat menjamin makanan bebas alergen.','Separate with commas. AI cannot guarantee allergen safety.')}}</small></label><label class="field"><span class="field-label">{{tr('Preferensi tambahan','Additional preferences')}}</span><textarea v-model="form.food_preferences" maxlength="1500" class="textarea" :placeholder="tr('Makanan yang disukai atau dihindari','Foods you prefer or avoid')" /></label><label class="field"><span class="field-label">{{tr('Target berat badan (kg, opsional)','Target weight (kg, optional)')}}</span><input v-model.number="form.target_weight_kg" type="number" min="1" max="500" step="0.1" class="input" /></label></template>
          <template v-else><div class="preference-box"><label class="checkbox-row"><input v-model="form.meal_reminders_enabled" type="checkbox" /><strong>{{tr('Pengingat waktu makan','Meal reminders')}}</strong></label><div v-if="form.meal_reminders_enabled" class="grid grid-3"><label v-for="item in [['breakfast_time','meal_breakfast'],['lunch_time','meal_lunch'],['dinner_time','meal_dinner']]" :key="item[0]" class="field"><span class="field-label">{{t(item[1])}}</span><input v-model="form[item[0]]" type="time" class="input" required /></label></div></div><div class="preference-box"><label class="checkbox-row"><input v-model="form.diary_reminder_enabled" type="checkbox" /><strong>{{tr('Pengingat pencatatan makanan','Food diary reminder')}}</strong></label><input v-if="form.diary_reminder_enabled" v-model="form.diary_reminder_time" type="time" class="input" required /></div><p class="note">{{tr('Jadwal disimpan sebagai preferensi. Pengiriman pengingat bergantung pada dukungan browser dan layanan pengingat aplikasi.','Schedules are saved as preferences. Reminder delivery depends on browser support and the app reminder service.')}}</p><div class="preference-box"><label class="checkbox-row"><input v-model="form.ai_context_consent" type="checkbox" /><strong>{{tr('Izinkan personalisasi AI','Allow AI personalization')}}</strong></label><p class="note">{{tr('Jika diaktifkan, asisten AI dapat menggunakan preferensi diet dan tujuan kesehatan untuk menyusun respons. Data tersebut dapat dikirim ke penyedia AI saat menggunakan fitur terkait.','When enabled, the AI assistant may use dietary preferences and wellness goals to tailor responses. This information may be sent to the AI provider when using the relevant feature.')}}</p></div><div class="alert"><AppIcon name="lock" :size="18" />{{tr('Personalisasi AI bersifat opsional dan bukan pengganti konsultasi tenaga kesehatan.','AI personalization is optional and does not replace professional healthcare advice.')}}</div></template>
          <div class="spread onboarding-actions"><button v-if="step>0" type="button" class="btn btn-secondary" :disabled="saving" @click="step--">{{tr('Kembali','Back')}}</button><span v-else /><button type="submit" class="btn btn-primary" :disabled="saving">{{saving?t('loading'):step===2?tr('Simpan preferensi','Save preferences'):tr('Lanjutkan','Continue')}} <AppIcon name="forward" :size="16" /></button></div>
        </form>
      </section>
    </div>
  </div>
</template>

<style scoped>
.onboarding-page{max-width:1140px}.onboarding-layout{display:grid;grid-template-columns:minmax(0,290px) minmax(0,1fr);gap:22px;align-items:start}.onboarding-aside,.onboarding-main{display:flex;flex-direction:column;gap:18px;padding:26px}.onboard-symbol{display:grid;place-items:center;width:56px;height:56px;border-radius:16px;background:var(--pale);color:var(--navy)}.onboarding-aside p{font-size:.85rem}.onboard-stage{display:flex;align-items:center;gap:12px;padding:10px;border-radius:10px;color:var(--muted);font-size:.83rem}.onboard-stage.active{background:var(--pale);color:var(--navy);font-weight:700}.stage-number{display:grid;place-items:center;width:29px;height:29px;flex-shrink:0;border:1px solid var(--border);border-radius:50%;font-weight:700}.active .stage-number,.done .stage-number{background:var(--charcoal);color:white;border-color:transparent}.goal-options{display:grid;gap:10px}.goal-option{display:flex;align-items:center;gap:13px;padding:15px;text-align:left;color:var(--text);background:var(--surface);border:1px solid var(--border);border-radius:12px;cursor:pointer}.goal-option.selected{border-color:var(--accent);background:var(--pale-2)}.goal-icon{width:42px;height:42px;border-radius:12px;background:var(--pale);color:var(--navy);display:grid;place-items:center;flex-shrink:0}.goal-text{flex:1;display:flex;flex-direction:column;gap:3px}.goal-text small{font-size:.75rem;color:var(--muted)}.goal-radio{width:18px;height:18px;border-radius:50%;border:2px solid var(--border-strong);flex-shrink:0}.selected .goal-radio{border:5px solid var(--accent)}.preference-box{padding:16px;border:1px solid var(--border);border-radius:12px;display:flex;flex-direction:column;gap:12px}.preference-box .field{margin:0}.onboarding-actions{padding-top:16px;border-top:1px solid var(--border)}@media(max-width:850px){.onboarding-layout{grid-template-columns:1fr}.onboarding-aside{display:none}.onboarding-main{padding:18px}}
/* Responsive feature layout */
@media screen and (max-width:767px){.onboarding-layout{grid-template-columns:minmax(0,1fr)}.onboarding-layout>*{min-width:0;max-width:100%}}
</style>

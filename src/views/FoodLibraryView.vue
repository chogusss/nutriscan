<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { createFoodLog } from '@/services/data'
import { listFavoriteFoods, saveFavoriteFood, removeFavoriteFood } from '@/services/wellness'
import { showError, showSuccess } from '@/lib/toast'
import AppIcon from '@/components/AppIcon.vue'
import BarcodeScanner from '@/components/BarcodeScanner.vue'

const { lang,t }=useI18n()
const auth=useAuthStore()
const tr=(id,en)=>lang.value==='en'?en:id
const nutrients=['calories','protein','carbohydrates','fat','fiber','sugar','sodium']
const units={calories:'kcal',protein:'g',carbohydrates:'g',fat:'g',fiber:'g',sugar:'g',sodium:'mg'}
const meals=['breakfast','lunch','dinner','snack']
const foods=ref([]),query=ref(''),barcode=ref(''),loading=ref(true),saving=ref(false),searching=ref(false),error=ref(''),lookupError=ref(''),product=ref(null),editor=ref(false),logEditor=ref(false),selectedFood=ref(null),meal=ref('lunch'),portion=ref(100)
const blank=()=>({food_name:'',portion:100,portion_unit:'gram',calories:'',protein:'',carbohydrates:'',fat:'',fiber:'',sugar:'',sodium:'',source:'manual',source_ref:null,is_ai_estimate:false})
const form=ref(blank())
const scannerOpen=ref(false)

async function onBarcodeDetected(code){
  scannerOpen.value=false
  barcode.value=code
  await lookup()
}
const filtered=computed(()=>foods.value.filter(f=>f.food_name.toLowerCase().includes(query.value.toLowerCase().trim())))
const format=n=>Number(n||0).toLocaleString(lang.value==='en'?'en-US':'id-ID',{maximumFractionDigits:1})
const scaled=computed(()=>{if(!selectedFood.value)return {};const ratio=Number(portion.value)/Number(selectedFood.value.portion);return Object.fromEntries(nutrients.map(k=>[k,Math.round(Number(selectedFood.value[k])*ratio*100)/100]))})

async function load(){loading.value=true;error.value='';try{foods.value=await listFavoriteFoods()}catch(err){error.value=err.message}finally{loading.value=false}}
function addManual(){form.value=blank();editor.value=true}
async function lookup(){
  if(searching.value)return
  const code=barcode.value.trim()
  product.value=null;lookupError.value=''
  if(!/^\d{8,14}$/.test(code)){lookupError.value=tr('Masukkan barcode numerik 8–14 digit.','Enter an 8–14 digit barcode.');return}
  searching.value=true
  const controller=new AbortController()
  const timeout=setTimeout(()=>controller.abort(),12000)
  try{
    const url=`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=code,product_name,brands,nutriments,serving_size,allergens_tags`
    const response=await fetch(url,{signal:controller.signal})
    if(!response.ok)throw new Error(tr('Produk tidak ditemukan atau layanan sedang tidak tersedia.','Product not found or service unavailable.'))
    const data=await response.json()
    if(data.status!==1||!data.product?.product_name)throw new Error(tr('Produk belum tersedia dalam katalog. Tambahkan secara manual.','Product is not in the catalog. Add it manually.'))
    const p=data.product,n=p.nutriments||{}
    const valid=x=>x!==null&&x!==undefined&&x!==''&&Number.isFinite(Number(x))&&Number(x)>=0
    const val=x=>valid(x)?Number(x):null
    product.value={...blank(),food_name:String(p.product_name).slice(0,180),brand:p.brands||'',portion:100,portion_unit:'gram',calories:val(n['energy-kcal_100g']),protein:val(n.proteins_100g),carbohydrates:val(n.carbohydrates_100g),fat:val(n.fat_100g),fiber:val(n.fiber_100g),sugar:val(n.sugars_100g),sodium:valid(n.sodium_100g)?Number(n.sodium_100g)*1000:null,source:'open_food_facts',source_ref:code,allergens:p.allergens_tags||[]}
  }catch(err){lookupError.value=err.name==='AbortError'?tr('Pencarian melebihi batas waktu.','Search timed out.'):err.message}
  finally{clearTimeout(timeout);searching.value=false}
}
function useProduct(){if(!product.value)return;form.value={...product.value};editor.value=true}
async function save(){
  if(saving.value)return
  if(nutrients.some(k=>form.value[k]===null||form.value[k]===''||!Number.isFinite(Number(form.value[k]))||Number(form.value[k])<0)){showError(tr('Lengkapi nilai nutrisi berdasarkan label. Jangan menganggap data yang belum diketahui sebagai nol.','Complete nutrition values using the label. Do not treat unknown values as zero.'));return}
  saving.value=true
  try{const row=await saveFavoriteFood(form.value);foods.value.unshift(row);editor.value=false;showSuccess(t('save_success'))}catch(err){showError(err.message)}finally{saving.value=false}
}
async function remove(food){if(saving.value||!window.confirm(tr('Hapus makanan favorit ini?','Remove this favorite food?')))return;saving.value=true;try{await removeFavoriteFood(food.id);foods.value=foods.value.filter(f=>f.id!==food.id);showSuccess(t('delete_success'))}catch(err){showError(err.message)}finally{saving.value=false}}
function openLog(food){selectedFood.value=food;portion.value=Number(food.portion);logEditor.value=true}
async function logFood(){
  if(saving.value||!auth.user||!selectedFood.value||!Number.isFinite(Number(portion.value))||Number(portion.value)<=0||Number(portion.value)>5000)return
  saving.value=true
  try{await createFoodLog(auth.user.id,{food_name:selectedFood.value.food_name,meal_type:meal.value,portion:Number(portion.value),portion_unit:selectedFood.value.portion_unit,...scaled.value,description:tr('Dari pustaka makanan','From food library'),is_ai_estimate:selectedFood.value.is_ai_estimate,logged_at:new Date().toISOString()});logEditor.value=false;showSuccess(tr('Ditambahkan ke Food Diary.','Added to Food Diary.'))}catch(err){showError(err.message)}finally{saving.value=false}
}
onMounted(load)
</script>

<template>
<div class="page library-page">
  <div class="page-header"><div><span class="eyebrow">NUTRISCAN / FOOD LIBRARY</span><h1>{{tr('Pustaka makanan','Food library')}}</h1><p class="page-sub">{{tr('Simpan makanan yang sering dikonsumsi dan cari informasi produk kemasan.','Save frequently eaten foods and look up packaged products.')}}</p></div><button class="btn btn-primary" :disabled="loading||saving||!!error" @click="addManual"><AppIcon name="plus" :size="18" />{{tr('Tambah makanan','Add food')}}</button></div>
  <section class="library-hero"><div class="library-hero-icon"><AppIcon name="scan" :size="32" /></div><div class="stack-sm"><h2>{{tr('Cari produk dengan barcode','Find a product by barcode')}}</h2><p>{{tr('Masukkan angka di bawah barcode pada kemasan makanan atau minuman.','Enter the digits below the barcode on your food or drink packaging.')}}</p><div class="barcode-camera-actions"><button type="button" class="btn btn-secondary" :disabled="searching||scannerOpen" @click="scannerOpen=true"><AppIcon name="camera" :size="18" />{{tr('Pindai dengan kamera','Scan with camera')}}</button></div><BarcodeScanner v-if="scannerOpen" @detected="onBarcodeDetected" @close="scannerOpen=false" /><form class="barcode-form" @submit.prevent="scannerOpen=false;lookup()"><input v-model="barcode" inputmode="numeric" maxlength="14" class="input" placeholder="899xxxxxxxxxx" :aria-label="tr('Nomor barcode','Barcode number')" required /><button class="btn btn-primary" :disabled="searching||scannerOpen" type="submit"><AppIcon name="search" :size="16" />{{searching?t('loading'):tr('Cari produk','Find product')}}</button></form><p class="note">{{tr('Sumber: Open Food Facts. Data berasal dari katalog publik dan perlu diperiksa dengan label kemasan.','Source: Open Food Facts. Public catalog information should be checked against the packaging label.')}}</p></div></section>
  <div v-if="lookupError" class="alert alert-warn" role="alert">{{lookupError}}</div>
  <section v-if="product" class="card card-body stack"><div class="spread"><span class="badge">Open Food Facts</span><button class="icon-bubble" @click="product=null" :aria-label="t('cancel')"><AppIcon name="x" :size="16" /></button></div><h2>{{product.food_name}}</h2><span class="muted">{{product.brand}} · 100 g</span><div class="grid grid-4"><div v-for="key in nutrients" :key="key" class="library-nutrient"><span class="note">{{t(key)}}</span><strong>{{product[key]==null?'—':format(product[key])+' '+units[key]}}</strong></div></div><div v-if="product.allergens.length" class="alert alert-warn">{{tr('Alergen tercatat:','Listed allergens:')}} {{product.allergens.join(', ')}}</div><p class="note">{{tr('Informasi alergen mungkin tidak lengkap. Selalu periksa label asli. Tanda — berarti data belum tersedia.','Allergen information may be incomplete. Always check the original label. A dash indicates missing data.')}}</p><div class="inline"><button class="btn btn-primary" :disabled="loading||!!error" @click="useProduct"><AppIcon name="check" :size="16" />{{tr('Tinjau dan simpan','Review and save')}}</button><a :href="'https://world.openfoodfacts.org/product/'+product.source_ref" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">{{tr('Lihat sumber','View source')}}</a></div></section>
  <div class="page-header"><div><h2>{{tr('Makanan favorit','Favorite foods')}}</h2><p class="page-sub">{{foods.length}} {{tr('makanan tersimpan','saved foods')}}</p></div><div class="search-pill"><AppIcon name="search" :size="17" /><input v-model="query" type="search" :placeholder="t('search_food_placeholder')" :aria-label="t('search_food_placeholder')" /></div></div>
  <div v-if="loading" class="card card-body" role="status">{{t('loading')}}</div>
  <div v-else-if="error" class="card card-body stack"><div class="alert alert-danger">{{error}}</div><button class="btn btn-secondary" @click="load">{{tr('Coba lagi','Retry')}}</button></div>
  <div v-else-if="!filtered.length" class="card library-empty"><AppIcon name="bowl" :size="44" /><h3>{{query?tr('Makanan tidak ditemukan','No matching foods'):tr('Belum ada makanan favorit','No favorite foods yet')}}</h3><p class="muted">{{tr('Tambahkan makanan secara manual atau melalui pencarian barcode.','Add food manually or use barcode lookup.')}}</p><button v-if="!query" class="btn btn-primary" @click="addManual">{{tr('Tambah makanan','Add food')}}</button></div>
  <div v-else class="favorite-grid"><article v-for="food in filtered" :key="food.id" class="card favorite-card"><div class="spread"><span class="favorite-icon"><AppIcon name="bowl" :size="24" /></span><button class="icon-bubble" :disabled="saving" :aria-label="t('delete')" @click="remove(food)"><AppIcon name="trash" :size="16" /></button></div><h3>{{food.food_name}}</h3><span class="note">{{food.portion}} {{food.portion_unit}} · {{food.source==='open_food_facts'?'Open Food Facts':tr('Manual','Manual')}}</span><div class="favorite-kcal"><strong>{{format(food.calories)}}</strong> kcal</div><div class="favorite-macros"><div v-for="key in ['protein','carbohydrates','fat']" :key="key"><span>{{t(key)}}</span><strong>{{format(food[key])}} g</strong></div></div><button class="btn btn-primary btn-block" :disabled="saving" @click="openLog(food)"><AppIcon name="plus" :size="16" />{{tr('Catat makanan','Log food')}}</button></article></div>
  <Teleport to="body"><div v-if="editor" class="modal-overlay" @click.self="!saving&&(editor=false)"><section class="modal-box" role="dialog" aria-modal="true" aria-labelledby="food-editor-title"><div class="modal-header"><h2 id="food-editor-title">{{tr('Simpan makanan favorit','Save favorite food')}}</h2><button class="icon-bubble" :disabled="saving" @click="editor=false" :aria-label="t('cancel')"><AppIcon name="x" :size="18" /></button></div><form class="stack" @submit.prevent="save"><label class="field"><span class="field-label">{{t('food_name')}}</span><input v-model="form.food_name" class="input" maxlength="180" required /></label><div class="form-row"><label class="field"><span class="field-label">{{t('portion')}}</span><input v-model.number="form.portion" type="number" class="input" min="0.01" max="5000" step="0.01" required /></label><label class="field"><span class="field-label">{{t('portion_unit')}}</span><select v-model="form.portion_unit" class="select"><option value="gram">g</option><option value="ml">ml</option><option value="serving">{{tr('Porsi','Serving')}}</option><option value="piece">{{tr('Buah','Piece')}}</option></select></label></div><p class="note">{{tr('Isi nilai nutrisi untuk keseluruhan porsi berdasarkan label atau sumber terpercaya.','Enter nutrient values for the entire portion using the label or a reliable source.')}}</p><div class="form-row"><label v-for="key in nutrients" :key="key" class="field"><span class="field-label">{{t(key)}} ({{units[key]}})</span><input v-model.number="form[key]" type="number" class="input" min="0" max="1000000" step="0.01" required /></label></div><button class="btn btn-primary btn-block" :disabled="saving" type="submit">{{saving?t('loading'):t('save')}}</button></form></section></div><div v-if="logEditor&&selectedFood" class="modal-overlay" @click.self="!saving&&(logEditor=false)"><section class="modal-box" role="dialog" aria-modal="true" aria-labelledby="food-log-title"><div class="modal-header"><h2 id="food-log-title">{{tr('Catat makanan','Log food')}}</h2><button class="icon-bubble" :disabled="saving" @click="logEditor=false" :aria-label="t('cancel')"><AppIcon name="x" :size="18" /></button></div><form class="stack" @submit.prevent="logFood"><h3>{{selectedFood.food_name}}</h3><label class="field"><span class="field-label">{{t('portion')}} ({{selectedFood.portion_unit}})</span><input v-model.number="portion" type="number" class="input" min="0.01" max="5000" step="0.01" required /></label><label class="field"><span class="field-label">{{t('meal_time')}}</span><select v-model="meal" class="select"><option v-for="item in meals" :key="item" :value="item">{{t('meal_'+item)}}</option></select></label><div class="grid grid-2"><div v-for="key in nutrients.slice(0,4)" :key="key" class="library-nutrient"><span class="note">{{t(key)}}</span><strong>{{format(scaled[key])}} {{units[key]}}</strong></div></div><button class="btn btn-primary btn-block" :disabled="saving" type="submit">{{saving?t('loading'):tr('Simpan ke Food Diary','Save to Food Diary')}}</button></form></section></div></Teleport>
</div>
</template>

<style scoped>
.barcode-camera-actions{display:flex;gap:10px;align-items:center;margin:6px 0}.barcode-camera-actions .btn{min-height:42px}.barcode-form input{flex:1;min-width:0}@media(max-width:600px){.barcode-camera-actions .btn{width:100%;justify-content:center}}
.library-hero{display:flex;align-items:flex-start;gap:22px;padding:28px;border:1px solid var(--border);border-radius:20px;background:var(--pale-2)}.library-hero-icon,.favorite-icon{display:grid;place-items:center;flex-shrink:0;width:60px;height:60px;border-radius:16px;background:var(--charcoal);color:#fff}.library-hero>div:last-child{flex:1;min-width:0}.library-hero p{margin:0;color:var(--text-soft)}.barcode-form{display:flex;gap:10px;max-width:600px}.library-nutrient{display:flex;flex-direction:column;gap:5px;padding:13px;background:var(--surface-2);border-radius:10px;min-width:0}.library-nutrient strong{font-size:1.05rem}.favorite-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(245px,1fr));gap:18px}.favorite-card{padding:20px;display:flex;flex-direction:column;gap:12px}.favorite-card h3{overflow-wrap:anywhere}.favorite-icon{width:48px;height:48px;background:var(--pale);color:var(--navy);border-radius:13px}.favorite-kcal{color:var(--muted)}.favorite-kcal strong{font-size:1.9rem;letter-spacing:-.04em;color:var(--text)}.favorite-macros{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;padding:12px 0;border-block:1px solid var(--border)}.favorite-macros>div{display:flex;flex-direction:column;gap:4px}.favorite-macros span{font-size:.66rem;color:var(--muted);overflow-wrap:anywhere}.favorite-macros strong{font-size:.8rem}.library-empty{padding:42px 20px;display:flex;flex-direction:column;align-items:center;gap:12px;text-align:center}.library-empty>svg{color:var(--navy)}.modal-box .field{margin:0}@media(max-width:600px){.library-hero{padding:20px;flex-direction:column;gap:12px}.barcode-form{flex-direction:column}.favorite-grid{grid-template-columns:1fr}.library-page .search-pill{width:100%}}
/* Responsive feature layout */
@media screen and (max-width:767px){.favorite-grid{grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr))}.favorite-grid>*{min-width:0}.favorite-macros{grid-template-columns:repeat(3,minmax(0,1fr))}.barcode-form{max-width:100%}}
</style>

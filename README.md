# NutriScan AI — Web (Vue 3 + Supabase + Vercel)

Versi modern dari NutriScan AI: frontend **Vue 3 + Vite**, backend **Supabase** (Auth, Postgres + RLS, Storage), dan fungsi serverless di **Vercel** untuk integrasi AI. Repositori ini adalah root proyek (tidak menyertakan aplikasi PHP lama).

## Stack

- Vue 3 (Composition API) + Vite 5 + Vue Router 4 + Pinia 2
- Supabase: Auth, Postgres (RLS), Storage bucket `uploads`, RPC admin
- Vercel Serverless Functions (`api/`) untuk panggilan AI & reset password admin
- PWA (manifest + service worker) untuk offline shell & notifikasi hidrasi

## 1. Siapkan Supabase

1. Buat project baru di <https://supabase.com/dashboard>.
2. Buka **SQL Editor** lalu jalankan seluruh isi [`supabase/schema.sql`](supabase/schema.sql). Ini membuat tabel, trigger, RLS policy, RPC admin, dan bucket storage `uploads`.
3. Buka **Project Settings → API**, catat:
   - `Project URL` → `VITE_SUPABASE_URL` / `SUPABASE_URL`
   - `anon public key` → `VITE_SUPABASE_ANON_KEY`
   - `service_role key` → `SUPABASE_SERVICE_ROLE_KEY` (rahasia, hanya untuk server)
4. (Opsional) **Authentication → Providers → Email**: untuk mencoba cepat, matikan *Confirm email* agar user langsung aktif setelah daftar.
5. Jadikan diri Anda admin: setelah mendaftar di aplikasi, jalankan di SQL Editor:

   ```sql
   update public.profiles set role = 'admin' where email = 'email-anda@contoh.com';
   ```

## 2. Konfigurasi environment

Salin `.env.example` menjadi `.env` untuk pengembangan lokal.

| Variable | Dipakai di | Keterangan |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Browser | URL project Supabase |
| `VITE_SUPABASE_ANON_KEY` | Browser | Anon key (aman diekspos) |
| `SUPABASE_URL` | Server | URL project Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Server | **Rahasia** — hanya untuk reset password admin |
| `AI_PROVIDER` | Server | `openai_compatible` \| `custom` \| `mock` |
| `AI_API_URL` | Server | Endpoint chat completions provider |
| `AI_API_KEY` | Server | **Rahasia** — kosongkan untuk memakai mode Mock |
| `AI_MODEL` | Server | Contoh: `gpt-4o-mini` |
| `AI_API_FORMAT` | Server | `openai_compatible` \| `gemini_native` \| `anthropic_messages` \| `custom_json` |

> Scan AI otomatis berjalan di **Mock mode** bila `AI_API_KEY` kosong. Anda bisa mengisi kunci API lewat dashboard Vercel untuk mengaktifkan mode live tanpa mengubah kode.

## 3. Jalankan lokal

```bash
npm install
npm run dev          # http://localhost:5173
```

Fungsi serverless (`/api/*`) perlu emulator Vercel agar bisa diuji lokal:

```bash
npm i -g vercel
vercel dev           # menjalankan SPA + api/ di http://localhost:3000
```

`vite.config.js` sudah mem-proxy `/api` ke `http://localhost:3000` saat `vercel dev` aktif.

## 4. Deploy ke Vercel

1. Push proyek ini ke sebuah repositori Git (GitHub/GitLab/Bitbucket).
2. Di <https://vercel.com/new>, import repositori tersebut.
3. Biarkan **Root Directory** default (root repositori ini).
4. Framework preset terdeteksi otomatis sebagai **Vite** (`vercel.json` sudah menyetel `buildCommand`, `outputDirectory`, dan SPA rewrite).
5. Tambahkan **Environment Variables** (lihat tabel di atas) untuk Production & Preview.
6. Klik **Deploy**.

Setelah deploy, tambahkan URL produksi Anda ke **Supabase → Authentication → URL Configuration → Redirect URLs** agar konfirmasi email & reset password mengarah ke domain yang benar.

## Struktur

```
./
├── api/                 # Vercel serverless functions (analyze, ai-status, ai-test, admin-reset-password)
│   └── _lib/            # Helper AI, auth, config, katalog mock
├── public/              # Aset statis (manifest, sw.js, ikon, favicon)
├── src/
│   ├── components/      # AppShell, AdminShell, chart, modal, dsb.
│   ├── lib/             # supabase, api, datetime, theme, toast, water-reminder
│   ├── router/          # Definisi route + guard auth
│   ├── services/        # Lapisan data Supabase
│   ├── stores/          # Pinia (auth)
│   └── views/           # Halaman user & admin
├── supabase/schema.sql  # Skema + RLS + RPC + bucket storage
├── vercel.json
└── .env.example
```

## Build produksi

```bash
npm run build     # output ke dist/
npm run preview   # pratinjau hasil build
```

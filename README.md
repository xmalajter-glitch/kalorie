# Kalorik – AI PWA Sledovanie stravy pre iPhone

Moderná progresívna webová aplikácia (PWA) navrhnutá primárne pre inštaláciu na **iPhone** (cez Safari → Zdieľať → Pridať na plochu).

## Hlavné funkcie
- **AI skenovanie jedla z fotky cez bezpečný serverový endpoint (`/api/analyze`)**: Odfotíš jedlo (alebo vyberieš z galérie / popíšeš textom) a AI vypíše všetky rozpoznané produkty, ich približnú hmotnosť v gramoch, kalórie a makronutrienty (bielkoviny, sacharidy, tuky).
- **Skrytý API kľúč na serveri**: `GEMINI_API_KEY` (bez prefixu `VITE_`) zostáva výlučne na serveri a nikdy sa nedostane do prehliadača ani do JavaScript bundlu.
- **Okamžitá úprava váhy a položiek**: Po naskenovaní vieš upraviť gramáž každej potraviny (kalórie a makrá sa automaticky prepočítajú) alebo pridať/odobrať položky.
- **Neobmedzený počet jedál denne**: Primárne rozdelené na **Raňajky**, **Obed**, **Večera** a **Desiata / Iné jedlá**.
- **Kalendár a štatistiky**: Mesačný kalendár s farebným vyhodnotením cieľa pre každý deň, 7-dňový graf príjmu a možnosť dopísať/upraviť jedlá aj spätne.
- **Nastavenie denného cieľa**: Posuvník + presná hodnota kcal + vstavaná **BMR/TDEE kalkulačka** a ciele makronutrientov.
- **Cloud synchronizácia (Supabase Auth + Postgres RLS)**: Heslá sú bezpečne hashované v Supabase Auth a každý používateľ má prístup výhradne k vlastným jedlám a cieľom.

---

## 1. Spustenie na lokálnom počítači

1. Skopíruj `.env.example` do `.env.local` a doplň svoje kľúče:
   - `GEMINI_API_KEY` – serverový kľúč z [Google AI Studio](https://aistudio.google.com/apikey) (nikdy nejde do prehliadača)
   - `VITE_SUPABASE_URL` a `VITE_SUPABASE_ANON_KEY` – verejné údaje z tvojho projektu na [supabase.com](https://supabase.com)
2. Spusti:
   ```bash
   npm install
   npm run dev
   ```
   Aplikácia pobeží na `http://localhost:5173` (vrátane lokálneho serverového endpointu `POST /api/analyze`).

## 2. Databáza (Supabase)

1. V projekte na [supabase.com](https://supabase.com) otvor **SQL Editor → New Query**, vlož celý obsah [`supabase/schema.sql`](./supabase/schema.sql) a spusti ho (**Run**).
2. V **Authentication → Sign In / Providers → Email** môžeš vypnúť **Confirm email**, aby sa noví používatelia mohli prihlásiť okamžite.

## 3. Nasadenie na Vercel (HTTPS pre iPhone PWA)

1. Nahraj repozitár na GitHub a importuj ho na [vercel.com](https://vercel.com).
2. Vo **Vercel → Project Settings → Environment Variables** nastav:
   - `GEMINI_API_KEY` = tvoj Gemini API kľúč *(zostane výlučne na serveri pre `/api/analyze`)*
   - `GEMINI_MODEL` = `gemini-flash-latest`
   - `REQUIRE_AUTH_FOR_AI` = `true` *(voliteľné – ak chceš, aby AI skenovanie mohli používať len prihlásení používatelia)*
   - `VITE_SUPABASE_URL` = tvoja Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY` = tvoj Supabase Publishable Key
3. Po nasadení otvor svoju `https://...vercel.app` adresu v **Safari na iPhone** → ťukni na **Zdieľať** → **Pridať na plochu (Add to Home Screen)**.

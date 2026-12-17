-- ============================================================
-- Kalorik – Supabase Database Schema
-- Spusti tento skript v Supabase -> SQL Editor -> New Query
-- ============================================================

-- 1. Tabuľka profilov a denných cieľov používateľa
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  first_name text,
  last_name text,
  gender text,                        -- 'male' | 'female'
  age integer,
  height_cm integer,
  weight_kg numeric(5,1),
  target_weight_kg numeric(5,1),
  activity_level text,                -- 'sedentary' | 'light' | 'moderate' | 'active'
  daily_calorie_goal integer not null default 2100,
  protein_goal_g integer not null default 140,
  carbs_goal_g integer not null default 220,
  fat_goal_g integer not null default 70,
  theme text not null default 'system',
  updated_at timestamptz not null default now()
);

-- 2. Tabuľka zapísaných jedál (neobmedzený počet na deň)
create table if not exists public.meals (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  date text not null,                 -- formát YYYY-MM-DD (lokálny dátum)
  time text not null,                 -- formát HH:MM
  category text not null,             -- 'breakfast' | 'lunch' | 'dinner' | 'snack'
  custom_label text,                  -- voliteľný vlastný názov kategórie/jedla
  title text not null,                -- názov jedla (napr. "Kuracie prsia s ryžou")
  items jsonb not null default '[]'::jsonb, -- zoznam produktov [{id, name, weightG, calories, proteinG, carbsG, fatG, confidence}]
  total_calories integer not null default 0,
  total_protein_g numeric(8,1) not null default 0,
  total_carbs_g numeric(8,1) not null default 0,
  total_fat_g numeric(8,1) not null default 0,
  total_weight_g integer not null default 0,
  photo_thumb text,                   -- komprimovaný JPEG náhľad (data URL)
  ai_note text,                       -- poznámka z AI analýzy
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Index pre rýchle načítanie podľa používateľa a dátumu (kalendár)
create index if not exists meals_user_date_idx on public.meals (user_id, date desc);

-- 3. Zapnutie Row Level Security (RLS) – každý vidí len vlastné dáta
alter table public.profiles enable row level security;
alter table public.meals enable row level security;

-- Oprávnenia pre prihlásených používateľov (ochranu jednotlivých riadkov rieši RLS nižšie)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.meals to authenticated;

-- Politiky pre profiles
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- Politiky pre meals
drop policy if exists "Users can view own meals" on public.meals;
create policy "Users can view own meals"
  on public.meals for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own meals" on public.meals;
create policy "Users can insert own meals"
  on public.meals for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own meals" on public.meals;
create policy "Users can update own meals"
  on public.meals for update
  using (auth.uid() = user_id);

drop policy if exists "Users can delete own meals" on public.meals;
create policy "Users can delete own meals"
  on public.meals for delete
  using (auth.uid() = user_id);

-- 4. Automatické vytvorenie profilu po registrácii používateľa
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, first_name, last_name)
  values (
    new.id,
    new.raw_user_meta_data ->> 'first_name',
    new.raw_user_meta_data ->> 'last_name'
  )
  on conflict (id) do update set
    first_name = coalesce(excluded.first_name, public.profiles.first_name),
    last_name = coalesce(excluded.last_name, public.profiles.last_name);
  return new;
exception
  when others then
    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

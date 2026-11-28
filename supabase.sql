-- Previo : tables et dépôt de photos pour les landing pages.
-- À exécuter une fois dans l'éditeur SQL du projet Supabase « murmur ».
-- Le site écrit, il ne peut rien lire : aucune politique de lecture pour le rôle anon.

create table if not exists public.lp_leads (
  id uuid primary key,
  created_at timestamptz not null default now(),
  lp text not null check (lp in ('achat','sinistre')),
  session_id uuid,
  source text check (char_length(source) <= 80),
  prenom text not null check (char_length(prenom) between 1 and 80),
  telephone text check (char_length(telephone) <= 30),
  email text check (char_length(email) <= 160),
  code_postal text check (code_postal ~ '^\d{5}$'),
  reponses jsonb not null default '{}'::jsonb check (pg_column_size(reponses) < 20000),
  photos text[] not null default '{}' check (cardinality(photos) <= 3),
  consentement boolean not null check (consentement),
  navigateur text check (char_length(navigateur) <= 300),
  check (telephone is not null or email is not null)
);

create table if not exists public.lp_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  lp text not null check (lp in ('achat','sinistre')),
  session_id uuid,
  type text not null check (type in ('vue','etape_2','etape_3','demande','intention_appel')),
  source text check (char_length(source) <= 80),
  lead_id uuid,
  meta jsonb check (meta is null or pg_column_size(meta) < 2000)
);

alter table public.lp_leads enable row level security;
alter table public.lp_events enable row level security;

revoke all on public.lp_leads, public.lp_events from anon, authenticated;
grant insert on public.lp_leads, public.lp_events to anon;

drop policy if exists "lp_leads_insertion_publique" on public.lp_leads;
create policy "lp_leads_insertion_publique" on public.lp_leads for insert to anon with check (true);
drop policy if exists "lp_events_insertion_publique" on public.lp_events;
create policy "lp_events_insertion_publique" on public.lp_events for insert to anon with check (true);

-- Dépôt privé pour les photos : 5 Mo par fichier, images seulement.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lp-photos', 'lp-photos', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists "lp_photos_depot_public" on storage.objects;
create policy "lp_photos_depot_public" on storage.objects for insert to anon
  with check (bucket_id = 'lp-photos');

-- Lecture des résultats (depuis le tableau de bord Supabase) :
-- select lp, type, count(*) from public.lp_events group by 1, 2 order by 1, 2;
-- select created_at, lp, prenom, telephone, email, code_postal, reponses, photos from public.lp_leads order by created_at desc;

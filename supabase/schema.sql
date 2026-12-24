-- =====================================================================
-- Agenda Sacramental - Esquema dedicado (NO modifica el esquema public)
-- Ejecutar completo en: Supabase > SQL Editor > New query > Run
--
-- IMPORTANTE: Después de ejecutar este script, ve en Supabase a:
--   Project Settings > Data API (o API) > Exposed schemas
--   y agrega: agenda_sacramental
-- =====================================================================

create schema if not exists agenda_sacramental;

-- Permisos de acceso al esquema para PostgREST (anon / authenticated)
grant usage on schema agenda_sacramental to anon, authenticated, service_role;

-- ---------- 1. Unidades (Ramas / Barrios) ----------
create table if not exists agenda_sacramental.units (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  unit_code text not null,
  unit_type text not null default 'Rama' check (unit_type in ('Rama', 'Barrio')),
  stake_name text not null default '',
  city text,
  meeting_time text not null default '10:00',
  meeting_location text not null default '',
  sender_name text not null default 'Presidencia de Rama',
  default_country_code text not null default '+54',
  created_at timestamptz not null default now()
);

-- ---------- 2. Perfiles y aprobación de usuarios ----------
-- No se agrega ningún trigger sobre auth.users para no interferir con otros sistemas del proyecto.
create table if not exists agenda_sacramental.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null,
  calling text,
  unit_id text not null references agenda_sacramental.units(id) on delete restrict,
  role text not null default 'member' check (role in ('admin', 'member')),
  status text not null default 'pendiente' check (status in ('pendiente', 'aprobado', 'rechazado')),
  created_at timestamptz not null default now()
);

-- El primer usuario que se registre en el sistema queda automáticamente como admin aprobado
create or replace function agenda_sacramental.assign_first_admin()
returns trigger
language plpgsql
security definer
set search_path = agenda_sacramental
as $$
begin
  if not exists (select 1 from agenda_sacramental.profiles where role = 'admin') then
    new.role := 'admin';
    new.status := 'aprobado';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_first_admin on agenda_sacramental.profiles;
create trigger trg_first_admin
before insert on agenda_sacramental.profiles
for each row execute function agenda_sacramental.assign_first_admin();

-- ---------- 3. Miembros ----------
create table if not exists agenda_sacramental.members (
  id text primary key default gen_random_uuid()::text,
  unit_id text not null references agenda_sacramental.units(id) on delete cascade,
  name text not null,
  phone text not null default '',
  gender text not null default 'M' check (gender in ('M', 'F')),
  calling text not null default '',
  age_group text not null default 'Adulto' check (age_group in ('Adulto', 'Joven', 'Niño')),
  priesthood text not null default 'Ninguno'
    check (priesthood in ('Ninguno', 'Diácono', 'Maestro', 'Presbítero', 'Élder', 'Sumo Sacerdote')),
  active boolean not null default true,
  notes text,
  created_at timestamptz not null default now()
);

-- ---------- 4. Himnos ----------
create table if not exists agenda_sacramental.hymns (
  id text primary key default gen_random_uuid()::text,
  unit_id text not null references agenda_sacramental.units(id) on delete cascade,
  number int not null,
  title text not null,
  category text not null default 'General',
  created_at timestamptz not null default now()
);

-- ---------- 5. Temas ----------
create table if not exists agenda_sacramental.topics (
  id text primary key default gen_random_uuid()::text,
  unit_id text not null references agenda_sacramental.units(id) on delete cascade,
  title text not null,
  scripture text not null default '',
  category text not null default 'Doctrina',
  suggested_minutes int not null default 12,
  created_at timestamptz not null default now()
);

-- ---------- 6. Agendas sacramentales ----------
create table if not exists agenda_sacramental.agendas (
  id text primary key default gen_random_uuid()::text,
  unit_id text not null references agenda_sacramental.units(id) on delete cascade,
  date text not null,
  meeting_type text not null default 'regular_2'
    check (meeting_type in ('regular_2', 'regular_3', 'ayuno', 'visita_estaca', 'conferencia', 'especial')),
  custom_title text,
  theme text,
  start_time text not null default '10:00',
  roles jsonb not null default '{}'::jsonb,
  opening_prayer_id text,
  opening_prayer_name text not null default '',
  closing_prayer_id text,
  closing_prayer_name text not null default '',
  opening_hymn_id text,
  sacrament_hymn_id text,
  intermediate_hymn_id text,
  closing_hymn_id text,
  special_musical_number text,
  speakers jsonb not null default '[]'::jsonb,
  sacrament jsonb not null default '{}'::jsonb,
  announcements text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- 7. Asuntos de la rama / barrio ----------
create table if not exists agenda_sacramental.business (
  id text primary key default gen_random_uuid()::text,
  unit_id text not null references agenda_sacramental.units(id) on delete cascade,
  agenda_id text not null references agenda_sacramental.agendas(id) on delete cascade,
  type text not null default 'sostenimiento'
    check (type in ('sostenimiento', 'relevo', 'llamamiento', 'ordenacion', 'reconocimiento', 'anuncio')),
  member_id text,
  member_name text not null default '',
  organization text not null default '',
  position text not null default '',
  status text not null default 'pendiente' check (status in ('pendiente', 'presentado', 'pospuesto')),
  notes text,
  created_at timestamptz not null default now()
);

-- ---------- Índices ----------
create index if not exists idx_profiles_unit on agenda_sacramental.profiles(unit_id);
create index if not exists idx_members_unit on agenda_sacramental.members(unit_id);
create index if not exists idx_hymns_unit on agenda_sacramental.hymns(unit_id);
create index if not exists idx_topics_unit on agenda_sacramental.topics(unit_id);
create index if not exists idx_agendas_unit_date on agenda_sacramental.agendas(unit_id, date);
create index if not exists idx_business_unit on agenda_sacramental.business(unit_id);

-- ---------- Funciones auxiliares para RLS ----------
create or replace function agenda_sacramental.is_approved_member(target_unit_id text)
returns boolean
language sql
stable
security definer
set search_path = agenda_sacramental
as $$
  select exists (
    select 1
    from agenda_sacramental.profiles p
    where p.id = auth.uid()
      and p.status = 'aprobado'
      and p.unit_id = target_unit_id
  );
$$;

create or replace function agenda_sacramental.is_admin()
returns boolean
language sql
stable
security definer
set search_path = agenda_sacramental
as $$
  select exists (
    select 1
    from agenda_sacramental.profiles p
    where p.id = auth.uid()
      and p.status = 'aprobado'
      and p.role = 'admin'
  );
$$;

-- ---------- Permisos de tablas ----------
grant select, insert, update, delete on all tables in schema agenda_sacramental to authenticated, service_role;
grant select on agenda_sacramental.units to anon;
grant insert on agenda_sacramental.profiles to anon;

alter default privileges in schema agenda_sacramental
  grant select, insert, update, delete on tables to authenticated, service_role;

-- ---------- Seguridad (RLS) ----------
alter table agenda_sacramental.units enable row level security;
alter table agenda_sacramental.profiles enable row level security;
alter table agenda_sacramental.members enable row level security;
alter table agenda_sacramental.hymns enable row level security;
alter table agenda_sacramental.topics enable row level security;
alter table agenda_sacramental.agendas enable row level security;
alter table agenda_sacramental.business enable row level security;

-- Units: cualquiera puede listar para elegir unidad en el registro; solo admins editan/crean
drop policy if exists "units_select_all" on agenda_sacramental.units;
create policy "units_select_all" on agenda_sacramental.units
  for select to anon, authenticated using (true);

drop policy if exists "units_admin_write" on agenda_sacramental.units;
create policy "units_admin_write" on agenda_sacramental.units
  for all to authenticated
  using (agenda_sacramental.is_admin())
  with check (agenda_sacramental.is_admin());

-- Profiles: cada usuario ve su perfil; admins ven y gestionan todos; registro permite insertar el propio
drop policy if exists "profiles_select" on agenda_sacramental.profiles;
create policy "profiles_select" on agenda_sacramental.profiles
  for select to authenticated
  using (id = auth.uid() or agenda_sacramental.is_admin());

drop policy if exists "profiles_insert_own" on agenda_sacramental.profiles;
create policy "profiles_insert_own" on agenda_sacramental.profiles
  for insert to anon, authenticated
  with check (id = auth.uid() or auth.uid() is null);

drop policy if exists "profiles_admin_update" on agenda_sacramental.profiles;
create policy "profiles_admin_update" on agenda_sacramental.profiles
  for update to authenticated
  using (agenda_sacramental.is_admin())
  with check (agenda_sacramental.is_admin());

drop policy if exists "profiles_admin_delete" on agenda_sacramental.profiles;
create policy "profiles_admin_delete" on agenda_sacramental.profiles
  for delete to authenticated
  using (agenda_sacramental.is_admin());

-- Tablas operativas por unidad (solo usuarios aprobados de esa unidad o admins)
do $$
declare t text;
begin
  foreach t in array array['members', 'hymns', 'topics', 'agendas', 'business']
  loop
    execute format('drop policy if exists "unit_member_all" on agenda_sacramental.%I', t);
    execute format(
      'create policy "unit_member_all" on agenda_sacramental.%I for all to authenticated using (agenda_sacramental.is_approved_member(unit_id) or agenda_sacramental.is_admin()) with check (agenda_sacramental.is_approved_member(unit_id) or agenda_sacramental.is_admin())',
      t
    );
  end loop;
end $$;

-- ---------- Datos iniciales de unidades ----------
insert into agenda_sacramental.units (id, name, unit_code, unit_type, stake_name, city, meeting_time, meeting_location, sender_name, default_country_code)
values
  ('u1', 'Rama Esperanza', '104501', 'Rama', 'Estaca Valle Central', 'Buenos Aires', '10:00', 'Capilla Central · Salón Sacramental', 'Presidencia de Rama', '+54'),
  ('u2', 'Barrio Centro', '104502', 'Barrio', 'Estaca Valle Central', 'Buenos Aires', '09:00', 'Centro de Estaca · Salón Principal', 'Obispado Barrio Centro', '+54'),
  ('u3', 'Rama Sur', '104503', 'Rama', 'Distrito Sur', 'Cañuelas', '10:30', 'Capilla Sur', 'Presidencia Rama Sur', '+54')
on conflict (id) do nothing;

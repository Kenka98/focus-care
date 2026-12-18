-- =============================================================================
-- Focus Care · Esquema de Supabase (Postgres)
--
-- Cómo usarlo: Supabase → SQL Editor → New query → pega todo y ejecuta (Run).
-- Es idempotente: se puede volver a ejecutar sin perder datos.
--
-- Diseño (offline-first):
-- - La app guarda primero en SQLite y sincroniza estas tablas espejo.
-- - `updated_at`: hora de la última edición en el teléfono (decide conflictos:
--   gana la más reciente).
-- - `synced_at`: hora del SERVIDOR al recibir el cambio; la app la usa como
--   cursor para bajar cambios (no depende del reloj del teléfono).
-- - `deleted_at`: borrado lógico; nunca se borran filas.
-- - RLS: cada usuario solo ve y modifica sus propias filas.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Tablas
-- -----------------------------------------------------------------------------

create table if not exists public.mantenimientos (
  id             uuid primary key,
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tipo           text not null,
  categoria      text not null default 'mecanico'
                 check (categoria in ('mecanico', 'estetica', 'reparacion')),
  descripcion    text,
  fecha          timestamptz not null,
  odometro_km    integer check (odometro_km is null or odometro_km >= 0),
  costo_mxn      numeric(12, 2) check (costo_mxn is null or costo_mxn >= 0),
  taller         text,
  notas          text,
  detalles       jsonb,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz,
  synced_at      timestamptz not null default clock_timestamp()
);

create table if not exists public.cargas_gasolina (
  id                      uuid primary key,
  user_id                 uuid not null default auth.uid() references auth.users (id) on delete cascade,
  fecha                   timestamptz not null,
  odometro_km             integer not null check (odometro_km >= 0),
  litros                  numeric(8, 3) not null check (litros > 0),
  total_mxn               numeric(12, 2) not null check (total_mxn >= 0),
  precio_litro_mxn        numeric(10, 3) check (precio_litro_mxn is null or precio_litro_mxn >= 0),
  tanque_lleno            boolean not null default true,
  carga_anterior_omitida  boolean not null default false,
  gasolinera              text not null default 'Costco Gas',
  notas                   text,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  deleted_at              timestamptz,
  synced_at               timestamptz not null default clock_timestamp()
);

create table if not exists public.checklists (
  id           uuid primary key,
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  fecha        timestamptz not null,
  odometro_km  integer check (odometro_km is null or odometro_km >= 0),
  items        jsonb not null default '[]'::jsonb,
  notas        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz,
  synced_at    timestamptz not null default clock_timestamp()
);

-- Índices para bajar cambios por usuario en orden de llegada.
create index if not exists idx_mantenimientos_sync on public.mantenimientos (user_id, synced_at);
create index if not exists idx_cargas_gasolina_sync on public.cargas_gasolina (user_id, synced_at);
create index if not exists idx_checklists_sync on public.checklists (user_id, synced_at);

-- -----------------------------------------------------------------------------
-- Trigger de sincronización
-- - Marca `synced_at` con la hora del servidor.
-- - Conflictos: si llega una versión más vieja que la guardada, se conserva la
--   del servidor (gana la edición más reciente).
-- - Impide cambiar el dueño de una fila.
-- -----------------------------------------------------------------------------

create or replace function public.focus_care_antes_de_guardar()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' then
    new.user_id := old.user_id;
    if new.updated_at < old.updated_at then
      return old;
    end if;
  end if;
  new.synced_at := clock_timestamp();
  return new;
end;
$$;

drop trigger if exists trg_mantenimientos_sync on public.mantenimientos;
create trigger trg_mantenimientos_sync
  before insert or update on public.mantenimientos
  for each row execute function public.focus_care_antes_de_guardar();

drop trigger if exists trg_cargas_gasolina_sync on public.cargas_gasolina;
create trigger trg_cargas_gasolina_sync
  before insert or update on public.cargas_gasolina
  for each row execute function public.focus_care_antes_de_guardar();

drop trigger if exists trg_checklists_sync on public.checklists;
create trigger trg_checklists_sync
  before insert or update on public.checklists
  for each row execute function public.focus_care_antes_de_guardar();

-- -----------------------------------------------------------------------------
-- Permisos de la API (Data API). Los proyectos nuevos de Supabase no exponen
-- automáticamente las tablas creadas por SQL: sin esto la app recibe
-- "permission denied for table …". Solo usuarios con sesión; sin DELETE
-- (borrado lógico). RLS (abajo) limita además cada fila a su dueño.
-- -----------------------------------------------------------------------------

grant usage on schema public to authenticated;
grant select, insert, update
  on public.mantenimientos, public.cargas_gasolina, public.checklists
  to authenticated;
revoke all on public.mantenimientos, public.cargas_gasolina, public.checklists from anon;

-- -----------------------------------------------------------------------------
-- Seguridad por filas (RLS): solo el dueño. Sin política DELETE (borrado lógico).
-- -----------------------------------------------------------------------------

alter table public.mantenimientos enable row level security;
alter table public.cargas_gasolina enable row level security;
alter table public.checklists enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array['mantenimientos', 'cargas_gasolina', 'checklists'] loop
    execute format('drop policy if exists "dueno_select" on public.%I', t);
    execute format('drop policy if exists "dueno_insert" on public.%I', t);
    execute format('drop policy if exists "dueno_update" on public.%I', t);
    execute format(
      'create policy "dueno_select" on public.%I for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format(
      'create policy "dueno_insert" on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t);
    execute format(
      'create policy "dueno_update" on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end;
$$;

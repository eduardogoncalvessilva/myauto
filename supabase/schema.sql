-- Schema completo para MyAuto (Garagem Pessoal) no Supabase
-- Tabelas: vehicles, maintenance_items, maintenance_logs, gas_stations, fuel_logs, saved_parts, saved_contacts
-- Todas com Row Level Security (RLS) restrito ao proprietário autenticado.

create extension if not exists "pgcrypto";

-- 1. Tabela de Veículos
create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  vehicle_type text not null default 'car' check (vehicle_type in ('car', 'motorcycle')),
  name text not null default 'Meu Onix',
  brand text not null default 'Chevrolet',
  model text not null default 'Onix Hatch',
  trim text not null default 'MT',
  year integer not null default 2021,
  engine text not null default '1.0 Aspirado',
  transmission text not null default 'Manual',
  color text not null default 'Cinza',
  paint_hex text,
  model_url text,
  model_rotation jsonb,
  custom_hotspots jsonb,
  plate text not null default '',
  current_km integer not null default 0 check (current_km >= 0),
  usage_profile text not null default 'normal' check (usage_profile in ('normal', 'severe')),
  oil_spec text not null default '0W20 Dexos 1 Gen 2/3 (3,75L)',
  tire_pressure_front text not null default '35 PSI',
  tire_pressure_rear text not null default '35 PSI',
  notes text not null default '',
  insurance_reminder jsonb,
  custom_reminders jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- 2. Tabela de Itens de Manutenção
create table if not exists public.maintenance_items (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  name text not null,
  category text not null check (category in ('motor', 'pneus_freios', 'eletrica_cabine', 'documentacao')),
  region_hotspot text not null check (region_hotspot in ('engine', 'wheels', 'cabin', 'general')),
  description text not null default '',
  interval_km integer check (interval_km is null or interval_km > 0),
  interval_months integer check (interval_months is null or interval_months > 0),
  last_service_km integer not null default 0 check (last_service_km >= 0),
  last_service_date date not null,
  warning_km_threshold integer not null default 1000 check (warning_km_threshold >= 0),
  warning_days_threshold integer not null default 30 check (warning_days_threshold >= 0),
  estimated_cost numeric(10, 2) check (estimated_cost is null or estimated_cost >= 0),
  needs_verification boolean not null default false,
  part_code text not null default ''
);

-- 3. Tabela de Histórico de Serviços
create table if not exists public.maintenance_logs (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  item_id uuid references public.maintenance_items(id) on delete set null,
  item_name text not null,
  service_date date not null,
  service_km integer not null check (service_km >= 0),
  cost numeric(10, 2),
  location text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- 4. Tabela de Postos de Combustível (compartilhados entre veículos do usuário)
create table if not exists public.gas_stations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  brand text not null default '',
  city text not null default '',
  neighborhood text not null default '',
  notes text not null default '',
  latitude double precision,
  longitude double precision,
  created_at timestamptz not null default now()
);

-- 5. Tabela de Abastecimentos (suporta Gasolina, Etanol e Mistura Flex)
create table if not exists public.fuel_logs (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  date date not null,
  odometer_km integer not null check (odometer_km >= 0),
  fuel_kind text not null check (fuel_kind in ('gasoline', 'ethanol', 'flex_mix')),
  total_amount numeric(10, 2) not null check (total_amount >= 0),
  gasoline_amount numeric(10, 2) check (gasoline_amount is null or gasoline_amount >= 0),
  ethanol_amount numeric(10, 2) check (ethanol_amount is null or ethanol_amount >= 0),
  price_per_liter numeric(10, 3) check (price_per_liter is null or price_per_liter > 0),
  liters numeric(10, 3) check (liters is null or liters > 0),
  full_tank boolean not null default false,
  station text not null default '',
  station_id uuid references public.gas_stations(id) on delete set null,
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- 6. Tabela de Guia de Peças Compatíveis
create table if not exists public.saved_parts (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  name text not null,
  code text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- 7. Tabela de Contatos de Emergência e Oficinas
create table if not exists public.saved_contacts (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  name text not null,
  role text not null check (role in ('guincho', 'mecanico', 'borracheiro', 'seguradora', 'outro')),
  phone text not null,
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- Índices (incluindo FKs para performance de RLS e consultas)
create index if not exists idx_vehicles_owner on public.vehicles(owner_id);
create index if not exists idx_items_vehicle on public.maintenance_items(vehicle_id);
create index if not exists idx_logs_vehicle_date on public.maintenance_logs(vehicle_id, service_date desc);
create index if not exists idx_logs_item_id on public.maintenance_logs(item_id);
create index if not exists idx_fuel_logs_vehicle_date on public.fuel_logs(vehicle_id, date desc, odometer_km desc);
create index if not exists idx_fuel_logs_station_id on public.fuel_logs(station_id);
create index if not exists idx_gas_stations_owner on public.gas_stations(owner_id);
create index if not exists idx_saved_parts_vehicle on public.saved_parts(vehicle_id);
create index if not exists idx_saved_contacts_vehicle on public.saved_contacts(vehicle_id);

-- Row Level Security (RLS) - Proprietário Autenticado
alter table public.vehicles enable row level security;
alter table public.maintenance_items enable row level security;
alter table public.maintenance_logs enable row level security;
alter table public.fuel_logs enable row level security;
alter table public.saved_parts enable row level security;
alter table public.saved_contacts enable row level security;
alter table public.gas_stations enable row level security;

-- Políticas para vehicles
create policy "Owner can select own vehicles"
  on public.vehicles for select
  to authenticated
  using ((select auth.uid()) = owner_id);

create policy "Owner can insert own vehicles"
  on public.vehicles for insert
  to authenticated
  with check ((select auth.uid()) = owner_id);

create policy "Owner can update own vehicles"
  on public.vehicles for update
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy "Owner can delete own vehicles"
  on public.vehicles for delete
  to authenticated
  using ((select auth.uid()) = owner_id);

-- Políticas para maintenance_items
create policy "Owner can manage own maintenance items"
  on public.maintenance_items for all
  to authenticated
  using (
    exists (
      select 1 from public.vehicles v
      where v.id = maintenance_items.vehicle_id
        and v.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.vehicles v
      where v.id = maintenance_items.vehicle_id
        and v.owner_id = (select auth.uid())
    )
  );

-- Políticas para maintenance_logs
create policy "Owner can manage own maintenance logs"
  on public.maintenance_logs for all
  to authenticated
  using (
    exists (
      select 1 from public.vehicles v
      where v.id = maintenance_logs.vehicle_id
        and v.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.vehicles v
      where v.id = maintenance_logs.vehicle_id
        and v.owner_id = (select auth.uid())
    )
  );

-- Políticas para fuel_logs
create policy "Owner can manage own fuel logs"
  on public.fuel_logs for all
  to authenticated
  using (
    exists (
      select 1 from public.vehicles v
      where v.id = fuel_logs.vehicle_id
        and v.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.vehicles v
      where v.id = fuel_logs.vehicle_id
        and v.owner_id = (select auth.uid())
    )
  );

-- Políticas para saved_parts
create policy "Owner can manage own saved parts"
  on public.saved_parts for all
  to authenticated
  using (
    exists (
      select 1 from public.vehicles v
      where v.id = saved_parts.vehicle_id
        and v.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.vehicles v
      where v.id = saved_parts.vehicle_id
        and v.owner_id = (select auth.uid())
    )
  );

-- Políticas para saved_contacts
create policy "Owner can manage own saved contacts"
  on public.saved_contacts for all
  to authenticated
  using (
    exists (
      select 1 from public.vehicles v
      where v.id = saved_contacts.vehicle_id
        and v.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.vehicles v
      where v.id = saved_contacts.vehicle_id
        and v.owner_id = (select auth.uid())
    )
  );

-- Políticas para gas_stations
create policy "Owner can select own gas stations"
  on public.gas_stations for select
  to authenticated
  using ((select auth.uid()) = owner_id);

create policy "Owner can insert own gas stations"
  on public.gas_stations for insert
  to authenticated
  with check ((select auth.uid()) = owner_id);

create policy "Owner can update own gas stations"
  on public.gas_stations for update
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy "Owner can delete own gas stations"
  on public.gas_stations for delete
  to authenticated
  using ((select auth.uid()) = owner_id);

-- TripFold initial schema
-- Spec: docs/design/product_design.md §4 (data model) + §5 (collab-readiness)
-- Rules: access via trip_members (never created_by); items are rows with
-- fractional order keys; coverage is derived, never stored.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.trips (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  destination text,
  start_date  date,                -- nullable: dates can be TBD while sketching
  end_date    date,
  cover_url   text,
  created_by  uuid not null references auth.users (id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Membership from day one; v1 always has exactly one row per trip (the owner).
create table public.trip_members (
  trip_id    uuid not null references public.trips (id) on delete cascade,
  user_id    uuid not null references auth.users (id),
  role       text not null check (role in ('owner', 'editor', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (trip_id, user_id)
);

create table public.trip_days (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips (id) on delete cascade,
  day_number int not null,          -- 1..N, stable identity; survives re-dating
  date       date,
  title      text,
  notes      text,
  unique (trip_id, day_number)
);

create table public.itinerary_items (
  id            uuid primary key default gen_random_uuid(),
  trip_id       uuid not null references public.trips (id) on delete cascade,
  day_id        uuid references public.trip_days (id) on delete set null, -- NULL = Ideas bucket
  type          text not null check (type in
                  ('place','food','activity','lodging','flight','transport','car_rental','note')),
  booking_state text not null default 'n/a' check (booking_state in
                  ('n/a','needed','optional','skipped','booked','confirmed')),
  claimed_by    uuid references auth.users (id),  -- collab: "Mika is booking this"

  -- span types (lodging, car_rental): checkout / drop-off side
  end_day_id        uuid references public.trip_days (id) on delete set null,
  end_location_text text,
  end_lat           double precision,
  end_lng           double precision,

  title         text not null,
  description   text,
  start_time    time,               -- optional; ordering never depends on it
  end_time      time,
  order_key     text not null,      -- fractional index; conflict-free reorder
  location_text text,
  place_id      text,
  lat           double precision,
  lng           double precision,
  links         jsonb not null default '[]',
  cost_amount   numeric,
  cost_currency text,
  booking       jsonb,              -- {confirmation, provider, ...}
  source        text not null default 'manual' check (source in
                  ('manual','paste_import','ai_generated','email_import')),
  created_by    uuid not null references auth.users (id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table public.share_links (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips (id) on delete cascade,
  token      text unique not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

-- Membership check used by all RLS policies (defined after tables because SQL
-- function bodies are validated at creation). SECURITY DEFINER so policies on
-- trip_members itself don't recurse.
create or replace function public.has_trip_role(p_trip_id uuid, p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from trip_members
    where trip_id = p_trip_id
      and user_id = auth.uid()
      and role = any (p_roles)
  );
$$;

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

create index idx_trip_members_user on public.trip_members (user_id);
create index idx_trip_days_trip on public.trip_days (trip_id);
create index idx_items_trip on public.itinerary_items (trip_id);
create index idx_items_day on public.itinerary_items (day_id);
create index idx_share_links_trip on public.share_links (trip_id);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create trigger trg_trips_updated_at
  before update on public.trips
  for each row execute function public.set_updated_at();

create trigger trg_items_updated_at
  before update on public.itinerary_items
  for each row execute function public.set_updated_at();

-- Creating a trip automatically makes the creator its owner-member.
-- SECURITY DEFINER: runs past trip_members RLS (which allows no direct writes in v1).
create or replace function public.add_trip_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into trip_members (trip_id, user_id, role)
  values (new.id, new.created_by, 'owner');
  return new;
end;
$$;

create trigger trg_trips_add_owner
  after insert on public.trips
  for each row execute function public.add_trip_owner();

-- ---------------------------------------------------------------------------
-- Row Level Security (membership-based; never created_by)
-- ---------------------------------------------------------------------------

alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.trip_days enable row level security;
alter table public.itinerary_items enable row level security;
alter table public.share_links enable row level security;

-- trips
create policy trips_select on public.trips for select
  using (has_trip_role(id, array['owner','editor','viewer']));
create policy trips_insert on public.trips for insert
  with check (created_by = auth.uid());
create policy trips_update on public.trips for update
  using (has_trip_role(id, array['owner','editor']));
create policy trips_delete on public.trips for delete
  using (has_trip_role(id, array['owner']));

-- trip_members: readable by members; no direct writes in v1
-- (owner row comes from the trigger; invites arrive with Phase 6 policies).
create policy members_select on public.trip_members for select
  using (has_trip_role(trip_id, array['owner','editor','viewer']));

-- trip_days
create policy days_select on public.trip_days for select
  using (has_trip_role(trip_id, array['owner','editor','viewer']));
create policy days_write on public.trip_days for insert
  with check (has_trip_role(trip_id, array['owner','editor']));
create policy days_update on public.trip_days for update
  using (has_trip_role(trip_id, array['owner','editor']));
create policy days_delete on public.trip_days for delete
  using (has_trip_role(trip_id, array['owner','editor']));

-- itinerary_items
create policy items_select on public.itinerary_items for select
  using (has_trip_role(trip_id, array['owner','editor','viewer']));
create policy items_insert on public.itinerary_items for insert
  with check (has_trip_role(trip_id, array['owner','editor']) and created_by = auth.uid());
create policy items_update on public.itinerary_items for update
  using (has_trip_role(trip_id, array['owner','editor']));
create policy items_delete on public.itinerary_items for delete
  using (has_trip_role(trip_id, array['owner','editor']));

-- share_links: owner-managed; public resolution happens in an edge function
-- with the service key (Phase 4), never through client RLS.
create policy share_links_all on public.share_links for all
  using (has_trip_role(trip_id, array['owner']))
  with check (has_trip_role(trip_id, array['owner']));

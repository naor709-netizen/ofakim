-- =============================================================
-- Co-parenting platform — full schema
-- Run once in the Supabase SQL editor.
-- =============================================================

create extension if not exists "pgcrypto";

-- -------------------------------------------------------------
-- families: one row per co-parenting unit. Both parents share it.
-- -------------------------------------------------------------
create table if not exists families (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  join_code   text not null unique,
  created_at  timestamptz not null default now()
);

-- -------------------------------------------------------------
-- profiles: one row per authenticated parent, linked to auth.users
-- -------------------------------------------------------------
create table if not exists profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  family_id   uuid references families(id) on delete set null,
  full_name   text not null,
  email       text not null,
  accent      text not null default 'a' check (accent in ('a', 'b')),
  created_at  timestamptz not null default now()
);

create index if not exists profiles_family_idx on profiles(family_id);

-- -------------------------------------------------------------
-- children
-- -------------------------------------------------------------
create table if not exists children (
  id             uuid primary key default gen_random_uuid(),
  family_id      uuid not null references families(id) on delete cascade,
  name           text not null,
  birth_date     date,
  allergies      text[] not null default '{}',
  food_likes     text[] not null default '{}',
  food_dislikes  text[] not null default '{}',
  sizes          jsonb not null default '{}'::jsonb,
  medical_notes  text,
  created_at     timestamptz not null default now()
);

create index if not exists children_family_idx on children(family_id);

-- -------------------------------------------------------------
-- custody_days: who the child is with on a given date
-- -------------------------------------------------------------
create table if not exists custody_days (
  id          uuid primary key default gen_random_uuid(),
  family_id   uuid not null references families(id) on delete cascade,
  child_id    uuid not null references children(id) on delete cascade,
  date        date not null,
  parent_id   uuid not null references profiles(id) on delete cascade,
  kind        text not null default 'regular' check (kind in ('regular', 'swap', 'holiday', 'vacation')),
  note        text,
  created_by  uuid not null references profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (child_id, date)
);

create index if not exists custody_days_family_date_idx on custody_days(family_id, date);

-- -------------------------------------------------------------
-- care_entries: the daily record — nutrition, hygiene, treatments
-- -------------------------------------------------------------
-- Append-only. corrects_id points at the entry this one supersedes;
-- is_retraction marks "this did not happen, disregard it". The original
-- row is never edited or removed, so the log shows both what was
-- written and what it was changed to.
create table if not exists care_entries (
  id             uuid primary key default gen_random_uuid(),
  family_id      uuid not null references families(id) on delete cascade,
  child_id       uuid not null references children(id) on delete cascade,
  parent_id      uuid not null references profiles(id) on delete cascade,
  domain         text not null check (domain in ('nutrition', 'hygiene', 'treatment')),
  kind           text not null,
  occurred_at    timestamptz not null default now(),
  detail         text,
  corrects_id    uuid references care_entries(id) on delete restrict,
  is_retraction  boolean not null default false,
  created_at     timestamptz not null default now(),
  constraint retraction_needs_target
    check (not is_retraction or corrects_id is not null)
);

alter table care_entries
  add column if not exists corrects_id uuid references care_entries(id) on delete restrict;
alter table care_entries
  add column if not exists is_retraction boolean not null default false;

create index if not exists care_entries_lookup_idx
  on care_entries(family_id, child_id, occurred_at desc);
create index if not exists care_entries_corrects_idx
  on care_entries(corrects_id) where corrects_id is not null;

-- A correction must target an entry in the same family, and an entry
-- may only be corrected once, so the chain stays linear and readable.
create or replace function care_entry_correction_guard()
returns trigger
language plpgsql
as $$
begin
  if new.corrects_id is null then
    return new;
  end if;

  if new.corrects_id = new.id then
    raise exception 'an entry cannot correct itself';
  end if;

  if not exists (
    select 1 from care_entries
    where id = new.corrects_id and family_id = new.family_id
  ) then
    raise exception 'correction target must belong to the same family';
  end if;

  if exists (select 1 from care_entries where corrects_id = new.corrects_id) then
    raise exception 'this entry was already corrected';
  end if;

  return new;
end;
$$;

drop trigger if exists care_entry_correction_guard_trg on care_entries;
create trigger care_entry_correction_guard_trg
  before insert on care_entries
  for each row execute function care_entry_correction_guard();

-- -------------------------------------------------------------
-- appointments: scheduled treatments / medical / therapy
-- -------------------------------------------------------------
create table if not exists appointments (
  id            uuid primary key default gen_random_uuid(),
  family_id     uuid not null references families(id) on delete cascade,
  child_id      uuid not null references children(id) on delete cascade,
  title         text not null,
  type          text not null default 'other'
                check (type in ('doctor', 'dentist', 'therapy', 'vaccination', 'assessment', 'other')),
  scheduled_at  timestamptz not null,
  location      text,
  provider      text,
  taking_id     uuid references profiles(id) on delete set null,
  notes         text,
  status        text not null default 'scheduled'
                check (status in ('scheduled', 'done', 'cancelled')),
  outcome       text,
  created_by    uuid not null references profiles(id) on delete cascade,
  created_at    timestamptz not null default now()
);

create index if not exists appointments_family_idx on appointments(family_id, scheduled_at);

-- -------------------------------------------------------------
-- purchases: things the child needs -> bought
-- -------------------------------------------------------------
create table if not exists purchases (
  id            uuid primary key default gen_random_uuid(),
  family_id     uuid not null references families(id) on delete cascade,
  child_id      uuid not null references children(id) on delete cascade,
  title         text not null,
  category      text not null default 'other'
                check (category in ('clothing', 'footwear', 'school', 'hygiene', 'health', 'toys', 'other')),
  size          text,
  notes         text,
  urgency       text not null default 'normal' check (urgency in ('low', 'normal', 'urgent')),
  status        text not null default 'needed' check (status in ('needed', 'bought')),
  requested_by  uuid not null references profiles(id) on delete cascade,
  bought_by     uuid references profiles(id) on delete set null,
  bought_at     timestamptz,
  created_at    timestamptz not null default now()
);

create index if not exists purchases_family_idx on purchases(family_id, status);

-- -------------------------------------------------------------
-- expenses: what was spent on the child, and how it splits
-- split_payer_pct = the share the payer is responsible for.
-- The other parent owes amount * (100 - split_payer_pct) / 100.
-- -------------------------------------------------------------
create table if not exists expenses (
  id                uuid primary key default gen_random_uuid(),
  family_id         uuid not null references families(id) on delete cascade,
  child_id          uuid not null references children(id) on delete cascade,
  payer_id          uuid not null references profiles(id) on delete cascade,
  title             text not null,
  category          text not null default 'other'
                    check (category in ('clothing', 'footwear', 'school', 'hygiene', 'health', 'food', 'activities', 'other')),
  amount            numeric(10, 2) not null check (amount >= 0),
  split_payer_pct   integer not null default 50 check (split_payer_pct between 0 and 100),
  spent_on          date not null default current_date,
  notes             text,
  purchase_id       uuid references purchases(id) on delete set null,
  settled           boolean not null default false,
  settled_at        timestamptz,
  created_at        timestamptz not null default now()
);

create index if not exists expenses_family_idx on expenses(family_id, settled, spent_on desc);

-- -------------------------------------------------------------
-- messages: the only channel. Topic is required, and rows are
-- append-only — no UPDATE or DELETE policy exists below, so
-- neither parent can alter or erase what was written.
-- -------------------------------------------------------------
create table if not exists messages (
  id          uuid primary key default gen_random_uuid(),
  family_id   uuid not null references families(id) on delete cascade,
  author_id   uuid not null references profiles(id) on delete cascade,
  topic       text not null
              check (topic in ('nutrition', 'hygiene', 'treatment', 'purchases', 'expenses', 'schedule', 'general')),
  body        text not null check (char_length(trim(body)) > 0),
  created_at  timestamptz not null default now()
);

create index if not exists messages_family_idx on messages(family_id, created_at desc);

-- message_reads: per-parent read receipts, kept out of messages so
-- the message rows themselves stay immutable.
create table if not exists message_reads (
  message_id  uuid not null references messages(id) on delete cascade,
  reader_id   uuid not null references profiles(id) on delete cascade,
  read_at     timestamptz not null default now(),
  primary key (message_id, reader_id)
);

-- =============================================================
-- Row Level Security
-- =============================================================

alter table families      enable row level security;
alter table profiles      enable row level security;
alter table children      enable row level security;
alter table custody_days  enable row level security;
alter table care_entries  enable row level security;
alter table appointments  enable row level security;
alter table purchases     enable row level security;
alter table expenses      enable row level security;
alter table messages      enable row level security;
alter table message_reads enable row level security;

-- Helper: the family of the calling user. SECURITY DEFINER so the
-- policies below can read profiles without recursing into its own RLS.
create or replace function auth_family_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select family_id from profiles where id = auth.uid();
$$;

-- profiles: you can always see yourself; you can see anyone in your family.
drop policy if exists profiles_select on profiles;
create policy profiles_select on profiles for select
  using (id = auth.uid() or (family_id is not null and family_id = auth_family_id()));

drop policy if exists profiles_insert on profiles;
create policy profiles_insert on profiles for insert
  with check (id = auth.uid());

drop policy if exists profiles_update on profiles;
create policy profiles_update on profiles for update
  using (id = auth.uid()) with check (id = auth.uid());

-- families: readable by its members; anyone signed in may create one.
drop policy if exists families_select on families;
create policy families_select on families for select
  using (id = auth_family_id());

-- No INSERT policy: families are created only through create_family(),
-- which is SECURITY DEFINER and links the creator in the same step.
drop policy if exists families_insert on families;

drop policy if exists families_update on families;
create policy families_update on families for update
  using (id = auth_family_id()) with check (id = auth_family_id());

-- Shared tables: full read/write inside your own family.
do $$
declare
  t text;
begin
  foreach t in array array[
    'children', 'custody_days',
    'appointments', 'purchases', 'expenses'
  ]
  loop
    execute format('drop policy if exists %I_select on %I', t, t);
    execute format(
      'create policy %I_select on %I for select using (family_id = auth_family_id())', t, t);

    execute format('drop policy if exists %I_insert on %I', t, t);
    execute format(
      'create policy %I_insert on %I for insert with check (family_id = auth_family_id())', t, t);

    execute format('drop policy if exists %I_update on %I', t, t);
    execute format(
      'create policy %I_update on %I for update using (family_id = auth_family_id())
       with check (family_id = auth_family_id())', t, t);

    execute format('drop policy if exists %I_delete on %I', t, t);
    execute format(
      'create policy %I_delete on %I for delete using (family_id = auth_family_id())', t, t);
  end loop;
end $$;

-- care_entries: append-only, like messages. A mistake is fixed by
-- inserting a correction that points at the original via corrects_id,
-- so the record shows what was written and what it was changed to.
-- No UPDATE and no DELETE policy.
drop policy if exists care_entries_select on care_entries;
create policy care_entries_select on care_entries for select
  using (family_id = auth_family_id());

drop policy if exists care_entries_insert on care_entries;
create policy care_entries_insert on care_entries for insert
  with check (family_id = auth_family_id() and parent_id = auth.uid());

drop policy if exists care_entries_update on care_entries;
drop policy if exists care_entries_delete on care_entries;

-- messages: read anything in your family, write only as yourself.
-- Deliberately no UPDATE and no DELETE policy — the thread is a
-- permanent record for both sides.
drop policy if exists messages_select on messages;
create policy messages_select on messages for select
  using (family_id = auth_family_id());

drop policy if exists messages_insert on messages;
create policy messages_insert on messages for insert
  with check (family_id = auth_family_id() and author_id = auth.uid());

-- message_reads: you manage only your own receipts.
drop policy if exists message_reads_select on message_reads;
create policy message_reads_select on message_reads for select
  using (reader_id = auth.uid());

drop policy if exists message_reads_insert on message_reads;
create policy message_reads_insert on message_reads for insert
  with check (reader_id = auth.uid());

-- =============================================================
-- create_family
-- `families_select` only admits existing members, so an INSERT ... RETURNING
-- from the creator fails its own SELECT check — the creator is not a member
-- until their profile is linked. Doing both steps here keeps the policy
-- strict and still returns the new id.
-- =============================================================
create or replace function create_family(family_name text)
returns families
language plpgsql
security definer
set search_path = public
as $$
declare
  new_family families;
  code text;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  if exists (select 1 from profiles where id = auth.uid() and family_id is not null) then
    raise exception 'already in a family';
  end if;

  -- Retry until an unused code lands; collisions are rare but possible.
  loop
    code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    exit when not exists (select 1 from families where join_code = code);
  end loop;

  insert into families (name, join_code)
  values (coalesce(nullif(trim(family_name), ''), 'המשפחה שלנו'), code)
  returning * into new_family;

  update profiles
  set family_id = new_family.id, accent = 'a'
  where id = auth.uid();

  return new_family;
end;
$$;

revoke all on function create_family(text) from public;
grant execute on function create_family(text) to authenticated;

-- =============================================================
-- join_family_by_code
-- The second parent needs to find a family they are not yet a member
-- of, which RLS on `families` deliberately forbids. This definer
-- function is the only way in, and it refuses a family that already
-- has two parents.
-- =============================================================
create or replace function join_family_by_code(code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  target_id uuid;
  member_count integer;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select id into target_id
  from families
  where upper(join_code) = upper(trim(code));

  if target_id is null then
    return null;
  end if;

  select count(*) into member_count from profiles where family_id = target_id;

  -- Already a member: succeed idempotently.
  if exists (select 1 from profiles where id = auth.uid() and family_id = target_id) then
    return target_id;
  end if;

  if member_count >= 2 then
    raise exception 'family is full';
  end if;

  update profiles
  set family_id = target_id,
      accent = case when member_count = 0 then 'a' else 'b' end
  where id = auth.uid();

  return target_id;
end;
$$;

revoke all on function join_family_by_code(text) from public;
grant execute on function join_family_by_code(text) to authenticated;

-- =============================================================
-- Realtime — both parents see changes without refreshing
-- =============================================================
do $$
begin
  begin
    alter publication supabase_realtime add table messages;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table care_entries;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table purchases;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table custody_days;
  exception when duplicate_object then null;
  end;
end $$;

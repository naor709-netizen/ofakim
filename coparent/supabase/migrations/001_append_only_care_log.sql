-- =============================================================
-- 001 — make the care log append-only
--
-- Run this only if you already applied the original schema.sql.
-- A fresh schema.sql already contains everything below.
--
-- Before: a care entry could be edited or deleted by its author.
-- After:  entries are permanent. A mistake is fixed by inserting a
--         correction that points at the original, so the log shows
--         both what was written and what it was changed to.
-- =============================================================

alter table care_entries
  add column if not exists corrects_id uuid references care_entries(id) on delete restrict;

alter table care_entries
  add column if not exists is_retraction boolean not null default false;

do $$
begin
  alter table care_entries
    add constraint retraction_needs_target
    check (not is_retraction or corrects_id is not null);
exception when duplicate_object then null;
end $$;

create index if not exists care_entries_corrects_idx
  on care_entries(corrects_id) where corrects_id is not null;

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

-- The policy change itself: no UPDATE, no DELETE.
drop policy if exists care_entries_update on care_entries;
drop policy if exists care_entries_delete on care_entries;

drop policy if exists care_entries_insert on care_entries;
create policy care_entries_insert on care_entries for insert
  with check (family_id = auth_family_id() and parent_id = auth.uid());

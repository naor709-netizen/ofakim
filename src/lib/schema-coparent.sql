-- ==========================================================
-- Co-parenting platform (/coparent)
-- Shared, child-only coordination space for two separated parents.
-- Run in Supabase SQL Editor.
-- ==========================================================

-- ---------- families ----------
CREATE TABLE IF NOT EXISTS cp_families (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  child_name      TEXT NOT NULL,
  child_birthdate DATE,
  allergies       TEXT[] NOT NULL DEFAULT '{}',
  dietary_notes   TEXT,
  invite_code     TEXT NOT NULL UNIQUE,
  created_by      UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------- members (the two parents) ----------
CREATE TABLE IF NOT EXISTS cp_members (
  family_id    UUID NOT NULL REFERENCES cp_families(id) ON DELETE CASCADE,
  user_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email        TEXT,
  display_name TEXT NOT NULL DEFAULT '',
  joined_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (family_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_cp_members_user ON cp_members(user_id);

-- ---------- routine templates (hygiene checklist) ----------
CREATE TABLE IF NOT EXISTS cp_routines (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id     UUID NOT NULL REFERENCES cp_families(id) ON DELETE CASCADE,
  module        TEXT NOT NULL DEFAULT 'hygiene',
  label         TEXT NOT NULL,
  cadence       TEXT NOT NULL DEFAULT 'daily' CHECK (cadence IN ('daily', 'weekly')),
  display_order INT NOT NULL DEFAULT 0,
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cp_routines_family ON cp_routines(family_id, module);

-- ---------- entries (every logged item, all four modules) ----------
CREATE TABLE IF NOT EXISTS cp_entries (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id       UUID NOT NULL REFERENCES cp_families(id) ON DELETE CASCADE,
  module          TEXT NOT NULL CHECK (module IN ('nutrition', 'hygiene', 'purchases', 'care')),
  kind            TEXT NOT NULL,
  title           TEXT NOT NULL DEFAULT '',
  detail          TEXT,
  status          TEXT,
  quantity        TEXT,
  cost            NUMERIC(10, 2),
  occurred_on     DATE NOT NULL DEFAULT CURRENT_DATE,
  occurred_at     TIME,
  routine_id      UUID REFERENCES cp_routines(id) ON DELETE SET NULL,
  assigned_to     UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  note            TEXT,
  created_by      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_by_name TEXT NOT NULL DEFAULT '',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cp_entries_feed ON cp_entries(family_id, module, occurred_on DESC);
-- One tick per routine per day, so toggling a checklist item can upsert safely.
CREATE UNIQUE INDEX IF NOT EXISTS idx_cp_entries_routine_day
  ON cp_entries(routine_id, occurred_on) WHERE routine_id IS NOT NULL;

-- ---------- updated_at ----------
CREATE OR REPLACE FUNCTION cp_touch_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_cp_families_updated_at ON cp_families;
CREATE TRIGGER trg_cp_families_updated_at
  BEFORE UPDATE ON cp_families
  FOR EACH ROW EXECUTE FUNCTION cp_touch_updated_at();

DROP TRIGGER IF EXISTS trg_cp_entries_updated_at ON cp_entries;
CREATE TRIGGER trg_cp_entries_updated_at
  BEFORE UPDATE ON cp_entries
  FOR EACH ROW EXECUTE FUNCTION cp_touch_updated_at();

-- ==========================================================
-- Row level security
-- ==========================================================
-- SECURITY DEFINER so the membership check does not re-enter the
-- cp_members policy it is being used to define.
CREATE OR REPLACE FUNCTION cp_is_member(fid UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM cp_members WHERE family_id = fid AND user_id = auth.uid()
  );
$$;

ALTER TABLE cp_families ENABLE ROW LEVEL SECURITY;
ALTER TABLE cp_members  ENABLE ROW LEVEL SECURITY;
ALTER TABLE cp_routines ENABLE ROW LEVEL SECURITY;
ALTER TABLE cp_entries  ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS cp_families_select ON cp_families;
DROP POLICY IF EXISTS cp_families_insert ON cp_families;
DROP POLICY IF EXISTS cp_families_update ON cp_families;
-- `created_by` is also allowed so the creator can read their own row back in
-- the INSERT ... RETURNING that happens before they are a member.
CREATE POLICY cp_families_select ON cp_families
  FOR SELECT USING (cp_is_member(id) OR created_by = auth.uid());
CREATE POLICY cp_families_insert ON cp_families
  FOR INSERT WITH CHECK (auth.uid() = created_by);
CREATE POLICY cp_families_update ON cp_families
  FOR UPDATE USING (cp_is_member(id)) WITH CHECK (cp_is_member(id));

DROP POLICY IF EXISTS cp_members_select ON cp_members;
DROP POLICY IF EXISTS cp_members_insert ON cp_members;
DROP POLICY IF EXISTS cp_members_update ON cp_members;
DROP POLICY IF EXISTS cp_members_delete ON cp_members;
CREATE POLICY cp_members_select ON cp_members
  FOR SELECT USING (cp_is_member(family_id));
-- Direct insert is only the creator adding themselves to the family they just
-- created; the other parent joins through cp_join_family() below, which is the
-- only path that accepts an invite code.
CREATE POLICY cp_members_insert ON cp_members
  FOR INSERT WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM cp_families f WHERE f.id = family_id AND f.created_by = auth.uid()
    )
  );
CREATE POLICY cp_members_update ON cp_members
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY cp_members_delete ON cp_members
  FOR DELETE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS cp_routines_all ON cp_routines;
CREATE POLICY cp_routines_all ON cp_routines
  FOR ALL USING (cp_is_member(family_id)) WITH CHECK (cp_is_member(family_id));

DROP POLICY IF EXISTS cp_entries_select ON cp_entries;
DROP POLICY IF EXISTS cp_entries_insert ON cp_entries;
DROP POLICY IF EXISTS cp_entries_update ON cp_entries;
DROP POLICY IF EXISTS cp_entries_delete ON cp_entries;
CREATE POLICY cp_entries_select ON cp_entries
  FOR SELECT USING (cp_is_member(family_id));
CREATE POLICY cp_entries_insert ON cp_entries
  FOR INSERT WITH CHECK (cp_is_member(family_id) AND auth.uid() = created_by);
-- Either parent may update shared state (mark an item bought, an appointment
-- done). Deletes are the author's alone, except for checklist ticks — those are
-- shared state, so either parent can un-tick what the other ticked.
CREATE POLICY cp_entries_update ON cp_entries
  FOR UPDATE USING (cp_is_member(family_id)) WITH CHECK (cp_is_member(family_id));
CREATE POLICY cp_entries_delete ON cp_entries
  FOR DELETE USING (
    auth.uid() = created_by
    OR (routine_id IS NOT NULL AND cp_is_member(family_id))
  );

-- ==========================================================
-- Join by invite code
-- ==========================================================
CREATE OR REPLACE FUNCTION cp_join_family(code TEXT, name TEXT)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  fid          UUID;
  member_count INT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  SELECT id INTO fid FROM cp_families
   WHERE UPPER(invite_code) = UPPER(TRIM(code));

  IF fid IS NULL THEN
    RAISE EXCEPTION 'invalid_code';
  END IF;

  SELECT COUNT(*) INTO member_count FROM cp_members WHERE family_id = fid;
  IF member_count >= 2 AND NOT EXISTS (
    SELECT 1 FROM cp_members WHERE family_id = fid AND user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'family_full';
  END IF;

  INSERT INTO cp_members (family_id, user_id, email, display_name)
  VALUES (fid, auth.uid(), auth.email(), COALESCE(NULLIF(TRIM(name), ''), auth.email()))
  ON CONFLICT (family_id, user_id) DO UPDATE
    SET display_name = EXCLUDED.display_name;

  RETURN fid;
END;
$$;

-- ==========================================================
-- Realtime — both parents see each other's updates live
-- ==========================================================
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE cp_entries;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE cp_routines;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- =====================================================================
-- הרשאות אמיתיות — מיגרציה v2
-- הרץ פעם אחת ב-Supabase → SQL Editor. הרצה חוזרת בטוחה.
--
-- מה זה מתקן:
--   לפני   — כל מי שיש לו את המפתח הציבורי יכול היה למחוק כל אירוע,
--            ומספיק היה להקליד מייל של מנהל כדי להיכנס כמנהל.
--   אחרי   — הזהות מגיעה מ-Google דרך Supabase Auth, וההרשאות נאכפות
--            בבסיס הנתונים עצמו. שינוי ב-localStorage לא מזיז כלום.
--
-- לפני ההרצה: החלף את המייל בשלב 0 במייל ה-Google האמיתי של מנהל-העל.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 0. מנהל-העל הראשון
--    זה חייב להיות חשבון Google אמיתי, אחרת אף אחד לא יוכל לאשר עובדים.
-- ---------------------------------------------------------------------
INSERT INTO users (email, full_name, role, department, active)
VALUES ('admin@ofakim.muni.il', 'מנהל-על', 'admin', NULL, true)
ON CONFLICT (email) DO UPDATE SET role = 'admin', active = true;


-- ---------------------------------------------------------------------
-- 1. קישור בין טבלת העובדים לזהות של Supabase Auth
-- ---------------------------------------------------------------------
ALTER TABLE users ADD COLUMN IF NOT EXISTS auth_user_id UUID
  REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS users_auth_user_id_key
  ON users(auth_user_id) WHERE auth_user_id IS NOT NULL;

-- מייל הוא מפתח זהות — חייב להיות ייחודי ללא תלות באותיות גדולות/קטנות
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_key ON users(LOWER(email));


-- ---------------------------------------------------------------------
-- 2. פונקציות עזר
--    SECURITY DEFINER — הן קוראות את טבלת users בלי לעבור דרך RLS,
--    אחרת המדיניות שמסתמכת עליהן הייתה נכנסת לרקורסיה אינסופית.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_staff_role()
RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT role FROM users WHERE auth_user_id = auth.uid() AND active LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_staff_department()
RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT department FROM users WHERE auth_user_id = auth.uid() AND active LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(public.current_staff_role() = 'admin', FALSE);
$$;

-- עובד מאושר = יש לו שורה בטבלה, היא מקושרת לחשבון שלו, והיא active
CREATE OR REPLACE FUNCTION public.is_active_staff()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.current_staff_role() IS NOT NULL;
$$;

-- האם המשתמש הנוכחי רשאי לכתוב אירוע בקטגוריה הזו
CREATE OR REPLACE FUNCTION public.can_write_category(p_category_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.is_admin()
     OR (
       public.is_active_staff()
       AND p_category_id IS NOT NULL
       AND EXISTS (
         SELECT 1 FROM categories c
         WHERE c.id = p_category_id
           AND c.department IN (public.current_staff_department(), 'both')
       )
     );
$$;


-- ---------------------------------------------------------------------
-- 3. התחברות עובד
--    נקראת פעם אחת אחרי חזרה מ-Google. מקשרת את חשבון ה-Google לשורת
--    העובד לפי המייל *המאומת* מתוך ה-token — לא לפי מה שהדפדפן שלח.
--    עובד שאינו קיים נרשם כבקשה ממתינה (active = false).
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.staff_login(p_department TEXT DEFAULT NULL)
RETURNS users
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_uid       UUID := auth.uid();
  v_claims    JSONB := auth.jwt();
  v_email     TEXT;
  v_verified  TEXT;
  v_name      TEXT;
  v_dept      TEXT;
  v_row       users;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  v_email := LOWER(NULLIF(v_claims ->> 'email', ''));
  IF v_email IS NULL THEN
    RAISE EXCEPTION 'no_email_in_token';
  END IF;

  -- Google תמיד מחזיר email_verified. אם ספק אחר לא מאמת — לא מקשרים.
  v_verified := COALESCE(
    v_claims -> 'user_metadata' ->> 'email_verified',
    v_claims ->> 'email_verified',
    'true'
  );
  IF v_verified = 'false' THEN
    RAISE EXCEPTION 'email_not_verified';
  END IF;

  v_name := COALESCE(
    NULLIF(v_claims -> 'user_metadata' ->> 'full_name', ''),
    NULLIF(v_claims -> 'user_metadata' ->> 'name', ''),
    SPLIT_PART(v_email, '@', 1)
  );

  v_dept := CASE WHEN p_department IN ('education', 'youth') THEN p_department END;

  SELECT * INTO v_row FROM users WHERE LOWER(email) = v_email;

  IF FOUND THEN
    -- המייל מאומת ע"י Google, ולכן התאמה עליו היא זיהוי תקף.
    UPDATE users
       SET auth_user_id  = v_uid,
           last_login_at = NOW(),
           full_name     = COALESCE(NULLIF(full_name, ''), v_name),
           avatar_url    = COALESCE(v_claims -> 'user_metadata' ->> 'avatar_url', avatar_url)
     WHERE id = v_row.id
    RETURNING * INTO v_row;
  ELSE
    INSERT INTO users (email, full_name, role, department, active, auth_user_id,
                       avatar_url, last_login_at)
    VALUES (v_email, v_name, 'staff', v_dept, FALSE, v_uid,
            v_claims -> 'user_metadata' ->> 'avatar_url', NOW())
    RETURNING * INTO v_row;
  END IF;

  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.staff_login(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.staff_login(TEXT) TO authenticated;


-- ---------------------------------------------------------------------
-- 4. users — מי רואה ומי משנה
-- ---------------------------------------------------------------------
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS users_read           ON users;
DROP POLICY IF EXISTS users_update         ON users;
DROP POLICY IF EXISTS users_select_self    ON users;
DROP POLICY IF EXISTS users_select_admin   ON users;
DROP POLICY IF EXISTS users_update_admin   ON users;
DROP POLICY IF EXISTS users_delete_admin   ON users;
DROP POLICY IF EXISTS users_insert_blocked ON users;

-- עובד רואה את עצמו בלבד; מנהל-על רואה את כולם.
CREATE POLICY users_select_self  ON users FOR SELECT
  USING (auth_user_id = auth.uid());
CREATE POLICY users_select_admin ON users FOR SELECT
  USING (public.is_admin());

-- אישור/ביטול עובדים — מנהל-על בלבד.
CREATE POLICY users_update_admin ON users FOR UPDATE
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY users_delete_admin ON users FOR DELETE
  USING (public.is_admin());

-- הרשמה עוברת רק דרך staff_login(). אין INSERT ישיר מהדפדפן —
-- זו הייתה הדרך שבה אפשר היה לרשום את עצמך כמנהל.
CREATE POLICY users_insert_admin ON users FOR INSERT
  WITH CHECK (public.is_admin());


-- ---------------------------------------------------------------------
-- 5. categories — קריאה לכולם, שינוי למנהל-על
-- ---------------------------------------------------------------------
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS categories_read   ON categories;
DROP POLICY IF EXISTS categories_write  ON categories;
DROP POLICY IF EXISTS categories_insert ON categories;
DROP POLICY IF EXISTS categories_update ON categories;
DROP POLICY IF EXISTS categories_delete ON categories;

CREATE POLICY categories_read   ON categories FOR SELECT USING (TRUE);
CREATE POLICY categories_insert ON categories FOR INSERT WITH CHECK (public.is_admin());
CREATE POLICY categories_update ON categories FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY categories_delete ON categories FOR DELETE USING (public.is_admin());


-- ---------------------------------------------------------------------
-- 6. events — הציבור רואה מפורסם, הצוות כותב במחלקה שלו
-- ---------------------------------------------------------------------
ALTER TABLE events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS events_read          ON events;
DROP POLICY IF EXISTS events_insert        ON events;
DROP POLICY IF EXISTS events_update        ON events;
DROP POLICY IF EXISTS events_delete        ON events;
DROP POLICY IF EXISTS events_read_public   ON events;
DROP POLICY IF EXISTS events_read_staff    ON events;
DROP POLICY IF EXISTS events_insert_staff  ON events;
DROP POLICY IF EXISTS events_update_staff  ON events;
DROP POLICY IF EXISTS events_delete_staff  ON events;

-- תושב רואה רק אירועים מפורסמים. טיוטה לא דולפת החוצה.
CREATE POLICY events_read_public ON events FOR SELECT
  USING (status = 'published');
CREATE POLICY events_read_staff  ON events FOR SELECT
  USING (public.is_active_staff());

CREATE POLICY events_insert_staff ON events FOR INSERT
  WITH CHECK (public.can_write_category(category_id));
CREATE POLICY events_update_staff ON events FOR UPDATE
  USING (public.can_write_category(category_id))
  WITH CHECK (public.can_write_category(category_id));
CREATE POLICY events_delete_staff ON events FOR DELETE
  USING (public.can_write_category(category_id));


-- ---------------------------------------------------------------------
-- 7. infrastructures — קריאה לכולם, שינוי לצוות מאושר
-- ---------------------------------------------------------------------
ALTER TABLE infrastructures ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS infra_read   ON infrastructures;
DROP POLICY IF EXISTS infra_insert ON infrastructures;
DROP POLICY IF EXISTS infra_update ON infrastructures;
DROP POLICY IF EXISTS infra_delete ON infrastructures;

CREATE POLICY infra_read   ON infrastructures FOR SELECT USING (TRUE);
CREATE POLICY infra_insert ON infrastructures FOR INSERT WITH CHECK (public.is_active_staff());
CREATE POLICY infra_update ON infrastructures FOR UPDATE USING (public.is_active_staff()) WITH CHECK (public.is_active_staff());
CREATE POLICY infra_delete ON infrastructures FOR DELETE USING (public.is_admin());


-- ---------------------------------------------------------------------
-- 8. audit_log — הצוות כותב, מנהל-על קורא
--    קודם כל אחד יכול היה לקרוא מי שינה מה ומתי.
-- ---------------------------------------------------------------------
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS audit_read       ON audit_log;
DROP POLICY IF EXISTS audit_insert     ON audit_log;
DROP POLICY IF EXISTS audit_read_admin ON audit_log;
DROP POLICY IF EXISTS audit_write_staff ON audit_log;

CREATE POLICY audit_read_admin  ON audit_log FOR SELECT USING (public.is_admin());
CREATE POLICY audit_write_staff ON audit_log FOR INSERT WITH CHECK (public.is_active_staff());


-- ---------------------------------------------------------------------
-- 9. פוסטרים — קריאה ציבורית, העלאה לצוות מאושר
-- ---------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('event-posters', 'event-posters', TRUE)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS event_posters_read   ON storage.objects;
DROP POLICY IF EXISTS event_posters_insert ON storage.objects;
DROP POLICY IF EXISTS event_posters_update ON storage.objects;
DROP POLICY IF EXISTS event_posters_delete ON storage.objects;

CREATE POLICY event_posters_read   ON storage.objects FOR SELECT
  USING (bucket_id = 'event-posters');
CREATE POLICY event_posters_insert ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'event-posters' AND public.is_active_staff());
CREATE POLICY event_posters_update ON storage.objects FOR UPDATE
  USING (bucket_id = 'event-posters' AND public.is_active_staff());
CREATE POLICY event_posters_delete ON storage.objects FOR DELETE
  USING (bucket_id = 'event-posters' AND public.is_active_staff());


-- ---------------------------------------------------------------------
-- 10. parent_profiles
--     התאמה אישית לתושבים עברה לאחסון מקומי בדפדפן — התושב כבר לא
--     מתחבר, ולכן הטבלה אינה בשימוש. היא נשארת עם המדיניות הקיימת
--     (כל אחד רואה רק את השורה שלו) כדי לא למחוק נתונים של מישהו.
--     אם ברור שאין בה כלום:  DROP TABLE parent_profiles;
-- ---------------------------------------------------------------------


-- ---------------------------------------------------------------------
-- בדיקה מהירה אחרי ההרצה (הרץ כמשתמש מחובר):
--   SELECT public.current_staff_role(), public.current_staff_department();
--   SELECT COUNT(*) FROM users;   -- עובד רגיל אמור לראות 1, מנהל-על את כולם
-- ---------------------------------------------------------------------

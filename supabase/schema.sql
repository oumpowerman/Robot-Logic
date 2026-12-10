-- =============================================================================
-- RoboLogic Studio — Multi-Tenant School SaaS Schema for Supabase PostgreSQL
-- Paste this entire file into Supabase Dashboard -> SQL Editor -> Run
-- Safe to re-run (idempotent) + enables Row-Level Security (RLS) on all tables
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.schools (
  id serial PRIMARY KEY,
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  plan_tier text NOT NULL DEFAULT 'trial' CHECK (plan_tier IN ('trial', 'starter', 'school', 'enterprise')),
  max_classrooms integer NOT NULL DEFAULT 1,
  max_students integer NOT NULL DEFAULT 40,
  max_teachers integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  contact_name text NOT NULL DEFAULT '',
  contact_email text NOT NULL DEFAULT '',
  contact_phone text NOT NULL DEFAULT '',
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS schools_code_idx ON public.schools (code);

CREATE TABLE IF NOT EXISTS public.school_classrooms (
  id serial PRIMARY KEY,
  school_id integer NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  name text NOT NULL,
  grade_level text NOT NULL DEFAULT 'ม.1',
  join_code text NOT NULL UNIQUE,
  teacher_uid text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS school_classrooms_school_idx ON public.school_classrooms (school_id);
CREATE UNIQUE INDEX IF NOT EXISTS school_classrooms_join_code_idx ON public.school_classrooms (join_code);

CREATE TABLE IF NOT EXISTS public.school_inquiries (
  id serial PRIMARY KEY,
  school_name text NOT NULL,
  contact_name text NOT NULL,
  contact_email text NOT NULL,
  contact_phone text NOT NULL DEFAULT '',
  requested_plan text NOT NULL DEFAULT 'school',
  estimated_classrooms integer NOT NULL DEFAULT 5,
  message text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'new',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.system_settings (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.users (
  id serial PRIMARY KEY,
  uid text NOT NULL UNIQUE,
  school_id integer REFERENCES public.schools(id) ON DELETE SET NULL,
  classroom_id integer REFERENCES public.school_classrooms(id) ON DELETE SET NULL,
  is_school_admin boolean NOT NULL DEFAULT false,
  email text NOT NULL,
  display_name text NOT NULL,
  password_hash text,
  role text NOT NULL DEFAULT 'student',
  classroom text NOT NULL DEFAULT 'ม.1/1',
  total_score integer NOT NULL DEFAULT 0,
  coins integer NOT NULL DEFAULT 0,
  highest_stage integer NOT NULL DEFAULT 1,
  total_stars integer NOT NULL DEFAULT 0,
  daily_streak integer NOT NULL DEFAULT 0,
  last_daily_date text,
  duel_wins integer NOT NULL DEFAULT 0,
  robot_config text NOT NULL DEFAULT '{"chassis":"mint","hat":"none","visor":"happy","trail":"spark"}',
  unlocked_items text NOT NULL DEFAULT '["chassis_mint","visor_happy","trail_spark"]',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS users_school_idx ON public.users (school_id);
CREATE INDEX IF NOT EXISTS users_classroom_idx ON public.users (classroom_id);

CREATE TABLE IF NOT EXISTS public.stage_progress (
  id serial PRIMARY KEY,
  user_uid text NOT NULL,
  stage_number integer NOT NULL,
  stars integer NOT NULL DEFAULT 1,
  best_blocks integer NOT NULL,
  best_score integer NOT NULL DEFAULT 0,
  attempts integer NOT NULL DEFAULT 1,
  completed_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS stage_progress_user_stage_idx ON public.stage_progress (user_uid, stage_number);

CREATE TABLE IF NOT EXISTS public.daily_completions (
  id serial PRIMARY KEY,
  user_uid text NOT NULL,
  challenge_date text NOT NULL,
  score integer NOT NULL,
  blocks_used integer NOT NULL,
  quiz_correct boolean NOT NULL DEFAULT true,
  completed_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS daily_completions_user_date_idx ON public.daily_completions (user_uid, challenge_date);

CREATE TABLE IF NOT EXISTS public.homework_assignments (
  id serial PRIMARY KEY,
  school_id integer REFERENCES public.schools(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL,
  classroom text NOT NULL DEFAULT 'ทุกห้อง',
  target_stage integer NOT NULL DEFAULT 1,
  max_blocks integer NOT NULL DEFAULT 12,
  due_date text NOT NULL,
  teacher_uid text NOT NULL,
  teacher_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS homework_assignments_school_idx ON public.homework_assignments (school_id);

CREATE TABLE IF NOT EXISTS public.homework_submissions (
  id serial PRIMARY KEY,
  school_id integer REFERENCES public.schools(id) ON DELETE CASCADE,
  assignment_id integer NOT NULL REFERENCES public.homework_assignments(id) ON DELETE CASCADE,
  student_uid text NOT NULL,
  student_name text NOT NULL,
  classroom text NOT NULL,
  stage_number integer NOT NULL,
  blocks_json text NOT NULL,
  blocks_count integer NOT NULL,
  note text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'submitted',
  grade integer,
  teacher_feedback text NOT NULL DEFAULT '',
  submitted_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS homework_submissions_school_idx ON public.homework_submissions (school_id);

CREATE TABLE IF NOT EXISTS public.chat_messages (
  id serial PRIMARY KEY,
  school_id integer REFERENCES public.schools(id) ON DELETE CASCADE,
  group_id text NOT NULL,
  sender_uid text NOT NULL,
  sender_name text NOT NULL,
  sender_role text NOT NULL DEFAULT 'student',
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS chat_messages_school_group_idx ON public.chat_messages (school_id, group_id);

CREATE TABLE IF NOT EXISTS public.reward_redemptions (
  id serial PRIMARY KEY,
  school_id integer REFERENCES public.schools(id) ON DELETE CASCADE,
  user_uid text NOT NULL,
  user_name text NOT NULL,
  reward_id text NOT NULL,
  reward_title text NOT NULL,
  cost_coins integer NOT NULL,
  redeemed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS reward_redemptions_school_idx ON public.reward_redemptions (school_id);

-- =============================================================================
-- Row-Level Security (RLS) — Defense-in-Depth for Supabase PostgREST
-- Locks down direct browser/anon API access so all requests MUST go through
-- the RoboLogic Express API server with verified school_id & quota enforcement.
-- =============================================================================
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_classrooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stage_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homework_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homework_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_redemptions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;

-- Seed default Demo School for quick trial testing (School Code: DEMO-01, Join Code: DEMO01)
INSERT INTO public.schools (
  code, name, plan_tier, max_classrooms, max_students, max_teachers, status, contact_name, contact_email
)
VALUES (
  'DEMO-01', 'โรงเรียนสาธิต RoboLogic', 'school', 15, 750, 15, 'active', 'ผู้ดูแลระบบสาธิต', 'demo@robologic.local'
)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.school_classrooms (school_id, name, grade_level, join_code, is_active)
SELECT id, 'ม.1/1', 'ม.1', 'DEMO01', true
FROM public.schools
WHERE code = 'DEMO-01'
ON CONFLICT (join_code) DO NOTHING;

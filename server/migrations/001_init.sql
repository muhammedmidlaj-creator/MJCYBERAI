-- MJ CYBER AI — core schema (PostgreSQL / Supabase compatible)
-- Applied automatically on boot by server/db.js migration runner.

CREATE TABLE IF NOT EXISTS schema_migrations (
  id          text PRIMARY KEY,
  applied_at  timestamptz NOT NULL DEFAULT now()
);

-- ── Users & identity ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email               text NOT NULL,
  password_hash       text NOT NULL,
  full_name           text NOT NULL DEFAULT '',
  role                text NOT NULL DEFAULT 'user'
                        CHECK (role IN ('user', 'moderator', 'admin', 'owner')),
  status              text NOT NULL DEFAULT 'active'
                        CHECK (status IN ('active', 'suspended')),
  email_verified      boolean NOT NULL DEFAULT false,
  verification_token  text,
  reset_token         text,
  reset_expires       timestamptz,
  last_login_at       timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_idx ON users (lower(email));
CREATE INDEX IF NOT EXISTS users_role_idx ON users (role);
CREATE INDEX IF NOT EXISTS users_created_idx ON users (created_at DESC);

CREATE TABLE IF NOT EXISTS profiles (
  user_id       uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name  text NOT NULL DEFAULT '',
  bio           text NOT NULL DEFAULT '',
  skill_level   text NOT NULL DEFAULT 'beginner'
                  CHECK (skill_level IN ('beginner', 'intermediate', 'advanced', 'professional')),
  learning_goal text NOT NULL DEFAULT '',
  avatar_color  text NOT NULL DEFAULT '#22e08a',
  language      text NOT NULL DEFAULT 'both' CHECK (language IN ('en', 'ml', 'both')),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS user_settings (
  user_id             uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  language            text NOT NULL DEFAULT 'both' CHECK (language IN ('en', 'ml', 'both')),
  theme               text NOT NULL DEFAULT 'dark' CHECK (theme IN ('dark', 'light')),
  notifications       boolean NOT NULL DEFAULT true,
  ai_style            text NOT NULL DEFAULT 'balanced'
                        CHECK (ai_style IN ('concise', 'balanced', 'detailed')),
  memory_enabled      boolean NOT NULL DEFAULT true,
  save_history        boolean NOT NULL DEFAULT true,
  marketing_opt_in    boolean NOT NULL DEFAULT false,
  updated_at          timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  id          text PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  csrf_token  text NOT NULL,
  user_agent  text NOT NULL DEFAULT '',
  ip          text NOT NULL DEFAULT '',
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  revoked_at  timestamptz
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id);
CREATE INDEX IF NOT EXISTS sessions_expires_idx ON sessions (expires_at);

-- ── AI conversations ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS conversations (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title       text NOT NULL DEFAULT 'New chat',
  section     text NOT NULL DEFAULT 'assistant',
  model       text NOT NULL DEFAULT '',
  provider    text NOT NULL DEFAULT '',
  is_demo     boolean NOT NULL DEFAULT false,
  archived    boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS conversations_user_idx ON conversations (user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS messages (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id  uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id          uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role             text NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content          text NOT NULL DEFAULT '',
  model            text NOT NULL DEFAULT '',
  provider         text NOT NULL DEFAULT '',
  tokens_in        integer NOT NULL DEFAULT 0,
  tokens_out       integer NOT NULL DEFAULT 0,
  meta             jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS messages_conversation_idx ON messages (conversation_id, created_at);
CREATE INDEX IF NOT EXISTS messages_user_idx ON messages (user_id);

CREATE TABLE IF NOT EXISTS user_memories (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label       text NOT NULL,
  value       text NOT NULL,
  source      text NOT NULL DEFAULT 'user',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS user_memories_unique_idx ON user_memories (user_id, lower(label));

-- ── Learning center ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS courses (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug         text NOT NULL UNIQUE,
  level        text NOT NULL DEFAULT 'beginner'
                 CHECK (level IN ('absolute-beginner', 'beginner', 'intermediate', 'advanced', 'professional')),
  title_en     text NOT NULL,
  title_ml     text NOT NULL DEFAULT '',
  summary_en   text NOT NULL DEFAULT '',
  summary_ml   text NOT NULL DEFAULT '',
  icon         text NOT NULL DEFAULT 'shield',
  order_index  integer NOT NULL DEFAULT 0,
  published    boolean NOT NULL DEFAULT true,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS modules (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id   uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title_en    text NOT NULL,
  title_ml    text NOT NULL DEFAULT '',
  summary_en  text NOT NULL DEFAULT '',
  summary_ml  text NOT NULL DEFAULT '',
  order_index integer NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS modules_course_idx ON modules (course_id, order_index);

CREATE TABLE IF NOT EXISTS lessons (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  module_id     uuid NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
  course_id     uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  slug          text NOT NULL,
  title_en      text NOT NULL,
  title_ml      text NOT NULL DEFAULT '',
  duration_min  integer NOT NULL DEFAULT 12,
  order_index   integer NOT NULL DEFAULT 0,
  content       jsonb NOT NULL DEFAULT '{}'::jsonb,
  published     boolean NOT NULL DEFAULT true
);
CREATE UNIQUE INDEX IF NOT EXISTS lessons_slug_idx ON lessons (course_id, slug);
CREATE INDEX IF NOT EXISTS lessons_module_idx ON lessons (module_id, order_index);

CREATE TABLE IF NOT EXISTS quizzes (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id   uuid REFERENCES courses(id) ON DELETE CASCADE,
  lesson_id   uuid REFERENCES lessons(id) ON DELETE CASCADE,
  kind        text NOT NULL DEFAULT 'lesson' CHECK (kind IN ('lesson', 'final')),
  title_en    text NOT NULL,
  title_ml    text NOT NULL DEFAULT '',
  pass_score  integer NOT NULL DEFAULT 70
);
CREATE INDEX IF NOT EXISTS quizzes_course_idx ON quizzes (course_id, kind);
CREATE INDEX IF NOT EXISTS quizzes_lesson_idx ON quizzes (lesson_id);

CREATE TABLE IF NOT EXISTS questions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id          uuid NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  prompt_en        text NOT NULL,
  prompt_ml        text NOT NULL DEFAULT '',
  options          jsonb NOT NULL DEFAULT '[]'::jsonb,
  correct_option   integer NOT NULL DEFAULT 0,
  explanation_en   text NOT NULL DEFAULT '',
  explanation_ml   text NOT NULL DEFAULT '',
  order_index      integer NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS questions_quiz_idx ON questions (quiz_id, order_index);

CREATE TABLE IF NOT EXISTS quiz_attempts (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  quiz_id     uuid NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  course_id   uuid REFERENCES courses(id) ON DELETE SET NULL,
  score       integer NOT NULL DEFAULT 0,
  total       integer NOT NULL DEFAULT 0,
  passed      boolean NOT NULL DEFAULT false,
  answers     jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS quiz_attempts_user_idx ON quiz_attempts (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS quiz_attempts_quiz_idx ON quiz_attempts (quiz_id);

CREATE TABLE IF NOT EXISTS learning_progress (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id     uuid NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  course_id     uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  status        text NOT NULL DEFAULT 'in_progress'
                  CHECK (status IN ('in_progress', 'completed')),
  completed_at  timestamptz,
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS learning_progress_unique_idx ON learning_progress (user_id, lesson_id);
CREATE INDEX IF NOT EXISTS learning_progress_course_idx ON learning_progress (user_id, course_id);

CREATE TABLE IF NOT EXISTS certificates (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id  uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  score      integer NOT NULL DEFAULT 0,
  serial     text NOT NULL UNIQUE,
  issued_at  timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS certificates_unique_idx ON certificates (user_id, course_id);

-- ── Labs & CTF ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS lab_sessions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lab_slug      text NOT NULL,
  state         jsonb NOT NULL DEFAULT '{}'::jsonb,
  score         integer NOT NULL DEFAULT 0,
  completed     boolean NOT NULL DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS lab_sessions_unique_idx ON lab_sessions (user_id, lab_slug);

CREATE TABLE IF NOT EXISTS ctf_challenges (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug         text NOT NULL UNIQUE,
  title_en     text NOT NULL,
  title_ml     text NOT NULL DEFAULT '',
  category     text NOT NULL,
  difficulty   text NOT NULL CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
  points       integer NOT NULL DEFAULT 50,
  prompt_en    text NOT NULL,
  prompt_ml    text NOT NULL DEFAULT '',
  hints        jsonb NOT NULL DEFAULT '[]'::jsonb,
  flag_hash    text NOT NULL,
  solution_en  text NOT NULL DEFAULT '',
  solution_ml  text NOT NULL DEFAULT '',
  order_index  integer NOT NULL DEFAULT 0,
  published    boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS ctf_submissions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  challenge_id  uuid NOT NULL REFERENCES ctf_challenges(id) ON DELETE CASCADE,
  correct       boolean NOT NULL DEFAULT false,
  points        integer NOT NULL DEFAULT 0,
  submitted     text NOT NULL DEFAULT '',
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ctf_submissions_user_idx ON ctf_submissions (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS ctf_submissions_challenge_idx ON ctf_submissions (challenge_id);

-- ── Analysis, usage & administration ────────────────────────────────────
CREATE TABLE IF NOT EXISTS code_reviews (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  language      text NOT NULL,
  source_name   text NOT NULL DEFAULT 'snippet',
  code          text NOT NULL,
  findings      jsonb NOT NULL DEFAULT '[]'::jsonb,
  severity_max  text NOT NULL DEFAULT 'info',
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS code_reviews_user_idx ON code_reviews (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS api_usage (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid REFERENCES users(id) ON DELETE SET NULL,
  provider    text NOT NULL DEFAULT '',
  model       text NOT NULL DEFAULT '',
  kind        text NOT NULL DEFAULT 'chat',
  tokens_in   integer NOT NULL DEFAULT 0,
  tokens_out  integer NOT NULL DEFAULT 0,
  latency_ms  integer NOT NULL DEFAULT 0,
  status      text NOT NULL DEFAULT 'ok',
  error       text NOT NULL DEFAULT '',
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS api_usage_user_idx ON api_usage (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS api_usage_created_idx ON api_usage (created_at DESC);

CREATE TABLE IF NOT EXISTS audit_logs (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id     uuid REFERENCES users(id) ON DELETE SET NULL,
  actor_email  text NOT NULL DEFAULT '',
  actor_role   text NOT NULL DEFAULT '',
  action       text NOT NULL,
  target_type  text NOT NULL DEFAULT '',
  target_id    text NOT NULL DEFAULT '',
  detail       jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip           text NOT NULL DEFAULT '',
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_logs_created_idx ON audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS audit_logs_actor_idx ON audit_logs (actor_id);

CREATE TABLE IF NOT EXISTS app_settings (
  key         text PRIMARY KEY,
  value       jsonb NOT NULL DEFAULT 'null'::jsonb,
  is_secret   boolean NOT NULL DEFAULT false,
  updated_by  uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS uploads (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  filename    text NOT NULL,
  mime        text NOT NULL,
  size_bytes  integer NOT NULL,
  kind        text NOT NULL DEFAULT 'image',
  content     text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS uploads_user_idx ON uploads (user_id, created_at DESC);

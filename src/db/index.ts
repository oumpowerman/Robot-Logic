import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
  var _schemaInitPromise: Promise<void> | undefined;
}

export function getConnectionString(): string | undefined {
  return (
    process.env.SUPABASE_DB_URL ||
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    undefined
  );
}

export function getDatabaseProvider(): 'supabase' | 'postgres' | 'cloudsql' | 'none' {
  const conn = getConnectionString();
  if (conn) {
    if (
      Boolean(process.env.SUPABASE_DB_URL) ||
      conn.includes('supabase.co') ||
      conn.includes('supabase.com')
    ) {
      return 'supabase';
    }
    return 'postgres';
  }
  if (process.env.SQL_HOST) return 'cloudsql';
  return 'none';
}

export function hasDatabaseConfig(): boolean {
  return Boolean(getConnectionString() || process.env.SQL_HOST);
}

export const createPool = () => {
  if (!global._postgresPool) {
    const connectionString = getConnectionString();
    const isServerless = Boolean(process.env.VERCEL);

    if (connectionString) {
      const isLocal =
        connectionString.includes('localhost') ||
        connectionString.includes('127.0.0.1') ||
        connectionString.includes('sslmode=disable');
      const isSupabasePooler =
        connectionString.includes('pooler.supabase.com') ||
        connectionString.includes(':6543');

      global._postgresPool = new Pool({
        connectionString,
        ssl: isLocal ? false : { rejectUnauthorized: false },
        max: isServerless ? 5 : isSupabasePooler ? 15 : 40,
        idleTimeoutMillis: isServerless ? 10000 : 30000,
        connectionTimeoutMillis: isServerless ? 8000 : 15000,
      });
    } else {
      global._postgresPool = new Pool({
        host: process.env.SQL_HOST,
        user: process.env.SQL_USER,
        password: process.env.SQL_PASSWORD,
        database: process.env.SQL_DB_NAME,
        max: isServerless ? 5 : 40,
        idleTimeoutMillis: isServerless ? 10000 : 30000,
        connectionTimeoutMillis: isServerless ? 6000 : 15000,
      });
    }

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });

export async function ensureDatabaseSchema(): Promise<void> {
  if (!hasDatabaseConfig()) return;
  if (!global._schemaInitPromise) {
    global._schemaInitPromise = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS schools (
          id serial PRIMARY KEY,
          code text NOT NULL UNIQUE,
          name text NOT NULL,
          plan_tier text NOT NULL DEFAULT 'trial',
          max_classrooms integer NOT NULL DEFAULT 1,
          max_students integer NOT NULL DEFAULT 40,
          max_teachers integer NOT NULL DEFAULT 1,
          status text NOT NULL DEFAULT 'active',
          contact_name text NOT NULL DEFAULT '',
          contact_email text NOT NULL DEFAULT '',
          contact_phone text NOT NULL DEFAULT '',
          expires_at timestamp,
          created_at timestamp NOT NULL DEFAULT now(),
          updated_at timestamp NOT NULL DEFAULT now()
        );
        CREATE UNIQUE INDEX IF NOT EXISTS schools_code_idx ON schools (code);

        CREATE TABLE IF NOT EXISTS school_classrooms (
          id serial PRIMARY KEY,
          school_id integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
          name text NOT NULL,
          grade_level text NOT NULL DEFAULT 'ม.1',
          join_code text NOT NULL UNIQUE,
          teacher_uid text,
          is_active boolean NOT NULL DEFAULT true,
          created_at timestamp NOT NULL DEFAULT now()
        );
        CREATE INDEX IF NOT EXISTS school_classrooms_school_idx ON school_classrooms (school_id);
        CREATE UNIQUE INDEX IF NOT EXISTS school_classrooms_join_code_idx ON school_classrooms (join_code);

        CREATE TABLE IF NOT EXISTS school_inquiries (
          id serial PRIMARY KEY,
          school_name text NOT NULL,
          contact_name text NOT NULL,
          contact_email text NOT NULL,
          contact_phone text NOT NULL DEFAULT '',
          requested_plan text NOT NULL DEFAULT 'school',
          estimated_classrooms integer NOT NULL DEFAULT 5,
          message text NOT NULL DEFAULT '',
          status text NOT NULL DEFAULT 'new',
          created_at timestamp NOT NULL DEFAULT now()
        );

        CREATE TABLE IF NOT EXISTS system_settings (
          key text PRIMARY KEY,
          value text NOT NULL,
          updated_at timestamp NOT NULL DEFAULT now()
        );

        CREATE TABLE IF NOT EXISTS users (
          id serial PRIMARY KEY,
          uid text NOT NULL UNIQUE,
          school_id integer REFERENCES schools(id) ON DELETE SET NULL,
          classroom_id integer REFERENCES school_classrooms(id) ON DELETE SET NULL,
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
          created_at timestamp NOT NULL DEFAULT now(),
          updated_at timestamp NOT NULL DEFAULT now()
        );

        ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash text;
        ALTER TABLE users ADD COLUMN IF NOT EXISTS school_id integer REFERENCES schools(id) ON DELETE SET NULL;
        ALTER TABLE users ADD COLUMN IF NOT EXISTS classroom_id integer REFERENCES school_classrooms(id) ON DELETE SET NULL;
        ALTER TABLE users ADD COLUMN IF NOT EXISTS is_school_admin boolean NOT NULL DEFAULT false;
        CREATE INDEX IF NOT EXISTS users_school_idx ON users (school_id);
        CREATE INDEX IF NOT EXISTS users_classroom_idx ON users (classroom_id);

        CREATE TABLE IF NOT EXISTS stage_progress (
          id serial PRIMARY KEY,
          user_uid text NOT NULL,
          stage_number integer NOT NULL,
          stars integer NOT NULL DEFAULT 1,
          best_blocks integer NOT NULL,
          best_score integer NOT NULL DEFAULT 0,
          attempts integer NOT NULL DEFAULT 1,
          completed_at timestamp NOT NULL DEFAULT now()
        );
        CREATE UNIQUE INDEX IF NOT EXISTS stage_progress_user_stage_idx
          ON stage_progress (user_uid, stage_number);

        CREATE TABLE IF NOT EXISTS daily_completions (
          id serial PRIMARY KEY,
          user_uid text NOT NULL,
          challenge_date text NOT NULL,
          score integer NOT NULL,
          blocks_used integer NOT NULL,
          quiz_correct boolean NOT NULL DEFAULT true,
          completed_at timestamp NOT NULL DEFAULT now()
        );
        CREATE UNIQUE INDEX IF NOT EXISTS daily_completions_user_date_idx
          ON daily_completions (user_uid, challenge_date);

        CREATE TABLE IF NOT EXISTS homework_assignments (
          id serial PRIMARY KEY,
          school_id integer REFERENCES schools(id) ON DELETE CASCADE,
          title text NOT NULL,
          description text NOT NULL,
          classroom text NOT NULL DEFAULT 'ทุกห้อง',
          target_stage integer NOT NULL DEFAULT 1,
          max_blocks integer NOT NULL DEFAULT 12,
          due_date text NOT NULL,
          teacher_uid text NOT NULL,
          teacher_name text NOT NULL,
          created_at timestamp NOT NULL DEFAULT now()
        );
        ALTER TABLE homework_assignments ADD COLUMN IF NOT EXISTS school_id integer REFERENCES schools(id) ON DELETE CASCADE;
        CREATE INDEX IF NOT EXISTS homework_assignments_school_idx ON homework_assignments (school_id);

        CREATE TABLE IF NOT EXISTS homework_submissions (
          id serial PRIMARY KEY,
          school_id integer REFERENCES schools(id) ON DELETE CASCADE,
          assignment_id integer NOT NULL REFERENCES homework_assignments(id) ON DELETE CASCADE,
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
          submitted_at timestamp NOT NULL DEFAULT now()
        );
        ALTER TABLE homework_submissions ADD COLUMN IF NOT EXISTS school_id integer REFERENCES schools(id) ON DELETE CASCADE;
        CREATE INDEX IF NOT EXISTS homework_submissions_school_idx ON homework_submissions (school_id);

        CREATE TABLE IF NOT EXISTS chat_messages (
          id serial PRIMARY KEY,
          school_id integer REFERENCES schools(id) ON DELETE CASCADE,
          group_id text NOT NULL,
          sender_uid text NOT NULL,
          sender_name text NOT NULL,
          sender_role text NOT NULL DEFAULT 'student',
          message text NOT NULL,
          created_at timestamp NOT NULL DEFAULT now()
        );
        ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS school_id integer REFERENCES schools(id) ON DELETE CASCADE;
        CREATE INDEX IF NOT EXISTS chat_messages_school_group_idx ON chat_messages (school_id, group_id);

        CREATE TABLE IF NOT EXISTS reward_redemptions (
          id serial PRIMARY KEY,
          school_id integer REFERENCES schools(id) ON DELETE CASCADE,
          user_uid text NOT NULL,
          user_name text NOT NULL,
          reward_id text NOT NULL,
          reward_title text NOT NULL,
          cost_coins integer NOT NULL,
          redeemed_at timestamp NOT NULL DEFAULT now()
        );
        ALTER TABLE reward_redemptions ADD COLUMN IF NOT EXISTS school_id integer REFERENCES schools(id) ON DELETE CASCADE;
        CREATE INDEX IF NOT EXISTS reward_redemptions_school_idx ON reward_redemptions (school_id);
      `);

      // Seed default Demo School and idempotently backfill any legacy rows with NULL school_id
      const demoSchoolRes = await pool.query<{ id: number }>(`
        INSERT INTO schools (
          code, name, plan_tier, max_classrooms, max_students, max_teachers, status, contact_name, contact_email
        )
        VALUES (
          'DEMO-01', 'โรงเรียนสาธิต RoboLogic', 'school', 15, 750, 15, 'active', 'ผู้ดูแลระบบสาธิต', 'demo@robologic.local'
        )
        ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name
        RETURNING id;
      `);
      const demoSchoolId = demoSchoolRes.rows[0]?.id;
      if (demoSchoolId) {
        await pool.query(
          `
          INSERT INTO school_classrooms (school_id, name, grade_level, join_code, is_active)
          VALUES ($1, 'ม.1/1', 'ม.1', 'DEMO01', true)
          ON CONFLICT (join_code) DO NOTHING;
          `,
          [demoSchoolId]
        );
        await pool.query(`UPDATE users SET school_id = $1 WHERE school_id IS NULL;`, [demoSchoolId]);
        await pool.query(
          `UPDATE homework_assignments SET school_id = $1 WHERE school_id IS NULL;`,
          [demoSchoolId]
        );
        await pool.query(
          `UPDATE homework_submissions SET school_id = $1 WHERE school_id IS NULL;`,
          [demoSchoolId]
        );
        await pool.query(
          `UPDATE chat_messages SET school_id = $1 WHERE school_id IS NULL;`,
          [demoSchoolId]
        );
        await pool.query(
          `UPDATE reward_redemptions SET school_id = $1 WHERE school_id IS NULL;`,
          [demoSchoolId]
        );
      }
    })().catch((err) => {
      global._schemaInitPromise = undefined;
      throw err;
    });
  }
  await global._schemaInitPromise;
}
